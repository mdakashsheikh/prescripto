import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import type { AppConfig } from '../config/env.js';
import {
  PaymentGateway,
  type Checkout,
  type CheckoutRequest,
} from './payment-gateway.js';

// Currencies whose smallest unit is the whole unit, so nothing is multiplied.
const ZERO_DECIMAL = new Set(
  'bif clp djf gnf jpy kmf krw mga pyg rwf ugx vnd vuv xaf xof xpf'.split(' '),
);

export const toMinorUnits = (amount: number, currency: string) =>
  ZERO_DECIMAL.has(currency) ? amount : amount * 100;

@Injectable()
export class StripeGateway extends PaymentGateway {
  private readonly client: Stripe | null;
  private readonly webhookSecret: string;
  private readonly webUrl: string;

  constructor(@Inject(ConfigService) config: AppConfig) {
    super();
    const key = config.get('STRIPE_SECRET_KEY', { infer: true });
    this.client = key ? new Stripe(key) : null;
    this.webhookSecret = config.get('STRIPE_WEBHOOK_SECRET', { infer: true });
    this.webUrl = config.get('WEB_URL', { infer: true });
  }

  private get stripe() {
    if (!this.client) {
      throw new ServiceUnavailableException('Online payment is not set up yet');
    }
    return this.client;
  }

  async open(request: CheckoutRequest) {
    const session = await this.stripe.checkout.sessions.create(
      {
        mode: 'payment',
        customer_email: request.email,
        client_reference_id: request.appointmentId,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: request.currency,
              unit_amount: toMinorUnits(request.amount, request.currency),
              product_data: { name: request.description },
            },
          },
        ],
        success_url: `${this.webUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${this.webUrl}/my-appointments`,
      },
      { idempotencyKey: request.idempotencyKey },
    );
    return this.toCheckout(session);
  }

  async find(sessionId: string) {
    return this.toCheckout(
      await this.stripe.checkout.sessions.retrieve(sessionId),
    );
  }

  async expire(sessionId: string) {
    await this.stripe.checkout.sessions.expire(sessionId);
  }

  async refund(paymentRef: string, idempotencyKey: string) {
    try {
      await this.stripe.refunds.create(
        { payment_intent: paymentRef },
        { idempotencyKey },
      );
    } catch (error) {
      // E.g. refunded from the Stripe dashboard, or an earlier try got through
      const done =
        error instanceof Stripe.errors.StripeError &&
        error.code === 'charge_already_refunded';
      if (!done) throw error;
    }
  }

  readWebhook(body: Buffer, signature: string) {
    if (!this.webhookSecret) {
      throw new ServiceUnavailableException('Stripe webhook is not set up yet');
    }
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        body,
        signature,
        this.webhookSecret,
      );
    } catch {
      throw new BadRequestException('Invalid webhook signature');
    }
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
      case 'checkout.session.expired':
        return event.data.object.id;
      default:
        return null;
    }
  }

  private toCheckout(session: Stripe.Checkout.Session): Checkout {
    const intent = session.payment_intent;
    return {
      sessionId: session.id,
      state:
        session.payment_status === 'paid'
          ? 'paid'
          : session.status === 'expired'
            ? 'expired'
            : 'open',
      url: session.url,
      paymentRef: typeof intent === 'string' ? intent : (intent?.id ?? null),
    };
  }
}
