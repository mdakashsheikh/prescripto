import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';

// Adds the demo doctors. Running it again adds only the missing ones.
if (process.env.NODE_ENV === 'production') {
  throw new Error('The demo doctors are not meant for production');
}

const doctors = JSON.parse(
  readFileSync(new URL('./demo-doctors.json', import.meta.url), 'utf8'),
) as Omit<Prisma.DoctorCreateManyInput, 'passwordHash'>[];

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    options: '-c TimeZone=UTC',
  }),
});
const password = process.env.SEED_PASSWORD || randomBytes(6).toString('hex');
const passwordHash = await bcrypt.hash(password, 10);

const { count } = await prisma.doctor.createMany({
  data: doctors.map((doctor) => ({ ...doctor, passwordHash })),
  skipDuplicates: true,
});
console.log(
  count
    ? `Added ${count} doctors. Log in as doc1@example.com with password ${password}`
    : 'Demo doctors are already there',
);
await prisma.$disconnect();
