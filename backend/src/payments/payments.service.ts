import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { toLocal } from '../common/clinic-time.js';
import type { AppConfig } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaymentGateway } from './payment-gateway.js';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly currency: string;
  private readonly timeZone: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGateway,
    @Inject(ConfigService) config: AppConfig,
  ) {
    this.currency = config.get('CURRENCY', { infer: true });
    this.timeZone = config.get('CLINIC_TIMEZONE', { infer: true });
  }

  /** Returns the hosted payment page for a booked, unpaid appointment. */
  async checkout(appointmentId: string, patientId: string) {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, patientId },
      include: { doctor: true, patient: true, payments: true },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.status !== 'BOOKED') {
      throw new ConflictException('This appointment can no longer be paid for');
    }
    const alreadyPaid = new ConflictException(
      'This appointment is already paid for',
    );
    if (appointment.payments.some((p) => p.status === 'PAID')) {
      throw alreadyPaid;
    }

    // Send a patient who comes back to the page they already have open.
    for (const pending of appointment.payments) {
      if (pending.status !== 'PENDING') continue;
      const checkout = await this.gateway.find(pending.sessionId);
      if (checkout.state === 'open' && checkout.url) {
        return { url: checkout.url };
      }
      await this.sync(pending.sessionId);
      if (checkout.state === 'paid') throw alreadyPaid;
    }

    const { date, time } = toLocal(appointment.startsAt, this.timeZone);
    const checkout = await this.gateway.open({
      appointmentId,
      description: `Appointment with ${appointment.doctor.name}, ${date} ${time}`,
      email: appointment.patient.email,
      amount: appointment.amount,
      currency: this.currency,
      // Two clicks at once share a key, so they get the same page.
      idempotencyKey: `checkout-${appointmentId}-${appointment.payments.length}`,
    });
    await this.prisma.payment.upsert({
      where: { sessionId: checkout.sessionId },
      update: {},
      create: {
        appointmentId,
        sessionId: checkout.sessionId,
        amount: appointment.amount,
        currency: this.currency,
      },
    });
    return { url: checkout.url };
  }

  /** Called when the patient returns from the payment page. */
  async verify(sessionId: string, patientId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { sessionId, appointment: { patientId } },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return { status: await this.sync(sessionId) };
  }

  async webhook(body: Buffer, signature: string) {
    const sessionId = this.gateway.readWebhook(body, signature);
    if (sessionId) await this.sync(sessionId);
  }

  /**
   * Copies the gateway's state onto our record. The webhook and the patient's
   * return can both call this, in any order and more than once.
   */
  private async sync(sessionId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { sessionId },
    });
    // Not ours, e.g. another app on the same Stripe account.
    if (!payment) return null;
    if (payment.status !== 'PENDING') return payment.status;

    const { state, paymentRef } = await this.gateway.find(sessionId);
    if (state === 'open') return payment.status;
    if (state === 'expired') {
      await this.prisma.payment.updateMany({
        where: { id: payment.id, status: 'PENDING' },
        data: { status: 'EXPIRED' },
      });
      return 'EXPIRED' as const;
    }

    const keep = await this.prisma.$transaction(async (tx) => {
      // Lock the appointment so a cancellation or a second payment can't slip in.
      const [appointment] = await tx.$queryRaw<{ status: string }[]>`
        SELECT status::text FROM "Appointment"
        WHERE id = ${payment.appointmentId}::uuid FOR UPDATE`;
      const paidTwice = await tx.payment.count({
        where: {
          appointmentId: payment.appointmentId,
          status: 'PAID',
          id: { not: payment.id },
        },
      });
      await tx.payment.updateMany({
        where: { id: payment.id, status: 'PENDING' },
        data: { status: 'PAID', paymentRef },
      });
      return appointment.status !== 'CANCELLED' && !paidTwice;
    });
    if (!keep) await this.refund(payment.id);

    const { status } = await this.prisma.payment.findUniqueOrThrow({
      where: { id: payment.id },
    });
    return status;
  }

  /**
   * After an appointment is cancelled or completed: closes payment pages that
   * are still open and, when cancelled, gives the money back.
   */
  async settle(appointmentId: string, { refund }: { refund: boolean }) {
    const payments = await this.prisma.payment.findMany({
      where: { appointmentId, status: { in: ['PENDING', 'PAID'] } },
    });
    for (const payment of payments) {
      if (payment.status === 'PAID') {
        if (refund) await this.refund(payment.id);
        continue;
      }
      try {
        await this.gateway.expire(payment.sessionId);
      } catch (error) {
        // Already paid or expired; sync below finds out which.
        this.logger.warn(`Could not expire ${payment.id}: ${String(error)}`);
      }
      try {
        await this.sync(payment.sessionId);
      } catch (error) {
        // The webhook will bring this one up to date.
        this.logger.error(`Could not sync ${payment.id}: ${String(error)}`);
      }
    }
  }

  /** The admin's "try again" for refunds that failed. */
  async retryRefund(appointmentId: string) {
    const failed = await this.prisma.payment.findMany({
      where: { appointmentId, status: 'REFUND_FAILED' },
    });
    if (!failed.length) throw new ConflictException('Nothing to refund');
    for (const { id } of failed) {
      await this.prisma.payment.updateMany({
        where: { id, status: 'REFUND_FAILED' },
        data: { status: 'PAID' },
      });
      await this.refund(id);
    }
    const left = await this.prisma.payment.count({
      where: { appointmentId, status: 'REFUND_FAILED' },
    });
    if (left) throw new ConflictException('The refund failed again');
    return { message: 'Payment refunded' };
  }

  /**
   * Picks up what a crash or a missed webhook left behind: refunds that never
   * finished, refunds that never started, and payments we did not hear about.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async recover(before = new Date(Date.now() - 10 * 60_000)) {
    const stuck = await this.prisma.payment.findMany({
      where: {
        updatedAt: { lt: before },
        OR: [
          { status: { in: ['REFUNDING', 'PENDING'] } },
          { status: 'PAID', appointment: { status: 'CANCELLED' } },
        ],
      },
      orderBy: { updatedAt: 'asc' },
      take: 50,
    });
    for (const { id, status, sessionId, updatedAt } of stuck) {
      try {
        if (status === 'PENDING') await this.sync(sessionId);
        if (status === 'PAID') await this.refund(id);
        // Claiming by updatedAt leaves it to one server when there are several
        const { count } = await this.prisma.payment.updateMany({
          where: { id, status, updatedAt },
          data: { updatedAt: new Date() },
        });
        if (count && status === 'REFUNDING') await this.finishRefund(id);
      } catch (error) {
        this.logger.error(`Could not recover ${id}: ${String(error)}`);
      }
    }
  }

  private async refund(id: string) {
    // Whoever moves it out of PAID does the refund, so it happens once.
    const { count } = await this.prisma.payment.updateMany({
      where: { id, status: 'PAID' },
      data: { status: 'REFUNDING', refundTries: { increment: 1 } },
    });
    if (count) await this.finishRefund(id);
  }

  private async finishRefund(id: string) {
    const payment = await this.prisma.payment.findUniqueOrThrow({
      where: { id },
    });
    let status: 'REFUNDED' | 'REFUND_FAILED' = 'REFUNDED';
    try {
      if (!payment.paymentRef) throw new Error('payment reference missing');
      // The same try repeats its key, so the gateway refunds at most once
      const key = `refund-${id}-${payment.refundTries}`;
      await this.gateway.refund(payment.paymentRef, key);
    } catch (error) {
      // Shown to the admin, who can try again.
      this.logger.error(`Refund of ${id} failed: ${String(error)}`);
      status = 'REFUND_FAILED';
    }
    await this.prisma.payment.update({ where: { id }, data: { status } });
  }
}
