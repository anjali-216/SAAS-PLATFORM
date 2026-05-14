import { Injectable, Logger } from '@nestjs/common';
import { writeFile } from 'fs/promises';
import { InstanceServiceRecord } from '../saas-api/saas-api.client';
import { WorkspaceManagerService } from '../workspace/workspace-manager.service';

@Injectable()
export class ComposeBuilderService {
  private readonly logger = new Logger(ComposeBuilderService.name);

  constructor(private readonly workspace: WorkspaceManagerService) {}

  /**
   * Generates a real docker-compose.yml from runtime service records.
   * All services share an isolated bridge network keyed by instance ID.
   */
  async buildCompose(
    instanceId: number,
    services: InstanceServiceRecord[],
  ): Promise<string> {
    const projectName = `inst${instanceId}`;
    const networkName = `inst${instanceId}-net`;

    const lines: string[] = [
      `name: '${projectName}'`,
      '',
      `services:`,
    ];

    for (const svc of services) {
      const containerName = `inst${instanceId}_${svc.service_name}`;
      const envFilePath  = `./envs/${svc.service_name}.env`;

      lines.push(`  '${svc.service_name}':`);
      lines.push(`    image: '${svc.docker_image}:${svc.git_tag}'`);
      lines.push(`    container_name: '${containerName}'`);
      lines.push(`    env_file:`);
      lines.push(`      - ${envFilePath}`);
      lines.push(`    ports:`);
      lines.push(`      - '${svc.host_port}:${svc.internal_port}'`);

      if (svc.grpc_host_port !== null && svc.grpc_internal_port !== null) {
        lines.push(`      - '${svc.grpc_host_port}:${svc.grpc_internal_port}'`);
      }

      lines.push(`    restart: unless-stopped`);
      lines.push(`    extra_hosts:`);
      lines.push(`      - 'host.docker.internal:host-gateway'`);
      lines.push(`    healthcheck:`);
      lines.push(`      test: ["CMD-SHELL", "curl -sf http://localhost:${svc.internal_port}/health || exit 1"]`);
      lines.push(`      interval: 15s`);
      lines.push(`      timeout: 5s`);
      lines.push(`      retries: 5`);
      lines.push(`      start_period: 20s`);
      lines.push(`    networks:`);
      lines.push(`      - ${networkName}`);
      lines.push('');
    }

    lines.push(`networks:`);
    lines.push(`  ${networkName}:`);
    lines.push(`    driver: bridge`);
    lines.push('');

    const content = lines.join('\n');
    const filePath = this.workspace.getComposePath(instanceId);
    await writeFile(filePath, content, 'utf8');
    this.logger.log(`Compose file written: ${filePath} (${services.length} service(s))`);
    return filePath;
  }
}
