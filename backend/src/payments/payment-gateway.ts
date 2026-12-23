export interface CheckoutRequest {
  appointmentId: string;
  description: string;
  email: string;
  /** Whole currency units */
  amount: number;
  currency: string;
  /** The same key never opens a second checkout */
  idempotencyKey: string;
}

export interface Checkout {
  sessionId: string;
  state: 'open' | 'paid' | 'expired';
  /** Hosted payment page; only while open */
  url: string | null;
  /** Needed to refund; only once paid */
  paymentRef: string | null;
}

/**
 * The payment provider. To move to another one (SSLCommerz, bKash, ...),
 * write a class that extends this and swap it in payments.module.ts.
 */
export abstract class PaymentGateway {
  abstract open(request: CheckoutRequest): Promise<Checkout>;
  abstract find(sessionId: string): Promise<Checkout>;
  abstract expire(sessionId: string): Promise<void>;
  abstract refund(paymentRef: string, idempotencyKey: string): Promise<void>;
  /** Checks the signature; returns the session it is about, if relevant. */
  abstract readWebhook(body: Buffer, signature: string): string | null;
}
