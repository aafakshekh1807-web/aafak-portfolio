import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { admins, auditLogs, syncJobs } from '../src/db/schema.ts';
import { upsertRow, uploadToDrive, type GoogleCall } from '../src/integrations/google.ts';
import { processSyncQueue } from '../src/services/sync.ts';
import { renderHtml, robotsTxt, sitemapXml } from '../src/meta.ts';
import type { SitePayload } from '../src/routes/public.ts';
import { GUIDES, PAGES } from '@assignart/shared';
import { config } from '../src/config.ts';
import { ADMIN, setup, type Ctx } from './helpers.ts';
import { writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let t: Ctx, cookie: { Cookie: string };
beforeAll(async () => { t = await setup(); cookie = await t.login(); });
afterAll(() => t.close());

describe('authentication', () => {
  it('stores only a salted hash', async () => { const [a] = await t.db.select().from(admins); expect(a!.passwordHash).toMatch(/^scrypt\$/); expect(a!.passwordHash).not.toContain(ADMIN.password); });
  it('gives the same answer for a wrong password and an unknown email', async () => {
    const go = (b: object) => t.api.post('/api/admin/login').set('X-Forwarded-For', t.from()).send(b);
    const a = await go({ ...ADMIN, password: 'nope' }), b = await go({ email: 'who@example.test', password: 'nope' });
    expect([a.status, b.status]).toEqual([401, 401]); expect(a.body).toEqual(b.body);
  });
  it('sets an HttpOnly, SameSite=Strict cookie', async () => {
    const r = await t.api.post('/api/admin/login').set('X-Forwarded-For', t.from()).send(ADMIN);
    expect(r.headers['set-cookie']![0]).toMatch(/HttpOnly.*SameSite=Strict/);
  });
  it('limits sign-in attempts', async () => {
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await t.api.post('/api/admin/login').set('X-Forwarded-For', '10.8.8.8').send({ ...ADMIN, password: 'x' })).status;
    expect(last).toBe(429);
  });
  it('refuses every admin route without a session', async () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const routes: [('get' | 'post' | 'put' | 'patch'), string][] = [
      ['get', 'me'], ['patch', 'me'], ['post', 'me/password'], ['post', 'logout'], ['get', 'overview'], ['get', 'analytics'], ['post', 'notifications/read'], ['get', 'orders'], ['get', `orders/${id}`], ['patch', `orders/${id}`],
      ['post', `orders/${id}/status`], ['post', `orders/${id}/notes`], ['post', `orders/${id}/quotation`], ['get', 'payments'], ['post', `payments/${id}/review`], ['post', `payments/${id}/collect`], ['get', 'locations'], ['post', `locations/${id}/review`],
      ['get', 'files'], ['get', `files/${id}/download`], ['get', 'students'], ['get', 'messages'], ['post', `messages/${id}/handled`], ['get', 'services'], ['post', 'services'], ['put', `services/${id}`], ['post', `services/${id}/active`],
      ['get', 'settings/payments'], ['put', 'settings/payments'], ['get', 'integrations'], ['post', 'integrations/sync'], ['get', 'audit'], ['get', 'export/orders'],
    ];
    for (const [m, p] of routes) for (const c of ['', 'aa_admin=forged']) expect((await t.api[m](`/api/admin/${p}`).set('Cookie', c)).status, `${m} ${p}`).toBe(401);
  });
  it("does not accept a student's token", async () => { const { auth } = await t.place(); expect((await t.api.get('/api/admin/orders').set(auth)).status).toBe(401); });
  it('blocks writes from another origin', async () => { expect((await t.api.post('/api/admin/notifications/read').set(cookie).set('Origin', 'https://evil.example')).status).toBe(403); });
  it('ends the session on logout, and other sessions on password change', async () => {
    const a = await t.login(), b = await t.login();
    await t.api.post('/api/admin/logout').set(a);
    expect((await t.api.get('/api/admin/me').set(a)).status).toBe(401);
    const c = await t.login();
    expect((await t.api.post('/api/admin/me/password').set(c).set('X-Forwarded-For', t.from()).send({ currentPassword: 'wrong', newPassword: 'a new long password' })).status).toBe(422);
    expect((await t.api.post('/api/admin/me/password').set(c).set('X-Forwarded-For', t.from()).send({ currentPassword: ADMIN.password, newPassword: 'a new long password' })).status).toBe(200);
    expect((await t.api.get('/api/admin/me').set(b)).status).toBe(401);
    expect((await t.api.get('/api/admin/me').set(c)).status).toBe(200);
    ADMIN.password = 'a new long password';
    cookie = c;
  });
});

describe('orders', () => {
  it('only allows sensible status changes, and records them', async () => {
    const { ref, auth } = await t.place(), id = await t.findId(cookie, ref);
    const go = (status: string, note = '') => t.api.post(`/api/admin/orders/${id}/status`).set(cookie).send({ status, note });
    expect((await go('delivered')).status).toBe(409);
    for (const s of ['confirmed', 'in_progress', 'quality_check', 'ready', 'out_for_delivery', 'delivered']) expect((await go(s)).status, s).toBe(200);
    expect((await go('cancelled')).status).toBe(409);
    expect((await t.mine(auth)).history.map((h: any) => h.to)).toEqual(['received', 'confirmed', 'in_progress', 'quality_check', 'ready', 'out_for_delivery', 'delivered']);
    expect((await t.db.select().from(auditLogs)).filter((a) => a.action === 'order.status' && a.target === id)).toHaveLength(6);
  });
  it('searches, filters and treats % literally', async () => {
    const { ref } = await t.place({ contact: { name: 'Zoya Unique' } });
    const get = async (q: string) => (await t.api.get(`/api/admin/orders?${q}`).set(cookie)).body;
    expect((await get('q=zoya')).rows.map((r: any) => r.ref)).toEqual([ref]);
    expect((await get('q=%25')).total).toBe(0);
    expect((await get('status=delivered')).rows.every((r: any) => r.status === 'delivered')).toBe(true);
  });
  it('counts from the database', async () => {
    const before = (await t.api.get('/api/admin/overview').set(cookie)).body;
    await t.place();
    const after = (await t.api.get('/api/admin/overview').set(cookie)).body;
    expect(after.orders.total).toBe(before.orders.total + 1);
    expect(after.payments.revenuePaise).toBe(before.payments.revenuePaise);
    const a = (await t.api.get('/api/admin/analytics?days=7').set(cookie)).body;
    expect(a.days).toHaveLength(7);
    expect(a.days.reduce((s: number, d: any) => s + d.orders, 0)).toBe(after.orders.total);
  });
  it('builds WhatsApp links from templates', async () => {
    const { ref } = await t.place();
    const d = (await t.api.get(`/api/admin/orders/${await t.findId(cookie, ref)}`).set(cookie)).body;
    const w = d.whatsapp.find((x: any) => x.key === 'order_confirmation');
    expect(w.link).toMatch(/^https:\/\/wa\.me\/919829012345\?text=/);
    expect(decodeURIComponent(w.link)).toContain(ref);
  });
  it('serves files only as downloads', async () => {
    const f = (await t.api.post('/api/uploads').set('X-Forwarded-For', t.from()).attach('file', Buffer.from('%PDF-1.4'), { filename: 'a.pdf', contentType: 'application/pdf' })).body;
    const { ref } = await t.place({ files: [{ id: f.id, token: f.token }] });
    const d = (await t.api.get(`/api/admin/orders/${await t.findId(cookie, ref)}`).set(cookie)).body;
    const r = await t.api.get(`/api/admin/files/${d.files[0].id}/download`).set(cookie);
    expect(r.status).toBe(200);
    expect(r.headers['content-disposition']).toMatch(/^attachment/);
  });
  it('exports CSV', async () => { const r = await t.api.get('/api/admin/export/orders').set(cookie); expect(r.headers['content-type']).toContain('text/csv'); expect(r.text).toContain('Order ID'); });
});

describe('pricing management', () => {
  it('goes live at once, clears the sample flag and leaves old orders alone', async () => {
    const old = await t.place();
    const s = (await t.api.get('/api/admin/services').set(cookie)).body.rows.find((x: any) => x.slug === 'assignment');
    const body = { name: s.name, slug: s.slug, category: s.category, description: s.description, forSchool: true, forCollege: true, active: true, sortOrder: 0, pricingMode: 'per_page', ratePaise: 1500, minPages: 5, charges: [{ kind: 'urgent', label: 'Rush', amountType: 'flat', amount: 100, withinHours: 24 }] };
    expect((await t.api.put(`/api/admin/services/${s.id}`).set(cookie).send(body)).status).toBe(200);
    const live = (await t.api.get('/api/site')).body.services.find((x: any) => x.slug === 'assignment');
    expect(live).toMatchObject({ ratePaise: 1500, isSample: false, charges: [{ label: 'Rush' }] });
    expect((await t.mine(old.auth)).totalPaise).toBe(10_000);
    await t.place({ expectedTotalPaise: 15_000 });
    expect((await t.api.put(`/api/admin/services/${s.id}`).set(cookie).send({ ...body, charges: [{ kind: 'urgent', label: 'Rush', amountType: 'flat', amount: 100 }] })).status).toBe(422);
    expect((await t.api.post('/api/admin/services').set(cookie).send(body)).body.error.details.fields.slug).toBeTruthy();
  });
  it('hides a disabled service and refuses orders for it', async () => {
    const id = t.service('homework').id;
    await t.api.post(`/api/admin/services/${id}/active`).set(cookie).send({ active: false });
    expect((await t.api.get('/api/site')).body.services.some((s: any) => s.id === id)).toBe(false);
    expect((await t.api.post('/api/orders').set('X-Forwarded-For', t.from()).send(t.order({ slug: 'homework' }))).status).toBe(404);
  });
});

describe('settings', () => {
  it('validates before saving', async () => {
    const put = (k: string, v: object) => t.api.put(`/api/admin/settings/${k}`).set(cookie).send(v);
    const pay = (await t.api.get('/api/admin/settings/payments').set(cookie)).body.value;
    expect((await put('payments', { ...pay, upiEnabled: true, upiId: '' })).status).toBe(422);
    expect((await put('payments', { ...pay, advanceEnabled: true, advancePercent: null })).status).toBe(422);
    const area = (await t.api.get('/api/admin/settings/serviceArea').set(cookie)).body.value;
    expect((await put('serviceArea', { ...area, radiusKm: 12 })).status).toBe(200);
    expect((await t.api.get('/api/site')).body.serviceArea.radiusKm).toBe(12);
    expect((await put('nope', {})).status).toBe(422);
  });
  it('will not publish a review without consent', async () => {
    const c = (await t.api.get('/api/admin/settings/content').set(cookie)).body.value;
    expect((await t.api.put('/api/admin/settings/content').set(cookie).send({ ...c, testimonials: [{ name: 'A', quote: 'Great work', consent: false }] })).status).toBe(422);
  });
});

describe('Google sync (against a fake Google)', () => {
  it('keeps orders when Google fails, then retries without duplicates', async () => {
    await t.place({ slug: 'practical-file', expectedTotalPaise: 15_000 });
    const seen: string[] = [];
    const jobs = () => t.db.select().from(syncJobs);
    const total = (await jobs()).filter((j) => j.target === 'sheets').length;
    const bad = await processSyncQueue(t.db, { sheets: async () => { throw new Error('quota'); }, drive: null }, 1000);
    expect(bad).toEqual({ synced: 0, failed: total });
    expect((await jobs()).find((j) => j.target === 'sheets')).toMatchObject({ status: 'pending', attempts: 1, lastError: 'quota' });
    await t.db.update(syncJobs).set({ nextAttemptAt: new Date(0) });
    const ok = await processSyncQueue(t.db, { sheets: async (r) => { seen.push(`${r.tab}:${r.values[0]}`); expect(r.values).toHaveLength(r.header.length); }, drive: null }, 1000);
    expect(ok.synced).toBe(total);
    expect(new Set(seen).size).toBe(total);
    expect(await processSyncQueue(t.db, { sheets: async () => {}, drive: null }, 1000)).toEqual({ synced: 0, failed: 0 });
  });
  it('updates the existing row instead of appending again', async () => {
    const sheet: (string | number)[][] = []; let tab = false;
    const call: GoogleCall = async (m, url, body) => {
      const u = decodeURIComponent(url), values = body ? JSON.parse(String(body)).values : undefined;
      if (u.includes(':batchUpdate')) { tab = true; return {}; }
      if (!tab) throw new Error('Google 400: Unable to parse range');
      if (m === 'GET') return { values: sheet.map((r) => [r[0]]) };
      if (u.includes(':append')) sheet.push(values[0]); else sheet[Number(/!A(\d+)/.exec(u)![1]) - 1] = values[0];
      return {};
    };
    const row = (s: string) => ({ tab: 'Orders', header: ['Order ID', 'Status'], values: ['AA-1', s] });
    await upsertRow(row('new'), call, 'x'); await upsertRow(row('done'), call, 'x');
    expect(sheet).toEqual([['Order ID', 'Status'], ['AA-1', 'done']]);
  });
  it('uploads a file to Drive once', async () => {
    const files: { id: string; q: string }[] = []; let uploads = 0;
    const call: GoogleCall = async (m, url, body) => {
      const u = decodeURIComponent(url);
      if (m === 'GET') return { files: files.filter((f) => u.includes(f.q)).map(({ id }) => ({ id })) };
      if (u.includes('/upload/')) { uploads++; files.push({ id: 'file1', q: "value='F1'" }); expect(Buffer.from(body as Uint8Array).toString()).toContain('hello'); return { id: 'file1' }; }
      files.push({ id: 'folder1', q: "name='AA-1'" }); return { id: 'folder1' };
    };
    const p = path.join(await mkdtemp(path.join(tmpdir(), 'aa-')), 'f'); await writeFile(p, 'hello');
    const f = { id: 'F1', orderRef: 'AA-1', name: 'n.pdf', mime: 'application/pdf', path: p };
    expect([await uploadToDrive(f, call, 'root'), await uploadToDrive(f, call, 'root'), uploads]).toEqual(['file1', 'file1', 1]);
  });
});

describe('SEO', () => {
  const T = '<head><!--meta--></head><div id="root"><!--app--></div>', live = { siteUrl: 'https://shop.example', allowIndexing: true };
  const site = (faqs: { q: string; a: string }[] = [], isSample = true) => ({
    content: { faqs }, business: { whatsapp: '916367275051', email: '' }, serviceArea: { label: 'Jodhpur', center: { lat: 26.24, lng: 73.02 }, radiusKm: 30 },
    services: [{ slug: 'practical-file', name: 'Practical file', forSchool: true, schoolMode: 'per_page', ratePaise: 1500, isSample }],
  }) as unknown as SitePayload;
  const as = async (c: Partial<typeof live>, run: () => void) => { const was = { siteUrl: config.siteUrl, allowIndexing: config.allowIndexing }; Object.assign(config, c); try { run(); } finally { Object.assign(config, was); } };
  const graph = (html: string) => JSON.parse(/ld\+json">(.*?)<\/script>/s.exec(html)![1]!)['@graph'] as Record<string, unknown>[];
  it('stays out of search until a real domain is configured', () => {
    expect(renderHtml(T, '/pricing', site()).html).toContain('noindex');
    expect(renderHtml(T, '/pricing', site()).html).not.toContain('canonical');
    expect(robotsTxt()).toContain('Disallow: /\n');
  });
  it('adds canonical and index tags once it is, but never for admin', () => as(live, () => {
    expect(renderHtml(T, '/pricing/', site()).html).toContain('<link rel="canonical" href="https://shop.example/pricing">');
    expect(renderHtml(T, '/faqs', site([{ q: '</script>', a: 'b' }])).html).not.toContain('"</script>"');
    expect(renderHtml(T, '/admin/orders', site()).html).toContain('noindex');
    expect(renderHtml(T, '/nope', site())).toMatchObject({ status: 404 });
  }));
  it('gives each active service a page, and drops the page when the service is switched off', () => as(live, () => {
    expect(renderHtml(T, '/services/practical-file', site(), '<h1>Drawn</h1>')).toMatchObject({ status: 200, html: expect.stringContaining('<div id="root"><h1>Drawn</h1></div>') });
    expect(renderHtml(T, '/services/homework', site())).toMatchObject({ status: 404, html: expect.stringContaining('noindex') });
    expect(sitemapXml(site())).toContain('<loc>https://shop.example/services/practical-file</loc>');
    expect(sitemapXml(site())).not.toMatch(/homework|track|admin/);
  }));
  it('tells search engines a price only when it is the real one', () => as(live, () => {
    const of = (sample: boolean) => graph(renderHtml(T, '/services/practical-file', site([], sample)).html);
    expect(of(true).map((x) => x['@type'])).toEqual(['BreadcrumbList', 'Service', 'FAQPage']);
    expect(of(true)[1]).not.toHaveProperty('offers');
    expect(of(false)[1]).toMatchObject({ offers: { price: 15, priceCurrency: 'INR' } });
  }));
  it('marks a guide as an article, with its own share picture and date', () => as(live, () => {
    const { html, status } = renderHtml(T, '/guides/project-file-format', site());
    expect(status).toBe(200); expect(html).toContain('<meta property="og:image" content="https://shop.example/og-project-file.jpg">');
    expect(graph(html).map((x) => x['@type'])).toEqual(['BreadcrumbList', 'Article', 'FAQPage']);
    expect(sitemapXml(site())).toMatch(/project-file-format<\/loc><lastmod>\d{4}-\d\d-\d\d/);
    expect(GUIDES.map((g) => `/guides/${g.slug}`)).toEqual(PAGES.filter((p) => p.guide).map((p) => p.path));
  }));
  it('has a title and description for every page that fits a search result', () => {
    expect(new Set(PAGES.map((p) => p.title)).size).toBe(PAGES.length);
    for (const p of PAGES) { expect(p.title.length, p.title).toBeLessThanOrEqual(70); expect(p.description.length, p.path).toBeLessThanOrEqual(165); }
  });
});
