import { Module } from '@nestjs/common';
import { ComposeBuilderModule } from '../compose-builder/compose-builder.module';
import { DockerRuntimeModule } from '../docker-runtime/docker-runtime.module';
import { EnvBuilderModule } from '../env-builder/env-builder.module';
import { SaasApiModule } from '../saas-api/saas-api.module';
import { WorkspaceManagerModule } from '../workspace/workspace-manager.module';
import { DeploymentService } from './deployment.service';
import { DeploymentWorker } from './deployment.worker';

@Module({
  imports: [
    SaasApiModule,
    WorkspaceManagerModule,
    EnvBuilderModule,
    ComposeBuilderModule,
    DockerRuntimeModule,
  ],
  providers: [DeploymentService, DeploymentWorker],
})
export class DeploymentModule {}
