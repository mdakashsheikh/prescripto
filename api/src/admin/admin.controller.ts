import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { Auth } from '../auth/auth.guard.js';
import { PageQuery } from '../common/page.js';
import { AvailabilityDto, CreateDoctorDto } from '../doctors/doctors.dto.js';
import { DoctorsService } from '../doctors/doctors.service.js';
import { MAX_IMAGE_BYTES } from '../uploads/image-store.js';

@Auth('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly doctors: DoctorsService,
    private readonly appointments: AppointmentsService,
  ) {}

  @Get('dashboard')
  async dashboard() {
    const [stats, doctors] = await Promise.all([
      this.appointments.dashboard({}),
      this.doctors.list(),
    ]);
    return { ...stats, doctors: doctors.length };
  }

  @Get('appointments')
  list(@Query() { page }: PageQuery) {
    return this.appointments.page({}, page);
  }

  @HttpCode(200)
  @Post('appointments/:id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.appointments.cancel({ id });
  }

  @Post('doctors')
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  addDoctor(
    @Body() dto: CreateDoctorDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Please choose a picture');
    return this.doctors.create(dto, file.buffer);
  }

  @Patch('doctors/:id/availability')
  availability(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { available }: AvailabilityDto,
  ) {
    return this.doctors.update(id, { available });
  }
}
