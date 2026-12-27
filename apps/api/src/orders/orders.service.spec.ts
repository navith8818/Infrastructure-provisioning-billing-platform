import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  OrderStatus,
  ProductStatus,
  ProductType,
  ProductVisibility,
} from '@prisma/client';
import { OrdersService } from './orders.service.js';

describe('OrdersService (validation, idempotency & payment guards)', () => {
  let prisma: any;
  let catalog: any;
  let paymentRegistry: any;
  let service: OrdersService;

    const publishedProduct = {
    id: 'p1',
    slug: 'vps-starter',
    name: 'VPS Starter',
    tagline: 'Pro Dedicated',
    type: ProductType.VPS,
    status: ProductStatus.PUBLISHED,
    visibility: ProductVisibility.PUBLIC,
    isAvailable: true,
    category: { isActive: true },
    priceMonthlyLkr: 2450,
    priceRenewalUsd: 12,
    cpu: '2 vCPU',
    storage: '50 GB NVMe',
    domainsAllowed: 2,
    trial: false,
    features: [],
    isPopular: true,
    published: true,
  };

  beforeEach(() => {
    prisma = {
      hostingProduct: { findUnique: vi.fn().mockResolvedValue(publishedProduct) },
      order: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
      paymentRecord: { findUnique: vi.fn(), create: vi.fn() },
      $transaction: vi.fn((cb: any) => cb(prisma)),
    };
    catalog = { getEmailPlans: vi.fn().mockResolvedValue([]) };
    paymentRegistry = {
      isDemoEnabled: vi.fn().mockReturnValue(true),
      getAdapter: vi.fn().mockReturnValue({ initiatePayment: vi.fn() }),
    };
    service = new OrdersService(prisma, catalog, paymentRegistry);
  });

  it('rejects unpublished products during cart validation (404)', async () => {
    prisma.hostingProduct.findUnique.mockResolvedValue({ ...publishedProduct, published: false });

    await expect(
      service.validateCart({
        productSlug: 'vps',
        billingCycle: 'monthly',
        setupMode: 'new',
        domains: [{ name: 'example.com', type: 'external' }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects carts exceeding plan domainsAllowed or containing duplicate domains (400)', async () => {
    await expect(
      service.validateCart({
        productSlug: 'vps',
        billingCycle: 'monthly',
        setupMode: 'new',
        domains: [
          { name: 'a.com', type: 'external' },
          { name: 'b.com', type: 'external' },
          { name: 'c.com', type: 'external' },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.validateCart({
        productSlug: 'vps',
        billingCycle: 'monthly',
        setupMode: 'new',
        domains: [
          { name: 'Example.com', type: 'external' },
          { name: 'example.com', type: 'external' },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('flags priceChanged and blocks createOrder when client expectedTotal is tampered (409)', async () => {
    await expect(
      service.createOrder('user-1', {
        productSlug: 'vps',
        billingCycle: 'monthly',
        setupMode: 'new',
        domains: [{ name: 'example.com', type: 'external' }],
        expectedTotal: 1, // Authoritative total is 2450
        billingDetails: { fullName: 'Test User', email: 'u@example.com', country: 'LK' },
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects cross-user idempotencyKey reuse in createOrder (IDOR protection)', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 'ord-1',
      userId: 'other-user',
      orderNumber: 'SS-2026-ABCD1234',
    });

    await expect(
      service.createOrder('user-1', {
        productSlug: 'vps',
        billingCycle: 'monthly',
        setupMode: 'new',
        domains: [{ name: 'example.com', type: 'external' }],
        idempotencyKey: 'shared-key',
        billingDetails: { fullName: 'Test User', email: 'u@example.com', country: 'LK' },
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents double-payment on already paid or cancelled orders', async () => {
    prisma.order.findFirst.mockResolvedValueOnce({
      id: 'ord-paid',
      orderNumber: 'SS-2026-1111',
      userId: 'user-1',
      status: OrderStatus.SIMULATED_PAID,
      total: 2450,
      currency: 'LKR',
      payments: [],
    });

    await expect(
      service.initiateDemoPayment('user-1', 'ord-paid', {}),
    ).rejects.toThrow(ConflictException);

    prisma.order.findFirst.mockResolvedValueOnce({
      id: 'ord-cancel',
      orderNumber: 'SS-2026-2222',
      userId: 'user-1',
      status: OrderStatus.CANCELLED,
      total: 2450,
      currency: 'LKR',
      payments: [],
    });

    await expect(
      service.initiateDemoPayment('user-1', 'ord-cancel', {}),
    ).rejects.toThrow(BadRequestException);
  });
});