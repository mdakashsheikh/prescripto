import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { SlotDay } from '../src/common/clinic-time.js';
import { configureApp } from '../src/configure-app.js';
import { MailService } from '../src/mail/mail.service.js';
import {
  type Checkout,
  type CheckoutRequest,
  PaymentGateway,
} from '../src/payments/payment-gateway.js';
import { PaymentsService } from '../src/payments/payments.service.js';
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
  const mails: { to: string; subject: string; text: string }[] = [];
  const tokenIn = (subject: string) =>
    mails.findLast((m) => m.subject === subject)!.text.match(/token=(\S+)/)![1];
  /** Visits can only be completed once they have started. */
  const startNow = (id: string) =>
    prisma.appointment.update({
      where: { id },
      data: { startsAt: new Date(Date.now() - 60_000) },
    });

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
      .overrideProvider(MailService)
      .useValue({
        send: (to: string, subject: string, text: string) =>
          mails.push({ to, subject, text }),
      })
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
    mails.length = 0;
    process.env.RATE_LIMIT = 'off';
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

  describe('account security', () => {
    it('ends the session on logout, even for a copied cookie', async () => {
      const res = await agent()
        .post('/api/auth/register')
        .send({ name: 'P', email: 'p@example.com', password: 'password1' });
      const cookie = res.headers['set-cookie'][0].split(';')[0];
      const get = () => agent().get('/api/profile').set('Cookie', cookie);
      await get().expect(200);
      await agent().post('/api/auth/logout').set('Cookie', cookie).expect(200);
      await get().expect(401);
    });

    it('limits guesses on one account, whatever address they claim', async () => {
      process.env.RATE_LIMIT = 'on';
      const codes: number[] = [];
      for (let i = 0; i < 12; i++) {
        const res = await agent()
          .post('/api/auth/login')
          .set('X-Forwarded-For', `203.0.113.${i}`)
          .send({ email: 'victim@example.com', password: 'guess' });
        codes.push(res.status);
      }
      expect(codes).toEqual([...Array<number>(10).fill(401), 429, 429]);
      await agent()
        .post('/api/auth/login')
        .send({ email: 'someone-else@example.com', password: 'guess' })
        .expect(401);
    });

    it('resets a password once and logs out everywhere', async () => {
      const client = await patient();
      const forgot = (email: string) =>
        agent()
          .post('/api/auth/forgot-password')
          .send({ email, account: 'patient' })
          .expect(200);
      const known = await forgot('pat@example.com');
      const unknown = await forgot('nobody@example.com');
      expect(unknown.body).toEqual(known.body);
      expect(mails.filter((m) => m.subject.startsWith('Reset'))).toHaveLength(
        1,
      );

      const body = {
        token: tokenIn('Reset your password'),
        password: 'new-password',
      };
      const reset = () => agent().post('/api/auth/reset-password').send(body);
      const tries = await Promise.all([reset(), reset()]);
      expect(tries.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        200, 400,
      ]);
      await client.get('/api/profile').expect(401);
      const login = (password: string) =>
        agent()
          .post('/api/auth/login')
          .send({ email: 'pat@example.com', password });
      await login('password1').expect(401);
      await login('new-password').expect(200);
    });

    it('confirms an email, and not with a password link', async () => {
      const client = await patient();
      const verify = (token: string) =>
        agent().post('/api/auth/verify-email').send({ token });
      await agent()
        .post('/api/auth/forgot-password')
        .send({ email: 'pat@example.com', account: 'patient' });
      await verify(tokenIn('Reset your password')).expect(400);
      await verify(tokenIn('Confirm your email')).expect(200);
      const profile = await client.get('/api/profile');
      expect(profile.body).toMatchObject({ verified: true });
    });

    it('refuses broken input instead of failing', async () => {
      await agent()
        .post('/api/auth/register')
        .send({ name: 'a\0b', email: 'n@example.com', password: 'password1' })
        .expect(400);
      const client = await patient();
      await client
        .patch('/api/profile')
        .field({ name: 'P', dob: '2999-01-01' })
        .expect(400);
      const doctorId = await addDoctor();
      const { startsAt } = await slot(doctorId);
      await prisma.patient.deleteMany();
      await client
        .post('/api/appointments')
        .send({ doctorId, startsAt })
        .expect(401);
    });
  });

  describe('managing doctors', () => {
    it('edits a doctor and resets their password', async () => {
      const id = await addDoctor();
      const [doc, boss] = [await doctor(), await admin()];
      const edit = (fields: Record<string, string>) =>
        boss.patch(`/api/admin/doctors/${id}`).field({
          name: 'Dr. New',
          email: 'doc@example.com',
          speciality: 'Neurologist',
          degree: 'MBBS',
          experience: '5 Years',
          about: 'About',
          fees: '70',
          addressLine1: 'Dhaka',
          ...fields,
        });
      const saved = await edit({ password: '' }).expect(200);
      expect(saved.body).toMatchObject({ name: 'Dr. New', fees: 70 });
      await doc.get('/api/doctor/profile').expect(200);
      await edit({ password: 'password2' }).expect(200);
      await doc.get('/api/doctor/profile').expect(401);
    });

    it('removes a doctor once nothing is booked', async () => {
      const id = await addDoctor();
      const [doc, boss] = [await doctor(), await admin()];
      const client = await patient();
      const booking = await book(client, id);
      const remove = () => boss.delete(`/api/admin/doctors/${id}`);
      await remove().expect(409);
      await boss.post(`/api/admin/appointments/${booking}/cancel`).expect(200);
      await remove().expect(200);
      await agent().get(`/api/doctors/${id}`).expect(404);
      await doc.get('/api/doctor/profile').expect(401);
      expect((await client.get('/api/appointments')).body).toHaveLength(1);
      await addDoctor(); // the same email can be used again
    });

    it('follows the hours and days off the doctor sets', async () => {
      const id = await addDoctor();
      const doc = await doctor();
      const hours = (opensAt: number, closesAt: number) =>
        doc.patch('/api/doctor/profile').send({
          available: true,
          fees: 50,
          about: 'A',
          addressLine1: 'D',
          addressLine2: '',
          opensAt,
          closesAt,
          workDays: [0, 1, 2, 3, 4, 5, 6],
        });
      await hours(600, 600).expect(400);
      await hours(545, 600).expect(400);
      await hours(540, 600).expect(200);
      const days = async () =>
        (await agent().get(`/api/doctors/${id}/slots`)).body as SlotDay[];
      const tomorrow = (await days())[1];
      expect(tomorrow.slots.map((s) => s.time)).toEqual(['09:00', '09:30']);

      await doc
        .post('/api/doctor/days-off')
        .send({ date: tomorrow.date })
        .expect(201);
      expect((await days())[1].slots).toEqual([]);
      await (
        await patient()
      )
        .post('/api/appointments')
        .send({ doctorId: id, startsAt: tomorrow.slots[0].startsAt })
        .expect(400);
      await doc.delete(`/api/doctor/days-off/${tomorrow.date}`).expect(200);
      expect((await days())[1].slots).toHaveLength(2);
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
    it('allows five upcoming appointments, even when booked at once', async () => {
      const doctorId = await addDoctor();
      const client = await patient();
      const slots = await Promise.all(
        [0, 1, 2, 3, 4, 5, 6].map((i) => slot(doctorId, i)),
      );
      const results = await Promise.all(
        slots.map(({ startsAt }) =>
          client.post('/api/appointments').send({ doctorId, startsAt }),
        ),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(5);
      expect(results.filter((r) => r.status === 409)).toHaveLength(2);
    });

    it('emails both sides when booked and cancelled', async () => {
      const client = await patient();
      const id = await book(client, await addDoctor());
      await client.post(`/api/appointments/${id}/cancel`).expect(200);
      const about = mails.filter((m) => m.subject.startsWith('Appointment'));
      expect(about.map((m) => [m.to, m.subject.split(':')[0]])).toEqual([
        ['pat@example.com', 'Appointment booked'],
        ['doc@example.com', 'Appointment booked'],
        ['pat@example.com', 'Appointment cancelled'],
        ['doc@example.com', 'Appointment cancelled'],
      ]);
    });

    it('stores the real instant', async () => {
      const doctorId = await addDoctor();
      const { startsAt } = await slot(doctorId);
      await book(await patient(), doctorId);
      const [row] = await prisma.$queryRaw<{ at: string }[]>`
        SELECT to_char("startsAt" AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS at FROM "Appointment"`;
      expect(row.at).toBe(startsAt);
    });

    it('cannot be completed before it starts', async () => {
      const id = await book(await patient(), await addDoctor());
      const doc = await doctor();
      const complete = () =>
        doc.post(`/api/doctor/appointments/${id}/complete`);
      await complete().expect(409);
      await startNow(id);
      await complete().expect(200);
    });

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
      const retry = () => boss.post(`/api/admin/appointments/${id}/refund`);
      await retry().expect(409);
      gateway.refundFails = false;
      await retry().expect(200);
      await retry().expect(409);
      expect(gateway.refunds).toEqual([`pi_${session}`]);
    });

    it('is recovered after a crash or a missed webhook', async () => {
      const client = await patient();
      const doctorId = await addDoctor();
      const [paid, stuck] = [
        await book(client, doctorId, 0),
        await book(client, doctorId, 1),
      ];
      const [missed, crashed] = [
        await checkout(client, paid),
        await checkout(client, stuck),
      ];
      gateway.pay(missed); // and its webhook never came
      gateway.pay(crashed);
      await prisma.appointment.update({
        where: { id: stuck },
        data: { status: 'CANCELLED', activeSlot: null },
      });
      await prisma.payment.update({
        where: { sessionId: crashed },
        data: { status: 'REFUNDING', paymentRef: `pi_${crashed}` },
      });
      const payments = app.get(PaymentsService);
      await payments.recover(); // too recent to touch
      expect(gateway.refunds).toEqual([]);
      const later = new Date(Date.now() + 1000);
      await Promise.all([payments.recover(later), payments.recover(later)]);
      const rows = await prisma.payment.findMany();
      const status = (s: string) => rows.find((r) => r.sessionId === s)?.status;
      expect(status(missed)).toBe('PAID');
      expect(status(crashed)).toBe('REFUNDED');
      expect(gateway.refunds).toEqual([`pi_${crashed}`]);
    });

    it('page is closed once the doctor completes the visit', async () => {
      const client = await patient();
      const id = await book(client, await addDoctor());
      const session = await checkout(client, id);
      const doc = await doctor();
      await startNow(id);
      await doc.post(`/api/doctor/appointments/${id}/complete`).expect(200);
      expect(gateway.sessions.get(session)?.state).toBe('expired');
      const stats = await doc.get('/api/doctor/dashboard').expect(200);
      expect(stats.body).toMatchObject({ earnings: 50, patients: 1 });
    });
  });
});
