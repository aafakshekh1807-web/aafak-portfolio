import {
  academicSchema, contactSchema, createOrderSchema, locationSchema, workSchema, type Audience, type CreateOrderInput, type PaymentMethod, type WorkFormat,
} from '@assignart/shared';
import type { z } from 'zod';
import { istToIso } from '../lib/dates.ts';

export interface UploadedFile { id: string; token: string; name: string; size: number }
export interface PlaceDraft { address: string; landmark: string; pincode: string; lat: number | null; lng: number | null; source: 'gps' | 'map' | 'autocomplete' | 'manual'; instructions: string }
export const EMPTY_PLACE: PlaceDraft = { address: '', landmark: '', pincode: '', lat: null, lng: null, source: 'manual', instructions: '' };

export interface Draft {
  key: string; step: number;
  audience: Audience | ''; classLevel: string; collegeName: string; course: string; semester: string;
  serviceId: string; subject: string; workFormat: WorkFormat | ''; deadline: string;
  workTitle: string; workDescription: string; pages: string; quantity: string; specialInstructions: string; additionalRequirements: string; materialBy: 'student' | 'assignart' | ''; chargeIds: string[];
  files: UploadedFile[];
  name: string; phone: string; whatsapp: string; sameWhatsapp: boolean; email: string; consent: boolean;
  deliveryMethod: 'delivery' | 'collection' | ''; place: PlaceDraft; paymentMethod: PaymentMethod | '';
}
export const newDraft = (): Draft => ({
  key: crypto.randomUUID(), step: 0, audience: '', classLevel: '', collegeName: '', course: '', semester: '', serviceId: '', subject: '', workFormat: '', deadline: '',
  workTitle: '', workDescription: '', pages: '', quantity: '1', specialInstructions: '', additionalRequirements: '', materialBy: '', chargeIds: [], files: [],
  name: '', phone: '', whatsapp: '', sameWhatsapp: true, email: '', consent: false, deliveryMethod: '', place: EMPTY_PLACE, paymentMethod: '',
});

/** Kept in this tab only: it survives a refresh, and is gone when the tab closes. */
const KEY = 'assignart-draft';
export function loadDraft(): Draft { try { const d = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); return d?.key ? { ...newDraft(), ...d } : newDraft(); } catch { return newDraft(); } }
export function saveDraft(d: Draft) { try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage is full or blocked: the form still works */ } }
export const clearDraft = () => { try { sessionStorage.removeItem(KEY); } catch { /* nothing to clear */ } };

const parts = (d: Draft) => ({
  academic: d.audience === 'school' ? { audience: d.audience, classLevel: d.classLevel || undefined } : { audience: d.audience || undefined, collegeName: d.collegeName, course: d.course, semester: d.semester },
  work: {
    serviceId: d.serviceId, subject: d.subject, workFormat: d.workFormat || undefined, deadline: istToIso(d.deadline), workTitle: d.workTitle, workDescription: d.workDescription, pages: d.pages || undefined, quantity: d.quantity || undefined,
    specialInstructions: d.specialInstructions, additionalRequirements: d.additionalRequirements, materialBy: d.materialBy || undefined, chargeIds: d.chargeIds,
  },
  contact: { name: d.name, phone: d.phone, whatsapp: d.sameWhatsapp ? d.phone : d.whatsapp, email: d.email, consent: d.consent },
});

/** Every problem in the draft, keyed the same way the server reports them. */
export function findErrors(d: Draft): Record<string, string> {
  const out: Record<string, string> = {}, p = parts(d);
  const run = (schema: z.ZodType, value: unknown, prefix: string) => { const r = schema.safeParse(value); if (!r.success) for (const i of r.error.issues) out[[prefix, ...i.path].join('.')] ??= i.message; };
  run(academicSchema, p.academic, 'academic'); run(workSchema, p.work, 'work'); run(contactSchema, p.contact, 'contact');
  if (out['work.serviceId']) out['work.serviceId'] = 'Choose what you need';
  if (d.sameWhatsapp) delete out['contact.whatsapp'];
  if (!d.deliveryMethod) out.deliveryMethod = 'Choose delivery or collection';
  if (d.deliveryMethod === 'delivery') run(locationSchema, d.place, 'location');
  return out;
}
export function toPayload(d: Draft, expectedTotalPaise: number | null): CreateOrderInput {
  return createOrderSchema.parse({ idempotencyKey: d.key, ...parts(d), files: d.files.map(({ id, token }) => ({ id, token })), deliveryMethod: d.deliveryMethod, location: d.deliveryMethod === 'delivery' ? d.place : null, paymentMethod: expectedTotalPaise === null ? null : d.paymentMethod || null, expectedTotalPaise });
}
