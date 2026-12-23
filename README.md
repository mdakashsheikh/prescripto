# Prescripto

Doctor appointment booking: a patient site, an admin panel and a doctor panel.

| Folder | What it is |
| --- | --- |
| `web/` | Next.js app with all three (`/`, `/admin`, `/doctor`) |
| `api/` | NestJS API with Prisma and PostgreSQL |
| `frontend/`, `admin/`, `backend/` | The previous Vite + Express + MongoDB version |

## Setup

Needs Node.js 22.12 or newer and PostgreSQL.

```sh
createdb prescripto_dev
createdb prescripto_test   # only for the e2e tests

cd api
cp .env.example .env       # fill it in, the comments say how
npm install
npm run db:deploy          # creates the tables
npm run db:seed            # optional: 15 demo doctors, prints their password
npm run start:dev          # http://localhost:4000

cd ../web                  # in a second terminal
npm install
npm run dev                # http://localhost:3000
```

Staff log in at `/staff/login`. The admin's email and password are
`ADMIN_EMAIL` and `ADMIN_PASSWORD` in `api/.env`.

If the API is not on `http://localhost:4000`, set `API_URL` in `web/.env.local`
before building. The browser only calls the Next.js site, which passes `/api/*`
on to NestJS.

## Pictures and payment

- **Pictures** (adding a doctor, profile pictures) need the `CLOUDINARY_*` keys.
- **Online payment** uses Stripe Checkout and needs `STRIPE_SECRET_KEY`. Also
  add a webhook to `https://<your site>/api/payments/webhook` for the
  `checkout.session.*` events and put its secret in `STRIPE_WEBHOOK_SECRET`.
  Locally: `stripe listen --forward-to localhost:4000/api/payments/webhook`.
- Cancelling a paid appointment refunds it. If a refund fails, the admin sees
  "Refund failed" and has to refund it from the Stripe dashboard.
- To use another gateway, implement `PaymentGateway`
  (`api/src/payments/payment-gateway.ts`) and swap it in `payments.module.ts`.

## Checks

```sh
cd api && npm run typecheck && npm run lint && npm test && npm run test:e2e
cd web && npm run lint && npm run build
```
