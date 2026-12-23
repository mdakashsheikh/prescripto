import { createHash, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import type { AppConfig } from '../config/env.js';
import { isUniqueViolation, PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto, RegisterDto, StaffLoginDto } from './auth.dto.js';
import type { Session } from './session.service.js';

export const hashPassword = (password: string) => bcrypt.hash(password, 10);

const sameText = (a: string, b: string) => {
  const digest = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
};

@Injectable()
export class AuthService {
  // Compared against when the email is unknown, so timing doesn't reveal that.
  private readonly noPassword = hashPassword('no such account');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: AppConfig,
  ) {}

  async register({ name, email, password }: RegisterDto): Promise<Session> {
    try {
      const { id } = await this.prisma.patient.create({
        data: { name, email, passwordHash: await hashPassword(password) },
        select: { id: true },
      });
      return { id, role: 'patient' };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async loginPatient({ email, password }: LoginDto): Promise<Session> {
    const account = await this.prisma.patient.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
    return { id: await this.check(account, password), role: 'patient' };
  }

  async loginStaff(dto: StaffLoginDto): Promise<Session> {
    if (dto.role === 'admin') {
      const emailOk = sameText(
        dto.email,
        this.config.get('ADMIN_EMAIL', { infer: true }),
      );
      const passwordOk = sameText(
        dto.password,
        this.config.get('ADMIN_PASSWORD', { infer: true }),
      );
      if (!emailOk || !passwordOk) {
        throw new UnauthorizedException('Invalid email or password');
      }
      return { id: 'admin', role: 'admin' };
    }

    const account = await this.prisma.doctor.findUnique({
      where: { email: dto.email },
      select: { id: true, passwordHash: true },
    });
    return { id: await this.check(account, dto.password), role: 'doctor' };
  }

  private async check(
    account: { id: string; passwordHash: string } | null,
    password: string,
  ) {
    const hash = account?.passwordHash ?? (await this.noPassword);
    const matches = await bcrypt.compare(password, hash);
    if (!account || !matches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return account.id;
  }
}
