// apps/api/src/orders/pricing.util.ts
export type BillingCycle = 'monthly' | 'annual';

// --- Sample authoritative pricing (in integer cents, LKR) ---
export const ANNUAL_DISCOUNT_MULTIPLIER = 10; // 12 months for the price of 10 ("2 months free")
export const DEFAULT_CURRENCY = 'LKR';

export const DOMAIN_REGISTRATION_PRICE_CENTS = 385000; // LKR 3,850.00 / yr
export const EXTERNAL_DOMAIN_SETUP_CENTS = 50000;      // LKR 500.00 one-time
export const EMAIL_ADDON_MONTHLY_CENTS = 75000;        // LKR 750.00 / mo
export const AUTOBACKUP_MONTHLY_CENTS = 45000;         // LKR 450.00 / mo
export const SETUP_FEE_CENTS = 100000;                 // LKR 1,000.00 one-time
export const TAX_RATE_PERCENT = 18;                    // 18% sample tax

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
  const multiplier =
    input.billingCycle === 'annual' ? ANNUAL_DISCOUNT_MULTIPLIER : 1;
  const monthlyCents = toCents(input.baseMonthlyPriceLkr);
  const items: CalculatedLineItem[] = [];

  // 1. Hosting Plan
  const planCycleCents = monthlyCents * multiplier;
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

  // 2. Domains
  let domainsTotalCents = 0;
  let domainsRecurringCents = 0;
  for (const domain of input.domains) {
    const isRegistered = domain.type === 'registered';
    const domainCents = isRegistered
      ? DOMAIN_REGISTRATION_PRICE_CENTS
      : EXTERNAL_DOMAIN_SETUP_CENTS;
    domainsTotalCents += domainCents;
    if (isRegistered) {
      domainsRecurringCents += domainCents;
    }

    items.push({
      key: `domain-${domain.name}`,
      label: domain.name,
      description: isRegistered
        ? 'New domain registration (1 year)'
        : 'Domain connection & DNS setup (one-time)',
      billingInterval: isRegistered ? 'annual' : 'one_time',
      amountCents: domainCents,
      amount: centsToNumber(domainCents),
      recurringAmountCents: isRegistered ? domainCents : 0,
      recurringAmount: centsToNumber(isRegistered ? domainCents : 0),
    });
  }

  // 3. Optional Email Add-on (Spacemail Pro)
  let emailCents = 0;
  if (input.emailPlan) {
    emailCents = EMAIL_ADDON_MONTHLY_CENTS * multiplier;
    items.push({
      key: `email-${input.emailPlan.id}`,
      label: input.emailPlan.name,
      description: `Assigned to ${
        input.emailPlan.assignedDomain || input.domains[0]?.name || 'primary domain'
      } · ${
        input.billingCycle === 'annual'
          ? 'Annual billing (2 months free)'
          : 'Monthly billing'
      }`,
      billingInterval: input.billingCycle,
      amountCents: emailCents,
      amount: centsToNumber(emailCents),
      recurringAmountCents: emailCents,
      recurringAmount: centsToNumber(emailCents),
    });
  }

  // 4. Optional AutoBackup Suite
  let backupCents = 0;
  if (input.includeAutoBackup) {
    backupCents = AUTOBACKUP_MONTHLY_CENTS * multiplier;
    items.push({
      key: 'addon-autobackup',
      label: 'Daily AutoBackup Suite',
      description: `7-day rolling snapshot retention with 1-click restore · ${
        input.billingCycle === 'annual'
          ? 'Annual billing (2 months free)'
          : 'Monthly billing'
      }`,
      billingInterval: input.billingCycle,
      amountCents: backupCents,
      amount: centsToNumber(backupCents),
      recurringAmountCents: backupCents,
      recurringAmount: centsToNumber(backupCents),
    });
  }

  const subtotalCents =
    dueForPlanCents + domainsTotalCents + emailCents + backupCents;
  const setupFeeCents = SETUP_FEE_CENTS;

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

  const taxableCents = Math.max(0, subtotalCents + setupFeeCents - discountCents);
  const taxCents = Math.round((taxableCents * TAX_RATE_PERCENT) / 100);
  const totalDueTodayCents = taxableCents + taxCents;

  const recurringAmountCents =
    planCycleCents + domainsRecurringCents + emailCents + backupCents;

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