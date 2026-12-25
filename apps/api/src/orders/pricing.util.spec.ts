// apps/api/src/orders/pricing.util.spec.ts
import { describe, it, expect } from 'vitest';
import {
  calculateAuthoritativeTotals,
  DOMAIN_REGISTRATION_PRICE_CENTS,
} from './pricing.util.js';

describe('calculateAuthoritativeTotals', () => {
  it('computes monthly non-trial totals using integer cents', () => {
    const result = calculateAuthoritativeTotals({
      productName: 'VPS Hosting',
      productTagline: 'Pro Dedicated',
      baseMonthlyPriceLkr: 2450,
      trial: false,
      billingCycle: 'monthly',
      domains: [{ name: 'example.com', type: 'registered' }],
      emailPlan: null,
      includeAutoBackup: true,
    });

    expect(result.subtotalCents).toBe(245000 + DOMAIN_REGISTRATION_PRICE_CENTS);
    expect(result.totalDueToday).toBe(6300);
    expect(result.recurringAmount).toBe(6300);
  });

  it('applies 2-months-free annual multiplier (10x) for recurring totals', () => {
    const result = calculateAuthoritativeTotals({
      productName: 'Standard Salad',
      productTagline: 'Hearty main course',
      baseMonthlyPriceLkr: 649,
      trial: false,
      billingCycle: 'annual',
      domains: [{ name: 'mysite.lk', type: 'external' }],
      emailPlan: null,
      includeAutoBackup: false,
    });

    expect(result.subtotal).toBe(6490);
    expect(result.totalDueToday).toBe(6490);
    expect(result.recurringAmount).toBe(6490);
  });

  it('charges LKR 0 for trial hosting while still charging registered domains', () => {
    const result = calculateAuthoritativeTotals({
      productName: 'Starter Salad',
      productTagline: 'Starter',
      baseMonthlyPriceLkr: 549,
      trial: true,
      billingCycle: 'monthly',
      domains: [{ name: 'brand.lk', type: 'registered' }],
      emailPlan: {
        id: 'spacemail-pro',
        name: 'Spacemail Pro',
        trialDays: 30,
        renewalPriceYearlyUsd: 11.76,
        assignedDomain: 'brand.lk',
      },
      includeAutoBackup: true,
    });

    expect(result.totalDueToday).toBe(3850);
    expect(result.recurringAmount).toBe(549 + 3850);
  });

  it('ignores unknown promo codes', () => {
    const result = calculateAuthoritativeTotals({
      productName: 'VPS Hosting',
      productTagline: 'Pro',
      baseMonthlyPriceLkr: 2450,
      trial: false,
      billingCycle: 'monthly',
      domains: [{ name: 'example.com', type: 'external' }],
      emailPlan: null,
      includeAutoBackup: false,
      promoCode: 'FAKE99',
    });

    expect(result.discount).toBe(0);
    expect(result.promoApplied).toBeNull();
    expect(result.totalDueToday).toBe(2450);
  });
});
