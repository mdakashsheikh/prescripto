import { applyDecorators, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Throttle, type ThrottlerOptions } from '@nestjs/throttler';

const PER_ACCOUNT = 'limit-per-account';

/** The e2e tests make many requests at once. */
export const rateLimitOff = () => process.env.RATE_LIMIT === 'off';

/**
 * Counts attempts on one email from anywhere. Limits per address alone can be
 * dodged by changing address, and without a proxy in front all visitors
 * arrive from the address of the Next.js server.
 */
export const perAccountLimit: ThrottlerOptions = {
  name: 'account',
  limit: 10,
  ttl: 15 * 60_000,
  getTracker: (req: { body?: { email?: unknown } }) => {
    const email = req.body?.email;
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
  },
  skipIf: (context: ExecutionContext) => {
    const { body } = context
      .switchToHttp()
      .getRequest<{ body?: { email?: unknown } }>();
    return (
      rateLimitOff() ||
      !Reflect.getMetadata(PER_ACCOUNT, context.getHandler()) ||
      typeof body?.email !== 'string'
    );
  },
};

/** For login and the like: 10 per account in 15 minutes, 30 per address. */
export const FewAttempts = () =>
  applyDecorators(
    SetMetadata(PER_ACCOUNT, true),
    Throttle({ default: { limit: 30, ttl: 60_000 } }),
  );
