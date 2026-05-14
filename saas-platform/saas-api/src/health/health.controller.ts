import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';

interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Service health status' })
  check(): HealthResponse {
    return {
      status: 'ok',
      service: 'saas-api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }
}
