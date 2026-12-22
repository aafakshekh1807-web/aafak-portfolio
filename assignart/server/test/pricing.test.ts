import { describe, expect, it } from 'vitest';
import { calculatePrice, checkServiceArea, distanceKm, fillTemplate, formatPaise, indianMobile, whatsappLink, type ChargeRule } from '@assignart/shared';
import { effectiveMode } from '../src/services/pricing.ts';
import { toCsv } from '../src/lib/csv.ts';

const rule = (r: Partial<ChargeRule> & Pick<ChargeRule, 'id' | 'kind'>): ChargeRule => ({ label: r.id, amountType: 'flat', amount: 0, optional: false, withinHours: null, minPages: null, ...r });
const base = { ratePaise: 1000, minPages: 5, charges: [] as ChargeRule[], pages: 10, quantity: 1, hoursToDeadline: 200, materialByAssignArt: false, selectedChargeIds: [] as string[], deliveryFeePaise: 0 };

describe('page-wise pricing', () => {
  it('multiplies rate by pages and copies', () => {
    expect(calculatePrice(base).totalPaise).toBe(10_000);
    expect(calculatePrice({ ...base, quantity: 3 }).totalPaise).toBe(30_000);
  });
  it('bills the minimum when fewer pages are asked for', () => {
    expect(calculatePrice({ ...base, pages: 2 })).toMatchObject({ billablePages: 5, totalPaise: 5_000 });
  });
  it('takes no class or grade input', () => expect(Object.keys(base).join()).not.toMatch(/class|grade/i));
  it('uses only the tightest matching urgent window', () => {
    const charges = [rule({ id: 'u48', kind: 'urgent', amountType: 'percent', amount: 2500, withinHours: 48 }), rule({ id: 'u24', kind: 'urgent', amountType: 'percent', amount: 5000, withinHours: 24 })];
    expect(calculatePrice({ ...base, charges, hoursToDeadline: 100 }).totalPaise).toBe(10_000);
    expect(calculatePrice({ ...base, charges, hoursToDeadline: 30 }).totalPaise).toBe(12_500);
    expect(calculatePrice({ ...base, charges, hoursToDeadline: 20 }).totalPaise).toBe(15_000);
  });
  it('charges material only when AssignArt arranges it', () => {
    const charges = [rule({ id: 'm', kind: 'material', amountType: 'per_page', amount: 200 })];
    expect(calculatePrice({ ...base, charges }).totalPaise).toBe(10_000);
    expect(calculatePrice({ ...base, charges, materialByAssignArt: true }).totalPaise).toBe(12_000);
  });
  it('adds optional extras only when picked, and one complexity level at most', () => {
    const charges = [rule({ id: 'bind', kind: 'additional', amount: 5000, optional: true }), rule({ id: 'c1', kind: 'complexity', amount: 1000, optional: true }), rule({ id: 'c2', kind: 'complexity', amount: 2000, optional: true })];
    expect(calculatePrice({ ...base, charges }).totalPaise).toBe(10_000);
    expect(calculatePrice({ ...base, charges, selectedChargeIds: ['bind', 'c1', 'c2'] }).totalPaise).toBe(16_000);
  });
  it('applies the best single discount, never below zero, and keeps delivery', () => {
    const charges = [rule({ id: 'd1', kind: 'discount', amount: 1000, minPages: 10 }), rule({ id: 'd2', kind: 'discount', amount: 999_999, minPages: 1 })];
    expect(calculatePrice({ ...base, charges, deliveryFeePaise: 3000 }).totalPaise).toBe(3_000);
    expect(calculatePrice({ ...base, charges: [charges[0]!], pages: 9 }).totalPaise).toBe(9_000);
  });
  it('stays in whole paise', () => {
    const charges = [rule({ id: 'p', kind: 'additional', amountType: 'percent', amount: 333 })];
    expect(Number.isInteger(calculatePrice({ ...base, ratePaise: 777, pages: 7, charges }).totalPaise)).toBe(true);
  });
  it('quotes college work always, and sample-priced school work in production', () => {
    const s = { pricing: { mode: 'per_page', isSample: true } } as any;
    expect(effectiveMode(s, 'college', false)).toBe('quotation');
    expect(effectiveMode(s, 'school', false)).toBe('per_page');
    expect(effectiveMode(s, 'school', true)).toBe('quotation');
    expect(effectiveMode({ pricing: { mode: 'per_page', isSample: false } } as any, 'school', true)).toBe('per_page');
  });
});

describe('service area', () => {
  const area = { label: 'Jodhpur', center: { lat: 26.2389, lng: 73.0243 }, radiusKm: 30, pincodePrefixes: ['342'] };
  it('measures distance', () => expect(distanceKm(area.center, { lat: 26.9124, lng: 75.7873 })).toBeGreaterThan(270));
  it('trusts a pin over a pincode', () => {
    expect(checkServiceArea(area, { lat: 26.25, lng: 73.03, pincode: '342001' }).status).toBe('inside');
    expect(checkServiceArea(area, { lat: 26.9124, lng: 75.7873, pincode: '342001' }).status).toBe('outside');
  });
  it('flags a matching pincode without a pin for a person to check', () => {
    expect(checkServiceArea(area, { pincode: '342001' }).status).toBe('unverified');
    expect(checkServiceArea(area, { pincode: '302001' }).status).toBe('outside');
  });
  it('follows the configured radius', () => expect(checkServiceArea({ ...area, radiusKm: 400 }, { lat: 26.9124, lng: 75.7873, pincode: '1' }).status).toBe('inside'));
});

describe('text helpers', () => {
  it('normalises Indian mobile numbers', () => {
    for (const n of ['+91 98290 12345', '09829012345', '98290-12345']) expect(indianMobile.parse(n)).toBe('9829012345');
    for (const n of ['12345', '1829012345', '98290123456']) expect(indianMobile.safeParse(n).success).toBe(false);
  });
  it('encodes WhatsApp links', () => {
    const link = whatsappLink('9829012345', 'Order AA-1 & ₹50? #ok\nnext');
    expect(link.startsWith('https://wa.me/919829012345?text=')).toBe(true);
    expect(new URL(link).searchParams.get('text')).toBe('Order AA-1 & ₹50? #ok\nnext');
  });
  it('fills templates', () => expect(fillTemplate('Hi {{name}}, {{missing}}{{ ref }}', { name: 'A', ref: 'R' })).toBe('Hi A, R'));
  it('formats rupees', () => { expect(formatPaise(12_345_600)).toBe('₹1,23,456'); expect(formatPaise(1050)).toBe('₹10.50'); });
  it('defuses spreadsheet formulas in exports', () => expect(toCsv(['a'], [['=HYPERLINK("x")'], [-5]])).toContain(`"'=HYPERLINK(""x"")"\r\n-5`));
});
