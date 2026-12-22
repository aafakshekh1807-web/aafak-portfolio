/**
 * Makes sample orders on the real backend (in-memory database) and saves every reply the preview needs.
 *   NODE_ENV=test npx tsx client/preview/capture.ts
 */
import { writeFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { orders, orderStatusHistory, payments, notifications } from '../../server/src/db/schema.ts';
import { setup } from '../../server/test/helpers.ts';

process.env.TEST_DATABASE_URL = '';
const c = await setup(), DAY = 86_400_000, cookie = await c.login() as any;
await c.set('payments', { upiEnabled: true, upiId: 'sample@upi', upiPayeeName: 'AssignArt (sample)' });
const adm = async (method: 'get' | 'post', path: string, body?: object) => { const r = await (c.api as any)[method](`/api/admin${path}`).set(cookie).set('X-Forwarded-For', c.from()).send(body); if (r.status >= 300) throw new Error(`${path} ${r.status} ${r.text.slice(0, 300)}`); return r.body; };
const mine = async (auth: any, path: string, body: object) => { const r = await c.api.post(`/api/my-order/${path}`).set(auth).set('X-Forwarded-For', c.from()).send(body); if (r.status >= 300) throw new Error(`${path} ${r.text.slice(0, 300)}`); return r.body; };

const samples = [
  { days: 9, name: 'Riya', audience: 'school', slug: 'project-file', title: 'Water harvesting in Rajasthan', about: 'Project file with maps, photos and a survey page.', subject: 'Geography', pages: 20, pay: 'cod', to: ['confirmed', 'in_progress', 'quality_check', 'ready', 'out_for_delivery', 'delivered'], collect: true, phone: '9000000001', at: 'Sardarpura' },
  { days: 6, name: 'Kabir', audience: 'school', slug: 'practical-file', title: 'Physics practicals', about: 'Twelve experiments with aim, apparatus, observations and result.', subject: 'Physics', pages: 30, pay: 'cod', to: ['confirmed', 'in_progress'], phone: '9000000002', at: 'Shastri Nagar' },
  { days: 4, name: 'Meera', audience: 'school', slug: 'assignment', title: 'Chapter 4 questions', about: 'Fifteen long answers with diagrams.', subject: 'Biology', pages: 14, pay: 'cod', to: ['confirmed'], collect: false, phone: '9000000003', at: 'Paota' },
  { days: 2, name: 'Arjun', audience: 'college', slug: 'project-report', title: 'Library management system', about: 'Project report as per the college format, with screenshots and references.', subject: 'Software engineering', pages: 45, quote: [['45 pages typed and formatted', 112500], ['Spiral binding', 15000]], phone: '9000000004', at: 'Ratanada' },
  { days: 1, name: 'Sana', audience: 'school', slug: 'homework', title: 'Holiday homework', about: 'Worksheets for two chapters.', subject: 'Mathematics', pages: 10, pay: 'upi', upi: '400000000001', phone: '9000000005', at: 'Chopasni' },
  { days: 0, name: 'Dev', audience: 'college', slug: 'assignment', title: 'Marketing case study', about: 'Case study of a local brand in 12 to 15 pages.', subject: 'Marketing', pages: 15, phone: '9000000006', at: 'Basni' },
] as const;
const demo: { ref: string; phone: string; order: any }[] = [];
for (const s of samples as readonly any[]) {
  const svc = c.service(s.slug), est = s.audience === 'college' ? null : (await c.api.post('/api/pricing/estimate').set('X-Forwarded-For', c.from()).send({ serviceId: svc.id, audience: 'school', pages: s.pages, quantity: 1, deadline: new Date(Date.now() + 7 * DAY).toISOString(), materialBy: 'student', chargeIds: [], deliveryMethod: 'delivery' })).body.breakdown.totalPaise;
  const { ref, auth } = await c.place({ audience: s.audience, slug: s.slug, work: { subject: s.subject, workTitle: s.title, workDescription: s.about, pages: s.pages, workFormat: s.audience === 'college' ? 'printed' : 'handwritten' }, contact: { name: s.name, phone: s.phone, whatsapp: s.phone }, location: { address: `12 Sample Street, ${s.at}, Jodhpur`, pincode: '342003', lat: 26.2389 + s.days / 300, lng: 73.0243, source: 'gps' }, paymentMethod: s.pay ?? null, expectedTotalPaise: est });
  const id = await c.findId(cookie, ref);
  for (const status of s.to ?? []) await adm('post', `/orders/${id}/status`, { status, note: '' });
  if (s.collect) { const p = (await adm('get', `/orders/${id}`)).payments[0]; await adm('post', `/payments/${p.id}/collect`, { amountPaise: est, note: '' }); }
  if (s.quote) await adm('post', `/orders/${id}/quotation`, { lines: s.quote.map(([label, amountPaise]: any) => ({ label, amountPaise })), message: 'Includes one round of corrections.', validUntil: new Date(Date.now() + 3 * DAY).toISOString() });
  if (s.upi) await mine(auth, 'upi', { reference: s.upi, choice: 'full', screenshot: null });
  // Spread the samples over the last few days.
  const at = new Date(Date.now() - s.days * DAY - 3_600_000);
  await c.db.update(orders).set({ createdAt: at }).where(eq(orders.id, id));
  await c.db.update(notifications).set({ createdAt: at }).where(eq(notifications.orderId, id));
  const h = await c.db.select().from(orderStatusHistory).where(eq(orderStatusHistory.orderId, id));
  for (const [i, x] of h.sort((a, b) => a.id - b.id).entries()) await c.db.update(orderStatusHistory).set({ createdAt: new Date(at.getTime() + i * Math.min(1, s.days / h.length) * DAY) }).where(eq(orderStatusHistory.id, x.id));
  if (s.collect) await c.db.update(payments).set({ paidAt: new Date(at.getTime() + 6 * DAY) }).where(eq(payments.orderId, id));
  demo.push({ ref, phone: s.phone, order: await c.mine(auth) });
}
await c.api.post('/api/contact').set('X-Forwarded-For', c.from()).send({ name: 'Sample parent', phone: '9000000007', message: 'Do you make chemistry practical files for Class 12?', website: '' });

const admin: Record<string, unknown> = {};
const ids = (await adm('get', '/orders')).rows.map((r: any) => r.id);
for (const p of ['/me', '/overview', '/orders', '/orders?quote=1', '/payments', '/payments?status=pending_verification', '/payments?status=pending_collection', '/payments?status=paid', '/locations', '/messages', '/students', '/files', '/analytics?days=7', '/analytics?days=30', '/analytics?days=90', '/audit', '/services', '/integrations', ...['serviceArea', 'payments', 'business', 'content', 'templates'].map((k) => `/settings/${k}`), ...ids.map((i: string) => `/orders/${i}`)]) admin[p] = await adm('get', p);
(admin['/me'] as any).admin = { ...(admin['/me'] as any).admin, name: 'Preview admin', email: 'preview@example.com' };
(admin['/audit'] as any).rows.forEach((r: any) => { r.adminEmail = 'preview@example.com'; r.ip = ''; });
const site = (await c.api.get('/api/site')).body;
const text = JSON.stringify({ capturedAt: new Date().toISOString(), site, demo, admin }).replaceAll('admin@example.test', 'preview@example.com').replaceAll('Test admin', 'Preview admin').replace(/<svg xmlns[^]*?<\/svg>\\n/g, '');
writeFileSync(new URL('./data.json', import.meta.url), text);
console.log(`${demo.length} sample orders, ${Math.round(text.length / 1024)} KB`);
await c.close(); process.exit(0);
