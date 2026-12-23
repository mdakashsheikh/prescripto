import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { DoctorsModule } from '../doctors/doctors.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { AdminController } from './admin.controller.js';

@Module({
  imports: [DoctorsModule, AppointmentsModule, PaymentsModule],
  controllers: [AdminController],
})
export class AdminModule {}
