import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { Auth, CurrentId } from '../auth/auth.guard.js';
import { PageQuery } from '../common/page.js';
import { DayOffDto, UpdateDoctorProfileDto } from './doctors.dto.js';
import { DoctorsService } from './doctors.service.js';

/** Everything here is limited to the logged-in doctor's own records. */
@Auth('doctor')
@Controller('doctor')
export class DoctorPanelController {
  constructor(
    private readonly doctors: DoctorsService,
    private readonly appointments: AppointmentsService,
  ) {}

  @Get('dashboard')
  dashboard(@CurrentId() doctorId: string) {
    return this.appointments.dashboard({ doctorId });
  }

  @Get('appointments')
  list(@CurrentId() doctorId: string, @Query() { page }: PageQuery) {
    return this.appointments.page({ doctorId }, page);
  }

  @HttpCode(200)
  @Post('appointments/:id/complete')
  complete(
    @CurrentId() doctorId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.complete({ id, doctorId });
  }

  @HttpCode(200)
  @Post('appointments/:id/cancel')
  cancel(
    @CurrentId() doctorId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.cancel({ id, doctorId });
  }

  @Get('profile')
  profile(@CurrentId() id: string) {
    return this.doctors.profile(id);
  }

  @Patch('profile')
  update(@CurrentId() id: string, @Body() dto: UpdateDoctorProfileDto) {
    return this.doctors.updateProfile(id, dto);
  }

  @Post('days-off')
  addDayOff(@CurrentId() id: string, @Body() { date }: DayOffDto) {
    return this.doctors.addDayOff(id, date);
  }

  @Delete('days-off/:date')
  removeDayOff(@CurrentId() id: string, @Param() { date }: DayOffDto) {
    return this.doctors.removeDayOff(id, date);
  }
}
