import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Request, Response } from 'express';

export type Role = 'patient' | 'doctor' | 'admin';
export interface Session {
  id: string;
  role: Role;
}

const HOUR = 3600;
const cookieFor = (role: Role) =>
  role === 'patient'
    ? { name: 'patient_session', seconds: 7 * 24 * HOUR }
    : { name: 'staff_session', seconds: 12 * HOUR };

const options: CookieOptions = {
  httpOnly: true,
  // Lax keeps other sites from sending the cookie with a POST (CSRF).
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

/**
 * Logins live in httpOnly cookies, so page scripts cannot read the token.
 * Patients and staff have separate cookies and can be logged in side by side.
 */
@Injectable()
export class SessionService {
  constructor(private readonly jwt: JwtService) {}

  async start(res: Response, session: Session) {
    const { name, seconds } = cookieFor(session.role);
    const token = await this.jwt.signAsync(
      { role: session.role },
      { subject: session.id, expiresIn: seconds },
    );
    res.cookie(name, token, { ...options, maxAge: seconds * 1000 });
  }

  end(res: Response, role: Role) {
    res.clearCookie(cookieFor(role).name, options);
  }

  async read(req: Request, roles: Role[]): Promise<Session | null> {
    const cookies = req.cookies as Record<string, unknown>;
    for (const name of new Set(roles.map((role) => cookieFor(role).name))) {
      const token = cookies[name];
      if (typeof token !== 'string') continue;
      try {
        const claims = await this.jwt.verifyAsync<{ sub: string; role: Role }>(
          token,
        );
        if (roles.includes(claims.role)) {
          return { id: claims.sub, role: claims.role };
        }
      } catch {
        // Expired or tampered with: same as not logged in.
      }
    }
    return null;
  }
}
