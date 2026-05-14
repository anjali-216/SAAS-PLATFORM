import { Module } from '@nestjs/common';
import { WorkspaceManagerModule } from '../workspace/workspace-manager.module';
import { EnvBuilderService } from './env-builder.service';

@Module({
  imports: [WorkspaceManagerModule],
  providers: [EnvBuilderService],
  exports: [EnvBuilderService],
})
export class EnvBuilderModule {}
