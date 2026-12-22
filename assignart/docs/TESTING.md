# Testing

## Run the tests

```bash
npm run typecheck
npm test                                   # in-memory PGlite
TEST_DATABASE_URL=postgres://... npm test  # real PostgreSQL. Makes and removes its own databases
npm run build && npm run test:e2e          # browser, needs Playwright with Chromium
E2E_DATABASE_URL=postgres://... npm run test:e2e   # an EMPTY database, runs in production mode
```

## Results, 22 December 2026

| Check | Result |
|---|---|
| Type check, all three packages | No errors |
| API tests on PostgreSQL 16 | 89 of 89 passed |
| API tests on PGlite | 89 of 89 passed |
| Browser tests, production mode on PostgreSQL | 22 of 22 passed |
| Production build | Succeeds |
| Docker image | Builds, starts, answers `/api/health`, creates an admin |
| `npm audit`, installed app only | 0 known vulnerabilities |
| `npm audit`, with developer tools | 4 moderate, all in the migration generator (`drizzle-kit`), which never runs on the server |

**API tests cover** prices, the service area, uploads, duplicate submits, forged tokens and signatures, repeated webhooks, UPI and cash approval, quotations, admin access, exports, and Google sync failures.

**Browser tests cover** a school order with a file and cash on delivery, a college order from quotation to approved UPI payment, an online payment, tracking, an address change, order handling in the dashboard, pricing and settings changes, and analytics totals. They also read the pages without JavaScript the way a search engine does, follow every internal link, and check that React takes over the server's page without an error. Every public page is opened at 340, 390, 820 and 1440 px and every dashboard page at 390 and 1440 px, checking for sideways scroll and page errors. At 390 and 1440 px, axe also checks accessibility and found nothing.

**Homepage loading**, measured once on the test machine: main content at 1.2 s on a simulated phone (4 times slower processor, 4 Mbps), 0.3 s on desktop. Layout shift under 0.01. About 540 KB downloaded, including the 3D code.

## Not tested

- **Real Razorpay, Google Maps, Sheets and Drive.** The tests use local stand-ins. The steps to check each one are in [INTEGRATIONS.md](INTEGRATIONS.md).
- **Real phones and graphics chips.** The test browser draws 3D in software, so frame rate is unknown. Try a mid-range Android phone.
- **Safari and Firefox.** Only Chromium was used.
- **Screen readers.** Automated checks find only some problems.
- **Heavy traffic.**
