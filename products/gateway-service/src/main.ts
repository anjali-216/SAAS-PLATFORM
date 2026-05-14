import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { AppModule } from './app.module';

function proxy(target: string, pathPrefix: string) {
  // Express strips the mount prefix before the middleware sees the path,
  // so we receive "/" + rest and need to prepend "/<prefix>".
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: (path: string) => `/${pathPrefix}${path}`,
    on: {
      error: (_err: any, _req: any, res: any) => {
        if (!res.headersSent) {
          (res as any).statusCode = 502;
          (res as any).setHeader('Content-Type', 'application/json');
          (res as any).end(JSON.stringify({ success: false, message: 'Service temporarily unavailable' }));
        }
      },
    },
  });
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  app.use(helmet({ contentSecurityPolicy: false }));
  app.enableCors({
    origin: true,           // mirrors the requesting origin — required when credentials: true
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  const userUrl   = process.env.USER_SERVICE_URL          || 'http://user-service:3001';
  const marketUrl = process.env.MARKETPLACE_SERVICE_URL   || 'http://marketplace-service:3002';
  const orderUrl  = process.env.ORDER_SERVICE_URL         || 'http://order-service:3003';

  // Register proxies directly on the Express adapter — avoids MiddlewareConsumer
  // incompatibility with http-proxy-middleware v3
  const http = app.getHttpAdapter().getInstance();
  http.use('/api/auth',       proxy(userUrl,   'auth'));
  http.use('/api/users',      proxy(userUrl,   'users'));
  http.use('/api/products',   proxy(marketUrl, 'products'));
  http.use('/api/categories', proxy(marketUrl, 'categories'));
  http.use('/api/cart',       proxy(orderUrl,  'cart'));
  http.use('/api/orders',     proxy(orderUrl,  'orders'));

  const config = new DocumentBuilder()
    .setTitle('API Gateway')
    .setDescription(
      'Central API Gateway. Routes:\n' +
      '- /api/auth/* → user-service\n' +
      '- /api/users/* → user-service\n' +
      '- /api/products/* → marketplace-service\n' +
      '- /api/categories/* → marketplace-service\n' +
      '- /api/cart/* → order-service\n' +
      '- /api/orders/* → order-service',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Gateway running on port ${port}`);
  console.log(`  user-service:        ${process.env.USER_SERVICE_URL}`);
  console.log(`  marketplace-service: ${process.env.MARKETPLACE_SERVICE_URL}`);
  console.log(`  order-service:       ${process.env.ORDER_SERVICE_URL}`);

  process.on('SIGTERM', async () => { await app.close(); process.exit(0); });
  process.on('SIGINT', async () => { await app.close(); process.exit(0); });
}
bootstrap();
