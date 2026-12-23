import 'dotenv/config';

Object.assign(process.env, {
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  RATE_LIMIT: 'off',
  SMTP_URL: '',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'admin-password',
  CLINIC_TIMEZONE: 'Asia/Dhaka',
  CURRENCY: 'usd',
});
