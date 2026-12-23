import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { CookieOptions, Request, Response } from 'express';
import type { Role as DbRole } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashToken, newToken } from './token.js';

export type Role = 'patient' | 'doctor' | 'admin';
export interface Session {
  id: string;
  role: Role;
}

const HOUR = 3_600_000;
const cookieFor = (role: Role) =>
  role === 'patient'
    ? { name: 'patient_session', lifetime: 7 * 24 * HOUR }
    : { name: 'staff_session', lifetime: 12 * HOUR };

const options: CookieOptions = {
  httpOnly: true,
  // Lax keeps other sites from sending the cookie with a POST (CSRF).
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

/**
 * Logins live in the database, so logging out or changing the password ends
 * them at once. Patients and staff have separate cookies and can be logged in
 * side by side.
 */
@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  async start(res: Response, { id, role }: Session) {
    const { name, lifetime } = cookieFor(role);
    const token = newToken();
    await this.prisma.session.create({
      data: {
        tokenHash: hashToken(token),
        role: role.toUpperCase() as DbRole,
        patientId: role === 'patient' ? id : null,
        doctorId: role === 'doctor' ? id : null,
        expiresAt: new Date(Date.now() + lifetime),
      },
    });
    res.cookie(name, token, { ...options, maxAge: lifetime });
  }

  async end(req: Request, res: Response, role: Role) {
    const { name } = cookieFor(role);
    const token = (req.cookies as Record<string, unknown>)[name];
    if (typeof token === 'string') {
      await this.prisma.session.deleteMany({
        where: { tokenHash: hashToken(token) },
      });
    }
    res.clearCookie(name, options);
  }

  async read(req: Request, roles: Role[]): Promise<Session | null> {
    const cookies = req.cookies as Record<string, unknown>;
    for (const name of new Set(roles.map((role) => cookieFor(role).name))) {
      const token = cookies[name];
      if (typeof token !== 'string') continue;
      const session = await this.prisma.session.findUnique({
        where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      });
      const role = session?.role.toLowerCase() as Role | undefined;
      if (session && role && roles.includes(role)) {
        return { id: session.patientId ?? session.doctorId ?? 'admin', role };
      }
    }
    return null;
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async removeExpired() {
    const where = { expiresAt: { lt: new Date() } };
    await this.prisma.session.deleteMany({ where });
    await this.prisma.emailToken.deleteMany({ where });
  }
}
