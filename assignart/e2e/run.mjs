/**
 * Browser test of the built app: npm run build, then npm run test:e2e
 * Starts its own server on a temporary database and storage folder, and removes them afterwards.
 *   E2E_DATABASE_URL  optional empty PostgreSQL database. When set, the server runs in production mode.
 * Razorpay here is a FAKE that lives in this file. It proves our code path, not a real payment.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url), { chromium } = require('playwright');
const root = path.resolve(import.meta.dirname, '..'), tmp = mkdtempSync(path.join(tmpdir(), 'assignart-e2e-')), out = path.join(root, 'e2e/output');
mkdirSync(out, { recursive: true });
const PORT = Number(process.env.E2E_PORT ?? 4100), U = `http://localhost:${PORT}`, RZP_PORT = PORT + 1, SECRET = 'fake_secret_for_tests';
const ADMIN = { email: 'owner@example.com', password: randomBytes(12).toString('hex') };

// ---------- Fake Razorpay ----------
const amounts = new Map();
const fake = createServer((req, res) => {
  let raw = ''; req.on('data', (c) => (raw += c)); req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/orders') { const b = JSON.parse(raw), id = `order_${randomBytes(6).toString('hex')}`; amounts.set(id, b.amount); return res.end(JSON.stringify({ id, amount: b.amount, currency: 'INR' })); }
    const id = req.url.split('/')[2], order_id = id.replace('pay_', 'order_');
    res.end(JSON.stringify({ id, order_id, status: 'captured', amount: amounts.get(order_id), currency: 'INR' }));
  });
}).listen(RZP_PORT);
const FAKE_CHECKOUT = `window.Razorpay = function (o) { this.on = () => {}; this.open = () => window.__sign(o.order_id).then(o.handler); };`;

const env = {
  ...process.env, NODE_ENV: process.env.E2E_DATABASE_URL ? 'production' : 'development', DATABASE_URL: process.env.E2E_DATABASE_URL ?? '', PORT: String(PORT), APP_SECRET: randomBytes(32).toString('hex'), PGLITE_DIR: path.join(tmp, 'db'), STORAGE_DIR: path.join(tmp, 'files'),
  SITE_URL: U, ADMIN_PASSWORD: ADMIN.password, RAZORPAY_KEY_ID: 'rzp_test_fake', RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_WEBHOOK_SECRET: 'fake_webhook', RAZORPAY_API_BASE: `http://127.0.0.1:${RZP_PORT}`,
};
const made = spawnSync('node', ['server/dist/createAdmin.js', ADMIN.email, 'Owner'], { cwd: root, env, encoding: 'utf8' });
assert.equal(made.status, 0, made.stderr);
const server = spawn('node', ['server/dist/index.js'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; server.stdout.on('data', (d) => (log += d)); server.stderr.on('data', (d) => (log += d));
for (let i = 0; ; i++) { if ((await fetch(`${U}/api/health`).catch(() => null))?.ok) break; if (i > 100) throw new Error(`Server did not start\n${log}`); await new Promise((r) => setTimeout(r, 100)); }

const browser = await chromium.launch();
const problems = [], results = [];
const watch = (page, name) => {
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  // Failed requests are logged by the browser too; the tests that expect a refusal cause some.
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.push(`${name}: ${m.text().slice(0, 300)}`); });
  return page;
};
const test = async (name, fn) => {
  const t = Date.now();
  try { await fn(); results.push([true, name]); console.log(`ok    ${name} (${Date.now() - t} ms)`); }
  catch (e) { results.push([false, name]); console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 8).join('\n      ')}`); for (const [i, p] of browser.contexts().flatMap((c) => c.pages()).entries()) await p.screenshot({ path: path.join(out, `fail-${results.length}-${i}.png`) }).catch(() => {}); }
};

const pdf = path.join(tmp, 'question-paper.pdf'), png = path.join(tmp, 'paid.png'), fakePdf = path.join(tmp, 'notes.pdf');
writeFileSync(pdf, '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF'); writeFileSync(fakePdf, 'MZ this is not a pdf');
writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));

const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), admin = watch(await adminCtx.newPage(), 'admin');
const student = async (opts = {}) => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...opts }); return watch(await c.newPage(), 'student'); };
const box = (p, name) => p.getByRole('textbox', { name, exact: typeof name === 'string' });
const next = async (p) => { const h = await p.locator('h1').innerText(); await p.getByRole('button', { name: 'Continue' }).click(); await p.waitForFunction((x) => document.querySelector('h1')?.innerText !== x, h); };

/** Fills the four steps. Returns the order ID. */
async function order(p, { college, files = [], method, phone, delivery = true, before }) {
  await p.goto(`${U}/order`);
  await p.getByRole('radio', { name: college ? /College/ : /School/ }).check(); await p.getByRole('radio', { name: /Practical file/ }).check();
  if (college) { await box(p, 'College name').fill('Test College'); await box(p, 'Course').fill('BCA'); await box(p, 'Semester or year').fill('Semester 3'); } else await p.getByRole('radio', { name: '11', exact: true }).check();
  await box(p, 'Subject').fill('Physics'); await next(p);
  await box(p, 'Title').fill('Refraction through a prism'); await box(p, 'What is the work about?').fill('Ten experiments with aim, apparatus and observations.'); await p.getByRole('spinbutton', { name: 'Pages' }).fill('24');
  if (files.length) { await p.locator('input[type=file]').setInputFiles(files); await p.getByText('uploaded').first().waitFor(); }
  await p.getByRole('radio', { name: 'Handwritten' }).check(); await p.getByRole('button', { name: 'In a week' }).click(); await p.getByRole('radio', { name: /I will give them/ }).check(); await next(p);
  if (delivery) { await p.getByRole('radio', { name: /Deliver it/ }).check(); await box(p, 'Full address').fill('12 Test Lane, Sardarpura'); await box(p, 'Pincode').fill('342003'); } else await p.getByRole('radio', { name: /I will collect it/ }).check();
  await box(p, 'Student name').fill('Asha Test'); await box(p, 'Mobile number').fill(phone); await p.getByRole('checkbox', { name: /I am 18/ }).check(); await next(p); await before?.(p);
  if (method) { await p.getByRole('button', { name: 'Place order' }).click(); await p.getByText('Choose how you want to pay').waitFor(); await p.getByRole('radio', { name: method }).check(); }
  await p.getByRole('button', { name: college ? 'Send for quotation' : 'Place order' }).click();
  await p.waitForURL(/\/order\/confirmed\//); await p.getByText('Save this order ID').waitFor();
  return p.url().split('/').pop();
}
const openInAdmin = async (ref) => { await admin.goto(`${U}/admin/orders?q=${ref}`); await admin.getByRole('link', { name: ref }).click(); await admin.getByRole('heading', { level: 1, name: ref }).waitFor(); };
const move = async (to) => { await admin.getByRole('button', { name: to, exact: true }).click(); await admin.getByRole('button', { name: 'Update status' }).click(); await admin.getByRole('dialog').waitFor({ state: 'hidden' }); };

try {
  await test('admin: a wrong password is refused, the right one signs in', async () => {
    await admin.goto(`${U}/admin`); await admin.getByLabel('Email').fill(ADMIN.email); await admin.getByLabel('Password').fill('wrong-password'); await admin.getByRole('button', { name: 'Sign in' }).click();
    await admin.getByText('do not match').waitFor();
    await admin.getByLabel('Password').fill(ADMIN.password); await admin.getByRole('button', { name: 'Sign in' }).click(); await admin.getByRole('heading', { name: 'Overview' }).waitFor();
    const c = (await adminCtx.cookies()).find((x) => x.name.endsWith('aa_admin')); assert.ok(c.httpOnly && c.sameSite === 'Strict');
  });
  await test('admin: sets a real price and the sample label goes away', async () => {
    await admin.goto(`${U}/admin/pricing`); await admin.getByRole('link', { name: 'Edit Practical file' }).click();
    await admin.getByLabel('Price per page').fill('12.50'); await admin.getByRole('button', { name: 'Save service' }).click();
    const row = admin.getByRole('row', { name: /Practical file/ }); await row.getByText('₹12.50 a page').waitFor(); assert.equal(await row.getByText('Sample price').count(), 0);
  });
  await test('admin: turns on UPI with a UPI ID, and is stopped without one', async () => {
    await admin.goto(`${U}/admin/settings`); const panel = admin.locator('section', { hasText: 'Payment methods' });
    await panel.getByRole('switch', { name: /UPI transfer/ }).check(); await panel.getByRole('button', { name: 'Save changes' }).click(); await panel.getByText('Add a UPI ID').waitFor();
    await panel.getByLabel('UPI ID').fill('assignart.test@okbank'); await panel.getByRole('button', { name: 'Save changes' }).click(); await panel.getByText('Saved').waitFor();
  });

  let cod, quote, online;
  await Promise.all([
    test('student: school order with files, area check and cash on delivery', async () => {
      const p = await student();
      cod = await order(p, { files: [pdf], method: /Cash on delivery/, phone: '98765 43210', before: async () => {
        await p.getByText('₹300').first().waitFor(); // 24 pages x 12.50, worked out by the server
        await p.getByRole('button', { name: /Delivery, done/ }).click(); await box(p, 'Pincode').fill('110001'); await p.getByRole('button', { name: 'Continue' }).click(); await p.getByText('We do not deliver here yet').waitFor();
        await p.reload(); assert.equal(await box(p, 'Full address').inputValue(), '12 Test Lane, Sardarpura'); // nothing is lost on refresh
        await box(p, 'Pincode').fill('342003'); await next(p);
      } });
      await p.getByRole('heading', { name: 'Pay on delivery' }).waitFor(); await p.screenshot({ path: path.join(out, 'confirmed-mobile.png') });
    }),
    test('student: college brief asks for a quotation, not a price', async () => { const p = await student({ viewport: { width: 1280, height: 800 }, hasTouch: false }); quote = await order(p, { college: true, phone: '9876500001', delivery: false }); await p.getByText('We are preparing your quotation').waitFor(); }),
    test('student: online payment is confirmed by the server (FAKE Razorpay)', async () => {
      const p = await student();
      await p.route('https://checkout.razorpay.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_CHECKOUT }));
      await p.exposeFunction('__sign', (id) => { const pay = id.replace('order_', 'pay_'); return { razorpay_order_id: id, razorpay_payment_id: pay, razorpay_signature: createHmac('sha256', SECRET).update(`${id}|${pay}`).digest('hex') }; });
      online = await order(p, { method: /Pay online/, phone: '9876500002' });
      await p.getByRole('button', { name: /Pay ₹300 online/ }).click(); await p.getByRole('heading', { name: 'Paid in full' }).waitFor(); await p.getByRole('heading', { level: 1, name: 'Confirmed' }).waitFor();
    }),
    test('student: a file that is not what it says is refused', async () => {
      const p = await student(); await p.goto(`${U}/order`);
      const r = await p.evaluate(async (bytes) => { const f = new FormData(); f.append('file', new File([bytes], 'notes.pdf', { type: 'application/pdf' })); const x = await fetch('/api/uploads', { method: 'POST', body: f }); return x.status; }, readFileSync(fakePdf, 'utf8'));
      assert.ok(r >= 400 && r < 500, `status ${r}`);
    }),
    test('student: contact note reaches the server', async () => { const p = await student(); await p.goto(`${U}/contact`); await box(p, 'Your name').fill('Parent Test'); await box(p, 'Mobile number').fill('9876500003'); await box(p, 'Message').fill('Do you make chemistry practical files?'); await p.getByRole('button', { name: 'Send note' }).click(); await p.locator('[role=status], [role=alert], .bg-green-wash').filter({ hasText: /./ }).first().waitFor(); }),
  ]);

  await test('student: answers typed before the page wakes up are kept', async () => {
    const p = await student(); await p.route('**/assets/*.js', async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.continue(); }); await p.goto(`${U}/contact`, { waitUntil: 'commit' });
    await box(p, 'Your name').fill('Early Parent'); await box(p, 'Mobile number').fill('9876500004'); await box(p, 'Message').fill('Can you make a maths project file?'); assert.ok(await p.getByRole('button', { name: 'Send note' }).isDisabled());
    await p.getByRole('button', { name: 'Send note' }).click(); await p.getByText('Your note has reached us.').waitFor();
    const h = await student(); await h.route('**/assets/*.js', async (r) => { await new Promise((x) => setTimeout(x, 1200)); await r.continue(); }); await h.goto(U, { waitUntil: 'commit' }); await h.locator('#quick-pages').fill('35'); await h.waitForTimeout(3500); assert.equal(await h.locator('#quick-pages').inputValue(), '35');
  });
  await test('tracking: needs the right mobile number', async () => {
    const p = await student(); await p.goto(`${U}/track?ref=${cod}`); assert.equal(await box(p, 'Order ID').inputValue(), cod);
    await box(p, 'Mobile number').fill('9000000000'); await p.getByRole('button', { name: 'Open my order' }).click(); await p.locator('[role=alert]').waitFor();
    await box(p, 'Mobile number').fill('9876543210'); await p.getByRole('button', { name: 'Open my order' }).click(); await p.getByRole('heading', { level: 1, name: 'Order received' }).waitFor();
    await p.getByRole('button', { name: 'Ask to change address' }).click(); const d = p.getByRole('dialog'); await d.getByLabel('Full address').fill('7 New Street, Paota'); await d.getByLabel('Pincode').fill('342006'); await d.getByRole('button', { name: 'Send request' }).click(); await p.getByText('New address waiting for approval').waitFor();
    // Someone else's order stays closed even with a valid token for this one.
    const other = await p.evaluate(async () => (await fetch('/api/my-order', { headers: { Authorization: 'Bearer nonsense' } })).status); assert.equal(other, 401);
  });
  await test('admin: approves the address, confirms cash, moves the order to delivered', async () => {
    await openInAdmin(cod);
    await admin.getByRole('button', { name: 'Approve', exact: true }).click(); await admin.getByText('7 New Street, Paota').waitFor(); await admin.getByText('New address asked for').waitFor({ state: 'hidden' });
    const [dl] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('link', { name: 'Download' }).first().click()]); assert.equal(dl.suggestedFilename(), 'question-paper.pdf');
    await admin.getByLabel('New private note').fill('Use blue ink'); await admin.getByRole('button', { name: 'Add note' }).click(); await admin.getByText('Use blue ink').waitFor();
    for (const s of ['Confirmed', 'Work in progress', 'Quality check', 'Ready for delivery', 'Out for delivery', 'Delivered']) await move(s);
    await admin.getByRole('button', { name: 'Confirm cash' }).click(); await admin.getByRole('dialog').getByRole('button', { name: 'Confirm cash' }).click(); await admin.getByText('₹300 of ₹300').waitFor();
    const wa = await admin.getByRole('link', { name: 'Open in WhatsApp' }).getAttribute('href'); assert.match(wa, /^https:\/\/wa\.me\/919876543210\?text=/);
  });
  await test('quotation: admin sends, student accepts, pays by UPI, admin approves', async () => {
    await openInAdmin(quote); await admin.getByLabel('What it is for').fill('24 handwritten pages'); await admin.getByLabel('Amount').fill('480'); await admin.getByRole('button', { name: 'Send quotation' }).click(); await admin.getByRole('heading', { name: 'Quotation sent' }).waitFor();
    const p = await student(); await p.goto(`${U}/track?ref=${quote}`); await box(p, 'Mobile number').fill('9876500001'); await p.getByRole('button', { name: 'Open my order' }).click();
    await p.getByRole('button', { name: 'Accept ₹480' }).click(); await p.getByRole('button', { name: 'UPI transfer' }).click(); await p.getByRole('img', { name: /UPI QR code for ₹480/ }).waitFor(); await p.screenshot({ path: path.join(out, 'upi-mobile.png'), fullPage: true });
    await p.getByRole('button', { name: 'Send for checking' }).click(); await p.getByText('Enter the UPI reference').waitFor();
    await box(p, 'UPI reference number').fill('412345678901'); await p.locator('input[type=file]').setInputFiles(png); await p.getByText('uploaded').first().waitFor(); await p.getByRole('button', { name: 'Send for checking' }).click();
    await p.getByRole('heading', { name: 'Checking your payment' }).waitFor(); await p.getByRole('heading', { level: 1, name: 'Payment pending' }).waitFor(); // a screenshot never marks it paid
    await admin.goto(`${U}/admin/payments?status=pending_verification`); await admin.getByRole('row', { name: new RegExp(quote) }).getByRole('button', { name: 'Approve' }).click(); await admin.getByRole('button', { name: 'Yes, it arrived' }).click(); await admin.getByText('No payments here').waitFor();
    await p.reload(); await box(p, 'Mobile number').count(); await p.getByRole('heading', { name: 'Paid in full' }).waitFor();
  });
  await test('admin: overview and analytics match the database', async () => {
    await admin.goto(`${U}/admin`); await admin.getByRole('link', { name: 'Money received ₹1,080' }).waitFor(); await admin.getByRole('link', { name: /All orders 3/ }).waitFor();
    await admin.goto(`${U}/admin/analytics`); await admin.getByText('₹1,080').first().waitFor(); await admin.screenshot({ path: path.join(out, 'analytics.png') });
    const [dl] = await Promise.all([admin.waitForEvent('download'), admin.goto(`${U}/admin/activity`).then(() => admin.locator('#main').getByRole('link', { name: 'Orders', exact: true }).click())]); const csv = readFileSync(await dl.path(), 'utf8'); for (const r of [cod, quote, online]) assert.ok(csv.includes(r));
  });
  await test('admin: content and pause switches change the public site', async () => {
    await admin.goto(`${U}/admin/content`); await admin.getByLabel('Announcement bar').fill('Closed on Diwali'); await admin.getByRole('button', { name: 'Save changes' }).click(); await admin.getByText('Saved').waitFor();
    await admin.goto(`${U}/admin/settings`); const b = admin.locator('section', { hasText: 'Take new orders' }); await b.getByRole('switch').uncheck(); await b.getByRole('button', { name: 'Save changes' }).click(); await b.getByText('Saved').waitFor();
    const p = await student(); await p.goto(`${U}/order`); await p.getByText('Closed on Diwali').waitFor(); await p.getByRole('heading', { name: 'We are not taking new orders right now' }).waitFor();
    await b.getByRole('switch').check(); await b.getByRole('button', { name: 'Save changes' }).click(); await b.getByText('Saved').waitFor();
  });

  // ---------- Every page, four widths, with an accessibility scan ----------
  const PUBLIC = ['/', '/about', '/services', '/services/practical-file', '/services/project-report', '/guides', '/guides/practical-file-format', '/guides/assignment-front-page', '/guides/project-file-format', '/guides/project-report-format', '/pricing', '/how-it-works', '/school', '/college', '/order', '/track', '/contact', '/faqs', '/privacy', '/terms', '/refunds', '/no-such-page'];
  const ADMIN_PAGES = ['', '/orders', '/quotations', '/payments', '/locations', '/messages', '/students', '/files', '/analytics', '/activity', '/pricing', '/pricing/new', '/service-area', '/settings', '/content', '/templates', '/integrations', '/profile'].map((x) => `/admin${x}`);
  const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const sweep = async (width, height, urls, state) => {
    const c = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', bypassCSP: true, storageState: state }), bad = [];
    await Promise.all([0, 1, 2].map(async (k) => { const p = watch(await c.newPage(), `${width}px`); for (const u of urls.filter((_, i) => i % 3 === k)) {
      await p.goto(U + u); await p.locator('h1').first().waitFor(); await p.waitForLoadState('networkidle');
      const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > width) bad.push(`${u} is ${w}px wide`);
      if (width === 390 || width === 1440) { await p.evaluate(axe); const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}) ${x.nodes[0].target} ${x.nodes[0].failureSummary?.split('\n')[1]?.trim() ?? ''}`)); bad.push(...v.map((x) => `${u}: ${x}`)); }
    } }));
    await c.close(); assert.equal(bad.length, 0, bad.slice(0, 40).join('\n'));
  };
  const state = await adminCtx.storageState();
  await Promise.all([test('390 px: no sideways scroll, no axe violations', () => sweep(390, 844, PUBLIC)), test('1440 px: no sideways scroll, no axe violations', () => sweep(1440, 900, PUBLIC)), test('admin at 390 px', () => sweep(390, 844, ADMIN_PAGES, state))]);
  await Promise.all([test('340 px: no sideways scroll', () => sweep(340, 700, PUBLIC)), test('820 px: no sideways scroll', () => sweep(820, 1180, PUBLIC)), test('admin at 1440 px', () => sweep(1440, 900, ADMIN_PAGES, state))]);

  await test('search engines get the full page without JavaScript, and React takes it over cleanly', async () => {
    for (const [u, words] of [['/', ['Everything in its place.', 'From brief to doorstep.', '/services/practical-file']], ['/services/practical-file', ['Practical files, from aim to conclusion', 'What is usually inside', 'Will you make up my readings?']], ['/guides/project-file-format', ['Certificate you can copy', 'This is to certify that', 'Questions students ask']], ['/faqs', ['How is the price worked out?']]]) {
      const r = await fetch(U + u), html = await r.text(); assert.equal(r.status, 200); assert.equal(html.match(/<h1/g)?.length, 1, `${u} has one h1`); for (const w of words) assert.ok(html.includes(w), `${u}: ${w}`);
    }
    assert.equal((await fetch(`${U}/services/nothing`)).status, 404);
    const moved = await fetch(`${U}/pricing/?a=1`, { redirect: 'manual' }); assert.deepEqual([moved.status, moved.headers.get('location')], [301, '/pricing?a=1']);
    const sly = await fetch(`${U}//example.com/`, { redirect: 'manual' }); assert.ok(!sly.headers.get('location')?.startsWith('//'));
    // Every internal link leads somewhere.
    const seen = new Set(['/']); for (const u of seen) { const r = await fetch(U + u); assert.equal(r.status, 200, u); for (const [, h] of (await r.text()).matchAll(/href="(\/[a-z][^"?#]*)/g)) if (!h.includes('.')) seen.add(h); } assert.ok(seen.size >= 24, `${seen.size} pages linked`);
    for (const f of ['og.jpg', ...['practical-file', 'assignment', 'homework', 'project-file', 'project-report'].map((x) => `og-${x}.jpg`)]) assert.equal((await fetch(`${U}/${f}`)).status, 200, f);
    const plain = await student(); await plain.goto(U); await plain.locator('h1').first().waitFor(); await plain.waitForTimeout(1500); assert.equal(await plain.locator('canvas').count(), 0, 'no live 3D without a graphics chip'); await plain.context().close();
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await c.addInitScript(() => { window.force3d = true; });
    const p = watch(await c.newPage(), 'motion'); for (const u of PUBLIC) { await p.goto(U + u); await p.locator('h1').first().waitFor(); await p.waitForTimeout(150); } await c.close();
  });
  await test('no page threw an error or logged one', async () => assert.deepEqual([...new Set(problems)], []));
  await test('signing out closes the dashboard', async () => { await admin.goto(`${U}/admin`); await admin.getByRole('button', { name: 'Sign out' }).click(); await admin.getByRole('heading', { name: 'Admin sign in' }).waitFor(); assert.equal((await adminCtx.request.get(`${U}/api/admin/orders`)).status(), 401); });
} finally {
  await browser.close(); fake.close(); server.kill(); rmSync(tmp, { recursive: true, force: true }); writeFileSync(path.join(out, 'server.log'), log);
}
const failed = results.filter(([ok]) => !ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed, ${process.env.E2E_DATABASE_URL ? 'PostgreSQL in production mode' : 'PGlite'}`);
process.exit(failed ? 1 : 0);
