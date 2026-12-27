import { describe, it, expect } from 'vitest';
import { calculateOrderPreview } from './order-pricing';
import type { HostingProduct, OrderState } from '@/types/order';

const basePlan: HostingProduct = {
  id: 'vps-starter',
  name: 'VPS Starter',
  tagline: 'Pro Dedicated',
  type: 'VPS',
  priceMonthlyLkr: 2450,
  priceRenewalUsd: 12,
  cpu: '2 vCPU',
  storage: '50 GB NVMe',
  domainsAllowed: 2,
  trial: false,
  features: [],
};

const baseOrder: OrderState = {
  plan: basePlan,
  billingCycle: 'monthly',
  setupMode: 'new',
  migrationDetails: { sourceUrl: '', cpanelUser: '', notes: '' },
  domains: [
    { name: 'a.com', type: 'registered', priceLkr: 3850, status: 'valid' },
    { name: 'b.com', type: 'external', priceLkr: 0, status: 'valid' },
  ],
  selectedEmailPlan: null,
};

describe('calculateOrderPreview', () => {
  it('calculates monthly plan + registered domain only (external domain is free)', () => {
    const res = calculateOrderPreview(baseOrder);
    expect(res.planTotal).toBe(2450);
    expect(res.domainsTotal).toBe(3850);
    expect(res.totalDueToday).toBe(6300);
  });

  it('applies 10x annual multiplier (2 months free)', () => {
    const res = calculateOrderPreview({ ...baseOrder, billingCycle: 'annual', domains: [] });
    expect(res.planTotal).toBe(24500);
    expect(res.totalDueToday).toBe(24500);
  });

  it('safely clamps negative or non-finite prices to 0', () => {
    const res = calculateOrderPreview({
      ...baseOrder,
      plan: { ...basePlan, priceMonthlyLkr: -500 },
      domains: [],
    });
    expect(res.planTotal).toBe(0);
    expect(res.totalDueToday).toBe(0);
  });
});