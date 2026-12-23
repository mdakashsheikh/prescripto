import { ConfigService } from '@nestjs/config';

export interface Env {
  PORT: number;
  DATABASE_URL: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
  WEB_URL: string;
  TRUST_PROXY: boolean;
  SMTP_URL: string;
  MAIL_FROM: string;
  CLINIC_TIMEZONE: string;
  CURRENCY: string;
  CLOUDINARY_NAME: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_SECRET_KEY: string;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
}

export type AppConfig = ConfigService<Env, true>;

/** Fails at startup, naming every problem, instead of on the first request. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];
  const text = (key: keyof Env, fallback = '') =>
    typeof raw[key] === 'string' && raw[key] !== '' ? raw[key] : fallback;
  const required = (key: keyof Env, minLength = 1) => {
    const value = text(key);
    if (value.length < minLength) {
      errors.push(
        minLength > 1
          ? `${key} must be at least ${minLength} characters`
          : `${key} is required`,
      );
    }
    return value;
  };

  const env: Env = {
    PORT: Number(text('PORT', '4000')),
    DATABASE_URL: required('DATABASE_URL'),
    ADMIN_EMAIL: required('ADMIN_EMAIL').toLowerCase(),
    ADMIN_PASSWORD: required('ADMIN_PASSWORD', 8),
    WEB_URL: text('WEB_URL', 'http://localhost:3000').replace(/\/$/, ''),
    TRUST_PROXY: text('TRUST_PROXY') === 'true',
    SMTP_URL: text('SMTP_URL'),
    MAIL_FROM: text('MAIL_FROM', 'Prescripto <no-reply@localhost>'),
    CLINIC_TIMEZONE: text('CLINIC_TIMEZONE', 'Asia/Dhaka'),
    CURRENCY: text('CURRENCY', 'usd').toLowerCase(),
    CLOUDINARY_NAME: text('CLOUDINARY_NAME'),
    CLOUDINARY_API_KEY: text('CLOUDINARY_API_KEY'),
    CLOUDINARY_SECRET_KEY: text('CLOUDINARY_SECRET_KEY'),
    STRIPE_SECRET_KEY: text('STRIPE_SECRET_KEY'),
    STRIPE_WEBHOOK_SECRET: text('STRIPE_WEBHOOK_SECRET'),
  };

  try {
    new Intl.DateTimeFormat('en', { timeZone: env.CLINIC_TIMEZONE });
  } catch {
    errors.push(`CLINIC_TIMEZONE is not a known time zone`);
  }
  if (errors.length) throw new Error(`Invalid .env: ${errors.join('; ')}`);
  return env;
}
