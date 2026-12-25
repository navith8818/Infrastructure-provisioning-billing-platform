// apps/api/src/orders/pricing.util.ts
export type BillingCycle = 'monthly' | 'annual';

export const DOMAIN_REGISTRATION_PRICE_CENTS = 385000; // LKR 3,850.00 / yr
export const ANNUAL_DISCOUNT_MULTIPLIER = 10; // 12 months for price of 10 ("2 MONTHS FREE")
export const DEFAULT_CURRENCY = 'LKR';

// Authoritative promo codes — none enabled unless explicitly configured here
const PROMO_DISCOUNT_PERCENT: Record<string, number> = {};

export function toCents(amount: number | string | { toString(): string }): number {
  const num = Number(amount.toString());
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function centsToNumber(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export interface CalculatedLineItem {
  key: string;
  label: string;
  description?: string;
  billingInterval: 'one_time' | 'monthly' | 'annual' | 'trial';
  amountCents: number;
  amount: number;
  recurringAmountCents?: number;
  recurringAmount?: number;
  isIncluded?: boolean;
}

export interface CalculatedCartTotals {
  currency: string;
  billingCycle: BillingCycle;
  items: CalculatedLineItem[];
  subtotalCents: number;
  subtotal: number;
  setupFeeCents: number;
  setupFee: number;
  taxCents: number;
  tax: number;
  discountCents: number;
  discount: number;
  totalDueTodayCents: number;
  totalDueToday: number;
  recurringAmountCents: number;
  recurringAmount: number;
  promoApplied: string | null;
}

export function calculateAuthoritativeTotals(input: {
  productName: string;
  productTagline: string;
  baseMonthlyPriceLkr: number | string | { toString(): string };
  trial: boolean;
  billingCycle: BillingCycle;
  domains: Array<{ name: string; type: 'external' | 'registered' }>;
  emailPlan: {
    id: string;
    name: string;
    trialDays: number;
    renewalPriceYearlyUsd: number;
    assignedDomain?: string | null;
  } | null;
  includeAutoBackup: boolean;
  promoCode?: string;
}): CalculatedCartTotals {
  const monthlyCents = toCents(input.baseMonthlyPriceLkr);
  const items: CalculatedLineItem[] = [];

  const planCycleCents =
    input.billingCycle === 'annual'
      ? monthlyCents * ANNUAL_DISCOUNT_MULTIPLIER
      : monthlyCents;

  const dueForPlanCents = input.trial ? 0 : planCycleCents;
  items.push({
    key: 'hosting-plan',
    label: input.productName,
    description: `${input.productTagline} · ${
      input.trial
        ? 'Free trial period'
        : input.billingCycle === 'annual'
          ? 'Annual billing (2 months free)'
          : 'Monthly billing'
    }`,
    billingInterval: input.trial ? 'trial' : input.billingCycle,
    amountCents: dueForPlanCents,
    amount: centsToNumber(dueForPlanCents),
    recurringAmountCents: planCycleCents,
    recurringAmount: centsToNumber(planCycleCents),
  });

  let domainsTotalCents = 0;
  for (const domain of input.domains) {
    const isRegistered = domain.type === 'registered';
    const domainCents = isRegistered ? DOMAIN_REGISTRATION_PRICE_CENTS : 0;
    domainsTotalCents += domainCents;

    items.push({
      key: `domain-${domain.name}`,
      label: domain.name,
      description: isRegistered
        ? 'New domain registration (1 year)'
        : 'External domain connection (nameserver setup)',
      billingInterval: isRegistered ? 'annual' : 'one_time',
      amountCents: domainCents,
      amount: centsToNumber(domainCents),
      recurringAmountCents: isRegistered ? domainCents : 0,
      recurringAmount: centsToNumber(isRegistered ? domainCents : 0),
      isIncluded: !isRegistered,
    });
  }

  if (input.emailPlan) {
    items.push({
      key: `email-${input.emailPlan.id}`,
      label: input.emailPlan.name,
      description: `${input.emailPlan.trialDays}-day trial · Assigned to ${input.emailPlan.assignedDomain || input.domains[0]?.name || 'primary domain'
        } · $${input.emailPlan.renewalPriceYearlyUsd.toFixed(2)}/yr after trial`,
      billingInterval: 'trial',
      amountCents: 0,
      amount: 0,
      isIncluded: true,
    });
  }

  if (input.includeAutoBackup) {
    items.push({
      key: 'addon-autobackup',
      label: 'Daily AutoBackup Suite',
      description: '7-day rolling snapshot retention with 1-click restore',
      billingInterval: input.billingCycle,
      amountCents: 0,
      amount: 0,
      isIncluded: true,
    });
  }

  const subtotalCents = dueForPlanCents + domainsTotalCents;
  const setupFeeCents = 0;
  const taxCents = 0;

  let discountCents = 0;
  let promoApplied: string | null = null;
  if (input.promoCode) {
    const normalized = input.promoCode.trim().toUpperCase();
    const pct = PROMO_DISCOUNT_PERCENT[normalized];
    if (pct && pct > 0) {
      discountCents = Math.round((subtotalCents * pct) / 100);
      promoApplied = normalized;
    }
  }

  const totalDueTodayCents = Math.max(
    0,
    subtotalCents + setupFeeCents + taxCents - discountCents,
  );

  const recurringAmountCents = planCycleCents + domainsTotalCents;

  return {
    currency: DEFAULT_CURRENCY,
    billingCycle: input.billingCycle,
    items,
    subtotalCents,
    subtotal: centsToNumber(subtotalCents),
    setupFeeCents,
    setupFee: centsToNumber(setupFeeCents),
    taxCents,
    tax: centsToNumber(taxCents),
    discountCents,
    discount: centsToNumber(discountCents),
    totalDueTodayCents,
    totalDueToday: centsToNumber(totalDueTodayCents),
    recurringAmountCents,
    recurringAmount: centsToNumber(recurringAmountCents),
    promoApplied,
  };
}
