import { BillingCycle, OrderState } from "@/types/order";

// Must match apps/api/src/orders/pricing.util.ts exactly
export const ANNUAL_MONTHS_CHARGED = 10;       // 2 months free on annual
export const DOMAIN_REGISTRATION_CENTS = 385000; // LKR 3,850.00 / yr
export const EXTERNAL_DOMAIN_SETUP_CENTS = 50000; // LKR 500.00 one-time
export const EMAIL_ADDON_MONTHLY_CENTS = 75000;  // LKR 750.00 / mo
export const AUTOBACKUP_MONTHLY_CENTS = 45000;   // LKR 450.00 / mo
export const SETUP_FEE_CENTS = 100000;           // LKR 1,000.00 one-time
export const TAX_RATE_PERCENT = 18;              // 18% sample tax

function toCents(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

export function calculateOrderPreview(order: OrderState) {
  const billingCycle: BillingCycle =
    order.billingCycle === "annual" ? "annual" : "monthly";
  const multiplier = billingCycle === "annual" ? ANNUAL_MONTHS_CHARGED : 1;

  const monthlyCents = toCents(Number(order.plan?.priceMonthlyLkr ?? 0));
  const planCycleCents = monthlyCents * multiplier;
  const planDueTodayCents = order.plan?.trial ? 0 : planCycleCents;

  let domainsCents = 0;
  let domainsRecurringCents = 0;
  for (const d of order.domains ?? []) {
    if (d.type === "registered") {
      domainsCents += DOMAIN_REGISTRATION_CENTS;
      domainsRecurringCents += DOMAIN_REGISTRATION_CENTS;
    } else {
      domainsCents += EXTERNAL_DOMAIN_SETUP_CENTS;
    }
  }

  const emailCents = order.selectedEmailPlan
    ? EMAIL_ADDON_MONTHLY_CENTS * multiplier
    : 0;

  const backupCents = order.includeAutoBackup
    ? AUTOBACKUP_MONTHLY_CENTS * multiplier
    : 0;

  const subtotalCents =
    planDueTodayCents + domainsCents + emailCents + backupCents;
  const setupFeeCents = SETUP_FEE_CENTS;
  const taxableCents = Math.max(0, subtotalCents + setupFeeCents);
  const taxCents = Math.round((taxableCents * TAX_RATE_PERCENT) / 100);
  const totalDueTodayCents = taxableCents + taxCents;

  const recurringCents =
    planCycleCents + domainsRecurringCents + emailCents + backupCents;

  return {
    currency: "LKR",
    billingCycle,
    planTotal: planDueTodayCents / 100,
    domainsTotal: domainsCents / 100,
    emailTotal: emailCents / 100,
    backupTotal: backupCents / 100,
    setupFee: setupFeeCents / 100,
    tax: taxCents / 100,
    taxRatePct: TAX_RATE_PERCENT,
    subtotal: subtotalCents / 100,
    totalDueToday: totalDueTodayCents / 100,
    recurringAmount: recurringCents / 100,
  };
}

export function formatLkr(amount: number): string {
  return `LKR ${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}