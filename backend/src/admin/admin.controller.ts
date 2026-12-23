import {
  BadRequestException,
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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { Auth } from '../auth/auth.guard.js';
import { PageQuery } from '../common/page.js';
import {
  AvailabilityDto,
  CreateDoctorDto,
  UpdateDoctorDto,
} from '../doctors/doctors.dto.js';
import { DoctorsService } from '../doctors/doctors.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { MAX_IMAGE_BYTES } from '../uploads/image-store.js';

@Auth('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly doctors: DoctorsService,
    private readonly appointments: AppointmentsService,
    private readonly payments: PaymentsService,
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

  @HttpCode(200)
  @Post('appointments/:id/refund')
  refund(@Param('id', ParseUUIDPipe) id: string) {
    return this.payments.retryRefund(id);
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

  @Get('doctors/:id')
  doctor(@Param('id', ParseUUIDPipe) id: string) {
    return this.doctors.getForAdmin(id);
  }

  @Patch('doctors/:id')
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  editDoctor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDoctorDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.doctors.edit(id, dto, file?.buffer);
  }

  @Delete('doctors/:id')
  removeDoctor(@Param('id', ParseUUIDPipe) id: string) {
    return this.doctors.remove(id);
  }

  @Patch('doctors/:id/availability')
  availability(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { available }: AvailabilityDto,
  ) {
    return this.doctors.update(id, { available });
  }
}
