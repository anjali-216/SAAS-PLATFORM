import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import { AgentConfig } from '../config/configuration';

@Injectable()
export class WorkspaceManagerService implements OnModuleInit {
  private readonly logger = new Logger(WorkspaceManagerService.name);
  private readonly basePath: string;

  constructor(private readonly config: ConfigService<AgentConfig, true>) {
    this.basePath = this.config.get('deployBasePath', { infer: true });
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.basePath, { recursive: true });
    this.logger.log(`Workspace base ready: ${this.basePath}`);
  }

  getInstancePath(instanceId: number): string {
    return join(this.basePath, `instance_${instanceId}`);
  }

  getEnvsPath(instanceId: number): string {
    return join(this.getInstancePath(instanceId), 'envs');
  }

  getLogsPath(instanceId: number): string {
    return join(this.getInstancePath(instanceId), 'logs');
  }

  getComposePath(instanceId: number): string {
    return join(this.getInstancePath(instanceId), 'docker-compose.yml');
  }

  getEnvPath(instanceId: number, serviceName: string): string {
    return join(this.getEnvsPath(instanceId), `${serviceName}.env`);
  }

  async ensureWorkspace(instanceId: number): Promise<void> {
    await mkdir(this.getInstancePath(instanceId), { recursive: true });
    await mkdir(this.getEnvsPath(instanceId), { recursive: true });
    await mkdir(this.getLogsPath(instanceId), { recursive: true });
    this.logger.debug(`Workspace ensured: ${this.getInstancePath(instanceId)}`);
  }
}
