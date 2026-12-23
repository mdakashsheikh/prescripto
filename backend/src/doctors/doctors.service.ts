import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hashPassword } from '../auth/auth.service.js';
import { buildSlots, toLocal } from '../common/clinic-time.js';
import type { AppConfig } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { isUniqueViolation, PrismaService } from '../prisma/prisma.service.js';
import { ImageStore } from '../uploads/image-store.js';
import type {
  CreateDoctorDto,
  UpdateDoctorDto,
  UpdateDoctorProfileDto,
} from './doctors.dto.js';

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
      where: { speciality, archivedAt: null },
      select: publicFields,
      orderBy: [{ available: 'desc' }, { createdAt: 'asc' }],
    });
    return doctors.map((doctor) => ({ ...doctor, currency: this.currency }));
  }

  async get(id: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id, archivedAt: null },
      select: publicFields,
    });
    if (!doctor) throw new NotFoundException('Doctor not found');
    return { ...doctor, currency: this.currency };
  }

  async slots(id: string) {
    const now = new Date();
    const doctor = await this.prisma.doctor.findUnique({
      where: { id, archivedAt: null },
      select: {
        available: true,
        opensAt: true,
        closesAt: true,
        workDays: true,
        daysOff: true,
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
      doctor,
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

  /** Includes the email, for the admin only. */
  async getForAdmin(id: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id, archivedAt: null },
      select: { ...publicFields, email: true },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');
    return { ...doctor, currency: this.currency };
  }

  async edit(
    id: string,
    { password, ...data }: UpdateDoctorDto,
    picture?: Buffer,
  ) {
    await this.get(id);
    const image = picture && (await this.images.save(picture));
    const passwordHash = password && (await hashPassword(password));
    try {
      await this.prisma.doctor.update({
        where: { id },
        data: {
          ...data,
          image,
          // A new password logs the doctor out everywhere
          ...(passwordHash && { passwordHash, sessions: { deleteMany: {} } }),
        },
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException('A doctor with this email already exists');
    }
    return this.getForAdmin(id);
  }

  /** Hides the doctor and ends their logins; past appointments stay. */
  async remove(id: string) {
    await this.prisma.$transaction(async (tx) => {
      // First stop new bookings, then look for existing ones
      const { count } = await tx.doctor.updateMany({
        where: { id, archivedAt: null },
        data: { archivedAt: new Date(), available: false },
      });
      if (!count) throw new NotFoundException('Doctor not found');
      const booked = await tx.appointment.count({
        where: { doctorId: id, status: 'BOOKED' },
      });
      if (booked) {
        throw new ConflictException(
          `This doctor still has ${booked} open appointment(s). Cancel or complete them first.`,
        );
      }
      const { email } = await tx.doctor.findUniqueOrThrow({ where: { id } });
      await tx.doctor.update({
        where: { id },
        // Frees the address in case the doctor is added again
        data: {
          email: `${email} (removed ${id})`,
          sessions: { deleteMany: {} },
        },
      });
    });
    return { message: 'Doctor removed' };
  }

  async profile(id: string) {
    const [doctor, schedule] = await Promise.all([
      this.get(id),
      this.prisma.doctor.findUniqueOrThrow({
        where: { id },
        select: {
          opensAt: true,
          closesAt: true,
          workDays: true,
          daysOff: {
            where: { date: { gte: new Date(this.today()) } },
            orderBy: { date: 'asc' },
          },
        },
      }),
    ]);
    return {
      ...doctor,
      ...schedule,
      daysOff: schedule.daysOff.map((d) => d.date.toISOString().slice(0, 10)),
    };
  }

  async updateProfile(id: string, dto: UpdateDoctorProfileDto) {
    if (dto.closesAt <= dto.opensAt) {
      throw new BadRequestException('Closing time must be after opening time');
    }
    await this.update(id, dto);
    return this.profile(id);
  }

  async addDayOff(doctorId: string, date: string) {
    if (date < this.today()) {
      throw new BadRequestException('That day has already passed');
    }
    const day = { doctorId, date: new Date(date) };
    await this.prisma.dayOff.upsert({
      where: { doctorId_date: day },
      update: {},
      create: day,
    });
    return this.profile(doctorId);
  }

  async removeDayOff(doctorId: string, date: string) {
    await this.prisma.dayOff.deleteMany({
      where: { doctorId, date: new Date(date) },
    });
    return this.profile(doctorId);
  }

  private today() {
    return toLocal(new Date(), this.timeZone).date;
  }

  async update(id: string, data: Prisma.DoctorUpdateManyMutationInput) {
    const { count } = await this.prisma.doctor.updateMany({
      where: { id, archivedAt: null },
      data,
    });
    if (!count) throw new NotFoundException('Doctor not found');
    return this.get(id);
  }
}
