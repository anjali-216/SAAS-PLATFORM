import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgentConfig } from '../config/configuration';
import { SaasApiClient } from '../saas-api/saas-api.client';
import { DeploymentService } from './deployment.service';

@Injectable()
export class DeploymentWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeploymentWorker.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;

  constructor(
    private readonly service: DeploymentService,
    private readonly client: SaasApiClient,
    private readonly config: ConfigService<AgentConfig, true>,
  ) {}

  onModuleInit(): void {
    const intervalMs = this.config.get('pollIntervalMs', { infer: true });
    // Kick off an immediate poll, then repeat on interval
    void this.poll();
    this.timer = setInterval(() => void this.poll(), intervalMs);
    this.logger.log(`Worker started — polling every ${intervalMs / 1000}s`);
  }

  onModuleDestroy(): void {
    if (this.timer !== null) clearInterval(this.timer);
  }

  private async poll(): Promise<void> {
    if (this.busy) return; // skip cycle if previous is still running
    this.busy = true;

    try {
      const queued = await this.client.getQueued();
      if (queued.length === 0) return;

      this.logger.log(`${queued.length} instance(s) queued for deployment`);

      // Sequential — avoids overwhelming the API in demo scenarios
      for (const instance of queued) {
        await this.service.deploy(instance);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Poll cycle error: ${msg}`);
    } finally {
      this.busy = false;
    }
  }
}
