import { Module } from '@nestjs/common';
import { WorkspaceManagerService } from './workspace-manager.service';

@Module({
  providers: [WorkspaceManagerService],
  exports: [WorkspaceManagerService],
})
export class WorkspaceManagerModule {}
