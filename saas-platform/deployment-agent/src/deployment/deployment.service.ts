import { Injectable, Logger } from '@nestjs/common';
import { ComposeBuilderService } from '../compose-builder/compose-builder.service';
import { ContainerState, DockerRuntimeService } from '../docker-runtime/docker-runtime.service';
import { EnvBuilderService } from '../env-builder/env-builder.service';
import { InstanceServiceRecord, QueuedInstance, SaasApiClient } from '../saas-api/saas-api.client';
import { WorkspaceManagerService } from '../workspace/workspace-manager.service';

const STARTUP_WAIT_MS = 12_000;

@Injectable()
export class DeploymentService {
  private readonly logger = new Logger(DeploymentService.name);

  constructor(
    private readonly client: SaasApiClient,
    private readonly workspace: WorkspaceManagerService,
    private readonly envBuilder: EnvBuilderService,
    private readonly composeBuilder: ComposeBuilderService,
    private readonly dockerRuntime: DockerRuntimeService,
  ) {}

  async deploy(instance: QueuedInstance): Promise<void> {
    this.logger.log(
      `Deploying instance #${instance.id} ` +
      `| subdomain: ${instance.subdomain} ` +
      `| plan: ${instance.plan_name} ` +
      `| tenant: ${instance.tenant_email}`,
    );

    const services = await this.client.getInstanceServices(instance.id);

    if (services.length === 0) {
      this.logger.warn(`Instance #${instance.id} has no services — skipping`);
      return;
    }

    try {
      // ── Phase 6: workspace + env + compose ──────────────────────────────────

      await this.workspace.ensureWorkspace(instance.id);

      const tenantEnv = this.extractTenantEnv(instance.deployment_config);
      for (const svc of services) {
        await this.envBuilder.writeEnvFile({
          instanceId: instance.id,
          serviceName: svc.service_name,
          hostPort: svc.host_port,
          tenantEnv,
        });
      }

      await this.composeBuilder.buildCompose(instance.id, services);

      // Persist workspace path and mark services PROVISIONING
      const workspacePath = this.workspace.getInstancePath(instance.id);
      await this.client.updateDeployment(instance.id, {
        deployment_config: {
          ...(instance.deployment_config ?? {}),
          workspace_path: workspacePath,
          prepared_at: new Date().toISOString(),
          agent_version: '2.0.0',
        },
      });

      for (const svc of services) {
        await this.client.updateInstanceService(instance.id, svc.id, {
          status: 'PROVISIONING',
          deployment_path: this.workspace.getEnvPath(instance.id, svc.service_name),
        });
      }

      // ── Phase 7: Docker execution ────────────────────────────────────────────

      // Validate pre-deployment
      await this.validateWorkspace(instance.id, services);

      // Pull images — fail fast if any image is unavailable
      for (const svc of services) {
        const available = await this.dockerRuntime.pullImage(svc.docker_image, svc.git_tag);
        if (!available) {
          throw new Error(
            `Image ${svc.docker_image}:${svc.git_tag} is not available — aborting`,
          );
        }
      }

      // Mark STARTING before compose up
      for (const svc of services) {
        await this.client.updateInstanceService(instance.id, svc.id, { status: 'STARTING' });
      }

      const projectName = `inst${instance.id}`;
      await this.dockerRuntime.composeUp(workspacePath, projectName);

      this.logger.log(
        `Compose up complete for instance #${instance.id} — waiting ${STARTUP_WAIT_MS / 1000}s for startup`,
      );
      await sleep(STARTUP_WAIT_MS);

      // Inspect container states
      const containers = await this.dockerRuntime.composePs(workspacePath, projectName);

      // Update each service with its runtime status
      let anyFailed = false;
      for (const svc of services) {
        const containerName = `inst${instance.id}_${svc.service_name}`;
        const container = containers.find(c => c.name === containerName);
        const { status, healthStatus } = this.resolveStatus(container);

        await this.client.updateInstanceService(instance.id, svc.id, {
          status,
          container_name: containerName,
          service_url: `http://localhost:${svc.host_port}`,
          health_status: healthStatus || undefined,
        });

        if (status === 'FAILED') anyFailed = true;
        this.logger.log(
          `Service ${svc.service_name} → ${status}` +
          (healthStatus ? ` (${healthStatus})` : ''),
        );
      }

      if (!anyFailed) {
        const deploymentUrl = `https://${instance.subdomain}.saas.internal`;
        await this.client.updateDeployment(instance.id, { deployment_url: deploymentUrl });
        this.logger.log(`Instance #${instance.id} RUNNING at ${deploymentUrl}`);
      } else {
        this.logger.error(`Instance #${instance.id} has FAILED services`);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Deployment failed for instance #${instance.id}: ${msg}`);
      await this.markAllFailed(instance.id, services, msg);
    }
  }

  // ── helpers ──────────────────────────────────────────────────────────────────

  private async validateWorkspace(
    instanceId: number,
    services: InstanceServiceRecord[],
  ): Promise<void> {
    const { access } = await import('fs/promises');

    const composePath = this.workspace.getComposePath(instanceId);
    await access(composePath);

    for (const svc of services) {
      const envPath = this.workspace.getEnvPath(instanceId, svc.service_name);
      await access(envPath);
    }
  }

  private resolveStatus(container: ContainerState | undefined): {
    status: string;
    healthStatus: string;
  } {
    if (!container) return { status: 'FAILED', healthStatus: 'container not found' };

    const { state, health } = container;

    if (state === 'running') {
      if (health === 'unhealthy') return { status: 'UNHEALTHY', healthStatus: health };
      if (health === 'starting')  return { status: 'STARTING',  healthStatus: health };
      return { status: 'RUNNING', healthStatus: health };
    }

    if (state === 'restarting') return { status: 'UNHEALTHY', healthStatus: 'restarting' };

    return { status: 'FAILED', healthStatus: state };
  }

  private async markAllFailed(
    instanceId: number,
    services: InstanceServiceRecord[],
    reason: string,
  ): Promise<void> {
    const truncated = reason.substring(0, 50);
    for (const svc of services) {
      try {
        await this.client.updateInstanceService(instanceId, svc.id, {
          status: 'FAILED',
          health_status: truncated,
        });
      } catch {
        // best-effort — don't let error reporting crash the loop
      }
    }
  }

  private extractTenantEnv(
    deploymentConfig: Record<string, unknown> | null,
  ): Record<string, string> {
    if (!deploymentConfig?.env || typeof deploymentConfig.env !== 'object') return {};
    return Object.fromEntries(
      Object.entries(deploymentConfig.env as Record<string, unknown>)
        .filter(([, v]) => typeof v === 'string')
        .map(([k, v]) => [k, v as string]),
    );
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
