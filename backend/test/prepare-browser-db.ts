import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { Client } from 'pg';

// Empties the test database and adds the demo doctors with a known password.
const url = process.env.TEST_DATABASE_URL;
if (!url || url === process.env.DATABASE_URL) {
  throw new Error('Set TEST_DATABASE_URL to a separate database');
}
const env = { ...process.env, DATABASE_URL: url };
const prisma = (...args: string[]) =>
  execFileSync('npx', ['prisma', ...args], { env, stdio: 'inherit' });

prisma('migrate', 'deploy');
const client = new Client({ connectionString: url });
await client.connect();
await client.query('TRUNCATE "Patient", "Doctor", "Session" CASCADE');
await client.end();
prisma('db', 'seed');
