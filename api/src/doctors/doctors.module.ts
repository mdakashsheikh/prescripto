import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module.js';
import { DoctorPanelController } from './doctor-panel.controller.js';
import { DoctorsController } from './doctors.controller.js';
import { DoctorsService } from './doctors.service.js';

@Module({
  imports: [AppointmentsModule],
  controllers: [DoctorsController, DoctorPanelController],
  providers: [DoctorsService],
  exports: [DoctorsService],
})
export class DoctorsModule {}
