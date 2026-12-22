# Architecture

One Node process serves the API and the built React website. PostgreSQL is the only source of truth. Google Sheets and Drive receive copies.

```
Browser ── /            React app (client/dist), page meta filled in by the server
        ── /api/*       Express ── PostgreSQL
                                ── STORAGE_DIR (uploaded files, never public)
                                ── Razorpay, Google Maps
        every 15 s      sync_jobs ── Google Sheets, Google Drive
```

## Folders

```
shared/src    Rules used by both sides: validation, price maths, distance, statuses, WhatsApp links, page titles
server/src
  routes/        public.ts (students), admin.ts (dashboard)
  services/      orders, payments, pricing, settings, outbox, sync, cleanup, seed
  integrations/  razorpay, maps, google
  db/            schema and connection          migrations/  SQL, applied at start
client/src
  home/ pages/   public pages                   scene/      the 3D city
  order/         order form, payment, tracking  admin/      dashboard
e2e/run.mjs   browser tests
scripts/      re-renders the still images in client/public/img from the 3D models
```

## Technology and why

| Part | Choice | Reason |
|---|---|---|
| Website | React 19, Vite, Tailwind 4, React Router | Fast build, code split per page |
| 3D and motion | Three.js with React Three Fiber, GSAP, Lenis | The 3D code loads only on the homepage, after the headline |
| API | Express 5, Zod | The same Zod schema validates in the browser and on the server |
| Database | PostgreSQL with Drizzle | Plain SQL migrations, typed queries. PGlite gives the same engine in development with nothing installed |

## Database

| Table | Holds |
|---|---|
| `students`, `orders` | One student per mobile number. Orders store the price breakdown they were placed with, so later price changes do not touch them |
| `order_locations` | Current address, plus requested changes |
| `order_files` | File details. The file itself is on disk under a random name |
| `order_status_history`, `order_notes` | Who changed what and when. Private notes |
| `services`, `pricing_rules`, `charge_rules` | The price list. No table has a class column for pricing |
| `quotations`, `payments`, `webhook_events` | Webhook event IDs are unique, so a repeat does nothing |
| `settings` | Service area, payments, business, content, templates, each as one validated record |
| `admins`, `admin_sessions`, `audit_logs`, `notifications`, `contact_messages`, `sync_jobs` | Dashboard and background work |

Money is whole paise. Percentages are hundredths of a percent. Times are stored in UTC and shown in Indian time.

## How a price is made

1. The website sends the service, pages, copies, extras and deadline to `/api/pricing/estimate`. It never sends a price that counts.
2. The server works out `max(pages, minimum) × rate × copies`, then extras, difficulty, urgency, materials, the single best discount, and delivery.
3. On submit the server works it out again. If the total the student saw has changed, the order is refused and the new total is shown.
4. College orders, "by quotation" services, and sample prices in production skip this and wait for a quotation.

## API

All under `/api`. Errors look like `{ "error": { "code", "message", "fields" } }`.

**Public**: `GET /site`, `GET /health`, `POST /pricing/estimate`, `POST /location/check`, `GET /location/{reverse,autocomplete,place/:id}`, `POST /uploads`, `DELETE /uploads/:id`, `POST /orders`, `POST /track`, `POST /contact`

**One order, with the token from `/orders` or `/track`**: `GET /my-order`, `POST /my-order/{location,quotation,payment-method,upi,razorpay,razorpay/verify}`

**Razorpay**: `POST /webhooks/razorpay`

**Admin, `/admin/*`, with the session cookie**: overview, orders (status, notes, quotation, edit), payments (review, collect), locations, files, students, messages, services, settings, analytics, integrations, audit, CSV export, account.

## Security

- **Student access.** Order ID plus mobile number gives a signed token for that one order, valid 12 hours. Wrong guesses are limited per connection and per order. IDs are random, not counted up.
- **Admin access.** Passwords are stored as salted scrypt hashes. The session is a random token, stored hashed, in an HttpOnly, SameSite=Strict cookie. Every write also checks the request's origin.
- **Files.** Extension, declared type and actual content must agree. 15 MB each. Only an admin can download them, always as an attachment, and each download is logged.
- **Payments.** Razorpay payments count only after the signature is checked and Razorpay itself reports the money captured. UPI and cash count only after an admin confirms them.
- **Headers.** Strict content security policy, no framing, no secrets in the browser bundle.

## Limits by design

- Rate limits are in memory, so run one copy of the app. Two copies need a shared store such as Redis.
- Files are on local disk. Moving to S3-style storage means replacing `server/src/lib/storage.ts`.
