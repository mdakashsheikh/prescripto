import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { AppConfig } from '../config/env.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(@Inject(ConfigService) config: AppConfig) {
    super({
      adapter: new PrismaPg({
        connectionString: config.get('DATABASE_URL', { infer: true }),
        // The adapter sends times as UTC digits without a zone, so in any
        // other session zone they would be stored hours off.
        options: '-c TimeZone=UTC',
      }),
    });
  }

  async onModuleInit() {
    const [{ zone }] = await this.$queryRaw<{ zone: string }[]>`
      SELECT current_setting('TimeZone') AS zone`;
    if (zone !== 'UTC') {
      throw new Error(`Database session must use UTC, not ${zone}`);
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';
