import { BillingCycle, OrderState } from '@/types/order';

const ANNUAL_MONTHS_CHARGED = 10; // Matches backend pricing.util.ts
const DOMAIN_REGISTRATION_CENTS = 385000; // LKR 3,850.00

function toCents(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

export function calculateOrderPreview(order: OrderState) {
  const billingCycle: BillingCycle =
    order.billingCycle === 'annual' ? 'annual' : 'monthly';
  const monthlyCents = toCents(Number(order.plan?.priceMonthlyLkr ?? 0));
  const planTotalCents =
    billingCycle === 'annual'
      ? monthlyCents * ANNUAL_MONTHS_CHARGED
      : monthlyCents;

  const domainsCents = (order.domains ?? []).reduce(
    (sum, d) => sum + (d.type === 'registered' ? DOMAIN_REGISTRATION_CENTS : 0),
    0,
  );

  const emailCents = order.selectedEmailPlan
    ? toCents(Number(order.selectedEmailPlan.priceLkr ?? 0))
    : 0;

  const subtotalCents = planTotalCents + domainsCents + emailCents;
  const totalDueTodayCents = subtotalCents;

  return {
    currency: 'LKR',
    billingCycle,
    planTotal: planTotalCents / 100,
    domainsTotal: domainsCents / 100,
    emailTotal: emailCents / 100,
    subtotal: subtotalCents / 100,
    totalDueToday: totalDueTodayCents / 100,
    recurringAmount: subtotalCents / 100,
  };
}

export function formatLkr(amount: number): string {
  return `LKR ${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}