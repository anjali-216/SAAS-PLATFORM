import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PlansModule } from '../plans/plans.module';
import { InstancesController } from './instances.controller';
import { InstancesRepository } from './instances.repository';
import { InstancesService } from './instances.service';

@Module({
  imports: [DatabaseModule, PlansModule],
  controllers: [InstancesController],
  providers: [InstancesService, InstancesRepository],
})
export class InstancesModule {}
