import {
  bigint, boolean, doublePrecision, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type {
  Audience, ChargeAmountType, ChargeKind, OrderStatus, PaymentMethod, PaymentRecordStatus, PaymentState, PriceBreakdown, PricingMode, WorkFormat,
} from '@assignart/shared';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const createdAt = () => ts('created_at').notNull().defaultNow();
const paise = (name: string) => bigint(name, { mode: 'number' });

export const admins = pgTable('admins', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  active: boolean('active').notNull().default(true),
  lastLoginAt: ts('last_login_at'),
  createdAt: createdAt(),
});

export const adminSessions = pgTable('admin_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  adminId: uuid('admin_id').notNull().references(() => admins.id, { onDelete: 'cascade' }),
  expiresAt: ts('expires_at').notNull(),
  createdAt: createdAt(),
}, (t) => [index('admin_sessions_admin_idx').on(t.adminId)]);

export const students = pgTable('students', {
  id: uuid('id').primaryKey().defaultRandom(),
  phone: text('phone').notNull().unique(),
  name: text('name').notNull(),
  whatsapp: text('whatsapp').notNull(),
  email: text('email').notNull().default(''),
  createdAt: createdAt(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const services = pgTable('services', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  forSchool: boolean('for_school').notNull().default(true),
  forCollege: boolean('for_college').notNull().default(true),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const pricingRules = pgTable('pricing_rules', {
  serviceId: uuid('service_id').primaryKey().references(() => services.id, { onDelete: 'cascade' }),
  mode: text('mode').$type<PricingMode>().notNull(),
  ratePaise: paise('rate_paise').notNull(),
  minPages: integer('min_pages').notNull().default(1),
  /** True until an admin saves real prices. Sample rates are labelled publicly and never charged in production. */
  isSample: boolean('is_sample').notNull().default(false),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const chargeRules = pgTable('charge_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  serviceId: uuid('service_id').notNull().references(() => services.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<ChargeKind>().notNull(),
  label: text('label').notNull(),
  amountType: text('amount_type').$type<ChargeAmountType>().notNull(),
  amount: paise('amount').notNull(),
  optional: boolean('optional').notNull().default(false),
  withinHours: integer('within_hours'),
  minPages: integer('min_pages'),
  active: boolean('active').notNull().default(true),
}, (t) => [index('charge_rules_service_idx').on(t.serviceId)]);

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  ref: text('ref').notNull().unique(),
  idempotencyKey: uuid('idempotency_key').notNull().unique(),
  studentId: uuid('student_id').notNull().references(() => students.id),
  serviceId: uuid('service_id').notNull().references(() => services.id),
  serviceName: text('service_name').notNull(),
  audience: text('audience').$type<Audience>().notNull(),
  pricingMode: text('pricing_mode').$type<PricingMode>().notNull(),
  status: text('status').$type<OrderStatus>().notNull().default('received'),
  paymentState: text('payment_state').$type<PaymentState>().notNull().default('unpaid'),
  paymentMethod: text('payment_method').$type<PaymentMethod>(),

  /** Academic information only. Never used for pricing. */
  classLevel: integer('class_level'),
  collegeName: text('college_name'),
  course: text('course'),
  semester: text('semester'),

  subject: text('subject').notNull(),
  workFormat: text('work_format').$type<WorkFormat>().notNull(),
  workTitle: text('work_title').notNull(),
  workDescription: text('work_description').notNull(),
  pages: integer('pages').notNull(),
  quantity: integer('quantity').notNull(),
  deadline: ts('deadline').notNull(),
  specialInstructions: text('special_instructions').notNull().default(''),
  additionalRequirements: text('additional_requirements').notNull().default(''),
  materialBy: text('material_by').$type<'student' | 'assignart'>().notNull(),

  /** Contact details as given for this order, so later orders never rewrite history. */
  contactName: text('contact_name').notNull(),
  contactPhone: text('contact_phone').notNull(),
  contactWhatsapp: text('contact_whatsapp').notNull(),
  contactEmail: text('contact_email').notNull().default(''),
  consentAt: ts('consent_at').notNull(),

  deliveryMethod: text('delivery_method').$type<'delivery' | 'collection'>().notNull(),
  priceBreakdown: jsonb('price_breakdown').$type<PriceBreakdown | null>(),
  totalPaise: paise('total_paise'),
  advancePaise: paise('advance_paise').notNull().default(0),
  paidPaise: paise('paid_paise').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [
  index('orders_status_idx').on(t.status),
  index('orders_created_idx').on(t.createdAt),
  index('orders_student_idx').on(t.studentId),
]);

export const orderLocations = pgTable('order_locations', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  state: text('state').$type<'active' | 'requested' | 'rejected' | 'replaced'>().notNull(),
  address: text('address').notNull(),
  landmark: text('landmark').notNull().default(''),
  pincode: text('pincode').notNull(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  source: text('source').notNull(),
  instructions: text('instructions').notNull().default(''),
  distanceKm: doublePrecision('distance_km'),
  areaStatus: text('area_status').$type<'inside' | 'unverified'>().notNull(),
  createdAt: createdAt(),
}, (t) => [
  index('order_locations_order_idx').on(t.orderId),
  uniqueIndex('order_locations_one_active').on(t.orderId).where(sql`state = 'active'`),
  uniqueIndex('order_locations_one_request').on(t.orderId).where(sql`state = 'requested'`),
]);

export const orderFiles = pgTable('order_files', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }),
  purpose: text('purpose').$type<'reference' | 'payment_proof'>().notNull().default('reference'),
  /** Hash of the token the uploader holds until the order claims the file. */
  uploadTokenHash: text('upload_token_hash').notNull(),
  storageKey: text('storage_key').notNull().unique(),
  originalName: text('original_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  sha256: text('sha256').notNull(),
  driveFileId: text('drive_file_id'),
  createdAt: createdAt(),
}, (t) => [index('order_files_order_idx').on(t.orderId)]);

export const orderStatusHistory = pgTable('order_status_history', {
  id: serial('id').primaryKey(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  fromStatus: text('from_status').$type<OrderStatus>(),
  toStatus: text('to_status').$type<OrderStatus>().notNull(),
  note: text('note').notNull().default(''),
  actor: text('actor').$type<'student' | 'admin' | 'system'>().notNull(),
  adminId: uuid('admin_id').references(() => admins.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, (t) => [index('order_status_history_order_idx').on(t.orderId)]);

export const orderNotes = pgTable('order_notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  adminId: uuid('admin_id').references(() => admins.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  createdAt: createdAt(),
}, (t) => [index('order_notes_order_idx').on(t.orderId)]);

export const quotations = pgTable('quotations', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  status: text('status').$type<'sent' | 'accepted' | 'rejected' | 'superseded'>().notNull().default('sent'),
  lines: jsonb('lines').$type<{ label: string; amountPaise: number }[]>().notNull(),
  totalPaise: paise('total_paise').notNull(),
  message: text('message').notNull().default(''),
  validUntil: ts('valid_until').notNull(),
  createdBy: uuid('created_by').references(() => admins.id, { onDelete: 'set null' }),
  respondedAt: ts('responded_at'),
  createdAt: createdAt(),
}, (t) => [
  index('quotations_order_idx').on(t.orderId),
  uniqueIndex('quotations_one_open').on(t.orderId).where(sql`status = 'sent'`),
]);

export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'restrict' }),
  method: text('method').$type<PaymentMethod>().notNull(),
  status: text('status').$type<PaymentRecordStatus>().notNull(),
  amountPaise: paise('amount_paise').notNull(),
  razorpayOrderId: text('razorpay_order_id').unique(),
  razorpayPaymentId: text('razorpay_payment_id').unique(),
  upiReference: text('upi_reference'),
  proofFileId: uuid('proof_file_id').references(() => orderFiles.id, { onDelete: 'set null' }),
  note: text('note').notNull().default(''),
  reviewedBy: uuid('reviewed_by').references(() => admins.id, { onDelete: 'set null' }),
  paidAt: ts('paid_at'),
  createdAt: createdAt(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [
  index('payments_order_idx').on(t.orderId),
  // The same UTR cannot be claimed twice unless the earlier claim was rejected.
  uniqueIndex('payments_upi_reference_live').on(t.upiReference).where(sql`status <> 'rejected'`),
]);

export const webhookEvents = pgTable('webhook_events', {
  eventId: text('event_id').primaryKey(),
  provider: text('provider').notNull(),
  type: text('type').notNull(),
  receivedAt: ts('received_at').notNull().defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  type: text('type').$type<'order' | 'payment' | 'quotation' | 'location' | 'message' | 'sync'>().notNull(),
  title: text('title').notNull(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }),
  readAt: ts('read_at'),
  createdAt: createdAt(),
});

export const contactMessages = pgTable('contact_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  message: text('message').notNull(),
  handledAt: ts('handled_at'),
  createdAt: createdAt(),
});

/** Outbox for Google. Written in the same transaction as the business change, processed later, safe to retry. */
export const syncJobs = pgTable('sync_jobs', {
  target: text('target').$type<'sheets' | 'drive'>().notNull(),
  /** orders:<id>, payments:<id>, quotations:<id> or files:<id> */
  entity: text('entity').$type<'orders' | 'payments' | 'quotations' | 'files'>().notNull(),
  entityId: uuid('entity_id').notNull(),
  status: text('status').$type<'pending' | 'synced' | 'failed'>().notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  /** Bumped on every change, so an update made mid-sync is not lost. */
  revision: integer('revision').notNull().default(1),
  lastError: text('last_error'),
  nextAttemptAt: ts('next_attempt_at').notNull().defaultNow(),
  syncedAt: ts('synced_at'),
}, (t) => [primaryKey({ columns: [t.target, t.entity, t.entityId] }), index('sync_jobs_due_idx').on(t.status, t.nextAttemptAt)]);

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  adminId: uuid('admin_id').references(() => admins.id, { onDelete: 'set null' }),
  adminEmail: text('admin_email').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  details: jsonb('details').$type<Record<string, unknown>>(),
  ip: text('ip').notNull().default(''),
  createdAt: createdAt(),
}, (t) => [index('audit_logs_created_idx').on(t.createdAt)]);
