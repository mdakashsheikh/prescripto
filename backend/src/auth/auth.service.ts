import { timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import type { AppConfig } from '../config/env.js';
import { isUniqueViolation, PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import type {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  StaffLoginDto,
} from './auth.dto.js';
import { hashToken, newToken } from './token.js';
import type { Session } from './session.service.js';

export const hashPassword = (password: string) => bcrypt.hash(password, 10);

const sameText = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(hashToken(a)), Buffer.from(hashToken(b)));

const HOUR = 3_600_000;

@Injectable()
export class AuthService {
  // Compared against when the email is unknown, so timing doesn't reveal that.
  private readonly noPassword = hashPassword('no such account');

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @Inject(ConfigService) private readonly config: AppConfig,
  ) {}

  async register({ name, email, password }: RegisterDto): Promise<Session> {
    try {
      const { id } = await this.prisma.patient.create({
        data: { name, email, passwordHash: await hashPassword(password) },
        select: { id: true },
      });
      await this.sendVerification(id);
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
      where: { email: dto.email, archivedAt: null },
      select: { id: true, passwordHash: true },
    });
    return { id: await this.check(account, dto.password), role: 'doctor' };
  }

  async sendVerification(patientId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: patientId },
    });
    if (!patient || patient.verifiedAt) return;
    const link = await this.link('verify-email', 24 * HOUR, {
      purpose: 'VERIFY_EMAIL',
      patientId,
    });
    this.mail.send(
      patient.email,
      'Confirm your email',
      `Hello ${patient.name},\n\nOpen this link to confirm your email. It works for 24 hours.\n\n${link}`,
    );
  }

  async verifyEmail(token: string) {
    const { patientId } = await this.useToken(token, 'VERIFY_EMAIL');
    if (!patientId) throw new BadRequestException('This link is not valid');
    await this.prisma.patient.update({
      where: { id: patientId },
      data: { verifiedAt: new Date() },
    });
  }

  /** Says nothing about whether the account exists. */
  async forgotPassword({ email, account }: ForgotPasswordDto) {
    const found =
      account === 'patient'
        ? await this.prisma.patient.findUnique({ where: { email } })
        : await this.prisma.doctor.findUnique({
            where: { email, archivedAt: null },
          });
    if (!found) return;
    const link = await this.link('reset-password', HOUR, {
      purpose: 'RESET_PASSWORD',
      ...(account === 'patient'
        ? { patientId: found.id }
        : { doctorId: found.id }),
    });
    this.mail.send(
      found.email,
      'Reset your password',
      `Hello ${found.name},\n\nOpen this link to choose a new password. It works for one hour.\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
    );
  }

  /** Also logs the account out everywhere. */
  async resetPassword({ token, password }: ResetPasswordDto) {
    const passwordHash = await hashPassword(password);
    const { patientId, doctorId } = await this.useToken(
      token,
      'RESET_PASSWORD',
    );
    if (patientId) {
      await this.prisma.patient.update({
        where: { id: patientId },
        // The link reached them, so the address is theirs
        data: {
          passwordHash,
          verifiedAt: new Date(),
          sessions: { deleteMany: {} },
          emailTokens: { deleteMany: {} },
        },
      });
      return { account: 'patient' as const };
    }
    if (!doctorId) throw new BadRequestException('This link is not valid');
    await this.prisma.doctor.update({
      where: { id: doctorId },
      data: {
        passwordHash,
        sessions: { deleteMany: {} },
        emailTokens: { deleteMany: {} },
      },
    });
    return { account: 'doctor' as const };
  }

  private async link(
    page: string,
    lifetime: number,
    data: {
      purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD';
      patientId?: string;
      doctorId?: string;
    },
  ) {
    const token = newToken();
    await this.prisma.emailToken.create({
      data: {
        ...data,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + lifetime),
      },
    });
    return `${this.config.get('WEB_URL', { infer: true })}/${page}?token=${token}`;
  }

  /** Deletes the token, so a link works once even when opened twice at once. */
  private async useToken(
    token: string,
    purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD',
  ) {
    const where = {
      tokenHash: hashToken(token),
      purpose,
      expiresAt: { gt: new Date() },
    };
    const used = await this.prisma.emailToken.findFirst({ where });
    const { count } = await this.prisma.emailToken.deleteMany({ where });
    if (!used || !count) {
      throw new BadRequestException(
        'This link has expired or was already used',
      );
    }
    return used;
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
