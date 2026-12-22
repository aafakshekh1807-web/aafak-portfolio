import { and, asc, eq, lte, sql } from 'drizzle-orm';
import { ORDER_STATUS_LABEL, PAYMENT_STATE_LABEL } from '@assignart/shared';
import { integrations } from '../config.ts';
import type { Db } from '../db/index.ts';
import { orderFiles, orderLocations, orders, payments, quotations, syncJobs } from '../db/schema.ts';
import { storedPath } from '../lib/storage.ts';
import { upsertRow, uploadToDrive, type SheetRow } from '../integrations/google.ts';

type Job = typeof syncJobs.$inferSelect;
const rupees = (p: number | null) => (p === null ? '' : p / 100);
const date = (d: Date | null) => (d ? d.toISOString() : '');

async function buildRow(db: Db, job: Job): Promise<SheetRow | null> {
  if (job.entity === 'orders') {
    const [o] = await db.select().from(orders).where(eq(orders.id, job.entityId));
    if (!o) return null;
    const [l] = await db.select().from(orderLocations).where(and(eq(orderLocations.orderId, o.id), eq(orderLocations.state, 'active')));
    return {
      tab: 'Orders',
      header: ['Order ID', 'Created', 'Status', 'Payment', 'Method', 'Total (₹)', 'Paid (₹)', 'Student', 'Mobile', 'WhatsApp', 'Type', 'Class / course', 'Service', 'Title', 'Subject', 'Pages', 'Copies', 'Deadline', 'Delivery', 'Address', 'Pincode', 'Updated'],
      values: [o.ref, date(o.createdAt), ORDER_STATUS_LABEL[o.status], PAYMENT_STATE_LABEL[o.paymentState], o.paymentMethod ?? '', rupees(o.totalPaise), rupees(o.paidPaise),
        o.contactName, o.contactPhone, o.contactWhatsapp, o.audience, o.classLevel ? `Class ${o.classLevel}` : `${o.course}, ${o.semester}, ${o.collegeName}`, o.serviceName, o.workTitle, o.subject,
        o.pages, o.quantity, date(o.deadline), o.deliveryMethod, l?.address ?? '', l?.pincode ?? '', date(o.updatedAt)],
    };
  }
  if (job.entity === 'payments') {
    const [r] = await db.select().from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).where(eq(payments.id, job.entityId));
    if (!r) return null;
    const p = r.payments;
    return { tab: 'Payments', header: ['Payment ID', 'Order ID', 'Method', 'Status', 'Amount (₹)', 'Reference', 'Created', 'Paid'],
      values: [p.id, r.orders.ref, p.method, p.status, rupees(p.amountPaise), p.upiReference ?? p.razorpayPaymentId ?? '', date(p.createdAt), date(p.paidAt)] };
  }
  const [r] = await db.select().from(quotations).innerJoin(orders, eq(orders.id, quotations.orderId)).where(eq(quotations.id, job.entityId));
  if (!r) return null;
  const x = r.quotations;
  return { tab: 'Quotations', header: ['Quotation ID', 'Order ID', 'Status', 'Total (₹)', 'Valid until', 'Created', 'Answered'],
    values: [x.id, r.orders.ref, x.status, rupees(x.totalPaise), date(x.validUntil), date(x.createdAt), date(x.respondedAt)] };
}

export interface SyncHandlers {
  sheets: ((row: SheetRow) => Promise<void>) | null;
  drive: ((file: Parameters<typeof uploadToDrive>[0]) => Promise<string>) | null;
}
export const liveHandlers = (): SyncHandlers => ({
  sheets: integrations.sheets() ? (row) => upsertRow(row) : null,
  drive: integrations.drive() ? (file) => uploadToDrive(file) : null,
});

const MAX_ATTEMPTS = 8;

async function runJob(db: Db, job: Job, h: SyncHandlers) {
  if (job.target === 'sheets') {
    const row = await buildRow(db, job);
    if (row) await h.sheets!(row);
    return;
  }
  const [r] = await db.select().from(orderFiles).innerJoin(orders, eq(orders.id, orderFiles.orderId)).where(eq(orderFiles.id, job.entityId));
  if (!r) return;
  const f = r.order_files;
  const driveFileId = await h.drive!({ id: f.id, orderRef: r.orders.ref, name: f.originalName, mime: f.mimeType, path: storedPath(f.storageKey) });
  await db.update(orderFiles).set({ driveFileId }).where(eq(orderFiles.id, f.id));
}

/** Processes due jobs one at a time. Orders are already saved, so a Google failure here costs nothing but a retry. */
export async function processSyncQueue(db: Db, h: SyncHandlers = liveHandlers(), limit = 25): Promise<{ synced: number; failed: number }> {
  const result = { synced: 0, failed: 0 };
  for (const target of ['sheets', 'drive'] as const) {
    if (!h[target]) continue;
    const due = await db.select().from(syncJobs).where(and(eq(syncJobs.target, target), eq(syncJobs.status, 'pending'), lte(syncJobs.nextAttemptAt, new Date()))).orderBy(asc(syncJobs.nextAttemptAt)).limit(limit);
    for (const job of due) {
      const key = and(eq(syncJobs.target, job.target), eq(syncJobs.entity, job.entity), eq(syncJobs.entityId, job.entityId));
      try {
        await runJob(db, job, h);
        // The revision check leaves the job pending if the record changed while we were writing it.
        await db.update(syncJobs).set({ status: 'synced', syncedAt: new Date(), lastError: null, attempts: 0 }).where(and(key, eq(syncJobs.revision, job.revision)));
        result.synced++;
      } catch (e) {
        const attempts = job.attempts + 1;
        const message = e instanceof Error ? e.message : String(e);
        console.error(`[sync] ${job.target} ${job.entity} attempt ${attempts}:`, message);
        await db.update(syncJobs).set({
          attempts, lastError: message.slice(0, 500), status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
          nextAttemptAt: new Date(Date.now() + Math.min(60 * 60_000, 15_000 * 2 ** attempts)),
        }).where(and(key, eq(syncJobs.revision, job.revision)));
        result.failed++;
      }
    }
  }
  return result;
}

export async function retryFailed(db: Db) {
  await db.update(syncJobs).set({ status: 'pending', attempts: 0, nextAttemptAt: new Date() }).where(sql`${syncJobs.status} = 'failed' or (${syncJobs.status} = 'pending' and ${syncJobs.attempts} > 0)`);
}
