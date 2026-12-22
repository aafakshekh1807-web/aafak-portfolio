import express, { Router, type Request } from 'express';
import multer from 'multer';
import { readFile, rm } from 'node:fs/promises';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  contactMessageSchema, createOrderSchema, estimateSchema, locationSchema, PAYMENT_METHODS, razorpayVerifySchema, trackSchema, UPLOAD_MAX_BYTES, UPLOAD_MAX_FILES, upiSubmitSchema,
} from '@assignart/shared';
import { config, integrations } from '../config.ts';
import type { Db } from '../db/index.ts';
import { contactMessages, orderFiles, orders } from '../db/schema.ts';
import { AppError, badRequest } from '../lib/errors.ts';
import { randomToken, sha256, signOrderAccess, verifyOrderAccess } from '../lib/crypto.ts';
import { checkFile } from '../lib/fileCheck.ts';
import { limiter } from '../lib/limits.ts';
import { param, parse, uuidParam } from '../lib/http.ts';
import { removeStored, storeFile, tmpDir } from '../lib/storage.ts';
import { autocomplete, geocode, placeDetails } from '../integrations/maps.ts';
import { webhookSignatureValid } from '../integrations/razorpay.ts';
import { createOrder, requestLocation, resolveLocation, respondToQuotation, studentView } from '../services/orders.ts';
import { notify } from '../services/outbox.ts';
import { availableMethods, handleRazorpayWebhook, lockOrder, setPaymentMethod, startRazorpay, submitUpi, verifyCheckout } from '../services/payments.ts';
import { effectiveMode, loadCatalog, priceRequest } from '../services/pricing.ts';
import { getSetting } from '../services/settings.ts';

/** Mounted before express.json() because the signature covers the exact raw bytes. */
export function webhookRouter(db: Db) {
  const r = Router();
  r.post('/razorpay', express.raw({ type: '*/*', limit: '1mb' }), async (req, res) => {
    const raw = req.body as Buffer;
    if (!Buffer.isBuffer(raw) || !webhookSignatureValid(raw, String(req.headers['x-razorpay-signature'] ?? ''))) {
      throw new AppError(400, 'BAD_SIGNATURE', 'Invalid signature.');
    }
    // Older deliveries may lack the event header; the body hash still identifies an exact repeat.
    const eventId = String(req.headers['x-razorpay-event-id'] ?? '') || `body:${sha256(raw)}`;
    res.json({ result: await handleRazorpayWebhook(db, eventId, JSON.parse(raw.toString('utf8'))) });
  });
  return r;
}

/** Everything the public pages need. Also inlined into the HTML so the first paint has real prices and copy. */
export async function sitePayload(db: Db) {
    const [business, payments, area, content, catalog] = await Promise.all([
      getSetting(db, 'business'), getSetting(db, 'payments'), getSetting(db, 'serviceArea'), getSetting(db, 'content'), loadCatalog(db, { activeOnly: true }),
    ]);
    return {
      business, content, serviceArea: { label: area.label, center: area.center, radiusKm: area.radiusKm },
      payments: { methods: availableMethods(payments), advancePercent: payments.advanceEnabled ? payments.advancePercent : null, advanceRequiredForCod: payments.advanceEnabled && payments.advanceRequiredForCod },
      maps: { browserKey: config.google.mapsBrowserKey || null, lookup: integrations.mapsServer() },
      services: catalog.map((s) => ({
        id: s.id, slug: s.slug, name: s.name, category: s.category, description: s.description, forSchool: s.forSchool, forCollege: s.forCollege,
        schoolMode: effectiveMode(s, 'school'), ratePaise: s.pricing.ratePaise, minPages: s.pricing.minPages, isSample: s.pricing.isSample,
        charges: s.charges.map((c) => ({ id: c.id, kind: c.kind, label: c.label, amountType: c.amountType, amount: c.amount, optional: c.optional, withinHours: c.withinHours, minPages: c.minPages })),
      })),
    };
}
export type SitePayload = Awaited<ReturnType<typeof sitePayload>>;

export function publicRouter(db: Db) {
  const r = Router();

  r.get('/health', async (_req, res) => { await db.select({ id: orders.id }).from(orders).limit(1); res.json({ ok: true }); });

  r.get('/site', async (_req, res) => { res.json(await sitePayload(db)); });

  r.post('/pricing/estimate', limiter(1, 120, 'Too many price checks. Wait a minute and try again.'), async (req, res) => {
    const p = await priceRequest(db, parse(estimateSchema, req.body));
    res.json({ mode: p.mode, breakdown: p.breakdown, isSample: p.isSample });
  });

  // ---- Location ----
  const mapsLimit = limiter(10, 60, 'Too many address lookups. Please type the address.');
  r.post('/location/check', mapsLimit, async (req, res) => {
    const l = await resolveLocation(db, parse(locationSchema, req.body));
    res.json({ status: l.areaStatus, distanceKm: l.distanceKm });
  });
  r.get('/location/reverse', mapsLimit, async (req, res) => {
    const q = parse(z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }), req.query);
    res.json({ result: await geocode(q) });
  });
  const session = z.string().regex(/^[\w-]{10,64}$/);
  r.get('/location/autocomplete', limiter(10, 200, 'Too many address lookups. Please type the address.'), async (req, res) => {
    const q = parse(z.object({ q: z.string().trim().min(3).max(200), session }), req.query);
    const area = await getSetting(db, 'serviceArea');
    res.json({ suggestions: await autocomplete(q.q, area.center, q.session) });
  });
  r.get('/location/place/:placeId', mapsLimit, async (req, res) => {
    const q = parse(z.object({ session }), req.query);
    res.json({ result: await placeDetails(param(req, 'placeId'), q.session) });
  });

  // ---- Uploads ----
  const upload = multer({ dest: tmpDir, limits: { fileSize: UPLOAD_MAX_BYTES, files: 1, fields: 2 } });
  r.post('/uploads', limiter(60, 60, 'Too many uploads. Please try again in an hour.'), upload.single('file'), async (req, res) => {
    const file = req.file;
    if (!file) throw badRequest('NO_FILE', 'Choose a file to upload.');
    try {
      const name = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[\u0000-\u001f\u007f/\\]/g, '').slice(-180) || 'file';
      const data = await readFile(file.path);
      const check = checkFile(name, file.mimetype, data);
      if (!check.ok) throw new AppError(415, 'FILE_REJECTED', check.message);
      const token = randomToken();
      const storageKey = await storeFile(file.path, check.ext);
      const [row] = await db.insert(orderFiles).values({ uploadTokenHash: sha256(token), storageKey, originalName: name, mimeType: check.mime, sizeBytes: data.length, sha256: sha256(data) }).returning();
      res.status(201).json({ id: row!.id, token, name, size: data.length });
    } finally { await rm(file.path, { force: true }); }
  });
  /** Only the uploader (who holds the token) can remove a file, and only before an order uses it. */
  r.delete('/uploads/:id', async (req, res) => {
    const [row] = await db.select().from(orderFiles).where(and(eq(orderFiles.id, uuidParam(req)), eq(orderFiles.uploadTokenHash, sha256(String(req.headers['x-upload-token'] ?? '')))));
    if (row && !row.orderId) { await db.delete(orderFiles).where(eq(orderFiles.id, row.id)); await removeStored(row.storageKey); }
    res.status(204).end();
  });

  // ---- Orders ----
  r.post('/orders', limiter(60, 20, 'Too many orders from this connection. Please try again later or message us on WhatsApp.'), async (req, res) => {
    const input = parse(createOrderSchema, req.body);
    if (input.files.length > UPLOAD_MAX_FILES) throw badRequest('TOO_MANY_FILES', `Attach up to ${UPLOAD_MAX_FILES} files.`);
    const { order, created } = await createOrder(db, input);
    res.status(created ? 201 : 200).json({ ref: order.ref, accessToken: signOrderAccess(order.id) });
  });

  r.post('/track',
    limiter(15, 20, 'Too many tries. Please wait 15 minutes.'),
    limiter(60, 10, 'Too many tries for this order. Please wait an hour.', (req) => String(req.body?.ref ?? '').toUpperCase().slice(0, 20)),
    async (req, res) => {
      const { ref, phone } = parse(trackSchema, req.body);
      const [order] = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.ref, ref), eq(orders.contactPhone, phone)));
      // One message for both cases, so this cannot be used to test which order IDs exist.
      if (!order) throw new AppError(404, 'NO_MATCH', 'No order matches that ID and mobile number. Check both and try again.');
      res.json({ ref, accessToken: signOrderAccess(order.id) });
    });

  /** Every student route below needs the signed token from /orders or /track, and only ever touches that one order. */
  const access = (req: Request): string => {
    const id = verifyOrderAccess(String(req.headers.authorization ?? '').replace(/^Bearer /, ''));
    if (!id) throw new AppError(401, 'ACCESS_EXPIRED', 'Enter your order ID and mobile number again.');
    return id;
  };
  const respond = async (id: string, res: express.Response) => { res.set('Cache-Control', 'no-store').json({ order: await studentView(db, id) }); };

  r.get('/my-order', async (req, res) => respond(access(req), res));
  r.post('/my-order/quotation', async (req, res) => {
    const id = access(req);
    const b = parse(z.object({ quotationId: z.uuid(), accept: z.boolean() }), req.body);
    await db.transaction((tx) => respondToQuotation(tx, id, b.quotationId, b.accept));
    await respond(id, res);
  });
  r.post('/my-order/payment-method', async (req, res) => {
    const id = access(req);
    const b = parse(z.object({ method: z.enum(PAYMENT_METHODS) }), req.body);
    await db.transaction(async (tx) => setPaymentMethod(tx, await lockOrder(tx, id), b.method));
    await respond(id, res);
  });
  r.post('/my-order/location', limiter(60, 10, 'Too many address changes. Please try again later.'), async (req, res) => {
    const id = access(req);
    await requestLocation(db, id, parse(locationSchema, req.body));
    await respond(id, res);
  });
  const payLimit = limiter(15, 30, 'Too many payment attempts. Please wait a few minutes.');
  r.post('/my-order/razorpay', payLimit, async (req, res) => {
    const id = access(req);
    const b = parse(z.object({ choice: z.enum(['full', 'advance']).default('full') }), req.body);
    const p = await startRazorpay(db, id, b.choice);
    const [o] = await db.select().from(orders).where(eq(orders.id, id));
    res.json({ ...p, keyId: config.razorpay.keyId, prefill: { name: o!.contactName, contact: `+91${o!.contactPhone}`, email: o!.contactEmail } });
  });
  r.post('/my-order/razorpay/verify', payLimit, async (req, res) => {
    const id = access(req);
    const { state } = await verifyCheckout(db, id, parse(razorpayVerifySchema, req.body));
    res.json({ state, order: await studentView(db, id) });
  });
  r.post('/my-order/upi', payLimit, async (req, res) => {
    const id = access(req);
    const b = parse(upiSubmitSchema, req.body);
    await db.transaction((tx) => submitUpi(tx, id, b));
    await respond(id, res);
  });

  r.post('/contact', limiter(60, 5, 'Too many messages. Please use WhatsApp.'), async (req, res) => {
    const { website: _honeypot, ...m } = parse(contactMessageSchema, req.body);
    await db.transaction(async (tx) => { await tx.insert(contactMessages).values(m); await notify(tx, 'message', `Message from ${m.name}`); });
    res.status(201).json({ ok: true });
  });
  return r;
}
