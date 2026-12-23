import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  EmailTokenDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  StaffLoginDto,
} from './auth.dto.js';
import { FewAttempts } from './rate-limit.js';
import { Auth, CurrentId, CurrentSession } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { SessionService, type Session } from './session.service.js';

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
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.sessions.end(req, res, 'patient');
    return { message: 'Logged out' };
  }

  @FewAttempts()
  @HttpCode(200)
  @Post('auth/forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto);
    return { message: 'If that account exists, we have sent it a link' };
  }

  @FewAttempts()
  @HttpCode(200)
  @Post('auth/reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @HttpCode(200)
  @Post('auth/verify-email')
  async verifyEmail(@Body() { token }: EmailTokenDto) {
    await this.auth.verifyEmail(token);
    return { message: 'Your email is confirmed' };
  }

  @FewAttempts()
  @Auth('patient')
  @HttpCode(200)
  @Post('auth/resend-verification')
  async resend(@CurrentId() id: string) {
    await this.auth.sendVerification(id);
    return { message: 'We have sent you a new link' };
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
  async staffLogout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.end(req, res, 'admin');
    return { message: 'Logged out' };
  }

  @Auth('admin', 'doctor')
  @Get('staff/me')
  staffMe(@CurrentSession() session: Session) {
    return { role: session.role };
  }
}
