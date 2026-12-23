import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildSlots, toLocal } from '../common/clinic-time.js';
import { PAGE_SIZE, type Page } from '../common/page.js';
import type { AppConfig } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PaymentsService } from '../payments/payments.service.js';
import { isUniqueViolation, PrismaService } from '../prisma/prisma.service.js';

const details = {
  doctor: {
    select: {
      id: true,
      name: true,
      image: true,
      speciality: true,
      addressLine1: true,
      addressLine2: true,
    },
  },
  patient: { select: { name: true, image: true, dob: true } },
  payments: { select: { status: true }, orderBy: { createdAt: 'desc' } },
} satisfies Prisma.AppointmentInclude;

type Detailed = Prisma.AppointmentGetPayload<{ include: typeof details }>;

/** Which appointments the caller may touch. */
export interface Scope {
  id: string;
  patientId?: string;
  doctorId?: string;
}

@Injectable()
export class AppointmentsService {
  private readonly currency: string;
  private readonly timeZone: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    @Inject(ConfigService) config: AppConfig,
  ) {
    this.currency = config.get('CURRENCY', { infer: true });
    this.timeZone = config.get('CLINIC_TIMEZONE', { infer: true });
  }

  async book(patientId: string, doctorId: string, startsAt: Date) {
    const isSlot = buildSlots(new Date(), this.timeZone).some((day) =>
      day.slots.some((slot) => Date.parse(slot.startsAt) === +startsAt),
    );
    if (!isSlot) throw new BadRequestException('Please choose another time');

    const doctor = await this.prisma.doctor.findUnique({
      where: { id: doctorId },
      select: { available: true, fees: true },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');
    if (!doctor.available) {
      throw new ConflictException('This doctor is not available right now');
    }

    try {
      const { id } = await this.prisma.appointment.create({
        data: {
          patientId,
          doctorId,
          startsAt,
          activeSlot: startsAt,
          amount: doctor.fees,
        },
      });
      return { id };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const own = await this.prisma.appointment.count({
        where: { patientId, activeSlot: startsAt },
      });
      throw new ConflictException(
        own
          ? 'You already have an appointment at this time'
          : 'This time was just booked, please choose another',
      );
    }
  }

  async listForPatient(patientId: string) {
    const items = await this.prisma.appointment.findMany({
      where: { patientId },
      include: details,
      orderBy: { startsAt: 'desc' },
    });
    return items.map((item) => this.view(item));
  }

  async page(
    where: { doctorId?: string },
    page: number,
  ): Promise<Page<ReturnType<AppointmentsService['view']>>> {
    const [total, items] = await Promise.all([
      this.prisma.appointment.count({ where }),
      this.prisma.appointment.findMany({
        where,
        include: details,
        orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);
    return {
      items: items.map((item) => this.view(item)),
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      total,
    };
  }

  async cancel(scope: Scope) {
    await this.finish(scope, {
      status: 'CANCELLED',
      activeSlot: null,
    });
    await this.payments.settle(scope.id, { refund: true });
    return { message: 'Appointment cancelled' };
  }

  async complete(scope: Scope) {
    await this.finish(scope, { status: 'COMPLETED' });
    await this.payments.settle(scope.id, { refund: false });
    return { message: 'Appointment completed' };
  }

  /** Moves a BOOKED appointment on; only one caller can win. */
  private async finish(
    { id, patientId, doctorId }: Scope,
    data: Prisma.AppointmentUpdateManyMutationInput,
  ) {
    const mine = { id, patientId, doctorId };
    const { count } = await this.prisma.appointment.updateMany({
      where: {
        ...mine,
        status: 'BOOKED',
        // Patients can't cancel, and be refunded for, a visit that has started.
        ...(patientId && { startsAt: { gt: new Date() } }),
      },
      data,
    });
    if (count) return;
    if (await this.prisma.appointment.count({ where: mine })) {
      throw new ConflictException('This appointment can no longer be changed');
    }
    throw new NotFoundException('Appointment not found');
  }

  async dashboard(where: { doctorId?: string }) {
    const [appointments, patients, earnings, latest] = await Promise.all([
      this.prisma.appointment.count({ where }),
      this.prisma.patient.count({
        where: where.doctorId ? { appointments: { some: where } } : {},
      }),
      // Completed visits were paid online or in cash; booked ones count once paid.
      this.prisma.appointment.aggregate({
        _sum: { amount: true },
        where: {
          ...where,
          OR: [
            { status: 'COMPLETED' },
            { status: 'BOOKED', payments: { some: { status: 'PAID' } } },
          ],
        },
      }),
      this.prisma.appointment.findMany({
        where,
        include: details,
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);
    return {
      appointments,
      patients,
      earnings: earnings._sum.amount ?? 0,
      currency: this.currency,
      latest: latest.map((item) => this.view(item)),
    };
  }

  private view({ payments, patient, ...item }: Detailed) {
    const has = (status: string) => payments.some((p) => p.status === status);
    return {
      id: item.id,
      ...toLocal(item.startsAt, this.timeZone),
      status: item.status,
      amount: item.amount,
      currency: this.currency,
      payment: has('REFUND_FAILED')
        ? 'REFUND_FAILED'
        : has('PAID')
          ? 'PAID'
          : has('REFUNDING')
            ? 'REFUNDING'
            : has('REFUNDED')
              ? 'REFUNDED'
              : 'UNPAID',
      canCancel: item.status === 'BOOKED' && item.startsAt > new Date(),
      doctor: item.doctor,
      patient: {
        ...patient,
        dob: patient.dob?.toISOString().slice(0, 10) ?? null,
      },
    };
  }
}
