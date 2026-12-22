import type { ChargeAmountType, ChargeKind } from './constants.ts';

/** All money is in integer paise. Percentages are in basis points (1% = 100) so nothing is stored as a float. */
export interface ChargeRule {
  id: string;
  kind: ChargeKind;
  label: string;
  amountType: ChargeAmountType;
  /** paise for flat/per_page, basis points for percent */
  amount: number;
  /** additional/complexity: the student picks it. false = always applied. */
  optional: boolean;
  /** urgent: applies when the deadline is at most this many hours away */
  withinHours: number | null;
  /** discount: applies from this many billable pages */
  minPages: number | null;
}

export interface PricingInput {
  ratePaise: number;
  minPages: number;
  charges: ChargeRule[];
  pages: number;
  quantity: number;
  hoursToDeadline: number;
  materialByAssignArt: boolean;
  selectedChargeIds: string[];
  deliveryFeePaise: number;
}

export interface PriceLine {
  kind: 'base' | ChargeKind | 'delivery';
  label: string;
  amountPaise: number;
}

export interface PriceBreakdown {
  ratePaise: number;
  billablePagesPerCopy: number;
  billablePages: number;
  lines: PriceLine[];
  totalPaise: number;
}

function chargeAmount(rule: ChargeRule, base: number, pages: number): number {
  switch (rule.amountType) {
    case 'flat': return rule.amount;
    case 'per_page': return rule.amount * pages;
    case 'percent': return Math.round((base * rule.amount) / 10_000);
  }
}

/**
 * Work-wise + page-wise pricing. There is intentionally no class/grade input here:
 * a Class 8 and a Class 12 student pay the same for the same work.
 */
export function calculatePrice(input: PricingInput): PriceBreakdown {
  const perCopy = Math.max(input.pages, input.minPages);
  const pages = perCopy * input.quantity;
  const base = pages * input.ratePaise;
  const lines: PriceLine[] = [{
    kind: 'base',
    label: input.quantity > 1 ? `${perCopy} pages × ${input.quantity} copies` : `${perCopy} pages`,
    amountPaise: base,
  }];
  const add = (rule: ChargeRule) => {
    const amount = chargeAmount(rule, base, pages);
    if (amount > 0) lines.push({ kind: rule.kind, label: rule.label, amountPaise: amount });
  };

  const selected = new Set(input.selectedChargeIds);
  const of = (kind: ChargeKind) => input.charges.filter((c) => c.kind === kind);

  for (const c of of('additional')) if (!c.optional || selected.has(c.id)) add(c);
  // At most one complexity level can apply.
  const complexity = of('complexity').find((c) => selected.has(c.id)) ?? of('complexity').find((c) => !c.optional);
  if (complexity) add(complexity);
  // The tightest urgency window that fits wins, they never stack.
  const urgent = of('urgent')
    .filter((c) => c.withinHours !== null && input.hoursToDeadline <= c.withinHours)
    .sort((a, b) => a.withinHours! - b.withinHours!)[0];
  if (urgent) add(urgent);
  if (input.materialByAssignArt) of('material').forEach(add);

  // Only the best single discount applies, and never below zero.
  const subtotal = lines.reduce((sum, l) => sum + l.amountPaise, 0);
  const discount = of('discount')
    .filter((c) => pages >= (c.minPages ?? 0))
    .map((c) => ({ c, amount: Math.min(chargeAmount(c, base, pages), subtotal) }))
    .sort((a, b) => b.amount - a.amount)[0];
  if (discount && discount.amount > 0) lines.push({ kind: 'discount', label: discount.c.label, amountPaise: -discount.amount });

  if (input.deliveryFeePaise > 0) lines.push({ kind: 'delivery', label: 'Delivery', amountPaise: input.deliveryFeePaise });

  return {
    ratePaise: input.ratePaise,
    billablePagesPerCopy: perCopy,
    billablePages: pages,
    lines,
    totalPaise: lines.reduce((sum, l) => sum + l.amountPaise, 0),
  };
}

export function formatPaise(paise: number): string {
  const whole = paise % 100 === 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR',
    minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2,
  }).format(paise / 100);
}
