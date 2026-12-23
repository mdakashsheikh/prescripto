import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { SlotDay } from '../src/common/clinic-time.js';
import { configureApp } from '../src/configure-app.js';
import {
  type Checkout,
  type CheckoutRequest,
  PaymentGateway,
} from '../src/payments/payment-gateway.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ImageStore } from '../src/uploads/image-store.js';

class FakeGateway extends PaymentGateway {
  sessions = new Map<string, Checkout>();
  keys = new Map<string, string>();
  refunds: string[] = [];
  refundFails = false;

  open({ idempotencyKey }: CheckoutRequest) {
    const id = this.keys.get(idempotencyKey) ?? `cs_${this.sessions.size + 1}`;
    this.keys.set(idempotencyKey, id);
    const session: Checkout = this.sessions.get(id) ?? {
      sessionId: id,
      state: 'open',
      url: `https://pay.test/${id}`,
      paymentRef: null,
    };
    this.sessions.set(id, session);
    return Promise.resolve({ ...session });
  }
  find(id: string) {
    return Promise.resolve({ ...this.sessions.get(id)! });
  }
  expire(id: string) {
    const session = this.sessions.get(id)!;
    if (session.state !== 'open') return Promise.reject(new Error('not open'));
    Object.assign(session, { state: 'expired', url: null });
    return Promise.resolve();
  }
  refund(ref: string) {
    if (this.refundFails) return Promise.reject(new Error('declined'));
    this.refunds.push(ref);
    return Promise.resolve();
  }
  readWebhook(body: Buffer) {
    return (JSON.parse(body.toString()) as { id: string }).id;
  }
  pay(id: string) {
    Object.assign(this.sessions.get(id)!, {
      state: 'paid',
      url: null,
      paymentRef: `pi_${id}`,
    });
  }
}

describe('API (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let gateway: FakeGateway;

  const agent = () => request.agent(app.getHttpServer());
  type Agent = ReturnType<typeof agent>;

  const patient = async (email = 'pat@example.com') => {
    const client = agent();
    await client
      .post('/api/auth/register')
      .send({ name: 'Pat', email, password: 'password1' })
      .expect(201);
    return client;
  };
  const admin = async () => {
    const client = agent();
    await client
      .post('/api/staff/login')
      .send({
        role: 'admin',
        email: 'admin@example.com',
        password: 'admin-password',
      })
      .expect(200);
    return client;
  };
  const addDoctor = async (email = 'doc@example.com') => {
    const res = await (
      await admin()
    )
      .post('/api/admin/doctors')
      .field({
        name: 'Dr. Doc',
        email,
        password: 'password1',
        speciality: 'Neurologist',
        degree: 'MBBS',
        experience: '4 Years',
        about: 'About',
        fees: '50',
        addressLine1: 'Dhaka',
      })
      .attach('image', Buffer.from('picture'), 'doc.png')
      .expect(201);
    return (res.body as { id: string }).id;
  };
  const doctor = async (email = 'doc@example.com') => {
    const client = agent();
    await client
      .post('/api/staff/login')
      .send({ role: 'doctor', email, password: 'password1' })
      .expect(200);
    return client;
  };
  // Tomorrow, so the time of day the tests run at doesn't matter.
  const slot = async (doctorId: string, index = 0) => {
    const res = await agent().get(`/api/doctors/${doctorId}/slots`).expect(200);
    return (res.body as SlotDay[])[1].slots[index];
  };
  const book = async (client: Agent, doctorId: string, index = 0) => {
    const { startsAt } = await slot(doctorId, index);
    const res = await client
      .post('/api/appointments')
      .send({ doctorId, startsAt })
      .expect(201);
    return (res.body as { id: string }).id;
  };
  const checkout = async (client: Agent, id: string) => {
    const res = await client
      .post(`/api/appointments/${id}/checkout`)
      .expect(200);
    return (res.body as { url: string }).url.split('/').at(-1)!;
  };
  const webhook = (id: string) =>
    agent()
      .post('/api/payments/webhook')
      .set('stripe-signature', 'x')
      .send({ id })
      .expect(200);
  const onlyAppointment = async (client: Agent) => {
    const res = await client.get('/api/appointments').expect(200);
    return (res.body as { status: string; payment: string }[])[0];
  };

  beforeAll(async () => {
    gateway = new FakeGateway();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PaymentGateway)
      .useValue(gateway)
      .overrideProvider(ImageStore)
      .useValue({ save: () => Promise.resolve('https://img.test/a.png') })
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      rawBody: true,
    });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    gateway.sessions.clear();
    gateway.keys.clear();
    gateway.refunds = [];
    gateway.refundFails = false;
    await prisma.payment.deleteMany();
    await prisma.appointment.deleteMany();
    await prisma.patient.deleteMany();
    await prisma.doctor.deleteMany();
  });

  afterAll(() => app.close());

  describe('accounts', () => {
    it('registers, logs out and logs back in', async () => {
      const client = await patient('Pat@Example.com');
      const profile = await client.get('/api/profile').expect(200);
      expect(profile.body).toMatchObject({ email: 'pat@example.com' });
      expect(profile.body).not.toHaveProperty('passwordHash');

      await client.post('/api/auth/logout').expect(200);
      await client.get('/api/profile').expect(401);

      const login = (password: string) =>
        client
          .post('/api/auth/login')
          .send({ email: 'pat@example.com', password });
      await login('wrong-password').expect(401);
      await login('password1').expect(200);
      await client.get('/api/profile').expect(200);
    });

    it('refuses a second account with the same email', async () => {
      await patient();
      await agent()
        .post('/api/auth/register')
        .send({ name: 'X', email: 'PAT@example.com', password: 'password2' })
        .expect(409);
    });

    it('updates and clears profile fields', async () => {
      const client = await patient();
      const saved = await client
        .patch('/api/profile')
        .field({ name: 'New', phone: '+8801711223344', gender: 'MALE' })
        .field({ dob: '2000-01-04', addressLine1: 'A' })
        .expect(200);
      expect(saved.body).toMatchObject({
        name: 'New',
        gender: 'MALE',
        dob: '2000-01-04',
      });
      const cleared = await client
        .patch('/api/profile')
        .field({ name: 'New', phone: '', gender: '', dob: '' })
        .expect(200);
      expect(cleared.body).toMatchObject({
        phone: null,
        gender: null,
        dob: null,
      });
    });

    it('keeps each role to its own area', async () => {
      await addDoctor();
      const [pat, doc, boss] = [await patient(), await doctor(), await admin()];
      await agent().get('/api/admin/dashboard').expect(401);
      await pat.get('/api/admin/dashboard').expect(401);
      await pat.get('/api/doctor/dashboard').expect(401);
      await doc.get('/api/admin/dashboard').expect(401);
      await boss.get('/api/doctor/dashboard').expect(401);
      await boss.get('/api/appointments').expect(401);
      await boss.get('/api/admin/dashboard').expect(200);
      await doc.get('/api/doctor/dashboard').expect(200);
    });
  });

  describe('doctors', () => {
    it('lists doctors without private fields', async () => {
      const id = await addDoctor();
      const list = await agent()
        .get('/api/doctors?speciality=Neurologist')
        .expect(200);
      expect(list.body).toEqual([
        expect.objectContaining({ id, fees: 50, currency: 'usd' }),
      ]);
      expect(JSON.stringify(list.body)).not.toMatch(/email|password/i);
      const none = await agent().get('/api/doctors?speciality=Dermatologist');
      expect(none.body).toEqual([]);
    });

    it('cannot be booked while unavailable', async () => {
      const id = await addDoctor();
      const { startsAt } = await slot(id);
      await (
        await admin()
      )
        .patch(`/api/admin/doctors/${id}/availability`)
        .send({ available: false })
        .expect(200);
      const slots = await agent().get(`/api/doctors/${id}/slots`);
      expect(slots.body).toEqual([]);
      await (
        await patient()
      )
        .post('/api/appointments')
        .send({ doctorId: id, startsAt })
        .expect(409);
    });
  });

  describe('booking', () => {
    it('gives a slot to only one of several simultaneous patients', async () => {
      const doctorId = await addDoctor();
      const { startsAt } = await slot(doctorId);
      const clients = await Promise.all(
        [1, 2, 3, 4].map((n) => patient(`p${n}@example.com`)),
      );
      const results = await Promise.all(
        clients.map((c) =>
          c.post('/api/appointments').send({ doctorId, startsAt }),
        ),
      );
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 409, 409, 409,
      ]);
      expect((await slot(doctorId)).available).toBe(false);
    });

    it('refuses times that are not slots', async () => {
      const doctorId = await addDoctor();
      const client = await patient();
      for (const startsAt of [
        '2020-01-01T04:00:00Z',
        '2099-01-01T04:00:00Z',
        new Date(Date.parse((await slot(doctorId)).startsAt) + 60_000),
      ]) {
        await client
          .post('/api/appointments')
          .send({ doctorId, startsAt })
          .expect(400);
      }
    });

    it('frees the slot when cancelled', async () => {
      const doctorId = await addDoctor();
      const client = await patient();
      const id = await book(client, doctorId);
      await client.post(`/api/appointments/${id}/cancel`).expect(200);
      await client.post(`/api/appointments/${id}/cancel`).expect(409);
      await book(client, doctorId);
    });

    it("hides other people's appointments", async () => {
      const doctorId = await addDoctor();
      await addDoctor('other@example.com');
      const id = await book(await patient(), doctorId);
      const stranger = await patient('stranger@example.com');
      await stranger.post(`/api/appointments/${id}/cancel`).expect(404);
      await stranger.post(`/api/appointments/${id}/checkout`).expect(404);
      const otherDoctor = await doctor('other@example.com');
      await otherDoctor
        .post(`/api/doctor/appointments/${id}/complete`)
        .expect(404);
      const own = await (await doctor()).get('/api/doctor/appointments');
      expect(own.body).toMatchObject({ total: 1, items: [{ id }] });
    });
  });

  describe('payment', () => {
    it('is recorded once by the webhook and the return page', async () => {
      const client = await patient();
      const id = await book(client, await addDoctor());
      const session = await checkout(client, id);
      expect(await checkout(client, id)).toBe(session);

      const verify = () =>
        client.post('/api/payments/verify').send({ sessionId: session });
      expect((await verify().expect(200)).body).toEqual({ status: 'PENDING' });
      gateway.pay(session);
      await Promise.all([webhook(session), webhook(session), verify()]);

      expect((await verify()).body).toEqual({ status: 'PAID' });
      expect(await onlyAppointment(client)).toMatchObject({ payment: 'PAID' });
      expect(gateway.refunds).toEqual([]);
      await client.post(`/api/appointments/${id}/checkout`).expect(409);
      const stats = await (await admin()).get('/api/admin/dashboard');
      expect(stats.body).toMatchObject({ earnings: 50, appointments: 1 });
    });

    it('is refunded once when a paid appointment is cancelled', async () => {
      const client = await patient();
      const id = await book(client, await addDoctor());
      const session = await checkout(client, id);
      gateway.pay(session);
      await webhook(session);
      await client.post(`/api/appointments/${id}/cancel`).expect(200);
      await webhook(session);
      expect(gateway.refunds).toEqual([`pi_${session}`]);
      expect(await onlyAppointment(client)).toMatchObject({
        status: 'CANCELLED',
        payment: 'REFUNDED',
      });
      const stats = await (await admin()).get('/api/admin/dashboard');
      expect(stats.body).toMatchObject({ earnings: 0 });
    });

    it('is refunded when it lands during cancellation', async () => {
      const client = await patient();
      const id = await book(client, await addDoctor());
      const session = await checkout(client, id);
      gateway.pay(session); // paid, but no webhook yet
      await client.post(`/api/appointments/${id}/cancel`).expect(200);
      expect(gateway.refunds).toEqual([`pi_${session}`]);
    });

    it('shows the admin a refund that failed', async () => {
      const client = await patient();
      const id = await book(client, await addDoctor());
      const session = await checkout(client, id);
      gateway.pay(session);
      await webhook(session);
      gateway.refundFails = true;
      const boss = await admin();
      await boss.post(`/api/admin/appointments/${id}/cancel`).expect(200);
      const list = await boss.get('/api/admin/appointments').expect(200);
      expect(list.body).toMatchObject({
        items: [{ status: 'CANCELLED', payment: 'REFUND_FAILED' }],
      });
    });

    it('page is closed once the doctor completes the visit', async () => {
      const client = await patient();
      const id = await book(client, await addDoctor());
      const session = await checkout(client, id);
      const doc = await doctor();
      await doc.post(`/api/doctor/appointments/${id}/complete`).expect(200);
      expect(gateway.sessions.get(session)?.state).toBe('expired');
      const stats = await doc.get('/api/doctor/dashboard').expect(200);
      expect(stats.body).toMatchObject({ earnings: 50, patients: 1 });
    });
  });
});
