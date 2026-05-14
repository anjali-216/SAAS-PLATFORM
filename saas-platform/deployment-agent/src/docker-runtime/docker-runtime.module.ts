import { Module } from '@nestjs/common';
import { DockerRuntimeService } from './docker-runtime.service';

@Module({
  providers: [DockerRuntimeService],
  exports: [DockerRuntimeService],
})
export class DockerRuntimeModule {}
