import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import type { AppConfig } from './config/env.js';
import { configureApp } from './configure-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  rawBody: true, // the payment webhook's signature covers the exact bytes
});
configureApp(app);
await app.listen(
  app.get<AppConfig>(ConfigService).get('PORT', { infer: true }),
);
