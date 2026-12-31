# GrandFeast Server

Express + MongoDB API for **GrandFeast**, a catering service management
platform. Customers browse fixed-price catering packages, send booking
requests, managers accept/reject and run events, and payment is made in
full online (Stripe) only after the event is Completed. Prices are fixed —
no negotiation, no advance or partial payments.

The Next.js client (`grandfeast-client`) handles Better Auth sign-in; this
server verifies Better Auth JWTs via JWKS and re-reads role/blocked state
from MongoDB on every request.

## Stack

- Node.js (ESM), Express 5
- MongoDB (official driver), database `grandFeast`
- Better Auth JWT verification with `jose` (JWKS)
- Stripe Checkout + webhook verification
- Gemini API for the GrandFeast Assistant (optional, key added via env)
- Deployed on Vercel as a serverless function (`vercel.json` → `index.js`)

## Project structure

```text
src/
  config/       env, cached Mongo client + collections + indexes, CORS, Stripe, AI
  middlewares/  auth (JWT + DB re-read), role guard, validation, errors
  utils/        ApiError/response envelope, pagination, status transitions
  modules/
    auth/       /api/me, manager request
    categories/ category CRUD (admin writes)
    packages/   packages + embedded menuItems, backend search/filter/sort/pagination
    bookings/   booking creation (server-side fixed total + snapshot), decisions, events
    manager/    manager business profile
    admin/      users/managers/packages/bookings moderation
    payments/   Stripe Checkout, webhook, verification, transaction lists
    reviews/    completed-event reviews + public testimonials
    analytics/  MongoDB aggregation pipelines for dashboards
    ai/         GrandFeast Assistant grounded in live packages
  app.js        Express app (Stripe webhook raw body before JSON parser)
  server.js     local listen; exported app is the Vercel handler
scripts/seed.js idempotent starter categories + sample packages
```

Collections: `user`, `services` (packages), `booking`, `payments`,
`categories`, `reviews`.

## Environment variables (names only)

Copy `.env.example` to `.env` locally and set the same names on Vercel.
Never commit real values.

| Name | Purpose |
| --- | --- |
| `PORT` | Local port (default 8000) |
| `NODE_ENV` | `development` / `production` |
| `MONGODB_URI` | MongoDB connection string |
| `DB_NAME` | Database name (default `grandFeast`) |
| `CLIENT_URL` | Client origin(s), comma-separated, for CORS + Stripe return URLs |
| `BETTER_AUTH_URL` | Client origin serving `/api/auth/jwks` (defaults to first `CLIENT_URL`) |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (after registering the webhook) |
| `STRIPE_CURRENCY` | Charge currency (default `bdt`) |
| `GEMINI_API_KEY` | GrandFeast Assistant key (assistant returns 503 until set) |
| `GEMINI_MODEL` | Optional model override (default `gemini-2.0-flash`) |
| `SEED_MANAGER_EMAIL` | Optional, only for `npm run seed` package ownership |

## Run locally

```bash
npm install
npm run dev     # node --watch index.js
npm start       # node index.js
npm run seed    # starter categories + sample packages (idempotent)
```

## API overview

All responses use `{ success, message, data, meta? }`. Protected routes
need `Authorization: Bearer <Better Auth JWT>`.

| Area | Endpoints |
| --- | --- |
| Health | `GET /`, `GET /api/health` |
| Me | `GET/PATCH /api/me`, `POST /api/me/manager-request` |
| Categories | `GET /api/categories`; admin `POST/PATCH/DELETE /api/categories/:id` |
| Packages | `GET /api/packages` (search, category, min/max price, sort, page/limit, featured), `GET /api/packages/:id`, `GET /api/packages/:id/reviews`; manager `GET /api/packages/mine`, `POST/PATCH/DELETE /api/packages/:id` |
| Bookings | `POST /api/bookings`, `GET /api/bookings/me`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id/cancel`, `POST /api/bookings/:id/report`; manager `GET /api/bookings/manager`, `PATCH /api/bookings/:id/decision`, `GET /api/events/manager`, `PATCH /api/events/:id/status` |
| Manager | `GET/PATCH /api/manager/profile` |
| Admin | `GET /api/admin/managers`, manager requests/authorize/activate, customers + role/block, packages + visibility, bookings + flagged issues, transactions |
| Payments | `POST /api/payments/checkout`, `POST /api/payments/webhook`, `GET /api/payments/verify/:sessionId`, customer/manager/admin transaction lists |
| Reviews | `POST /api/reviews`, `GET /api/reviews/testimonials`, `GET /api/reviews/me` |
| Analytics | `GET /api/analytics/admin`, `/manager`, `/customer` (aggregation pipelines) |
| AI | `GET /api/ai/status`, `POST /api/ai/chat` |

Booking rules enforced server-side: fixed total
(`pricePerGuest × guestCount`) computed from the stored package with a
package/menu/manager snapshot on the booking; event status moves forward
only (Confirmed → Preparation → In Progress → Completed); payment unlocks
only when Completed and unpaid, as one full Stripe payment verified by
webhook signature or Checkout Session retrieval.

## Production notes

- Register the Stripe webhook to `https://<server-domain>/api/payments/webhook`
  and set `STRIPE_WEBHOOK_SECRET` on Vercel.
- Set `CLIENT_URL` / `BETTER_AUTH_URL` to the deployed client origin.
- Promote the first admin by setting `role: "admin"` on their `user`
  document in MongoDB.
