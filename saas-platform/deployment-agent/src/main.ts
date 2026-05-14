import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: ['log', 'warn', 'error'] });

  const port = parseInt(process.env.PORT ?? '3200', 10);
  await app.listen(port);

  console.log(`Deployment agent running on port ${port}`);
  console.log(`saas-api: ${process.env.SAAS_API_URL ?? 'http://saas-api:3000'}`);

  process.on('SIGTERM', async () => { await app.close(); process.exit(0); });
  process.on('SIGINT',  async () => { await app.close(); process.exit(0); });
}

void bootstrap();
