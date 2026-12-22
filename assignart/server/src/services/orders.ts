import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import {
  checkServiceArea, ORDER_STATUS_LABEL, STATUS_TRANSITIONS, type CreateOrder, type OrderStatus, type PriceBreakdown,
} from '@assignart/shared';
import type { z } from 'zod';
import type { locationSchema } from '@assignart/shared';
import { integrations } from '../config.ts';
import type { Db, Tx } from '../db/index.ts';
import { orderFiles, orderLocations, orderStatusHistory, orders, payments, quotations, students } from '../db/schema.ts';
import { badRequest, conflict, notFound } from '../lib/errors.ts';
import { newOrderRef } from '../lib/crypto.ts';
import { geocode } from '../integrations/maps.ts';
import { enqueueSync, notify } from './outbox.ts';
import { advanceFor, amountDue, availableMethods, claimFile, lockOrder, setPaymentMethod, upiDetails, type OrderRow } from './payments.ts';
import { priceRequest } from './pricing.ts';
import { getSetting } from './settings.ts';

type Location = z.output<typeof locationSchema>;

/** Server-side decision on whether we deliver here. Throws when we do not. */
export async function resolveLocation(db: Db | Tx, loc: Location) {
  const area = await getSetting(db, 'serviceArea');
  let { lat, lng, source } = loc;
  if (lat === null && integrations.mapsServer()) {
    // A typed address still gets a real distance check when Geocoding is configured.
    const hit = await geocode({ address: `${loc.address}, ${loc.pincode}` }).catch(() => null);
    if (hit) ({ lat, lng } = hit);
  }
  const check = checkServiceArea(area, { lat, lng, pincode: loc.pincode });
  if (check.status === 'outside') {
    throw badRequest('OUTSIDE_AREA', check.distanceKm === null
      ? `We deliver around ${area.label} only, and pincode ${loc.pincode} is outside that area.`
      : `We deliver within ${area.radiusKm} km of ${area.label}. This address is about ${check.distanceKm} km away.`,
    { fields: { 'location.pincode': 'We do not deliver here yet' }, distanceKm: check.distanceKm });
  }
  return { ...loc, lat, lng, source, distanceKm: check.distanceKm, areaStatus: check.status };
}

export async function createOrder(db: Db, input: CreateOrder): Promise<{ order: OrderRow; created: boolean }> {
  const [again] = await db.select().from(orders).where(eq(orders.idempotencyKey, input.idempotencyKey));
  if (again) return { order: again, created: false };

  const business = await getSetting(db, 'business');
  if (!business.acceptingOrders) throw conflict('ORDERS_PAUSED', 'We are not taking new orders right now. Message us on WhatsApp.');
  // Outside the transaction: this may call Google.
  const location = input.deliveryMethod === 'delivery' ? await resolveLocation(db, input.location!) : null;

  try {
    return await db.transaction(async (tx) => {
      const { work, academic, contact } = input;
      const price = await priceRequest(tx, { ...work, audience: academic.audience, deliveryMethod: input.deliveryMethod });
      const total = price.breakdown?.totalPaise ?? null;
      if (total !== null) {
        if (input.expectedTotalPaise !== total) throw conflict('PRICE_CHANGED', 'The price changed since you last saw it. Please check it again.', { breakdown: price.breakdown });
        if (!input.paymentMethod) throw badRequest('METHOD_REQUIRED', 'Choose how you want to pay.', { fields: { paymentMethod: 'Choose how you want to pay' } });
      }
      const paySettings = await getSetting(tx, 'payments');
      const now = new Date();
      const [student] = await tx.insert(students).values({ phone: contact.phone, name: contact.name, whatsapp: contact.whatsapp, email: contact.email })
        .onConflictDoUpdate({ target: students.phone, set: { name: contact.name, whatsapp: contact.whatsapp, ...(contact.email ? { email: contact.email } : {}), updatedAt: now } }).returning();

      const [order] = await tx.insert(orders).values({
        ref: newOrderRef(), idempotencyKey: input.idempotencyKey, studentId: student!.id,
        serviceId: price.service.id, serviceName: price.service.name, audience: academic.audience, pricingMode: price.mode,
        ...(academic.audience === 'school' ? { classLevel: academic.classLevel } : { collegeName: academic.collegeName, course: academic.course, semester: academic.semester }),
        subject: work.subject, workFormat: work.workFormat, workTitle: work.workTitle, workDescription: work.workDescription,
        pages: work.pages, quantity: work.quantity, deadline: new Date(work.deadline),
        specialInstructions: work.specialInstructions, additionalRequirements: work.additionalRequirements, materialBy: work.materialBy,
        contactName: contact.name, contactPhone: contact.phone, contactWhatsapp: contact.whatsapp, contactEmail: contact.email, consentAt: now,
        deliveryMethod: input.deliveryMethod, priceBreakdown: price.breakdown, totalPaise: total, advancePaise: total === null ? 0 : advanceFor(total, paySettings),
      }).returning();

      if (location) await tx.insert(orderLocations).values({ orderId: order!.id, state: 'active', ...location });
      for (const f of input.files) await claimFile(tx, f, order!.id, 'reference');
      await tx.insert(orderStatusHistory).values({ orderId: order!.id, toStatus: 'received', actor: 'student' });
      await notify(tx, 'order', `New ${price.mode === 'quotation' ? 'quotation request' : 'order'} ${order!.ref}: ${price.service.name}`, order!.id);
      await enqueueSync(tx, 'orders', order!.id);
      const final = total !== null && input.paymentMethod ? await setPaymentMethod(tx, order!, input.paymentMethod) : order!;
      return { order: final, created: true };
    });
  } catch (e) {
    // Two identical submissions raced: the loser returns the winner's order.
    const [winner] = await db.select().from(orders).where(eq(orders.idempotencyKey, input.idempotencyKey));
    if (winner) return { order: winner, created: false };
    throw e;
  }
}

export async function changeStatus(tx: Tx, orderId: string, to: OrderStatus, note: string, adminId: string): Promise<OrderRow> {
  const order = await lockOrder(tx, orderId);
  if (order.status === to) return order;
  if (!STATUS_TRANSITIONS[order.status].includes(to)) {
    throw conflict('BAD_TRANSITION', `An order that is "${ORDER_STATUS_LABEL[order.status]}" cannot move to "${ORDER_STATUS_LABEL[to]}".`);
  }
  if (order.totalPaise === null && !['received', 'under_review', 'cancelled'].includes(to)) throw conflict('NEEDS_QUOTATION', 'Send a quotation and wait for the student to accept it first.');
  const [updated] = await tx.update(orders).set({ status: to, updatedAt: new Date() }).where(eq(orders.id, orderId)).returning();
  await tx.insert(orderStatusHistory).values({ orderId, fromStatus: order.status, toStatus: to, note, actor: 'admin', adminId });
  if (to === 'cancelled') await tx.update(quotations).set({ status: 'superseded' }).where(and(eq(quotations.orderId, orderId), eq(quotations.status, 'sent')));
  await enqueueSync(tx, 'orders', orderId);
  return updated!;
}

export async function sendQuotation(tx: Tx, orderId: string, q: { lines: { label: string; amountPaise: number }[]; message: string; validUntil: string }, adminId: string) {
  const order = await lockOrder(tx, orderId);
  if (order.pricingMode !== 'quotation') throw conflict('NOT_QUOTED', 'This order has a calculated price.');
  if (!['received', 'under_review', 'quotation_sent'].includes(order.status)) throw conflict('TOO_LATE', 'A quotation can only be sent before the order is accepted.');
  if (Date.parse(q.validUntil) <= Date.now()) throw badRequest('BAD_DATE', 'Pick a future date.', { fields: { validUntil: 'Pick a future date' } });
  await tx.update(quotations).set({ status: 'superseded' }).where(and(eq(quotations.orderId, orderId), eq(quotations.status, 'sent')));
  const total = q.lines.reduce((s, l) => s + l.amountPaise, 0);
  const [row] = await tx.insert(quotations).values({ orderId, lines: q.lines, totalPaise: total, message: q.message, validUntil: new Date(q.validUntil), createdBy: adminId }).returning();
  if (order.status !== 'quotation_sent') {
    await tx.update(orders).set({ status: 'quotation_sent', updatedAt: new Date() }).where(eq(orders.id, orderId));
    await tx.insert(orderStatusHistory).values({ orderId, fromStatus: order.status, toStatus: 'quotation_sent', actor: 'admin', adminId });
  }
  await enqueueSync(tx, 'quotations', row!.id);
  await enqueueSync(tx, 'orders', orderId);
  return row!;
}

export async function respondToQuotation(tx: Tx, orderId: string, quotationId: string, accept: boolean) {
  const order = await lockOrder(tx, orderId);
  const [q] = await tx.select().from(quotations).where(and(eq(quotations.id, quotationId), eq(quotations.orderId, orderId)));
  if (!q) throw notFound('This quotation');
  if (q.status !== 'sent' || order.status !== 'quotation_sent') throw conflict('QUOTE_CLOSED', 'This quotation was already answered or replaced.');
  const now = new Date();
  if (accept && q.validUntil < now) throw conflict('QUOTE_EXPIRED', 'This quotation has expired. Message us for a new one.');
  await tx.update(quotations).set({ status: accept ? 'accepted' : 'rejected', respondedAt: now }).where(eq(quotations.id, q.id));
  const to: OrderStatus = accept ? 'payment_pending' : 'under_review';
  const s = await getSetting(tx, 'payments');
  const breakdown: PriceBreakdown = {
    ratePaise: 0, billablePagesPerCopy: order.pages, billablePages: order.pages * order.quantity, totalPaise: q.totalPaise,
    lines: q.lines.map((l) => ({ kind: 'additional', ...l })),
  };
  await tx.update(orders).set({ status: to, updatedAt: now, ...(accept ? { totalPaise: q.totalPaise, priceBreakdown: breakdown, advancePaise: advanceFor(q.totalPaise, s) } : {}) }).where(eq(orders.id, orderId));
  await tx.insert(orderStatusHistory).values({ orderId, fromStatus: order.status, toStatus: to, actor: 'student', note: accept ? 'Quotation accepted' : 'Quotation declined' });
  await notify(tx, 'quotation', `Quotation ${accept ? 'accepted' : 'declined'} for ${order.ref}`, orderId);
  await enqueueSync(tx, 'quotations', q.id);
  await enqueueSync(tx, 'orders', orderId);
}

const LOCATION_LOCKED: OrderStatus[] = ['out_for_delivery', 'delivered', 'cancelled'];

/** A student asks; an admin confirms. The current address stays in force until then. */
export async function requestLocation(db: Db, orderId: string, input: Location) {
  const resolved = await resolveLocation(db, input);
  return db.transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (LOCATION_LOCKED.includes(order.status)) throw conflict('TOO_LATE', 'The address can no longer be changed for this order.');
    await tx.update(orderLocations).set({ state: 'replaced' }).where(and(eq(orderLocations.orderId, orderId), eq(orderLocations.state, 'requested')));
    await tx.insert(orderLocations).values({ orderId, state: 'requested', ...resolved });
    await notify(tx, 'location', `New delivery address requested for ${order.ref}`, orderId);
  });
}

export async function reviewLocation(tx: Tx, locationId: string, approve: boolean) {
  const [loc] = await tx.select().from(orderLocations).where(eq(orderLocations.id, locationId));
  if (!loc) throw notFound('This request');
  const order = await lockOrder(tx, loc.orderId);
  const [still] = await tx.select().from(orderLocations).where(and(eq(orderLocations.id, locationId), eq(orderLocations.state, 'requested')));
  if (!still) throw conflict('ALREADY_REVIEWED', 'This request was already handled.');
  if (approve) {
    await tx.update(orderLocations).set({ state: 'replaced' }).where(and(eq(orderLocations.orderId, order.id), eq(orderLocations.state, 'active')));
    await tx.update(orders).set({ deliveryMethod: 'delivery', updatedAt: new Date() }).where(eq(orders.id, order.id));
  }
  await tx.update(orderLocations).set({ state: approve ? 'active' : 'rejected' }).where(eq(orderLocations.id, locationId));
  await enqueueSync(tx, 'orders', order.id);
  return order;
}

/** Everything the student is allowed to see. Internal notes, admin names, storage keys and other orders are never included. */
export async function studentView(db: Db, orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) throw notFound('This order');
  const [history, locations, files, quotes, pays, paySettings] = await Promise.all([
    db.select({ to: orderStatusHistory.toStatus, note: orderStatusHistory.note, at: orderStatusHistory.createdAt }).from(orderStatusHistory).where(eq(orderStatusHistory.orderId, orderId)).orderBy(asc(orderStatusHistory.id)),
    db.select().from(orderLocations).where(and(eq(orderLocations.orderId, orderId), inArray(orderLocations.state, ['active', 'requested', 'rejected']))).orderBy(desc(orderLocations.createdAt)),
    db.select({ name: orderFiles.originalName, size: orderFiles.sizeBytes, purpose: orderFiles.purpose }).from(orderFiles).where(eq(orderFiles.orderId, orderId)).orderBy(asc(orderFiles.createdAt)),
    db.select().from(quotations).where(and(eq(quotations.orderId, orderId), inArray(quotations.status, ['sent', 'accepted', 'rejected']))).orderBy(desc(quotations.createdAt)).limit(1),
    db.select().from(payments).where(eq(payments.orderId, orderId)).orderBy(asc(payments.createdAt)),
    getSetting(db, 'payments'),
  ]);
  const place = (state: string) => {
    const l = locations.find((x) => x.state === state);
    return l ? { address: l.address, landmark: l.landmark, pincode: l.pincode, lat: l.lat, lng: l.lng, instructions: l.instructions, areaStatus: l.areaStatus } : null;
  };
  const due = order.status === 'cancelled' || order.totalPaise === null ? { full: 0, advance: 0 } : amountDue(order, paySettings);
  const methods = availableMethods(paySettings);
  const showUpi = methods.includes('upi') && due.full > 0 && order.paymentState !== 'pending_verification' && (order.paymentMethod === 'upi' || order.paymentMethod === 'cod');
  const q = quotes[0];
  return {
    ref: order.ref, status: order.status, paymentState: order.paymentState, paymentMethod: order.paymentMethod, pricingMode: order.pricingMode,
    audience: order.audience, serviceName: order.serviceName, subject: order.subject, workTitle: order.workTitle, workDescription: order.workDescription,
    workFormat: order.workFormat, classLevel: order.classLevel, collegeName: order.collegeName, course: order.course, semester: order.semester,
    pages: order.pages, quantity: order.quantity, materialBy: order.materialBy, deadline: order.deadline, createdAt: order.createdAt,
    contactName: order.contactName, contactPhone: order.contactPhone,
    deliveryMethod: order.deliveryMethod, location: place('active'), requestedLocation: place('requested'),
    canChangeLocation: !LOCATION_LOCKED.includes(order.status),
    priceBreakdown: order.priceBreakdown, totalPaise: order.totalPaise, paidPaise: order.paidPaise, due,
    availableMethods: methods,
    upi: showUpi ? { full: await upiDetails(order, paySettings, due.full), advance: due.advance > 0 ? await upiDetails(order, paySettings, due.advance) : null } : null,
    history, files,
    quotation: q ? { id: q.id, status: q.status, lines: q.lines, totalPaise: q.totalPaise, message: q.message, validUntil: q.validUntil, expired: q.status === 'sent' && q.validUntil < new Date() } : null,
    payments: pays.filter((p) => p.status !== 'created').map((p) => ({ method: p.method, status: p.status, amountPaise: p.amountPaise, reference: p.upiReference ?? p.razorpayPaymentId, note: p.status === 'rejected' ? p.note : '', at: p.paidAt ?? p.createdAt })),
  };
}
export type StudentOrderView = Awaited<ReturnType<typeof studentView>>;
