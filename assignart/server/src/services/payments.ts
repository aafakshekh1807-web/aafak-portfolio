import { and, eq, gt, inArray, sql } from 'drizzle-orm';
import QRCode from 'qrcode';
import { formatPaise, type PaymentMethod, type PaymentSettings } from '@assignart/shared';
import { integrations } from '../config.ts';
import type { Db, Tx } from '../db/index.ts';
import { orderFiles, orderStatusHistory, orders, payments, webhookEvents } from '../db/schema.ts';
import { badRequest, conflict, notFound } from '../lib/errors.ts';
import { sha256 } from '../lib/crypto.ts';
import {
  captureRazorpayPayment, checkoutSignatureValid, createRazorpayOrder, fetchRazorpayPayment, type RazorpayPayment,
} from '../integrations/razorpay.ts';
import { enqueueSync, notify } from './outbox.ts';
import { getSetting } from './settings.ts';

export type OrderRow = typeof orders.$inferSelect;
type PaymentRow = typeof payments.$inferSelect;

export async function lockOrder(tx: Tx, id: string): Promise<OrderRow> {
  const [row] = await tx.select().from(orders).where(eq(orders.id, id)).for('update');
  if (!row) throw notFound('This order');
  return row;
}

export function availableMethods(s: PaymentSettings): PaymentMethod[] {
  return [
    ...(s.razorpayEnabled && integrations.razorpay() ? ['razorpay' as const] : []),
    ...(s.upiEnabled && s.upiId ? ['upi' as const] : []),
    ...(s.codEnabled ? ['cod' as const] : []),
  ];
}

export const advanceFor = (total: number, s: PaymentSettings) =>
  s.advanceEnabled && s.advancePercent ? Math.min(total, Math.ceil((total * s.advancePercent) / 100)) : 0;

/** What can be paid online right now. For COD that is only the advance, when the admin requires one. */
export function amountDue(order: OrderRow, s: PaymentSettings) {
  const total = order.totalPaise ?? 0;
  const balance = Math.max(0, total - order.paidPaise);
  const advance = Math.max(0, order.advancePaise - order.paidPaise);
  if (order.paymentMethod === 'cod') return { full: s.advanceRequiredForCod ? Math.min(balance, advance) : 0, advance: 0 };
  return { full: balance, advance: Math.min(balance, advance) };
}

/** Recalculates the order's payment state from its payment rows. Never set directly anywhere else. */
export async function refreshPaymentState(tx: Tx, order: OrderRow, actor: 'student' | 'admin' | 'system', adminId?: string): Promise<OrderRow> {
  const rows = await tx.select().from(payments).where(eq(payments.orderId, order.id));
  const paid = rows.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amountPaise, 0);
  const total = order.totalPaise;
  const state = total !== null && paid >= total ? 'paid'
    : rows.some((p) => p.status === 'pending_verification') ? 'pending_verification'
    : paid > 0 ? 'partially_paid' : 'unpaid';
  const enough = total !== null && paid > 0 && paid >= (order.advancePaise || total);
  const confirm = enough && (['received', 'under_review', 'payment_pending'] as string[]).includes(order.status);
  const [updated] = await tx.update(orders).set({ paidPaise: paid, paymentState: state, status: confirm ? 'confirmed' : order.status, updatedAt: new Date() }).where(eq(orders.id, order.id)).returning();
  if (confirm) await tx.insert(orderStatusHistory).values({ orderId: order.id, fromStatus: order.status, toStatus: 'confirmed', actor, adminId, note: 'Payment verified' });
  await enqueueSync(tx, 'orders', order.id);
  return updated!;
}

function assertPayable(order: OrderRow) {
  if (order.status === 'cancelled') throw conflict('ORDER_CANCELLED', 'This order is cancelled.');
  if (order.totalPaise === null) throw conflict('NO_PRICE_YET', 'This order is waiting for a quotation.');
}

/** COD keeps one open "to collect" row for the balance. It only becomes paid when an admin confirms the cash. */
async function resetCodRow(tx: Tx, order: OrderRow) {
  await tx.delete(payments).where(and(eq(payments.orderId, order.id), eq(payments.method, 'cod'), eq(payments.status, 'pending_collection')));
  if (order.paymentMethod !== 'cod' || order.totalPaise === null) return;
  const s = await getSetting(tx, 'payments');
  const viaAdvance = s.advanceRequiredForCod ? Math.max(0, order.advancePaise - order.paidPaise) : 0;
  const collect = order.totalPaise - order.paidPaise - viaAdvance;
  if (collect <= 0) return;
  const [row] = await tx.insert(payments).values({ orderId: order.id, method: 'cod', status: 'pending_collection', amountPaise: collect }).returning();
  await enqueueSync(tx, 'payments', row!.id);
}

export async function setPaymentMethod(tx: Tx, order: OrderRow, method: PaymentMethod): Promise<OrderRow> {
  assertPayable(order);
  if (order.paymentState === 'paid') throw conflict('ALREADY_PAID', 'This order is already paid.');
  if (order.paymentState === 'pending_verification') throw conflict('PAYMENT_PENDING', 'We are still checking your last payment.');
  const s = await getSetting(tx, 'payments');
  if (!availableMethods(s).includes(method)) throw badRequest('METHOD_UNAVAILABLE', 'This payment method is not available right now.');
  const [updated] = await tx.update(orders).set({ paymentMethod: method, updatedAt: new Date() }).where(eq(orders.id, order.id)).returning();
  await resetCodRow(tx, updated!);
  // Cash with no advance has nothing left to pay up front, so an accepted quotation is confirmed here.
  if (method === 'cod' && order.status === 'payment_pending' && amountDue(updated!, s).full === 0) {
    const [confirmed] = await tx.update(orders).set({ status: 'confirmed' }).where(eq(orders.id, order.id)).returning();
    await tx.insert(orderStatusHistory).values({ orderId: order.id, fromStatus: 'payment_pending', toStatus: 'confirmed', actor: 'student', note: 'Cash on delivery chosen' });
    await enqueueSync(tx, 'orders', order.id);
    return confirmed!;
  }
  await enqueueSync(tx, 'orders', order.id);
  return updated!;
}

// ---------- Razorpay ----------

const RAZORPAY_REUSE_MS = 30 * 60_000;

export async function startRazorpay(db: Db, orderId: string, choice: 'full' | 'advance') {
  const { order, amount, existing } = await db.transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    assertPayable(order);
    const s = await getSetting(tx, 'payments');
    if (!availableMethods(s).includes('razorpay')) throw badRequest('METHOD_UNAVAILABLE', 'Online payment is not available right now.');
    const due = amountDue(order, s);
    const amount = choice === 'advance' && due.advance > 0 ? due.advance : due.full;
    if (amount < 100) throw conflict('NOTHING_DUE', 'There is nothing to pay right now.');
    // Pressing Pay twice reuses the same Razorpay order instead of opening a second one.
    const [existing] = await tx.select().from(payments).where(and(
      eq(payments.orderId, order.id), eq(payments.method, 'razorpay'), eq(payments.status, 'created'),
      eq(payments.amountPaise, amount), gt(payments.createdAt, new Date(Date.now() - RAZORPAY_REUSE_MS)),
    )).limit(1);
    return { order, amount, existing };
  });
  if (existing?.razorpayOrderId) return { razorpayOrderId: existing.razorpayOrderId, amountPaise: amount };
  const remote = await createRazorpayOrder(amount, order.ref);
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(payments).values({ orderId: order.id, method: 'razorpay', status: 'created', amountPaise: amount, razorpayOrderId: remote.id }).returning();
    await enqueueSync(tx, 'payments', row!.id);
  });
  return { razorpayOrderId: remote.id, amountPaise: amount };
}

/** Safe to call any number of times for the same payment: checkout callback and webhook both land here. */
async function recordCapture(tx: Tx, razorpayOrderId: string, paymentId: string, amount: number): Promise<'recorded' | 'duplicate' | 'unknown' | 'mismatch'> {
  const [ref] = await tx.select({ orderId: payments.orderId }).from(payments).where(eq(payments.razorpayOrderId, razorpayOrderId));
  if (!ref) return 'unknown';
  const order = await lockOrder(tx, ref.orderId);
  const [row] = await tx.select().from(payments).where(eq(payments.razorpayOrderId, razorpayOrderId)).for('update');
  if (!row) return 'unknown';
  if (row.status === 'paid') return 'duplicate';
  if (row.amountPaise !== amount) {
    console.error('[razorpay] amount mismatch', { razorpayOrderId, expected: row.amountPaise, amount });
    await notify(tx, 'payment', `Razorpay amount does not match for ${order.ref}. Check it in Razorpay.`, order.id);
    return 'mismatch';
  }
  await tx.update(payments).set({ status: 'paid', razorpayPaymentId: paymentId, paidAt: new Date(), updatedAt: new Date(), note: '' }).where(eq(payments.id, row.id));
  const updated = await refreshPaymentState(tx, order, 'system');
  await resetCodRow(tx, updated);
  await enqueueSync(tx, 'payments', row.id);
  await notify(tx, 'payment', order.status === 'cancelled'
    ? `${formatPaise(amount)} arrived for cancelled order ${order.ref}. It may need a refund.`
    : `${formatPaise(amount)} paid online for ${order.ref}`, order.id);
  return 'recorded';
}

export async function verifyCheckout(db: Db, orderId: string, input: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
  if (!checkoutSignatureValid(input.razorpay_order_id, input.razorpay_payment_id, input.razorpay_signature)) {
    throw badRequest('BAD_SIGNATURE', 'We could not verify this payment. If money left your account, message us with your order ID.');
  }
  const [row] = await db.select().from(payments).where(and(eq(payments.razorpayOrderId, input.razorpay_order_id), eq(payments.orderId, orderId)));
  if (!row) throw notFound('This payment');
  // A valid signature proves the payment is authentic, not that the money was captured. Ask Razorpay.
  let remote: RazorpayPayment = await fetchRazorpayPayment(input.razorpay_payment_id);
  if (remote.order_id !== input.razorpay_order_id) throw badRequest('BAD_SIGNATURE', 'We could not verify this payment.');
  if (remote.status === 'authorized') remote = await captureRazorpayPayment(remote.id, row.amountPaise);
  if (remote.status !== 'captured') return { state: 'processing' as const };
  const result = await db.transaction((tx) => recordCapture(tx, input.razorpay_order_id, remote.id, remote.amount));
  return { state: result === 'recorded' || result === 'duplicate' ? ('paid' as const) : ('processing' as const) };
}

export async function handleRazorpayWebhook(db: Db, eventId: string, body: any): Promise<'processed' | 'duplicate' | 'ignored'> {
  return db.transaction(async (tx) => {
    // If anything below throws, this insert rolls back too and Razorpay's retry is processed normally.
    const inserted = await tx.insert(webhookEvents).values({ eventId, provider: 'razorpay', type: String(body?.event ?? '') }).onConflictDoNothing().returning();
    if (inserted.length === 0) return 'duplicate';
    const payment = body?.payload?.payment?.entity;
    if (!payment?.order_id) return 'ignored';
    if (body.event === 'payment.captured' || body.event === 'order.paid') {
      const r = await recordCapture(tx, payment.order_id, payment.id, payment.amount);
      return r === 'unknown' ? 'ignored' : 'processed';
    }
    if (body.event === 'payment.failed') {
      // The student can retry on the same Razorpay order, so the row stays open with a note.
      await tx.update(payments).set({ note: 'Last attempt failed', updatedAt: new Date() }).where(and(eq(payments.razorpayOrderId, payment.order_id), eq(payments.status, 'created')));
      return 'processed';
    }
    return 'ignored';
  });
}

// ---------- Manual UPI ----------

export async function upiDetails(order: OrderRow, s: PaymentSettings, amountPaise: number) {
  const q = new URLSearchParams({ pa: s.upiId, pn: s.upiPayeeName || 'AssignArt', am: (amountPaise / 100).toFixed(2), cu: 'INR', tn: order.ref });
  const link = `upi://pay?${q.toString().replace(/\+/g, '%20')}`;
  return { upiId: s.upiId, payeeName: s.upiPayeeName, link, qrSvg: await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) };
}

export async function claimFile(tx: Tx, file: { id: string; token: string }, orderId: string, purpose: 'reference' | 'payment_proof') {
  const [claimed] = await tx.update(orderFiles).set({ orderId, purpose })
    .where(and(eq(orderFiles.id, file.id), eq(orderFiles.uploadTokenHash, sha256(file.token)), sql`${orderFiles.orderId} is null`)).returning();
  if (!claimed) throw badRequest('FILE_EXPIRED', 'One of your files is no longer available. Please upload it again.');
  await enqueueSync(tx, 'files', claimed.id);
  return claimed;
}

export async function submitUpi(tx: Tx, orderId: string, input: { reference: string; screenshot: { id: string; token: string } | null; choice: 'full' | 'advance' }) {
  const order = await lockOrder(tx, orderId);
  assertPayable(order);
  const s = await getSetting(tx, 'payments');
  if (!availableMethods(s).includes('upi')) throw badRequest('METHOD_UNAVAILABLE', 'UPI transfer is not available right now.');
  if (order.paymentState === 'pending_verification') throw conflict('PAYMENT_PENDING', 'We are still checking your last payment.');
  const due = amountDue(order, s);
  const amount = input.choice === 'advance' && due.advance > 0 ? due.advance : due.full;
  if (amount <= 0) throw conflict('NOTHING_DUE', 'There is nothing to pay right now.');
  const [used] = await tx.select({ id: payments.id }).from(payments).where(and(eq(payments.upiReference, input.reference), inArray(payments.status, ['pending_verification', 'paid'])));
  if (used) throw conflict('REFERENCE_USED', 'This UPI reference was already submitted.');
  const proof = input.screenshot ? await claimFile(tx, input.screenshot, order.id, 'payment_proof') : null;
  const [row] = await tx.insert(payments).values({ orderId: order.id, method: 'upi', status: 'pending_verification', amountPaise: amount, upiReference: input.reference, proofFileId: proof?.id }).returning();
  await enqueueSync(tx, 'payments', row!.id);
  await notify(tx, 'payment', `Check UPI payment of ${formatPaise(amount)} for ${order.ref}`, order.id);
  return refreshPaymentState(tx, order, 'student');
}

export async function reviewUpi(tx: Tx, paymentId: string, approve: boolean, note: string, adminId: string): Promise<{ order: OrderRow; payment: PaymentRow }> {
  const [ref] = await tx.select().from(payments).where(eq(payments.id, paymentId));
  if (!ref) throw notFound('This payment');
  const order = await lockOrder(tx, ref.orderId);
  const [updated] = await tx.update(payments).set({ status: approve ? 'paid' : 'rejected', note, reviewedBy: adminId, paidAt: approve ? new Date() : null, updatedAt: new Date() })
    .where(and(eq(payments.id, paymentId), eq(payments.method, 'upi'), eq(payments.status, 'pending_verification'))).returning();
  if (!updated) throw conflict('ALREADY_REVIEWED', 'This payment was already reviewed.');
  await enqueueSync(tx, 'payments', updated.id);
  const next = await refreshPaymentState(tx, order, 'admin', adminId);
  await resetCodRow(tx, next);
  return { order: next, payment: updated };
}

/** Admin confirms cash in hand. Records the amount actually collected; any balance stays open. */
export async function collectCod(tx: Tx, paymentId: string, amountPaise: number, note: string, adminId: string): Promise<{ order: OrderRow; payment: PaymentRow }> {
  const [ref] = await tx.select().from(payments).where(eq(payments.id, paymentId));
  if (!ref) throw notFound('This payment');
  const order = await lockOrder(tx, ref.orderId);
  if (order.status === 'cancelled') throw conflict('ORDER_CANCELLED', 'This order is cancelled.');
  if (amountPaise > ref.amountPaise) throw badRequest('TOO_MUCH', `Only ${formatPaise(ref.amountPaise)} is due in cash.`, { fields: { amountPaise: `At most ${formatPaise(ref.amountPaise)}` } });
  const [updated] = await tx.update(payments).set({ status: 'paid', amountPaise, note, reviewedBy: adminId, paidAt: new Date(), updatedAt: new Date() })
    .where(and(eq(payments.id, paymentId), eq(payments.method, 'cod'), eq(payments.status, 'pending_collection'))).returning();
  if (!updated) throw conflict('ALREADY_REVIEWED', 'This collection was already confirmed.');
  await enqueueSync(tx, 'payments', updated.id);
  const next = await refreshPaymentState(tx, order, 'admin', adminId);
  await resetCodRow(tx, next);
  return { order: next, payment: updated };
}
