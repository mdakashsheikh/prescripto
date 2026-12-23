# Prescripto

Doctor appointment booking: a patient site, an admin panel and a doctor panel.

| Folder | What it is |
| --- | --- |
| `frontend/` | Next.js app with all three (`/`, `/admin`, `/doctor`) |
| `backend/` | NestJS API with Prisma and PostgreSQL |

## Setup

Needs Node.js 22.12 or newer and PostgreSQL.

```sh
createdb prescripto_dev
createdb prescripto_test   # only for the e2e tests

cd backend
cp .env.example .env       # fill it in, the comments say how
npm install
npm run db:deploy          # creates the tables
npm run db:seed            # optional: 15 demo doctors, prints their password
npm run start:dev          # http://localhost:4000

cd ../frontend             # in a second terminal
npm install
npm run dev                # http://localhost:3000
```

Staff log in at `/staff/login`. The admin's email and password are
`ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`.

If the API is not on `http://localhost:4000`, set `API_URL` in `frontend/.env.local`
before building. The browser only calls the Next.js site, which passes `/api/*`
on to NestJS.

## Pictures, payment and email

- **Pictures** (adding a doctor, profile pictures) need the `CLOUDINARY_*` keys.
- **Online payment** uses Stripe Checkout and needs `STRIPE_SECRET_KEY`. Also
  add a webhook to `https://<your site>/api/payments/webhook` for the
  `checkout.session.*` events and put its secret in `STRIPE_WEBHOOK_SECRET`.
  Locally: `stripe listen --forward-to localhost:4000/api/payments/webhook`.
- Cancelling a paid appointment refunds it. If that fails, the admin sees
  "Refund failed" with a button to try again. Every five minutes the backend
  finishes refunds that were interrupted and looks up payments it missed.
- To use another gateway, implement `PaymentGateway`
  (`backend/src/payments/payment-gateway.ts`) and swap it in `payments.module.ts`.

- **Email** (confirming an address, password links, bookings) needs `SMTP_URL`
  and `MAIL_FROM`. Without them, emails are printed in the backend's terminal
  during development and not sent at all in production.

## Rules

- A patient can have five upcoming appointments (`MAX_UPCOMING`).
- A visit can be completed only once it has started.
- Doctors set their own hours, work days and days off in their profile.
- Logging out or changing a password ends the login on the server.
- Login and password links allow 10 tries per account in 15 minutes.

## Checks

```sh
cd backend && npm run typecheck && npm run lint && npm test && npm run test:e2e
cd frontend && npm run typecheck && npm run lint
TEST_DATABASE_URL=postgresql://USER@localhost:5432/prescripto_test npm run test:browser
```

The last one starts its own servers and opens Chrome. It and `test:e2e` both
empty `prescripto_test`, so run them one after the other. GitHub runs all of
this on every pull request.

## Deploy

On a server with Docker, whose domain already points to it:

```sh
cp .env.example .env                                  # domain, database password
cp backend/.env.example backend/.env.production       # admin login and keys
docker compose up -d --build
```

- The database is saved to `backups/` every day and kept for 14 days. Copy that
  folder to another machine too. To restore one:
  `docker compose exec -T database pg_restore -U prescripto -d prescripto --clean --if-exists < backups/FILE.dump`
- Without this setup, put a proxy in front that overwrites `X-Forwarded-For`,
  set `TRUST_PROXY=true`, and don't expose the backend's port.
