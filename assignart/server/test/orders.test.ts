import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { orders, orderFiles } from '../src/db/schema.ts';
import { signOrderAccess } from '../src/lib/crypto.ts';
import { removeAbandonedUploads } from '../src/services/cleanup.ts';
import { setup, type Ctx } from './helpers.ts';

let t: Ctx;
beforeAll(async () => { t = await setup(); });
afterAll(() => t.close());
const post = (path: string, body: object) => t.api.post(path).set('X-Forwarded-For', t.from()).send(body);
const PDF = Buffer.from('%PDF-1.4\n%test');

describe('estimate', () => {
  const est = (over = {}) => post('/api/pricing/estimate', { serviceId: t.service('assignment').id, audience: 'school', pages: 10, deadline: new Date(Date.now() + 7 * 86_400_000).toISOString(), ...over });
  it('prices school work and marks sample rates', async () => { expect((await est()).body).toMatchObject({ mode: 'per_page', isSample: true, breakdown: { totalPaise: 10_000 } }); });
  it('never prices college work', async () => { expect((await est({ audience: 'college' })).body).toEqual({ mode: 'quotation', breakdown: null, isSample: false }); });
  it('rejects a deadline that is too soon', async () => { const r = await est({ deadline: new Date(Date.now() + 3_600_000).toISOString() }); expect([r.status, r.body.error.code]).toEqual([400, 'DEADLINE_TOO_SOON']); });
  it('rejects bad page counts', async () => { for (const pages of [0, -1, 1.5, 5000]) expect((await est({ pages })).status).toBe(422); });
});

describe('placing an order', () => {
  it('creates one with a non-sequential reference', async () => {
    const { ref, auth } = await t.place();
    expect(ref).toMatch(/^AA-[A-Z0-9]{10}$/);
    expect(await t.mine(auth)).toMatchObject({ ref, status: 'received', paymentState: 'unpaid', paymentMethod: 'cod', totalPaise: 10_000, location: { pincode: '342003', areaStatus: 'inside' } });
  });
  it('charges the same for every class', async () => {
    for (const classLevel of [8, 12]) expect((await post('/api/orders', t.order({ academic: { audience: 'school', classLevel } }))).status).toBe(201);
  });
  it('refuses a price the client made up', async () => {
    const r = await post('/api/orders', t.order({ expectedTotalPaise: 100 }));
    expect(r.status).toBe(409);
    expect(r.body.error).toMatchObject({ code: 'PRICE_CHANGED', details: { breakdown: { totalPaise: 10_000 } } });
  });
  it('ignores a totalPaise field entirely', async () => { const { auth } = await t.place({ totalPaise: 1 }); expect((await t.mine(auth)).totalPaise).toBe(10_000); });
  it('returns the same order for a repeated or simultaneous submit', async () => {
    const body = t.order();
    const rs = await Promise.all([post('/api/orders', body), post('/api/orders', body), post('/api/orders', body)]);
    expect(new Set(rs.map((r) => r.body.ref)).size).toBe(1);
    expect(await t.db.select().from(orders).where(eq(orders.idempotencyKey, body.idempotencyKey))).toHaveLength(1);
  });
  it('reports every invalid field by path', async () => {
    const r = await post('/api/orders', t.order({ contact: { name: '', phone: '12', consent: false }, work: { workTitle: '' } }));
    expect(r.status).toBe(422);
    expect(Object.keys(r.body.error.details.fields)).toEqual(expect.arrayContaining(['contact.name', 'contact.phone', 'contact.consent', 'work.workTitle']));
  });
  it('rejects classes outside 8 to 12', async () => { expect((await post('/api/orders', t.order({ academic: { audience: 'school', classLevel: 7 } }))).status).toBe(422); });
  it('refuses addresses outside the service area on the server', async () => {
    const r = await post('/api/orders', t.order({ location: { address: 'MI Road, Jaipur city', pincode: '342001', lat: 26.9124, lng: 75.7873, source: 'map' } }));
    expect(r.body.error.code).toBe('OUTSIDE_AREA');
    expect((await post('/api/orders', t.order({ location: { address: 'MI Road, Jaipur city', pincode: '302001' } }))).body.error.code).toBe('OUTSIDE_AREA');
  });
  it('follows a changed radius', async () => {
    await t.set('serviceArea', { radiusKm: 1 });
    expect((await post('/api/orders', t.order({ location: { address: 'Mandore Garden Road', pincode: '342007', lat: 26.35, lng: 73.03, source: 'map' } }))).body.error.code).toBe('OUTSIDE_AREA');
    await t.set('serviceArea', {});
  });
  it('allows collection without an address', async () => { expect((await t.mine((await t.place({ deliveryMethod: 'collection', location: null })).auth)).location).toBeNull(); });
  it('stops taking orders when paused', async () => {
    await t.set('business', { acceptingOrders: false });
    expect((await post('/api/orders', t.order())).body.error.code).toBe('ORDERS_PAUSED');
    await t.set('business', {});
  });
});

describe('uploads', () => {
  const up = (name: string, type: string, data: Buffer) => t.api.post('/api/uploads').set('X-Forwarded-For', t.from()).attach('file', data, { filename: name, contentType: type });
  it('accepts a real PDF and attaches it to one order only', async () => {
    const f = (await up('नोट्स.pdf', 'application/pdf', PDF)).body;
    expect(f.name).toBe('नोट्स.pdf');
    const files = [{ id: f.id, token: f.token }];
    const { auth } = await t.place({ files });
    expect((await t.mine(auth)).files).toEqual([{ name: 'नोट्स.pdf', size: PDF.length, purpose: 'reference' }]);
    expect((await post('/api/orders', t.order({ files }))).body.error.code).toBe('FILE_EXPIRED');
  });
  it('checks extension, MIME type and content together', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
    expect((await up('a.png', 'image/png', png)).status).toBe(201);
    for (const [n, m, d] of [['a.exe', 'application/pdf', PDF], ['a.pdf', 'text/html', PDF], ['a.pdf', 'application/pdf', Buffer.from('<script>')], ['a.jpg', 'image/jpeg', png], ['a.pdf', 'application/pdf', Buffer.alloc(0)],
      ['a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', Buffer.from('PK\x03\x04 just a zip')], ['a.svg', 'image/svg+xml', Buffer.from('<svg/>')]] as const) {
      expect((await up(n, m, d)).status, `${n} ${m}`).toBe(415);
    }
  });
  it('enforces the size limit', async () => { expect((await up('big.pdf', 'application/pdf', Buffer.concat([PDF, Buffer.alloc(15 * 1024 * 1024)]))).status).toBe(413); });
  it('needs the token to use or delete a file', async () => {
    const f = (await up('a.pdf', 'application/pdf', PDF)).body;
    expect((await post('/api/orders', t.order({ files: [{ id: f.id, token: 'x'.repeat(43) }] }))).body.error.code).toBe('FILE_EXPIRED');
    await t.api.delete(`/api/uploads/${f.id}`).set('X-Upload-Token', 'wrong');
    expect(await t.db.select().from(orderFiles).where(eq(orderFiles.id, f.id))).toHaveLength(1);
    await t.api.delete(`/api/uploads/${f.id}`).set('X-Upload-Token', f.token);
    expect(await t.db.select().from(orderFiles).where(eq(orderFiles.id, f.id))).toHaveLength(0);
  });
  it('cleans up files no order used, and only those', async () => {
    const kept = (await up('k.pdf', 'application/pdf', PDF)).body, loose = (await up('l.pdf', 'application/pdf', PDF)).body;
    await t.place({ files: [{ id: kept.id, token: kept.token }] });
    await removeAbandonedUploads(t.db, -1000);
    expect(await t.db.select().from(orderFiles).where(eq(orderFiles.id, kept.id))).toHaveLength(1);
    expect(await t.db.select().from(orderFiles).where(eq(orderFiles.id, loose.id))).toHaveLength(0);
  });
});

describe('tracking', () => {
  it('needs both the reference and the phone number', async () => {
    const { ref } = await t.place();
    expect((await post('/api/track', { ref: ref.toLowerCase(), phone: '+91 9829012345' })).status).toBe(200);
    const wrongPhone = await post('/api/track', { ref, phone: '9829099999' }), wrongRef = await post('/api/track', { ref: 'AA-2222222222', phone: '9829012345' });
    expect(wrongPhone.status).toBe(404);
    expect(wrongPhone.body).toEqual(wrongRef.body);
  });
  it('rejects missing, forged and expired tokens', async () => {
    const { auth } = await t.place();
    const token = auth.Authorization.slice(7);
    const [id, exp, sig] = token.split('.');
    const old = signOrderAccess(id!, Date.now() - 13 * 3_600_000);
    for (const bad of ['', 'x', `${id}.${Number(exp) + 1}.${sig}`, `00000000-0000-4000-8000-000000000000.${exp}.${sig}`, old]) expect((await t.api.get('/api/my-order').set('Authorization', `Bearer ${bad}`)).status).toBe(401);
  });
  it('limits guessing', async () => {
    const ip = '10.9.9.9', codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await t.api.post('/api/track').set('X-Forwarded-For', ip).send({ ref: 'AA-2222222222', phone: '9829012345' })).status);
    expect(codes.slice(0, 10).every((c) => c === 404)).toBe(true);
    expect(codes.at(-1)).toBe(429);
  });
  it('never includes internal fields', async () => {
    const { ref, auth } = await t.place();
    const cookie = await t.login(), id = await t.findId(cookie, ref);
    await t.api.post(`/api/admin/orders/${id}/notes`).set(cookie).send({ body: 'SECRET-NOTE' });
    const text = JSON.stringify(await t.mine(auth));
    for (const s of ['SECRET-NOTE', 'storageKey', 'idempotency', 'studentId', id]) expect(text).not.toContain(s);
  });
});

describe('address change', () => {
  it('waits for an admin, who can approve it', async () => {
    const { ref, auth } = await t.place();
    const next = { address: '7 Ratanada Circle, Jodhpur', pincode: '342011' };
    const r = await t.api.post('/api/my-order/location').set(auth).set('X-Forwarded-For', t.from()).send(next);
    expect(r.body.order).toMatchObject({ location: { pincode: '342003' }, requestedLocation: { pincode: '342011', areaStatus: 'unverified' } });
    const cookie = await t.login(), id = await t.findId(cookie, ref);
    const loc = (await t.api.get(`/api/admin/orders/${id}`).set(cookie)).body.locations.find((l: any) => l.state === 'requested');
    expect((await t.api.post(`/api/admin/locations/${loc.id}/review`).set(cookie).send({ approve: true })).status).toBe(200);
    expect(await t.mine(auth)).toMatchObject({ location: { pincode: '342011' }, requestedLocation: null });
    expect((await t.api.get('/api/admin/overview').set(cookie)).body.notifications.some((n: any) => n.type === 'location')).toBe(true);
  });
  it('is still checked against the service area', async () => {
    const { auth } = await t.place();
    expect((await t.api.post('/api/my-order/location').set(auth).set('X-Forwarded-For', t.from()).send({ address: 'MI Road, Jaipur city', pincode: '302001' })).body.error.code).toBe('OUTSIDE_AREA');
  });
});
