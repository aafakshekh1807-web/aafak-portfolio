import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { config } from '../src/config.ts';
import { payments } from '../src/db/schema.ts';
import { hmacHex } from '../src/lib/crypto.ts';
import { setup, type Ctx } from './helpers.ts';

let t: Ctx, fake: Server, seq = 0;
/** A stand-in for Razorpay's REST API. It proves our side of the contract, not the live integration. */
const remote = new Map<string, { id: string; order_id: string; status: string; amount: number }>();
let ordersMade = 0;
beforeAll(async () => {
  t = await setup();
  fake = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; }).on('end', () => {
      const send = (o: unknown, s = 200) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.headers.authorization !== 'Basic ' + Buffer.from('rzp_test_dummy:dummy-key-secret').toString('base64')) return send({}, 401);
      if (req.method === 'POST' && req.url === '/orders') { ordersMade++; const b = JSON.parse(body); return send({ id: `order_${++seq}`, amount: b.amount, currency: b.currency }); }
      const [, id, capture] = req.url!.match(/^\/payments\/(\w+)(\/capture)?$/) ?? [];
      const p = id && remote.get(id);
      if (!p) return send({}, 404);
      if (capture) p.status = 'captured';
      send(p);
    });
  });
  await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r));
  config.razorpay.apiBase = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
});
afterAll(async () => { fake.close(); await t.close(); });
beforeEach(() => t.set('payments', { upiEnabled: true, upiId: 'assignart@okaxis' }));

const as = (auth: object) => ({ post: (path: string, body: object = {}) => t.api.post(path).set(auth as any).set('X-Forwarded-For', t.from()).send(body) });
const hook = (body: object, eventId: string, secret = 'dummy-webhook-secret') => {
  const raw = JSON.stringify(body, null, 1); // Deliberately not how JSON.stringify would re-serialise it.
  return t.api.post('/api/webhooks/razorpay').set('Content-Type', 'application/json').set('X-Razorpay-Signature', hmacHex(secret, raw)).set('X-Razorpay-Event-Id', eventId).send(raw);
};
const captured = (order_id: string, id: string, amount: number, event = 'payment.captured') => ({ event, payload: { payment: { entity: { id, order_id, amount, status: 'captured' } } } });

describe('Razorpay', () => {
  const start = async (over = {}) => {
    const o = await t.place({ paymentMethod: 'razorpay', ...over });
    const p = (await as(o.auth).post('/api/my-order/razorpay')).body;
    return { ...o, p };
  };
  const verify = (o: { auth: object; p: any }, paymentId: string, secret = 'dummy-key-secret') =>
    as(o.auth).post('/api/my-order/razorpay/verify', { razorpay_order_id: o.p.razorpayOrderId, razorpay_payment_id: paymentId, razorpay_signature: hmacHex(secret, `${o.p.razorpayOrderId}|${paymentId}`) });

  it('uses the server amount and reuses an open payment', async () => {
    const before = ordersMade, o = await start();
    expect(o.p).toMatchObject({ amountPaise: 10_000, keyId: 'rzp_test_dummy' });
    expect(JSON.stringify(o.p)).not.toContain('dummy-key-secret');
    expect((await as(o.auth).post('/api/my-order/razorpay')).body.razorpayOrderId).toBe(o.p.razorpayOrderId);
    expect(ordersMade).toBe(before + 1);
  });
  it('confirms the order after a verified, captured payment', async () => {
    const o = await start();
    remote.set('pay_a', { id: 'pay_a', order_id: o.p.razorpayOrderId, status: 'authorized', amount: 10_000 });
    const r = await verify(o, 'pay_a');
    expect(r.body).toMatchObject({ state: 'paid', order: { status: 'confirmed', paymentState: 'paid', paidPaise: 10_000 } });
    expect(remote.get('pay_a')!.status).toBe('captured');
  });
  it('rejects a forged signature', async () => {
    const o = await start();
    const r = await verify(o, 'pay_x', 'wrong');
    expect(r.body.error.code).toBe('BAD_SIGNATURE');
    expect((await t.mine(o.auth)).paymentState).toBe('unpaid');
  });
  it('does not mark an uncaptured payment as paid', async () => {
    const o = await start();
    remote.set('pay_c', { id: 'pay_c', order_id: o.p.razorpayOrderId, status: 'created', amount: 10_000 });
    expect((await verify(o, 'pay_c')).body).toMatchObject({ state: 'processing', order: { paymentState: 'unpaid' } });
  });
  it("cannot be used with another order's payment", async () => {
    const a = await start(), b = await start();
    remote.set('pay_d', { id: 'pay_d', order_id: a.p.razorpayOrderId, status: 'captured', amount: 10_000 });
    expect((await verify({ auth: b.auth, p: a.p }, 'pay_d')).status).toBe(404);
  });
  it('processes a webhook once, even when repeated or racing the browser', async () => {
    const o = await start(), body = captured(o.p.razorpayOrderId, 'pay_e', 10_000);
    remote.set('pay_e', { id: 'pay_e', order_id: o.p.razorpayOrderId, status: 'captured', amount: 10_000 });
    await Promise.all([hook(body, 'evt_1'), hook(body, 'evt_1'), hook({ ...body, event: 'order.paid' }, 'evt_2'), verify(o, 'pay_e')]);
    expect((await hook(body, 'evt_1')).body.result).toBe('duplicate');
    const view = await t.mine(o.auth);
    expect(view).toMatchObject({ paidPaise: 10_000, paymentState: 'paid', status: 'confirmed' });
    expect(view.history.filter((h: any) => h.to === 'confirmed')).toHaveLength(1);
  });
  it('refuses webhooks with a wrong or missing signature', async () => {
    const o = await start(), body = captured(o.p.razorpayOrderId, 'pay_f', 10_000);
    expect((await hook(body, 'evt_3', 'wrong')).status).toBe(400);
    expect((await t.api.post('/api/webhooks/razorpay').send(body)).status).toBe(400);
    expect((await t.mine(o.auth)).paymentState).toBe('unpaid');
  });
  it('does not accept a different amount', async () => {
    const o = await start();
    await hook(captured(o.p.razorpayOrderId, 'pay_g', 100), 'evt_4');
    expect((await t.mine(o.auth)).paidPaise).toBe(0);
  });
  it('keeps the order payable after a failed attempt', async () => {
    const o = await start();
    await hook(captured(o.p.razorpayOrderId, 'pay_h', 10_000, 'payment.failed'), 'evt_5');
    expect((await as(o.auth).post('/api/my-order/razorpay')).body.razorpayOrderId).toBe(o.p.razorpayOrderId);
  });
});

describe('manual UPI', () => {
  it('stays pending until an admin approves, whatever was uploaded', async () => {
    const o = await t.place({ paymentMethod: 'upi' });
    expect((await t.mine(o.auth)).upi.full).toMatchObject({ upiId: 'assignart@okaxis', link: expect.stringContaining('am=100.00') });
    const shot = (await t.api.post('/api/uploads').set('X-Forwarded-For', t.from()).attach('file', Buffer.from([0xff, 0xd8, 0xff, 0]), { filename: 's.jpg', contentType: 'image/jpeg' })).body;
    const r = await as(o.auth).post('/api/my-order/upi', { reference: '412345678901', screenshot: { id: shot.id, token: shot.token } });
    expect(r.body.order).toMatchObject({ paymentState: 'pending_verification', paidPaise: 0, status: 'received' });

    const cookie = await t.login(), id = await t.findId(cookie, o.ref);
    const pay = (await t.api.get(`/api/admin/orders/${id}`).set(cookie)).body.payments[0];
    expect((await t.api.post(`/api/admin/payments/${pay.id}/review`).set(cookie).send({ approve: true })).body.order).toMatchObject({ paymentState: 'paid', status: 'confirmed' });
    expect((await t.api.post(`/api/admin/payments/${pay.id}/review`).set(cookie).send({ approve: false })).status).toBe(409);
  });
  it('blocks a reused reference but lets a rejected one be resubmitted', async () => {
    const a = await t.place({ paymentMethod: 'upi' }), b = await t.place({ paymentMethod: 'upi' });
    await as(a.auth).post('/api/my-order/upi', { reference: 'UTR99999999' });
    expect((await as(b.auth).post('/api/my-order/upi', { reference: 'utr99999999' })).body.error.code).toBe('REFERENCE_USED');
    const cookie = await t.login(), id = await t.findId(cookie, a.ref);
    const pay = (await t.api.get(`/api/admin/orders/${id}`).set(cookie)).body.payments[0];
    await t.api.post(`/api/admin/payments/${pay.id}/review`).set(cookie).send({ approve: false, note: 'Not in our bank statement' });
    expect(await t.mine(a.auth)).toMatchObject({ paymentState: 'unpaid', payments: [{ status: 'rejected', note: 'Not in our bank statement' }] });
    expect((await as(a.auth).post('/api/my-order/upi', { reference: 'UTR99999999' })).status).toBe(200);
  });
  it('is refused when switched off', async () => {
    await t.set('payments', { upiEnabled: false });
    const r = await t.api.post('/api/orders').set('X-Forwarded-For', t.from()).send(t.order({ paymentMethod: 'upi' }));
    expect(r.body.error.code).toBe('METHOD_UNAVAILABLE');
  });
});

describe('cash on delivery and advances', () => {
  const codRow = async (ref: string) => {
    const cookie = await t.login(), id = await t.findId(cookie, ref);
    const d = (await t.api.get(`/api/admin/orders/${id}`).set(cookie)).body;
    return { cookie, id, row: d.payments.find((p: any) => p.status === 'pending_collection') };
  };
  it('is unpaid until an admin records the cash, including part payments', async () => {
    const o = await t.place();
    let { cookie, row } = await codRow(o.ref);
    expect(row.amountPaise).toBe(10_000);
    expect((await t.api.post(`/api/admin/payments/${row.id}/collect`).set(cookie).send({ amountPaise: 20_000 })).status).toBe(400);
    await t.api.post(`/api/admin/payments/${row.id}/collect`).set(cookie).send({ amountPaise: 6_000 });
    expect(await t.mine(o.auth)).toMatchObject({ paymentState: 'partially_paid', paidPaise: 6_000 });
    ({ cookie, row } = await codRow(o.ref));
    expect(row.amountPaise).toBe(4_000);
    await t.api.post(`/api/admin/payments/${row.id}/collect`).set(cookie).send({ amountPaise: 4_000 });
    expect((await t.mine(o.auth)).paymentState).toBe('paid');
  });
  it('can be switched off', async () => {
    await t.set('payments', { codEnabled: false });
    expect((await t.api.post('/api/orders').set('X-Forwarded-For', t.from()).send(t.order())).body.error.code).toBe('METHOD_UNAVAILABLE');
  });
  it('has no advance unless the admin sets one', async () => { expect(await t.mine((await t.place()).auth)).toMatchObject({ due: { full: 0, advance: 0 } }); });
  it('applies the configured advance and leaves the rest in cash', async () => {
    await t.set('payments', { upiEnabled: true, upiId: 'a@okaxis', advanceEnabled: true, advancePercent: 30, advanceRequiredForCod: true });
    const o = await t.place();
    expect((await t.mine(o.auth)).due.full).toBe(3_000);
    expect((await codRow(o.ref)).row.amountPaise).toBe(7_000);
    await as(o.auth).post('/api/my-order/upi', { reference: 'ADV123456789' });
    const { cookie, id } = await codRow(o.ref);
    const pay = (await t.api.get(`/api/admin/orders/${id}`).set(cookie)).body.payments.find((p: any) => p.method === 'upi');
    await t.api.post(`/api/admin/payments/${pay.id}/review`).set(cookie).send({ approve: true });
    expect(await t.mine(o.auth)).toMatchObject({ status: 'confirmed', paymentState: 'partially_paid', paidPaise: 3_000, due: { full: 0 } });
    expect((await codRow(o.ref)).row.amountPaise).toBe(7_000);
    expect(await t.db.select().from(payments).where(eq(payments.status, 'pending_collection'))).toEqual(expect.arrayContaining([expect.objectContaining({ orderId: id })]));
  });
});

describe('college quotations', () => {
  const quote = async () => {
    const o = await t.place({ audience: 'college', slug: 'project-report' });
    const cookie = await t.login(), id = await t.findId(cookie, o.ref);
    const send = (over = {}) => t.api.post(`/api/admin/orders/${id}/quotation`).set(cookie).send({ lines: [{ label: 'Report', amountPaise: 90_000 }, { label: 'Student discount', amountPaise: -10_000 }], message: 'Includes binding', validUntil: new Date(Date.now() + 86_400_000).toISOString(), ...over });
    return { ...o, cookie, id, send };
  };
  it('goes from request to quotation to payment', async () => {
    const q = await quote();
    expect(await t.mine(q.auth)).toMatchObject({ pricingMode: 'quotation', totalPaise: null, quotation: null });
    expect((await as(q.auth).post('/api/my-order/razorpay')).body.error.code).toBe('NO_PRICE_YET');
    expect((await t.api.post(`/api/admin/orders/${q.id}/status`).set(q.cookie).send({ status: 'confirmed' })).body.error.code).toBe('NEEDS_QUOTATION');
    expect((await q.send()).status).toBe(200);
    const seen = await t.mine(q.auth);
    expect(seen).toMatchObject({ status: 'quotation_sent', quotation: { totalPaise: 80_000, status: 'sent' } });
    const yes = await as(q.auth).post('/api/my-order/quotation', { quotationId: seen.quotation.id, accept: true });
    expect(yes.body.order).toMatchObject({ status: 'payment_pending', totalPaise: 80_000 });
    expect((await as(q.auth).post('/api/my-order/quotation', { quotationId: seen.quotation.id, accept: false })).status).toBe(409);
    expect((await as(q.auth).post('/api/my-order/payment-method', { method: 'cod' })).body.order).toMatchObject({ status: 'confirmed', paymentState: 'unpaid' });
  });
  it('can be declined and re-quoted, and the old one cannot be accepted', async () => {
    const q = await quote();
    await q.send();
    const first = (await t.mine(q.auth)).quotation.id;
    await q.send({ lines: [{ label: 'Report', amountPaise: 70_000 }] });
    expect((await as(q.auth).post('/api/my-order/quotation', { quotationId: first, accept: true })).status).toBe(409);
    const second = (await t.mine(q.auth)).quotation;
    expect(second.totalPaise).toBe(70_000);
    expect((await as(q.auth).post('/api/my-order/quotation', { quotationId: second.id, accept: false })).body.order.status).toBe('under_review');
    expect((await q.send()).status).toBe(200);
  });
  it("cannot be answered with another student's access", async () => {
    const a = await quote(), b = await quote();
    await a.send();
    const id = (await t.mine(a.auth)).quotation.id;
    expect((await as(b.auth).post('/api/my-order/quotation', { quotationId: id, accept: true })).status).toBe(404);
  });
});
