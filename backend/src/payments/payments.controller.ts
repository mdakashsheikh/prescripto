import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { Auth, CurrentId } from '../auth/auth.guard.js';
import { PaymentsService } from './payments.service.js';

class VerifyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  sessionId: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Auth('patient')
  @HttpCode(200)
  @Post('verify')
  verify(@CurrentId() patientId: string, @Body() { sessionId }: VerifyDto) {
    return this.payments.verify(sessionId, patientId);
  }

  @SkipThrottle()
  @HttpCode(200)
  @Post('webhook')
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    if (!req.rawBody || !signature) {
      throw new BadRequestException('Invalid webhook');
    }
    await this.payments.webhook(req.rawBody, signature);
    return { received: true };
  }
}
