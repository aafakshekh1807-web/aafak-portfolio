import { Router, type NextFunction, type Request, type Response } from 'express';
import { createReadStream } from 'node:fs';
import { and, asc, count, desc, eq, gt, gte, ilike, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import {
  businessSettingsSchema, collectSchema, contentSchema, fillTemplate, formatPaise, locationReviewSchema, loginSchema, noteSchema, ORDER_STATUS_LABEL, ORDER_STATUSES, orderEditSchema,
  passwordSchema, PAYMENT_STATES, paymentReviewSchema, paymentSettingsSchema, profileSchema, quotationSchema, serviceAreaSchema, serviceSchema, statusUpdateSchema, templatesSchema, whatsappLink,
} from '@assignart/shared';
import { config, integrations } from '../config.ts';
import type { Db, Tx } from '../db/index.ts';
import {
  admins, adminSessions, auditLogs, chargeRules, contactMessages, notifications, orderFiles, orderLocations, orderNotes, orders, orderStatusHistory, payments, pricingRules, quotations, services, students, syncJobs,
} from '../db/schema.ts';
import { AppError, conflict, notFound } from '../lib/errors.ts';
import { hashPassword, randomToken, sha256, verifyPassword } from '../lib/crypto.ts';
import { toCsv } from '../lib/csv.ts';
import { limiter } from '../lib/limits.ts';
import { parse, uuidParam } from '../lib/http.ts';
import { storedPath } from '../lib/storage.ts';
import { changeStatus, reviewLocation, sendQuotation } from '../services/orders.ts';
import { enqueueSync } from '../services/outbox.ts';
import { amountDue, collectCod, lockOrder, reviewUpi } from '../services/payments.ts';
import { loadCatalog } from '../services/pricing.ts';
import { getSetting, saveSetting, type AllSettings } from '../services/settings.ts';
import { processSyncQueue, retryFailed } from '../services/sync.ts';

const COOKIE = config.isProd ? '__Host-aa_admin' : 'aa_admin';
const SESSION_MS = 12 * 60 * 60_000;
type Admin = typeof admins.$inferSelect;
declare module 'express-serve-static-core' { interface Request { admin?: Admin } }

const readCookie = (req: Request) => {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
};
const cookieOptions = { httpOnly: true, sameSite: 'strict' as const, secure: config.isProd, path: '/' };
const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const PAGE = 25;

export function adminRouter(db: Db) {
  const r = Router();

  // SameSite=Strict already stops cross-site requests; the Origin check is a second, independent layer.
  r.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method)) {
      const origin = req.headers.origin;
      const allowed = [`${req.protocol}://${req.headers.host}`, config.siteUrl, ...(config.isProd ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'])];
      if (origin && !allowed.includes(origin)) throw new AppError(403, 'BAD_ORIGIN', 'This request came from another site.');
    }
    next();
  });

  // ---------- Session ----------
  // Verified against even when the email is unknown, so timing does not reveal which accounts exist.
  const decoy = hashPassword(randomToken());
  r.post('/login', limiter(15, 10, 'Too many sign-in attempts. Please wait 15 minutes.'), async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const [admin] = await db.select().from(admins).where(eq(admins.email, email));
    const ok = await verifyPassword(password, admin?.passwordHash ?? (await decoy));
    if (!admin || !admin.active || !ok) {
      await db.insert(auditLogs).values({ adminId: admin?.id, adminEmail: email.slice(0, 200), action: 'login.failed', ip: req.ip ?? '' });
      throw new AppError(401, 'BAD_LOGIN', 'That email and password do not match.');
    }
    const token = randomToken();
    await db.transaction(async (tx) => {
      await tx.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
      await tx.insert(adminSessions).values({ tokenHash: sha256(token), adminId: admin.id, expiresAt: new Date(Date.now() + SESSION_MS) });
      await tx.update(admins).set({ lastLoginAt: new Date() }).where(eq(admins.id, admin.id));
      await tx.insert(auditLogs).values({ adminId: admin.id, adminEmail: admin.email, action: 'login', ip: req.ip ?? '' });
    });
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS }).json({ admin: { name: admin.name, email: admin.email } });
  });

  // ---------- Everything below this line requires a valid session ----------
  r.use(async (req: Request, _res: Response, next: NextFunction) => {
    const token = readCookie(req);
    const [row] = token ? await db.select().from(adminSessions).innerJoin(admins, eq(admins.id, adminSessions.adminId))
      .where(and(eq(adminSessions.tokenHash, sha256(token)), gt(adminSessions.expiresAt, new Date()), eq(admins.active, true))) : [];
    if (!row) throw new AppError(401, 'SIGN_IN', 'Please sign in.');
    req.admin = row.admins;
    next();
  });

  const audit = (tx: Tx | Db, req: Request, action: string, target = '', details?: Record<string, unknown>) =>
    tx.insert(auditLogs).values({ adminId: req.admin!.id, adminEmail: req.admin!.email, action, target, details, ip: req.ip ?? '' });

  r.get('/me', (req, res) => { res.json({ admin: { name: req.admin!.name, email: req.admin!.email, lastLoginAt: req.admin!.lastLoginAt } }); });
  r.post('/logout', async (req, res) => {
    await db.delete(adminSessions).where(eq(adminSessions.tokenHash, sha256(readCookie(req))));
    res.clearCookie(COOKIE, cookieOptions).status(204).end();
  });
  r.patch('/me', async (req, res) => {
    const { name } = parse(profileSchema, req.body);
    await db.update(admins).set({ name }).where(eq(admins.id, req.admin!.id));
    res.json({ ok: true });
  });
  r.post('/me/password', limiter(15, 10, 'Too many attempts. Please wait 15 minutes.'), async (req, res) => {
    const b = parse(passwordSchema, req.body);
    if (!(await verifyPassword(b.currentPassword, req.admin!.passwordHash))) throw new AppError(422, 'VALIDATION', 'Your current password is not right.', { fields: { currentPassword: 'This is not your current password' } });
    const passwordHash = await hashPassword(b.newPassword);
    await db.transaction(async (tx) => {
      await tx.update(admins).set({ passwordHash }).where(eq(admins.id, req.admin!.id));
      // Every other signed-in device is signed out.
      await tx.delete(adminSessions).where(and(eq(adminSessions.adminId, req.admin!.id), sql`${adminSessions.tokenHash} <> ${sha256(readCookie(req))}`));
      await audit(tx, req, 'password.change');
    });
    res.json({ ok: true });
  });

  // ---------- Overview and analytics ----------
  r.get('/overview', async (_req, res) => {
    const [byStatus, pay, recent, notes, unread, sample, messages, moves] = await Promise.all([
      db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
      db.select({ status: payments.status, n: count(), sum: sql<string>`coalesce(sum(${payments.amountPaise}), 0)` }).from(payments).groupBy(payments.status),
      db.select({ id: orders.id, ref: orders.ref, name: orders.contactName, title: orders.workTitle, serviceName: orders.serviceName, status: orders.status, paymentState: orders.paymentState, totalPaise: orders.totalPaise, deadline: orders.deadline, createdAt: orders.createdAt })
        .from(orders).where(sql`${orders.status} not in ('delivered', 'cancelled')`).orderBy(asc(orders.deadline)).limit(8),
      db.select().from(notifications).orderBy(desc(notifications.id)).limit(12),
      db.select({ n: count() }).from(notifications).where(isNull(notifications.readAt)),
      db.select({ name: services.name }).from(pricingRules).innerJoin(services, eq(services.id, pricingRules.serviceId)).where(and(eq(pricingRules.isSample, true), eq(services.active, true))),
      db.select({ n: count() }).from(contactMessages).where(isNull(contactMessages.handledAt)),
      db.select({ n: count() }).from(orderLocations).where(eq(orderLocations.state, 'requested')),
    ]);
    const n = (...s: string[]) => byStatus.filter((x) => s.includes(x.status)).reduce((t, x) => t + x.n, 0);
    const p = (s: string) => pay.find((x) => x.status === s);
    res.json({
      orders: {
        total: byStatus.reduce((t, x) => t + x.n, 0), new: n('received'), pending: n('under_review', 'quotation_sent', 'payment_pending'),
        inProgress: n('confirmed', 'in_progress', 'quality_check', 'ready', 'out_for_delivery'), completed: n('delivered'), cancelled: n('cancelled'),
      },
      payments: { toVerify: p('pending_verification')?.n ?? 0, toCollectPaise: Number(p('pending_collection')?.sum ?? 0), revenuePaise: Number(p('paid')?.sum ?? 0) },
      dueSoon: recent, notifications: notes, unread: unread[0]!.n, samplePricing: sample.map((s) => s.name), openMessages: messages[0]!.n, locationRequests: moves[0]!.n,
    });
  });

  r.post('/notifications/read', async (_req, res) => {
    await db.update(notifications).set({ readAt: new Date() }).where(isNull(notifications.readAt));
    res.json({ ok: true });
  });

  r.get('/analytics', async (req, res) => {
    const { days } = parse(z.object({ days: z.coerce.number().int().refine((d) => [7, 30, 90].includes(d)).default(30) }), req.query);
    // Days are counted in Indian time, whatever time zone the server runs in.
    const day = (col: typeof orders.createdAt | typeof payments.paidAt) => sql<string>`to_char(${col} at time zone 'Asia/Kolkata', 'YYYY-MM-DD')`;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const first = new Date(Date.parse(today) - (days - 1) * 86_400_000).toISOString().slice(0, 10);
    const from = new Date(`${first}T00:00:00+05:30`);
    const od = day(orders.createdAt), pd = day(payments.paidAt);
    const [perDay, revenue, byService, byAudience] = await Promise.all([
      db.select({ day: od, n: count() }).from(orders).where(gte(orders.createdAt, from)).groupBy(sql`1`),
      db.select({ day: pd, sum: sql<string>`sum(${payments.amountPaise})` }).from(payments).where(and(eq(payments.status, 'paid'), gte(payments.paidAt, from))).groupBy(sql`1`),
      db.select({ name: orders.serviceName, n: count() }).from(orders).where(gte(orders.createdAt, from)).groupBy(orders.serviceName).orderBy(desc(count())),
      db.select({ audience: orders.audience, n: count() }).from(orders).where(gte(orders.createdAt, from)).groupBy(orders.audience),
    ]);
    const series = Array.from({ length: days }, (_, i) => new Date(Date.parse(first) + i * 86_400_000).toISOString().slice(0, 10));
    res.json({
      days: series.map((d) => ({ day: d, orders: perDay.find((x) => x.day === d)?.n ?? 0, revenuePaise: Number(revenue.find((x) => x.day === d)?.sum ?? 0) })),
      byService, byAudience,
    });
  });

  // ---------- Orders ----------
  const orderFilter = z.object({
    q: z.string().trim().max(100).default(''), status: z.enum(ORDER_STATUSES).optional(), payment: z.enum(PAYMENT_STATES).optional(),
    audience: z.enum(['school', 'college']).optional(), quote: z.enum(['1']).optional(), page: z.coerce.number().int().min(1).default(1),
  });
  const orderWhere = (f: z.output<typeof orderFilter>): SQL | undefined => and(
    f.q ? or(ilike(orders.ref, like(f.q)), ilike(orders.contactName, like(f.q)), ilike(orders.contactPhone, like(f.q)), ilike(orders.workTitle, like(f.q)), ilike(orders.subject, like(f.q))) : undefined,
    f.status ? eq(orders.status, f.status) : undefined, f.payment ? eq(orders.paymentState, f.payment) : undefined,
    f.audience ? eq(orders.audience, f.audience) : undefined, f.quote ? eq(orders.pricingMode, 'quotation') : undefined,
  );
  r.get('/orders', async (req, res) => {
    const f = parse(orderFilter, Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')));
    const where = orderWhere(f);
    const [rows, total] = await Promise.all([
      db.select({ id: orders.id, ref: orders.ref, name: orders.contactName, phone: orders.contactPhone, title: orders.workTitle, serviceName: orders.serviceName, audience: orders.audience, status: orders.status, paymentState: orders.paymentState, pricingMode: orders.pricingMode, totalPaise: orders.totalPaise, deadline: orders.deadline, createdAt: orders.createdAt })
        .from(orders).where(where).orderBy(desc(orders.createdAt)).limit(PAGE).offset((f.page - 1) * PAGE),
      db.select({ n: count() }).from(orders).where(where),
    ]);
    res.json({ rows, total: total[0]!.n, page: f.page, pageSize: PAGE });
  });

  const orderDetail = async (id: string) => {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    if (!order) throw notFound('This order');
    const reviewer = alias(admins, 'reviewer');
    const [history, notes, locations, files, quotes, pays, sync, paySettings, templates] = await Promise.all([
      db.select({ id: orderStatusHistory.id, from: orderStatusHistory.fromStatus, to: orderStatusHistory.toStatus, note: orderStatusHistory.note, actor: orderStatusHistory.actor, admin: admins.name, at: orderStatusHistory.createdAt }).from(orderStatusHistory).leftJoin(admins, eq(admins.id, orderStatusHistory.adminId)).where(eq(orderStatusHistory.orderId, id)).orderBy(desc(orderStatusHistory.id)),
      db.select({ id: orderNotes.id, body: orderNotes.body, admin: admins.name, at: orderNotes.createdAt }).from(orderNotes).leftJoin(admins, eq(admins.id, orderNotes.adminId)).where(eq(orderNotes.orderId, id)).orderBy(desc(orderNotes.createdAt)),
      db.select().from(orderLocations).where(eq(orderLocations.orderId, id)).orderBy(desc(orderLocations.createdAt)),
      db.select({ id: orderFiles.id, name: orderFiles.originalName, mime: orderFiles.mimeType, size: orderFiles.sizeBytes, purpose: orderFiles.purpose, inDrive: sql<boolean>`${orderFiles.driveFileId} is not null` }).from(orderFiles).where(eq(orderFiles.orderId, id)).orderBy(asc(orderFiles.createdAt)),
      db.select().from(quotations).where(eq(quotations.orderId, id)).orderBy(desc(quotations.createdAt)),
      db.select({ p: payments, reviewer: reviewer.name }).from(payments).leftJoin(reviewer, eq(reviewer.id, payments.reviewedBy)).where(eq(payments.orderId, id)).orderBy(desc(payments.createdAt)),
      db.select().from(syncJobs).where(and(eq(syncJobs.entity, 'orders'), eq(syncJobs.entityId, id))),
      getSetting(db, 'payments'), getSetting(db, 'templates'),
    ]);
    const active = locations.find((l) => l.state === 'active');
    const due = order.totalPaise === null ? 0 : amountDue(order, paySettings).full || order.totalPaise - order.paidPaise;
    const openQuote = quotes.find((q) => q.status === 'sent');
    const vars = {
      name: order.contactName, ref: order.ref, service: order.serviceName, title: order.workTitle, status: ORDER_STATUS_LABEL[order.status],
      total: order.totalPaise !== null ? formatPaise(order.totalPaise) : openQuote ? formatPaise(openQuote.totalPaise) : '', due: formatPaise(due),
      deadline: new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(order.deadline),
      address: active ? `${active.address} ${active.pincode}` : 'Collection', trackUrl: `${config.siteUrl || 'http://localhost:5173'}/track?ref=${order.ref}`, upiId: paySettings.upiId,
    };
    return {
      order, history, notes, locations, files, quotations: quotes, payments: pays.map((x) => ({ ...x.p, reviewer: x.reviewer })), sheetSync: sync[0] ?? null,
      whatsapp: templates.map((t) => { const text = fillTemplate(t.body, vars); return { key: t.key, label: t.label, text, link: whatsappLink(order.contactWhatsapp, text) }; }),
    };
  };
  const sendDetail = async (res: Response, id: string) => { res.json(await orderDetail(id)); };

  r.get('/orders/:id', async (req, res) => sendDetail(res, uuidParam(req)));
  r.post('/orders/:id/status', async (req, res) => {
    const id = uuidParam(req), b = parse(statusUpdateSchema, req.body);
    await db.transaction(async (tx) => { await changeStatus(tx, id, b.status, b.note, req.admin!.id); await audit(tx, req, 'order.status', id, { to: b.status }); });
    await sendDetail(res, id);
  });
  r.patch('/orders/:id', async (req, res) => {
    const id = uuidParam(req), b = parse(orderEditSchema, req.body);
    await db.transaction(async (tx) => {
      const order = await lockOrder(tx, id);
      if (b.deliveryMethod === 'delivery') {
        const [loc] = await tx.select().from(orderLocations).where(and(eq(orderLocations.orderId, id), eq(orderLocations.state, 'active')));
        if (!loc) throw conflict('NO_ADDRESS', 'There is no address on this order. Ask the student to add one from Track order.');
      }
      await tx.update(orders).set({ ...(b.deadline ? { deadline: new Date(b.deadline) } : {}), ...(b.deliveryMethod ? { deliveryMethod: b.deliveryMethod } : {}), updatedAt: new Date() }).where(eq(orders.id, id));
      await enqueueSync(tx, 'orders', id);
      await audit(tx, req, 'order.edit', id, { before: { deadline: order.deadline, deliveryMethod: order.deliveryMethod }, after: b });
    });
    await sendDetail(res, id);
  });
  r.post('/orders/:id/notes', async (req, res) => {
    const id = uuidParam(req), b = parse(noteSchema, req.body);
    await db.transaction(async (tx) => { await lockOrder(tx, id); await tx.insert(orderNotes).values({ orderId: id, adminId: req.admin!.id, body: b.body }); });
    await sendDetail(res, id);
  });
  r.post('/orders/:id/quotation', async (req, res) => {
    const id = uuidParam(req), b = parse(quotationSchema, req.body);
    await db.transaction(async (tx) => { const q = await sendQuotation(tx, id, b, req.admin!.id); await audit(tx, req, 'quotation.send', id, { totalPaise: q.totalPaise }); });
    await sendDetail(res, id);
  });

  // ---------- Payments ----------
  r.get('/payments', async (req, res) => {
    const f = parse(z.object({ status: z.enum(['pending_verification', 'pending_collection', 'paid', 'rejected', 'created']).optional(), page: z.coerce.number().int().min(1).default(1) }), Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')));
    const where = f.status ? eq(payments.status, f.status) : undefined;
    const [rows, total] = await Promise.all([
      db.select({ id: payments.id, orderId: orders.id, ref: orders.ref, name: orders.contactName, method: payments.method, status: payments.status, amountPaise: payments.amountPaise, reference: sql<string | null>`coalesce(${payments.upiReference}, ${payments.razorpayPaymentId})`, proofFileId: payments.proofFileId, note: payments.note, createdAt: payments.createdAt, paidAt: payments.paidAt })
        .from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).where(where).orderBy(desc(payments.createdAt)).limit(PAGE).offset((f.page - 1) * PAGE),
      db.select({ n: count() }).from(payments).where(where),
    ]);
    res.json({ rows, total: total[0]!.n, page: f.page, pageSize: PAGE });
  });
  r.post('/payments/:id/review', async (req, res) => {
    const id = uuidParam(req), b = parse(paymentReviewSchema, req.body);
    const { order } = await db.transaction(async (tx) => { const x = await reviewUpi(tx, id, b.approve, b.note, req.admin!.id); await audit(tx, req, b.approve ? 'payment.approve' : 'payment.reject', x.order.id, { paymentId: id, amountPaise: x.payment.amountPaise, reference: x.payment.upiReference }); return x; });
    await sendDetail(res, order.id);
  });
  r.post('/payments/:id/collect', async (req, res) => {
    const id = uuidParam(req), b = parse(collectSchema, req.body);
    const { order } = await db.transaction(async (tx) => { const x = await collectCod(tx, id, b.amountPaise, b.note, req.admin!.id); await audit(tx, req, 'payment.cod_collected', x.order.id, { paymentId: id, amountPaise: b.amountPaise }); return x; });
    await sendDetail(res, order.id);
  });

  // ---------- Locations ----------
  r.get('/locations', async (_req, res) => {
    const rows = await db.select({ id: orderLocations.id, orderId: orders.id, ref: orders.ref, name: orders.contactName, status: orders.status, state: orderLocations.state, address: orderLocations.address, landmark: orderLocations.landmark, pincode: orderLocations.pincode, lat: orderLocations.lat, lng: orderLocations.lng, distanceKm: orderLocations.distanceKm, areaStatus: orderLocations.areaStatus, instructions: orderLocations.instructions, createdAt: orderLocations.createdAt })
      .from(orderLocations).innerJoin(orders, eq(orders.id, orderLocations.orderId))
      .where(and(inArray(orderLocations.state, ['active', 'requested']), sql`${orders.status} not in ('delivered', 'cancelled')`, or(eq(orders.deliveryMethod, 'delivery'), eq(orderLocations.state, 'requested'))))
      .orderBy(desc(sql`${orderLocations.state} = 'requested'`), asc(orders.deadline)).limit(200);
    res.json({ rows });
  });
  r.post('/locations/:id/review', async (req, res) => {
    const id = uuidParam(req), b = parse(locationReviewSchema, req.body);
    const order = await db.transaction(async (tx) => { const o = await reviewLocation(tx, id, b.approve); await audit(tx, req, b.approve ? 'location.approve' : 'location.reject', o.id); return o; });
    await sendDetail(res, order.id);
  });

  // ---------- Files ----------
  r.get('/files', async (_req, res) => {
    const rows = await db.select({ id: orderFiles.id, name: orderFiles.originalName, mime: orderFiles.mimeType, size: orderFiles.sizeBytes, purpose: orderFiles.purpose, inDrive: sql<boolean>`${orderFiles.driveFileId} is not null`, orderId: orders.id, ref: orders.ref, createdAt: orderFiles.createdAt })
      .from(orderFiles).innerJoin(orders, eq(orders.id, orderFiles.orderId)).orderBy(desc(orderFiles.createdAt)).limit(200);
    res.json({ rows });
  });
  r.get('/files/:id/download', async (req, res, next) => {
    const [f] = await db.select().from(orderFiles).where(eq(orderFiles.id, uuidParam(req)));
    if (!f) throw notFound('This file');
    await audit(db, req, 'file.download', f.id, { orderId: f.orderId });
    // Always a download, never rendered on our origin.
    res.set({ 'Content-Type': f.mimeType, 'Content-Length': String(f.sizeBytes), 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.originalName).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}` });
    createReadStream(storedPath(f.storageKey)).on('error', next).pipe(res);
  });

  // ---------- Students ----------
  r.get('/students', async (req, res) => {
    const f = parse(z.object({ q: z.string().trim().max(100).default(''), page: z.coerce.number().int().min(1).default(1) }), Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== '')));
    const where = f.q ? or(ilike(students.name, like(f.q)), ilike(students.phone, like(f.q)), ilike(students.email, like(f.q))) : undefined;
    const [rows, total] = await Promise.all([
      db.select({ id: students.id, name: students.name, phone: students.phone, whatsapp: students.whatsapp, email: students.email, createdAt: students.createdAt, orders: count(orders.id), paidPaise: sql<string>`coalesce(sum(${orders.paidPaise}), 0)` })
        .from(students).leftJoin(orders, eq(orders.studentId, students.id)).where(where).groupBy(students.id).orderBy(desc(students.createdAt)).limit(PAGE).offset((f.page - 1) * PAGE),
      db.select({ n: count() }).from(students).where(where),
    ]);
    res.json({ rows: rows.map((x) => ({ ...x, paidPaise: Number(x.paidPaise) })), total: total[0]!.n, page: f.page, pageSize: PAGE });
  });

  // ---------- Contact messages ----------
  r.get('/messages', async (_req, res) => { res.json({ rows: await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(100) }); });
  r.post('/messages/:id/handled', async (req, res) => {
    await db.update(contactMessages).set({ handledAt: new Date() }).where(eq(contactMessages.id, uuidParam(req)));
    res.json({ ok: true });
  });

  // ---------- Services and pricing ----------
  r.get('/services', async (_req, res) => { res.json({ rows: await loadCatalog(db, { activeOnly: false }) }); });
  const saveService = async (req: Request, id: string | null) => {
    const { charges, pricingMode, ratePaise, minPages, ...s } = parse(serviceSchema, req.body);
    return db.transaction(async (tx) => {
      const [taken] = await tx.select({ id: services.id }).from(services).where(eq(services.slug, s.slug));
      if (taken && taken.id !== id) throw new AppError(422, 'VALIDATION', 'Another service already uses this link name.', { fields: { slug: 'Already in use' } });
      const [row] = id ? await tx.update(services).set({ ...s, updatedAt: new Date() }).where(eq(services.id, id)).returning() : await tx.insert(services).values(s).returning();
      if (!row) throw notFound('This service');
      const pricing = { mode: pricingMode, ratePaise, minPages, isSample: false, updatedAt: new Date() };
      await tx.insert(pricingRules).values({ serviceId: row.id, ...pricing }).onConflictDoUpdate({ target: pricingRules.serviceId, set: pricing });
      // Orders keep their own price snapshot, so replacing the rules never changes a past order.
      await tx.delete(chargeRules).where(eq(chargeRules.serviceId, row.id));
      if (charges.length) await tx.insert(chargeRules).values(charges.map(({ id: _id, ...c }) => ({ ...c, serviceId: row.id })));
      await audit(tx, req, id ? 'service.update' : 'service.create', row.id, { name: s.name, ratePaise, pricingMode });
      return row.id;
    });
  };
  r.post('/services', async (req, res) => { res.status(201).json({ id: await saveService(req, null) }); });
  r.put('/services/:id', async (req, res) => { res.json({ id: await saveService(req, uuidParam(req)) }); });
  r.post('/services/:id/active', async (req, res) => {
    const id = uuidParam(req), { active } = parse(z.object({ active: z.boolean() }), req.body);
    const [row] = await db.update(services).set({ active, updatedAt: new Date() }).where(eq(services.id, id)).returning();
    if (!row) throw notFound('This service');
    await audit(db, req, active ? 'service.enable' : 'service.disable', id, { name: row.name });
    res.json({ ok: true });
  });

  // ---------- Settings ----------
  const settingSchemas = { serviceArea: serviceAreaSchema, payments: paymentSettingsSchema, business: businessSettingsSchema, content: contentSchema, templates: templatesSchema } as const;
  const settingKey = z.enum(['serviceArea', 'payments', 'business', 'content', 'templates']);
  r.get('/settings/:key', async (req, res) => { res.json({ value: await getSetting(db, parse(settingKey, req.params.key)) }); });
  r.put('/settings/:key', async (req, res) => {
    const key = parse(settingKey, req.params.key);
    const value = parse(settingSchemas[key], req.body) as AllSettings[typeof key];
    await db.transaction(async (tx) => { await saveSetting(tx, key, value); await audit(tx, req, 'settings.update', key); });
    res.json({ value });
  });

  // ---------- Integrations ----------
  r.get('/integrations', async (_req, res) => {
    const [jobs, failures] = await Promise.all([
      db.select({ target: syncJobs.target, status: syncJobs.status, n: count() }).from(syncJobs).groupBy(syncJobs.target, syncJobs.status),
      db.select().from(syncJobs).where(sql`${syncJobs.lastError} is not null`).orderBy(desc(syncJobs.nextAttemptAt)).limit(10),
    ]);
    const c = (t: string, s: string) => jobs.find((j) => j.target === t && j.status === s)?.n ?? 0;
    const queue = (t: string) => ({ pending: c(t, 'pending'), synced: c(t, 'synced'), failed: c(t, 'failed') });
    res.json({
      configured: Object.fromEntries(Object.entries(integrations).map(([k, f]) => [k, f()])),
      queue: { sheets: queue('sheets'), drive: queue('drive') }, failures,
      site: { url: config.siteUrl || null, indexing: config.allowIndexing },
    });
  });
  r.post('/integrations/sync', limiter(1, 6, 'Sync was just started. Wait a minute.'), async (req, res) => {
    if (!integrations.sheets() && !integrations.drive()) throw conflict('NOT_CONFIGURED', 'Google Sheets and Drive are not configured yet.');
    await retryFailed(db);
    await audit(db, req, 'sync.retry');
    res.json(await processSyncQueue(db));
  });

  // ---------- Audit log and exports ----------
  r.get('/audit', async (_req, res) => { res.json({ rows: await db.select().from(auditLogs).orderBy(desc(auditLogs.id)).limit(200) }); });
  r.get('/export/:what', async (req, res) => {
    const what = parse(z.enum(['orders', 'payments', 'students']), req.params.what);
    await audit(db, req, 'export', what);
    let csv: string;
    if (what === 'orders') {
      const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
      csv = toCsv(['Order ID', 'Created', 'Status', 'Payment', 'Method', 'Total (INR)', 'Paid (INR)', 'Student', 'Mobile', 'Type', 'Class', 'College', 'Course', 'Semester', 'Service', 'Title', 'Subject', 'Pages', 'Copies', 'Deadline', 'Delivery'],
        rows.map((o) => [o.ref, o.createdAt, ORDER_STATUS_LABEL[o.status], o.paymentState, o.paymentMethod, o.totalPaise === null ? '' : o.totalPaise / 100, o.paidPaise / 100, o.contactName, o.contactPhone, o.audience, o.classLevel, o.collegeName, o.course, o.semester, o.serviceName, o.workTitle, o.subject, o.pages, o.quantity, o.deadline, o.deliveryMethod]));
    } else if (what === 'payments') {
      const rows = await db.select().from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).orderBy(desc(payments.createdAt));
      csv = toCsv(['Order ID', 'Method', 'Status', 'Amount (INR)', 'Reference', 'Created', 'Paid'], rows.map(({ payments: p, orders: o }) => [o.ref, p.method, p.status, p.amountPaise / 100, p.upiReference ?? p.razorpayPaymentId, p.createdAt, p.paidAt]));
    } else {
      const rows = await db.select().from(students).orderBy(desc(students.createdAt));
      csv = toCsv(['Name', 'Mobile', 'WhatsApp', 'Email', 'First order'], rows.map((s) => [s.name, s.phone, s.whatsapp, s.email, s.createdAt]));
    }
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="assignart-${what}-${new Date().toISOString().slice(0, 10)}.csv"` }).send(csv);
  });

  return r;
}
