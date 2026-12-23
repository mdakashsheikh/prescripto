import 'dotenv/config';

Object.assign(process.env, {
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  JWT_SECRET: 'test-secret-test-secret-test-secret',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'admin-password',
  CLINIC_TIMEZONE: 'Asia/Dhaka',
  CURRENCY: 'usd',
});
