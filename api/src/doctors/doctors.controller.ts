import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { DoctorsQuery } from './doctors.dto.js';
import { DoctorsService } from './doctors.service.js';

// Not rate limited: the Next.js server fetches these for every visitor, so
// they all arrive from one address.
@SkipThrottle()
@Controller('doctors')
export class DoctorsController {
  constructor(private readonly doctors: DoctorsService) {}

  @Get()
  list(@Query() { speciality }: DoctorsQuery) {
    return this.doctors.list(speciality);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.doctors.get(id);
  }

  @Get(':id/slots')
  slots(@Param('id', ParseUUIDPipe) id: string) {
    return this.doctors.slots(id);
  }
}
