import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hashPassword } from '../auth/auth.service.js';
import { buildSlots } from '../common/clinic-time.js';
import type { AppConfig } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { isUniqueViolation, PrismaService } from '../prisma/prisma.service.js';
import { ImageStore } from '../uploads/image-store.js';
import type { CreateDoctorDto } from './doctors.dto.js';

/** What anyone may see: no email, no password hash. */
const publicFields = {
  id: true,
  name: true,
  image: true,
  speciality: true,
  degree: true,
  experience: true,
  about: true,
  available: true,
  fees: true,
  addressLine1: true,
  addressLine2: true,
} satisfies Prisma.DoctorSelect;

@Injectable()
export class DoctorsService {
  private readonly currency: string;
  private readonly timeZone: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImageStore,
    @Inject(ConfigService) config: AppConfig,
  ) {
    this.currency = config.get('CURRENCY', { infer: true });
    this.timeZone = config.get('CLINIC_TIMEZONE', { infer: true });
  }

  async list(speciality?: string) {
    const doctors = await this.prisma.doctor.findMany({
      where: { speciality },
      select: publicFields,
      orderBy: [{ available: 'desc' }, { createdAt: 'asc' }],
    });
    return doctors.map((doctor) => ({ ...doctor, currency: this.currency }));
  }

  async get(id: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id },
      select: publicFields,
    });
    if (!doctor) throw new NotFoundException('Doctor not found');
    return { ...doctor, currency: this.currency };
  }

  async slots(id: string) {
    const now = new Date();
    const doctor = await this.prisma.doctor.findUnique({
      where: { id },
      select: {
        available: true,
        appointments: {
          where: { activeSlot: { gt: now } },
          select: { startsAt: true },
        },
      },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');
    if (!doctor.available) return [];
    return buildSlots(
      now,
      this.timeZone,
      new Set(doctor.appointments.map((a) => a.startsAt.getTime())),
    );
  }

  async create({ password, ...data }: CreateDoctorDto, picture: Buffer) {
    // Checked first so a duplicate doesn't leave a stray uploaded picture.
    const duplicate = new ConflictException(
      'A doctor with this email already exists',
    );
    if (await this.prisma.doctor.count({ where: { email: data.email } })) {
      throw duplicate;
    }
    const image = await this.images.save(picture);
    try {
      return await this.prisma.doctor.create({
        data: { ...data, image, passwordHash: await hashPassword(password) },
        select: publicFields,
      });
    } catch (error) {
      throw isUniqueViolation(error) ? duplicate : error;
    }
  }

  async update(id: string, data: Prisma.DoctorUpdateManyMutationInput) {
    const { count } = await this.prisma.doctor.updateMany({
      where: { id },
      data,
    });
    if (!count) throw new NotFoundException('Doctor not found');
    return this.get(id);
  }
}
