# AssignArt

Ordering website and admin dashboard for AssignArt, Jodhpur. "Smart Assignments for Smart Students."

Students describe their work, see a page-wise price (school) or ask for a quotation (college), choose delivery or collection, pay, and track the order. You run everything else from `/admin`.

## Run it on your computer

You need Node.js 22 or newer. Nothing else: with no `DATABASE_URL`, a real Postgres engine runs inside Node and keeps its data in `.data/`.

```bash
npm install
npm run admin:create -- you@example.com "Your Name"   # run this while the site is stopped
npm run dev
```

Website: http://localhost:5173. Dashboard: http://localhost:5173/admin.

To use settings or keys, copy `.env.example` to `.env`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | API on 4000 and website on 5173, both reload on save |
| `npm run build` | Builds the website and the server |
| `npm start` | Runs the built app on `PORT` |
| `npm test` | API tests |
| `npm run test:e2e` | Browser tests of the built app. Needs Playwright with Chromium |
| `npm run typecheck` | Type checks all three packages |
| `npm run admin:create -- email "Name"` | Adds an admin, or resets that admin's password |
| `npm run db:generate` | Writes a migration after you change `server/src/db/schema.ts` |

Migrations run by themselves when the server starts.

## Before the first real order

1. **Set your prices.** The rates that come with the project (₹8 to ₹25 a page) are samples. The live site refuses to use them and asks for a quotation instead. Open Services and pricing, check each number and save.
2. **Set how you get paid.** In Payments and business, add your UPI ID and turn on UPI transfer.
3. **Check the service area.** It starts as 30 km around Jodhpur.
4. **Have the Privacy, Terms and Refunds pages checked.** They are plain-language drafts, not legal advice.
5. **Place one test order yourself**, then cancel it.

## Put it online

The app is one Node process that serves the website and the API. It needs a PostgreSQL database and a disk that survives restarts. It cannot run on static hosting such as Cloudflare Pages.

**One server with Docker**

```bash
cp .env.example .env        # set APP_SECRET, DB_PASSWORD, SITE_URL, TRUST_PROXY=1
docker compose up -d --build
docker compose exec -e ADMIN_PASSWORD='a long password' app node server/dist/createAdmin.js you@example.com "Your Name"
```

Then put Caddy or Nginx with HTTPS in front of `127.0.0.1:4000`. HTTPS is required: the admin sign-in cookie is not sent without it.

**A platform that runs Node or Docker**

1. Create a PostgreSQL database. Set `DATABASE_URL`, and `DATABASE_SSL=true` if the host needs it.
2. Set `NODE_ENV=production`, `APP_SECRET`, `SITE_URL` and `TRUST_PROXY=1`.
3. Attach a persistent disk and point `STORAGE_DIR` at it. Without one, uploaded files disappear on every deploy.
4. Build with `npm ci --include=dev && npm run build`, start with `npm start`.
5. Create the admin with `ADMIN_PASSWORD=... node server/dist/createAdmin.js you@example.com "Your Name"`.

Run one copy of the app only. Rate limits and the sync worker live in that process.

**Search engines** stay blocked until `SITE_URL` is your real `https://` address and `ALLOW_INDEXING=true`.

**Back up** the database (`pg_dump`) and the files folder every day.

## Documents

- [Architecture](docs/ARCHITECTURE.md): folders, database, API, security
- [Design system](docs/DESIGN_SYSTEM.md): colours, type, motion, 3D
- [Integrations](docs/INTEGRATIONS.md): Razorpay, Google, WhatsApp, step by step
- [Testing](docs/TESTING.md): what was run and what it showed
- [Project status](docs/PROJECT_STATUS.md): what works, what is unverified, what is missing

## Shareable preview

`client/preview/` builds one HTML file with the whole website and a stand-in backend, for showing people the design. Nothing in it is saved, sent or charged.

```bash
NODE_ENV=test npx tsx client/preview/capture.ts      # sample orders, made on the real backend
node client/preview/build.mjs preview.html
```
