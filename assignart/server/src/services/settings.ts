import { eq } from 'drizzle-orm';
import type { BusinessSettings, ContentSettings, PaymentSettings, ServiceAreaSettings, Templates } from '@assignart/shared';
import { BUSINESS } from '@assignart/shared';
import type { Db, Tx } from '../db/index.ts';
import { settings } from '../db/schema.ts';

export interface AllSettings {
  serviceArea: ServiceAreaSettings;
  payments: PaymentSettings;
  business: BusinessSettings;
  content: ContentSettings;
  templates: Templates;
}

/** Starting values. Every one of these is editable in the admin dashboard. */
export const DEFAULTS: AllSettings = {
  serviceArea: { label: 'Jodhpur, Rajasthan', center: { lat: 26.2389, lng: 73.0243 }, radiusKm: 30, pincodePrefixes: ['342'] },
  payments: {
    razorpayEnabled: true, upiEnabled: false, upiId: '', upiPayeeName: 'AssignArt', codEnabled: true,
    advanceEnabled: false, advancePercent: null, advanceRequiredForCod: false,
  },
  business: {
    phoneDisplay: BUSINESS.phoneDisplay, whatsapp: BUSINESS.whatsapp, email: '', address: 'Jodhpur, Rajasthan', hours: '',
    deliveryFeePaise: 0, minimumNoticeHours: 12, acceptingOrders: true,
  },
  content: {
    announcement: '',
    heroTitle: 'Your file, finished.',
    heroSubtitle: 'Assignments, practical files and project reports, made to your brief and delivered across Jodhpur.',
    faqs: [
      { q: 'How is the price worked out?', a: 'By the type of work and the number of pages. Your class does not change the price. You see the full breakdown before you place the order.' },
      { q: 'Why do college orders need a quotation?', a: 'College briefs vary a lot, so we read yours first and send a price. You pay only if you accept it.' },
      { q: 'How do I know my order is moving?', a: 'Open Track order and enter your order ID with your mobile number. Every status change shows up there.' },
      { q: 'Where do you deliver?', a: 'In and around Jodhpur. The order form checks your address before you submit, so you will know straight away.' },
      { q: 'Which payment methods can I use?', a: 'The order form shows every method that is available right now. Each payment is checked before it is marked as paid.' },
      { q: 'Who can see the files I upload?', a: 'Only the AssignArt team, after signing in. Your files are never public and other students cannot open them.' },
      { q: 'Can I change my delivery address later?', a: 'Yes, until the order is out for delivery. Send the new address from Track order and we will confirm it.' },
    ],
    testimonials: [],
  },
  templates: [
    { key: 'order_confirmation', label: 'Order received', body: 'Hi {{name}}, we have received your AssignArt order {{ref}} for {{service}}: {{title}}. You can track it here: {{trackUrl}}' },
    { key: 'payment_request', label: 'Payment request', body: 'Hi {{name}}, {{due}} is due for your AssignArt order {{ref}}. You can pay here: {{trackUrl}}' },
    { key: 'quotation', label: 'Quotation ready', body: 'Hi {{name}}, your quotation for {{title}} ({{ref}}) is ready: {{total}}. Accept or decline it here: {{trackUrl}}' },
    { key: 'status_update', label: 'Status update', body: 'Hi {{name}}, your AssignArt order {{ref}} is now: {{status}}. Details: {{trackUrl}}' },
    { key: 'location_update', label: 'Delivery address', body: 'Hi {{name}}, please confirm the delivery address for order {{ref}}: {{address}}. You can change it here: {{trackUrl}}' },
  ],
};

export async function getSetting<K extends keyof AllSettings>(db: Db | Tx, key: K): Promise<AllSettings[K]> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  if (!row) return DEFAULTS[key];
  return Array.isArray(DEFAULTS[key]) ? (row.value as AllSettings[K]) : { ...DEFAULTS[key], ...(row.value as object) };
}
export async function saveSetting<K extends keyof AllSettings>(db: Db | Tx, key: K, value: AllSettings[K]) {
  const now = new Date();
  await db.insert(settings).values({ key, value, updatedAt: now }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } });
}
