import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { IsISO8601, IsUUID } from 'class-validator';
import { Auth, CurrentId } from '../auth/auth.guard.js';
import { PaymentsService } from '../payments/payments.service.js';
import { AppointmentsService } from './appointments.service.js';

class BookDto {
  @IsUUID()
  doctorId: string;

  @IsISO8601({ strict: true })
  startsAt: string;
}

/** Everything here is limited to the logged-in patient's own records. */
@Auth('patient')
@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly payments: PaymentsService,
  ) {}

  @Get()
  list(@CurrentId() patientId: string) {
    return this.appointments.listForPatient(patientId);
  }

  @Post()
  book(@CurrentId() patientId: string, @Body() dto: BookDto) {
    return this.appointments.book(
      patientId,
      dto.doctorId,
      new Date(dto.startsAt),
    );
  }

  @HttpCode(200)
  @Post(':id/cancel')
  cancel(
    @CurrentId() patientId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.cancel({ id, patientId });
  }

  @HttpCode(200)
  @Post(':id/checkout')
  checkout(
    @CurrentId() patientId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payments.checkout(id, patientId);
  }
}
