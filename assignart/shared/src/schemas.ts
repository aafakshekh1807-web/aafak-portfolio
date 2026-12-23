import { z } from 'zod';
import {
  AUDIENCES, CHARGE_AMOUNT_TYPES, CHARGE_KINDS, ORDER_STATUSES, PAYMENT_METHODS, PRICING_MODES, WORK_FORMATS,
} from './constants.ts';

// The site's security policy forbids building code from text, so the validator must not try.
z.config({ jitless: true });

const text = (label: string, max: number, min = 1) =>
  z.string({ error: `Enter ${label}` }).trim().min(min, min > 1 ? `${cap(label)} needs at least ${min} characters` : `Enter ${label}`).max(max, `Keep this under ${max} characters`);
const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`).optional().default('');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Accepts "+91 98765 43210", "098765 43210" etc. and stores the 10-digit number. */
export const indianMobile = z.string({ error: 'Enter a mobile number' }).transform((v, ctx) => {
  let d = v.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (!/^[6-9]\d{9}$/.test(d)) {
    ctx.addIssue({ code: 'custom', message: 'Enter a 10-digit Indian mobile number' });
    return z.NEVER;
  }
  return d;
});

const pages = z.coerce.number({ error: 'Enter the number of pages' }).int('Use a whole number').min(1, 'At least 1 page').max(1000, 'For more than 1,000 pages, message us on WhatsApp');
const quantity = z.coerce.number({ error: 'Enter how many copies' }).int('Use a whole number').min(1, 'At least 1 copy').max(50, 'For more than 50 copies, message us on WhatsApp');
const uuid = z.uuid();

export const locationSchema = z.object({
  address: text('the full address', 400, 10),
  landmark: optionalText(160),
  pincode: z.string({ error: 'Enter the pincode' }).trim().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit pincode'),
  lat: z.number().min(-90).max(90).nullable().default(null),
  lng: z.number().min(-180).max(180).nullable().default(null),
  source: z.enum(['gps', 'map', 'autocomplete', 'manual']).default('manual'),
  instructions: optionalText(400),
}).refine((l) => (l.lat === null) === (l.lng === null), { message: 'Location is incomplete', path: ['lat'] });
export type LocationInput = z.input<typeof locationSchema>;

export const estimateSchema = z.object({
  serviceId: uuid,
  audience: z.enum(AUDIENCES),
  pages,
  quantity: quantity.default(1),
  deadline: z.iso.datetime({ offset: true }),
  materialBy: z.enum(['student', 'assignart']).default('student'),
  chargeIds: z.array(uuid).max(20).default([]),
  deliveryMethod: z.enum(['delivery', 'collection']).default('delivery'),
});
export type EstimateInput = z.input<typeof estimateSchema>;

const schoolDetails = z.object({
  audience: z.literal('school'),
  classLevel: z.coerce.number({ error: 'Choose your class' }).int().min(8, 'Choose your class').max(12, 'Choose your class'),
});
const collegeDetails = z.object({
  audience: z.literal('college'),
  collegeName: text('your college name', 160, 2),
  course: text('your course', 120, 2),
  semester: text('your semester or year', 40),
});
export const academicSchema = z.discriminatedUnion('audience', [schoolDetails, collegeDetails], { error: 'Choose school or college' });

export const workSchema = z.object({
  serviceId: uuid,
  subject: text('the subject', 120, 2),
  workFormat: z.enum(WORK_FORMATS, { error: 'Choose a work type' }),
  deadline: z.iso.datetime({ offset: true, error: 'Choose a deadline' }),
  workTitle: text('a title for the work', 160, 3),
  workDescription: text('a short description', 4000, 10),
  pages,
  quantity,
  specialInstructions: optionalText(2000),
  additionalRequirements: optionalText(2000),
  materialBy: z.enum(['student', 'assignart'], { error: 'Choose who brings the material' }),
  chargeIds: z.array(uuid).max(20).default([]),
});

export const contactSchema = z.object({
  name: text('your name', 100, 2),
  phone: indianMobile,
  whatsapp: indianMobile,
  email: z.union([z.literal(''), z.email('Enter a valid email address').max(200)]).optional().default(''),
  /** Students in Classes 8–12 are usually under 18, so consent is explicit. */
  consent: z.literal(true, { error: 'Please confirm this to continue' }),
});

export const uploadRefSchema = z.object({ id: uuid, token: z.string().min(20).max(100) });

export const createOrderSchema = z.object({
  idempotencyKey: uuid,
  academic: academicSchema,
  work: workSchema,
  files: z.array(uploadRefSchema).max(10).default([]),
  contact: contactSchema,
  deliveryMethod: z.enum(['delivery', 'collection'], { error: 'Choose delivery or collection' }),
  location: locationSchema.nullable().default(null),
  paymentMethod: z.enum(PAYMENT_METHODS).nullable().default(null),
  /** What the student saw. The server recalculates and refuses if it differs. */
  expectedTotalPaise: z.number().int().nullable().default(null),
}).superRefine((o, ctx) => {
  if (o.deliveryMethod === 'delivery' && !o.location) {
    ctx.addIssue({ code: 'custom', path: ['location', 'address'], message: 'Enter the full address' });
  }
});
export type CreateOrderInput = z.input<typeof createOrderSchema>;
export type CreateOrder = z.output<typeof createOrderSchema>;

export const trackSchema = z.object({
  ref: z.string().trim().toUpperCase().regex(/^AA-[A-Z0-9]{10}$/, 'Order IDs look like AA-7KQ2M9XWTP'),
  phone: indianMobile,
});
export const upiSubmitSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8,35}$/, 'Enter the UPI reference (UTR) from your payment app'),
  screenshot: uploadRefSchema.nullable().default(null),
  choice: z.enum(['full', 'advance']).default('full'),
});
export const razorpayVerifySchema = z.object({
  razorpay_order_id: z.string().min(5).max(100),
  razorpay_payment_id: z.string().min(5).max(100),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
});
export const contactMessageSchema = z.object({
  name: text('your name', 100, 2),
  phone: indianMobile,
  message: text('your message', 2000, 10),
  /** Honeypot. Real people never see this field. */
  website: z.string().max(0).optional().default(''),
});

// ---- Admin ----
export const loginSchema = z.object({ email: z.email('Enter a valid email address').transform((e) => e.toLowerCase()), password: z.string().min(1, 'Enter your password').max(200) });
export const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: z.string().min(12, 'Use at least 12 characters').max(200),
});
export const profileSchema = z.object({ name: text('your name', 100, 2) });

export const chargeSchema = z.object({
  id: uuid.optional(),
  kind: z.enum(CHARGE_KINDS),
  label: text('a label', 80, 2),
  amountType: z.enum(CHARGE_AMOUNT_TYPES),
  amount: z.number({ error: 'Enter an amount' }).int().min(0).max(100_000_00),
  optional: z.boolean().default(false),
  withinHours: z.number().int().min(1).max(2000).nullable().default(null),
  minPages: z.number().int().min(1).max(10_000).nullable().default(null),
  active: z.boolean().default(true),
}).superRefine((c, ctx) => {
  if (c.kind === 'urgent' && c.withinHours === null) ctx.addIssue({ code: 'custom', path: ['withinHours'], message: 'Set the urgent window in hours' });
  if (c.kind === 'discount' && c.amountType === 'percent' && c.amount > 10_000) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'A discount cannot be more than 100%' });
});
export const serviceSchema = z.object({
  name: text('a service name', 80, 2),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens').max(80),
  category: text('a category', 60, 2),
  description: text('a description', 600, 10),
  forSchool: z.boolean(),
  forCollege: z.boolean(),
  pricingMode: z.enum(PRICING_MODES),
  ratePaise: z.number({ error: 'Enter a price per page' }).int().min(0).max(100_000_00),
  minPages: z.number({ error: 'Enter the minimum pages' }).int().min(1).max(1000),
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
  charges: z.array(chargeSchema).max(40),
}).refine((s) => s.pricingMode === 'quotation' || s.ratePaise > 0, { path: ['ratePaise'], message: 'Enter a price per page, or switch to quotation' });
export type ServiceInput = z.input<typeof serviceSchema>;

export const statusUpdateSchema = z.object({ status: z.enum(ORDER_STATUSES), note: optionalText(500) });
export const noteSchema = z.object({ body: text('a note', 2000) });
export const orderEditSchema = z.object({ deadline: z.iso.datetime({ offset: true }).optional(), deliveryMethod: z.enum(['delivery', 'collection']).optional() });
export const quotationSchema = z.object({
  lines: z.array(z.object({ label: text('a label', 120), amountPaise: z.number({ error: 'Enter an amount' }).int().min(-100_000_00).max(100_000_00) })).min(1, 'Add at least one line').max(20),
  message: optionalText(2000),
  validUntil: z.iso.datetime({ offset: true }),
}).refine((q) => q.lines.reduce((s, l) => s + l.amountPaise, 0) >= 100, { path: ['lines'], message: 'The total must be at least ₹1' });
export const paymentReviewSchema = z.object({ approve: z.boolean(), note: optionalText(500) });
export const collectSchema = z.object({ amountPaise: z.number({ error: 'Enter the amount collected' }).int().min(100), note: optionalText(500) });
export const locationReviewSchema = z.object({ approve: z.boolean() });

export const serviceAreaSchema = z.object({
  label: text('an area name', 80, 2),
  center: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  radiusKm: z.number({ error: 'Enter a radius' }).min(1).max(500),
  pincodePrefixes: z.array(z.string().regex(/^\d{2,6}$/, 'Prefixes are 2 to 6 digits')).min(1).max(100),
});
export const paymentSettingsSchema = z.object({
  razorpayEnabled: z.boolean(),
  upiEnabled: z.boolean(),
  upiId: z.union([z.literal(''), z.string().trim().regex(/^[\w.-]{2,}@[a-zA-Z][\w.-]+$/, 'UPI IDs look like name@bank')]),
  upiPayeeName: optionalText(80),
  codEnabled: z.boolean(),
  /** Advance rules are fully admin-controlled. Off until the business decides. */
  advanceEnabled: z.boolean(),
  advancePercent: z.number().int().min(1).max(100).nullable(),
  advanceRequiredForCod: z.boolean(),
}).refine((p) => !p.upiEnabled || p.upiId !== '', { path: ['upiId'], message: 'Add a UPI ID before turning this on' })
  .refine((p) => !p.advanceEnabled || p.advancePercent !== null, { path: ['advancePercent'], message: 'Set the advance percentage' });
export const businessSettingsSchema = z.object({
  phoneDisplay: text('a phone number', 30),
  whatsapp: z.string().regex(/^\d{10,15}$/, 'Digits only, with country code'),
  email: z.union([z.literal(''), z.email()]),
  address: optionalText(300),
  hours: optionalText(120),
  deliveryFeePaise: z.number().int().min(0).max(100_000_00),
  minimumNoticeHours: z.number().int().min(1).max(720),
  acceptingOrders: z.boolean(),
});
export const contentSchema = z.object({
  announcement: optionalText(160),
  heroTitle: text('a headline', 60, 3),
  heroSubtitle: text('a subtitle', 240, 3),
  faqs: z.array(z.object({ q: text('a question', 200, 3), a: text('an answer', 1200, 3) })).max(30),
  testimonials: z.array(z.object({ name: text('a name', 80), detail: optionalText(120), quote: text('the review', 600, 5), consent: z.literal(true, { error: 'Only publish reviews the student agreed to share' }) })).max(20),
});
export const templatesSchema = z.array(z.object({ key: z.string().regex(/^[a-z_]{2,40}$/), label: text('a label', 80), body: text('a message', 1500, 5) })).max(20);

export type ServiceAreaSettings = z.output<typeof serviceAreaSchema>;
export type PaymentSettings = z.output<typeof paymentSettingsSchema>;
export type BusinessSettings = z.output<typeof businessSettingsSchema>;
export type ContentSettings = z.output<typeof contentSchema>;
export type Templates = z.output<typeof templatesSchema>;
