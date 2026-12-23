import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { LoginDto, RegisterDto, StaffLoginDto } from './auth.dto.js';
import { Auth, CurrentSession } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { SessionService, type Session } from './session.service.js';

const FewAttempts = () => Throttle({ default: { limit: 10, ttl: 60_000 } });

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @FewAttempts()
  @Post('auth/register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.start(res, await this.auth.register(dto));
    return { message: 'Account created' };
  }

  @FewAttempts()
  @HttpCode(200)
  @Post('auth/login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.start(res, await this.auth.loginPatient(dto));
    return { message: 'Logged in' };
  }

  @HttpCode(200)
  @Post('auth/logout')
  logout(@Res({ passthrough: true }) res: Response) {
    this.sessions.end(res, 'patient');
    return { message: 'Logged out' };
  }

  @FewAttempts()
  @HttpCode(200)
  @Post('staff/login')
  async staffLogin(
    @Body() dto: StaffLoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.auth.loginStaff(dto);
    await this.sessions.start(res, session);
    return { role: session.role };
  }

  @HttpCode(200)
  @Post('staff/logout')
  staffLogout(@Res({ passthrough: true }) res: Response) {
    this.sessions.end(res, 'admin');
    return { message: 'Logged out' };
  }

  @Auth('admin', 'doctor')
  @Get('staff/me')
  staffMe(@CurrentSession() session: Session) {
    return { role: session.role };
  }
}
