import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { HealthModule } from './health/health.module';
import { LoggerMiddleware } from './middleware/logger.middleware';
import configuration from './config/configuration';

function makeProxy(target: string, pathPrefix: string) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: { [`^/api/${pathPrefix}`]: `/${pathPrefix}` },
    on: {
      error: (_err: any, _req: any, res: any) => {
        if (!res.headersSent) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, message: 'Service temporarily unavailable' }));
        }
      },
    },
  });
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 300 }]),
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  constructor(private configService: ConfigService) {}

  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');

    const userUrl = this.configService.get<string>('services.user');
    const marketUrl = this.configService.get<string>('services.marketplace');
    const orderUrl = this.configService.get<string>('services.order');

    consumer
      .apply(makeProxy(userUrl, 'auth'))
      .forRoutes({ path: 'api/auth*', method: RequestMethod.ALL });

    consumer
      .apply(makeProxy(userUrl, 'users'))
      .forRoutes({ path: 'api/users*', method: RequestMethod.ALL });

    consumer
      .apply(makeProxy(marketUrl, 'products'))
      .forRoutes({ path: 'api/products*', method: RequestMethod.ALL });

    consumer
      .apply(makeProxy(marketUrl, 'categories'))
      .forRoutes({ path: 'api/categories*', method: RequestMethod.ALL });

    consumer
      .apply(makeProxy(orderUrl, 'cart'))
      .forRoutes({ path: 'api/cart*', method: RequestMethod.ALL });

    consumer
      .apply(makeProxy(orderUrl, 'orders'))
      .forRoutes({ path: 'api/orders*', method: RequestMethod.ALL });
  }
}
