import { Module } from '@nestjs/common';
import { WorkspaceManagerModule } from '../workspace/workspace-manager.module';
import { ComposeBuilderService } from './compose-builder.service';

@Module({
  imports: [WorkspaceManagerModule],
  providers: [ComposeBuilderService],
  exports: [ComposeBuilderService],
})
export class ComposeBuilderModule {}
