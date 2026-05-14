import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { writeFile } from 'fs/promises';
import { AgentConfig } from '../config/configuration';
import { WorkspaceManagerService } from '../workspace/workspace-manager.service';

// Keys tenants must never override — platform owns them for security and isolation
const PROTECTED_KEYS = new Set([
  'JWT_SECRET',
  'DB_PASSWORD',
  'DB_USER',
  'DB_HOST',
  'DB_PORT',
]);

export interface ServiceEnvContext {
  instanceId: number;
  serviceName: string;
  hostPort: number;
  /** Tenant-provided variables from instance.deployment_config.env */
  tenantEnv?: Record<string, string>;
}

@Injectable()
export class EnvBuilderService {
  private readonly logger = new Logger(EnvBuilderService.name);
  private readonly masterSecret: string;

  constructor(
    private readonly config: ConfigService<AgentConfig, true>,
    private readonly workspace: WorkspaceManagerService,
  ) {
    this.masterSecret = this.config.get('platformMasterJwtSecret', { infer: true });
  }

  buildEnv(ctx: ServiceEnvContext): Record<string, string> {
    const { instanceId, serviceName, hostPort, tenantEnv = {} } = ctx;

    // Strip protected keys from tenant input before merging
    const sanitizedTenant = Object.fromEntries(
      Object.entries(tenantEnv).filter(([k]) => !PROTECTED_KEYS.has(k)),
    );

    // Normalize service name for use as DB identifier (hyphens → underscores)
    const dbName = `${serviceName.replace(/-/g, '_')}_${instanceId}`;

    // Priority (highest wins): platform-managed → auto-computed → tenant-provided
    return {
      // C) tenant-provided — applied first so platform values take precedence
      ...sanitizedTenant,
      // B) auto-computed
      PORT: String(hostPort),
      DB_NAME: dbName,
      SERVICE_NAME: serviceName,
      INSTANCE_ID: String(instanceId),
      // A) platform-managed — always last, cannot be overridden
      NODE_ENV: 'production',
      JWT_SECRET: `${this.masterSecret}_inst_${instanceId}`,
      DB_HOST: 'host.docker.internal',
      DB_PORT: '3306',
      DB_USER: `saas_inst${instanceId}`,
      DB_PASSWORD: `${this.masterSecret}_db_${instanceId}`,
    };
  }

  async writeEnvFile(ctx: ServiceEnvContext): Promise<string> {
    const env = this.buildEnv(ctx);
    const content =
      Object.entries(env)
        .map(([k, v]) => `${k}=${v}`)
        .join('\n') + '\n';

    const filePath = this.workspace.getEnvPath(ctx.instanceId, ctx.serviceName);
    await writeFile(filePath, content, 'utf8');
    this.logger.debug(`Env file written: ${filePath}`);
    return filePath;
  }
}
