import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Auth, CurrentId } from '../auth/auth.guard.js';
import { Trim } from '../common/transforms.js';
import { Gender } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ImageStore, MAX_IMAGE_BYTES } from '../uploads/image-store.js';

const EmptyToNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

class UpdateProfileDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @EmptyToNull()
  @IsOptional()
  @Matches(/^\+?[\d\s()-]{6,20}$/, { message: 'Please enter a valid phone' })
  phone?: string | null;

  @EmptyToNull()
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender | null;

  @EmptyToNull()
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  dob?: string | null;

  @Trim()
  @IsString()
  @MaxLength(200)
  addressLine1: string = '';

  @Trim()
  @IsString()
  @MaxLength(200)
  addressLine2: string = '';
}

const profileFields = {
  name: true,
  email: true,
  image: true,
  phone: true,
  gender: true,
  dob: true,
  addressLine1: true,
  addressLine2: true,
  verifiedAt: true,
} satisfies Prisma.PatientSelect;

@Auth('patient')
@Controller('profile')
export class PatientsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImageStore,
  ) {}

  @Get()
  async get(@CurrentId() id: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      select: profileFields,
    });
    if (!patient) throw new UnauthorizedException('Please log in again');
    const { verifiedAt, ...rest } = patient;
    return {
      ...rest,
      verified: verifiedAt !== null,
      dob: patient.dob?.toISOString().slice(0, 10) ?? null,
    };
  }

  @Patch()
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  async update(
    @CurrentId() id: string,
    @Body() { dob, ...dto }: UpdateProfileDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (dob && (new Date(dob) > new Date() || dob < '1900')) {
      throw new BadRequestException('Please enter a valid birthday');
    }
    const image = file && (await this.images.save(file.buffer));
    await this.prisma.patient.updateMany({
      where: { id },
      data: { ...dto, dob: dob ? new Date(dob) : dob, image },
    });
    return this.get(id);
  }
}
