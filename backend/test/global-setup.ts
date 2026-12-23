import 'dotenv/config';
import { execFileSync } from 'node:child_process';

export function setup() {
  const url = process.env.TEST_DATABASE_URL;
  // The tests empty the tables, so never run them on the real database.
  if (!url || url === process.env.DATABASE_URL) {
    throw new Error('Set TEST_DATABASE_URL to a separate database');
  }
  process.env.DATABASE_URL = url;
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'pipe',
  });
}
