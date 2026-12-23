import type { AppConfig } from '../config/env.js';
import Stripe from 'stripe';
import { StripeGateway, toMinorUnits } from './stripe.gateway.js';

const secret = 'whsec_test';
const gateway = (values: Record<string, string>) =>
  new StripeGateway({
    get: (key: string) => values[key] ?? '',
  } as unknown as AppConfig);
const ready = gateway({
  STRIPE_SECRET_KEY: 'sk_test_x',
  STRIPE_WEBHOOK_SECRET: secret,
});

const signed = (type: string) => {
  const payload = JSON.stringify({
    id: 'evt_1',
    object: 'event',
    type,
    data: { object: { id: 'cs_1' } },
  });
  const signature = new Stripe('sk_test_x').webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  return { body: Buffer.from(payload), signature };
};

describe('StripeGateway', () => {
  it('sends cents, except for currencies without them', () => {
    expect(toMinorUnits(50, 'usd')).toBe(5000);
    expect(toMinorUnits(50, 'bdt')).toBe(5000);
    expect(toMinorUnits(50, 'jpy')).toBe(50);
  });

  it('reads a correctly signed webhook', () => {
    const { body, signature } = signed('checkout.session.completed');
    expect(ready.readWebhook(body, signature)).toBe('cs_1');
  });

  it('ignores other events', () => {
    const { body, signature } = signed('customer.created');
    expect(ready.readWebhook(body, signature)).toBeNull();
  });

  it('rejects a changed webhook', () => {
    const { body, signature } = signed('checkout.session.completed');
    const changed = Buffer.from(body.toString().replace('cs_1', 'cs_2'));
    expect(() => ready.readWebhook(changed, signature)).toThrow(
      'Invalid webhook signature',
    );
  });

  it('says so when Stripe is not set up', async () => {
    await expect(gateway({}).find('cs_1')).rejects.toThrow('not set up');
  });
});
