import {
  type ArgumentMetadata,
  BadRequestException,
  Injectable,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from './config/env.js';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

const hasNul = (value: unknown): boolean =>
  typeof value === 'string'
    ? value.includes('\0')
    : typeof value === 'object' &&
      value !== null &&
      !Buffer.isBuffer(value) &&
      Object.values(value).some(hasNul);

/** PostgreSQL can't store NUL characters; refuse them like other bad input. */
@Injectable()
class InputPipe extends ValidationPipe {
  async transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'custom' && hasNul(value)) {
      throw new BadRequestException('Text contains an invalid character');
    }
    return super.transform(value, metadata) as Promise<unknown>;
  }
}

/** Shared by main.ts and the e2e tests so both run the same app. */
export function configureApp(app: NestExpressApplication) {
  app.setGlobalPrefix('api');
  if (app.get<AppConfig>(ConfigService).get('TRUST_PROXY', { infer: true })) {
    app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal']);
  }
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalPipes(new InputPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
}
