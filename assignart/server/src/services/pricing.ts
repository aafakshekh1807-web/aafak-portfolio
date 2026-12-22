import { and, asc, eq, inArray } from 'drizzle-orm';
import { calculatePrice, type Audience, type ChargeRule, type PriceBreakdown, type PricingMode } from '@assignart/shared';
import { config } from '../config.ts';
import type { Db, Tx } from '../db/index.ts';
import { chargeRules, pricingRules, services } from '../db/schema.ts';
import { badRequest, notFound } from '../lib/errors.ts';
import { getSetting } from './settings.ts';

type ServiceRow = typeof services.$inferSelect;
type PricingRow = typeof pricingRules.$inferSelect;

export interface CatalogService extends ServiceRow { pricing: PricingRow; charges: (typeof chargeRules.$inferSelect)[] }

export async function loadCatalog(db: Db | Tx, opts: { activeOnly: boolean }): Promise<CatalogService[]> {
  const rows = await db.select().from(services).innerJoin(pricingRules, eq(pricingRules.serviceId, services.id))
    .where(opts.activeOnly ? eq(services.active, true) : undefined).orderBy(asc(services.sortOrder), asc(services.name));
  if (rows.length === 0) return [];
  const charges = await db.select().from(chargeRules)
    .where(and(inArray(chargeRules.serviceId, rows.map((r) => r.services.id)), opts.activeOnly ? eq(chargeRules.active, true) : undefined))
    .orderBy(asc(chargeRules.kind), asc(chargeRules.label));
  return rows.map((r) => ({ ...r.services, pricing: r.pricing_rules, charges: charges.filter((c) => c.serviceId === r.services.id) }));
}

/**
 * College work is always quoted. In production, a service still on sample rates is quoted too,
 * so a placeholder price can never be charged to a real student.
 */
export function effectiveMode(service: CatalogService, audience: Audience, isProd = config.isProd): PricingMode {
  if (audience === 'college') return 'quotation';
  if (isProd && service.pricing.isSample) return 'quotation';
  return service.pricing.mode;
}

export const toChargeRule = (c: typeof chargeRules.$inferSelect): ChargeRule => ({
  id: c.id, kind: c.kind, label: c.label, amountType: c.amountType, amount: c.amount,
  optional: c.optional, withinHours: c.withinHours, minPages: c.minPages,
});

export interface PriceRequest {
  serviceId: string; audience: Audience; pages: number; quantity: number; deadline: string;
  materialBy: 'student' | 'assignart'; chargeIds: string[]; deliveryMethod: 'delivery' | 'collection';
}
export interface PriceResult { service: CatalogService; mode: PricingMode; breakdown: PriceBreakdown | null; isSample: boolean }

/** The only place a price is decided. Order creation and the public calculator both use it. */
export async function priceRequest(db: Db | Tx, req: PriceRequest, now = Date.now()): Promise<PriceResult> {
  const service = (await loadCatalog(db, { activeOnly: true })).find((s) => s.id === req.serviceId);
  if (!service) throw notFound('This service');
  if (!(req.audience === 'school' ? service.forSchool : service.forCollege)) throw badRequest('SERVICE_UNAVAILABLE', 'This service is not offered for that student type.');
  const business = await getSetting(db, 'business');
  const hoursToDeadline = (Date.parse(req.deadline) - now) / 3_600_000;
  if (hoursToDeadline < business.minimumNoticeHours) {
    throw badRequest('DEADLINE_TOO_SOON', `We need at least ${business.minimumNoticeHours} hours. Pick a later deadline.`, { fields: { 'work.deadline': `Pick a time at least ${business.minimumNoticeHours} hours from now` } });
  }
  const mode = effectiveMode(service, req.audience);
  if (mode === 'quotation') return { service, mode, breakdown: null, isSample: false };
  const breakdown = calculatePrice({
    ratePaise: service.pricing.ratePaise, minPages: service.pricing.minPages, charges: service.charges.map(toChargeRule),
    pages: req.pages, quantity: req.quantity, hoursToDeadline, materialByAssignArt: req.materialBy === 'assignart',
    selectedChargeIds: req.chargeIds, deliveryFeePaise: req.deliveryMethod === 'delivery' ? business.deliveryFeePaise : 0,
  });
  return { service, mode, breakdown, isSample: service.pricing.isSample };
}
