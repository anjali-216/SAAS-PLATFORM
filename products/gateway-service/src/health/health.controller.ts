import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'gateway-service',
      timestamp: new Date().toISOString(),
      upstreams: {
        userService: process.env.USER_SERVICE_URL,
        marketplaceService: process.env.MARKETPLACE_SERVICE_URL,
        orderService: process.env.ORDER_SERVICE_URL,
      },
    };
  }
}
