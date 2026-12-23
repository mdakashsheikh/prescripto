import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { DoctorsModule } from '../doctors/doctors.module.js';
import { AdminController } from './admin.controller.js';

@Module({
  imports: [DoctorsModule, AppointmentsModule],
  controllers: [AdminController],
})
export class AdminModule {}
