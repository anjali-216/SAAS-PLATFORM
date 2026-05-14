import { Controller, Get, SetMetadata } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @SetMetadata('isPublic', true)
  check() {
    return { status: 'ok', service: 'marketplace-service', timestamp: new Date().toISOString() };
  }
}
