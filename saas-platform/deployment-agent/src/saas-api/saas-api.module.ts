import { Module } from '@nestjs/common';
import { SaasApiClient } from './saas-api.client';

@Module({
  providers: [SaasApiClient],
  exports: [SaasApiClient],
})
export class SaasApiModule {}
