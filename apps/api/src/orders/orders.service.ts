// apps/api/src/orders/orders.service.ts
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CheckoutPaymentStatus,
  InvoiceChargeType,
  InvoiceStatus,
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  ProductVisibility,
  Prisma,
  ServiceStatus,
} from '@prisma/client';
import crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CatalogService } from '../catalog/catalog.service.js';
import {
  CreateOrderDto,
  InitiateDemoPaymentDto,
  ValidateCartDto,
} from './dto/order.dto.js';
import {
  calculateAuthoritativeTotals,
  fromCents,
  toCents,
} from './pricing.util.js';
import { PaymentGatewayRegistry } from './payments/payment-gateway.registry.js';

const DOMAIN_REGEX = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogService: CatalogService,
    private readonly paymentRegistry: PaymentGatewayRegistry,
  ) {}

  private normalizeAndValidateDomains(
    domains: Array<{ name: string; type: 'external' | 'registered' }>,
    maxAllowed: number,
  ) {
    if (!domains || domains.length === 0) {
      throw new BadRequestException(
        'At least one domain must be connected to complete your hosting order.',
      );
    }

    if (domains.length > maxAllowed) {
      throw new BadRequestException(
        `Selected plan allows up to ${maxAllowed} domain(s).`,
      );
    }

    const seen = new Set<string>();
    return domains.map((d) => {
      const clean = d.name
        .trim()
        .toLowerCase()
        .replace(/^(https?:\/\/)/, '')
        .replace(/\/.*$/, '');

      if (!DOMAIN_REGEX.test(clean) || clean.length < 4 || clean.length > 253) {
        throw new BadRequestException(`Invalid domain name: ${d.name}`);
      }
      if (seen.has(clean)) {
        throw new BadRequestException(`Duplicate domain in cart: ${clean}`);
      }
      seen.add(clean);
      return { name: clean, type: d.type };
    });
  }

  async validateCart(dto: ValidateCartDto) {
    const productSlug = dto.productSlug.trim().toLowerCase();
    const product = await this.prisma.hostingProduct.findUnique({
      where: { slug: productSlug },
      include: { category: { select: { isActive: true } } },
    });

    if (
      !product ||
      !product.published ||
      product.status !== ProductStatus.PUBLISHED ||
      product.visibility === ProductVisibility.INTERNAL ||
      (product.category && !product.category.isActive)
    ) {
      throw new NotFoundException(
        'The selected hosting product is currently unavailable.',
      );
    }

    if (!product.isAvailable) {
      throw new BadRequestException(
        'The selected hosting product is temporarily disabled for new orders.',
      );
    }

    const normalizedDomains = this.normalizeAndValidateDomains(
      dto.domains,
      product.domainsAllowed,
    );

    let validatedEmailPlan: {
      id: string;
      name: string;
      trialDays: number;
      renewalPriceYearlyUsd: number;
      assignedDomain?: string | null;
    } | null = null;

    if (dto.emailPlan?.id) {
      const catalogEmails = await this.catalogService.getEmailPlans();
      const match = catalogEmails.find((p) => p.id === dto.emailPlan!.id);
      if (!match) {
        throw new BadRequestException(
          'The selected email add-on is no longer available.',
        );
      }

      const assigned =
        dto.emailPlan.assignedDomain?.trim().toLowerCase() || null;
      const validAssigned =
        assigned && normalizedDomains.some((d) => d.name === assigned)
          ? assigned
          : normalizedDomains[0].name;

      validatedEmailPlan = {
        id: match.id,
        name: match.name,
        trialDays: match.trialDays,
        renewalPriceYearlyUsd: match.renewalPriceYearlyUsd,
        assignedDomain: validAssigned,
      };
    }

    const includeAutoBackup = Boolean(dto.includeAutoBackup);

    const totals = calculateAuthoritativeTotals({
      productName: product.name,
      productTagline: product.tagline,
      baseMonthlyPriceLkr: product.priceMonthlyLkr,
      trial: product.trial,
      billingCycle: dto.billingCycle,
      domains: normalizedDomains,
      emailPlan: validatedEmailPlan,
      includeAutoBackup,
      promoCode: dto.promoCode,
    });

    const priceChanged =
      dto.expectedTotal !== undefined &&
      toCents(dto.expectedTotal) !== totals.totalDueTodayCents;

    return {
      valid: true,
      priceChanged,
      previousExpectedTotal: dto.expectedTotal ?? null,
      demoPaymentsEnabled: this.paymentRegistry.isDemoEnabled(),
      product: {
        id: product.slug,
        name: product.name,
        tagline: product.tagline,
        type: product.type,
        priceMonthlyLkr: Number(product.priceMonthlyLkr),
        priceRenewalUsd: Number(product.priceRenewalUsd),
        cpu: product.cpu,
        storage: product.storage,
        domainsAllowed: product.domainsAllowed,
        trial: product.trial,
        features: product.features,
        isPopular: product.isPopular,
      },
      configuration: {
        setupMode: dto.setupMode,
        migrationDetails:
          dto.setupMode === 'migrate'
            ? {
                sourceUrl: dto.migrationDetails?.sourceUrl?.trim() || '',
                cpanelUser: dto.migrationDetails?.cpanelUser?.trim() || '',
                notes: dto.migrationDetails?.notes?.trim() || '',
              }
            : null,
        domains: normalizedDomains,
        emailPlan: validatedEmailPlan,
        includeAutoBackup,
      },
      totals,
    };
  }

  private generateOrderNumber(): string {
    const year = new Date().getFullYear();
    const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `SS-${year}-${rand}`;
  }

  async createOrder(userId: string, dto: CreateOrderDto) {
    // Idempotency check: return existing order for the same user & key
    if (dto.idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: { payments: { orderBy: { createdAt: 'desc' } } },
      });
      if (existing) {
        if (existing.userId !== userId) {
          throw new ConflictException('Idempotency key is already in use.');
        }
        return this.formatOrderResponse(existing);
      }
    }

    const validated = await this.validateCart(dto);

    if (validated.priceChanged) {
      throw new ConflictException(
        'Product pricing has changed. Please review and confirm the updated total in your cart before creating the order.',
      );
    }

    const orderNumber = this.generateOrderNumber();

    const created = await this.prisma.order.create({
      data: {
        orderNumber,
        userId,
        status: OrderStatus.AWAITING_PAYMENT,
        productSlug: validated.product.id,
        productName: validated.product.name,
        productTagline: validated.product.tagline,
        billingCycle: validated.totals.billingCycle,
        setupMode: validated.configuration.setupMode,
        currency: validated.totals.currency,
        subtotal: fromCents(validated.totals.subtotalCents),
        setupFee: fromCents(validated.totals.setupFeeCents),
        taxAmount: fromCents(validated.totals.taxCents),
        discountAmount: fromCents(validated.totals.discountCents),
        promoCode: validated.totals.promoApplied,
        total: fromCents(validated.totals.totalDueTodayCents),
        recurringAmount: fromCents(validated.totals.recurringAmountCents),
        configSnapshot: {
          product: {
            id: validated.product.id,
            name: validated.product.name,
            tagline: validated.product.tagline,
            cpu: validated.product.cpu,
            storage: validated.product.storage,
            domainsAllowed: validated.product.domainsAllowed,
            trial: validated.product.trial,
          },
          items: validated.totals.items,
          ...validated.configuration,
        } as unknown as Prisma.InputJsonValue,
        billingSnapshot: {
          fullName: dto.billingDetails.fullName.trim(),
          email: dto.billingDetails.email.trim().toLowerCase(),
          companyName: dto.billingDetails.companyName?.trim() || null,
          address: dto.billingDetails.address?.trim() || null,
          city: dto.billingDetails.city?.trim() || null,
          country: dto.billingDetails.country.trim(),
        } as unknown as Prisma.InputJsonValue,
        isSimulated: false,
        provisioningStatus: 'AWAITING_PROVISIONING',
        idempotencyKey: dto.idempotencyKey || null,
      },
      include: { payments: { orderBy: { createdAt: 'desc' } } },
    });

    return this.formatOrderResponse(created);
  }

  async getMyOrders(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      include: { payments: { orderBy: { createdAt: 'desc' } } },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    return orders.map((order) => this.formatOrderResponse(order));
  }

  async getOrderById(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        userId,
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: { payments: { orderBy: { createdAt: 'desc' } } },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    return this.formatOrderResponse(order);
  }

  async initiateDemoPayment(
    userId: string,
    orderId: string,
    dto: InitiateDemoPaymentDto,
  ) {
    const adapter = this.paymentRegistry.getAdapter('DEMO');

    // Run inside a transaction to enforce idempotency and prevent concurrent duplicate payments
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          userId,
          OR: [{ id: orderId }, { orderNumber: orderId }],
        },
        include: { payments: { orderBy: { createdAt: 'desc' } } },
      });

      if (!order) {
        throw new NotFoundException('Order not found.');
      }

      // Idempotent replay check using client-supplied idempotencyKey
      if (dto.idempotencyKey) {
        const existingPayment = await tx.paymentRecord.findUnique({
          where: { idempotencyKey: dto.idempotencyKey },
        });
        if (existingPayment) {
          if (
            existingPayment.orderId !== order.id ||
            existingPayment.userId !== userId
          ) {
            throw new ConflictException('Idempotency key is already in use.');
          }
          return {
            order: this.formatOrderResponse(order),
            payment: this.formatPaymentResponse(existingPayment),
            idempotentReplay: true,
          };
        }
      }

      if (
        order.status === OrderStatus.SIMULATED_PAID ||
        order.status === OrderStatus.COMPLETED
      ) {
        throw new ConflictException(
          'This order has already been completed and cannot be paid again.',
        );
      }

      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException(
          'Cancelled orders cannot be paid. Please create a new order.',
        );
      }

      if (
        dto.expectedTotal !== undefined &&
        toCents(dto.expectedTotal) !== toCents(order.total)
      ) {
        throw new ConflictException(
          'Order total mismatch detected. Please refresh checkout and review the authoritative total.',
        );
      }

      // Atomic status guard prevents race conditions across concurrent requests
      const lockResult = await tx.order.updateMany({
        where: {
          id: order.id,
          userId,
          status: {
            in: [
              OrderStatus.AWAITING_PAYMENT,
              OrderStatus.PENDING,
              OrderStatus.FAILED,
            ],
          },
        },
        data: {
          status: OrderStatus.PROCESSING,
        },
      });

      if (lockResult.count !== 1) {
        throw new ConflictException(
          'This order is already being processed or has been completed.',
        );
      }

      const amountStr = fromCents(toCents(order.total));

      const paymentResult = await adapter.initiatePayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId,
        amount: amountStr,
        currency: order.currency,
        idempotencyKey: dto.idempotencyKey,
      });

      const paymentRecord = await tx.paymentRecord.create({
        data: {
          paymentRef: paymentResult.paymentRef,
          orderId: order.id,
          userId,
          idempotencyKey: dto.idempotencyKey || null,
          provider: paymentResult.provider,
          paymentMethod: paymentResult.paymentMethod,
          status: paymentResult.status,
          amount: amountStr,
          currency: order.currency,
          isSimulated: true,
        },
      });

      // --- 1. Resolve or create HostingPlan for Customer Portal ---
      const planName = order.productName || 'Cloud Hosting Plan';
      let hostingPlan = await tx.hostingPlan.findFirst({
        where: { name: planName },
      });

      if (!hostingPlan) {
        const catalogProduct = order.productSlug
          ? await tx.hostingProduct.findUnique({
              where: { slug: order.productSlug },
            })
          : null;

        hostingPlan = await tx.hostingPlan.create({
          data: {
            name: planName,
            whmPackage:
              catalogProduct?.whmPackageName ||
              order.productSlug ||
              'salad_default',
            monthlyPrice: catalogProduct?.priceMonthlyLkr ?? order.total,
            diskLimitMb: 10240,
            bwLimitMb: 102400,
          },
        });
      }

      // --- 2. Create HostingService (shows in Customer Portal → My Hosting) ---
      const snapshot = (order.configSnapshot ?? {}) as {
        domains?: Array<{ name: string }>;
        items?: Array<{
          label: string;
          amount: number;
          amountCents?: number;
        }>;
      };
      const primaryDomain =
        snapshot.domains?.[0]?.name || `${order.orderNumber.toLowerCase()}.local`;

      const uniqueSuffix = crypto.randomBytes(3).toString('hex');
      const baseUser =
        primaryDomain
          .replace(/[^a-z0-9]/gi, '')
          .toLowerCase()
          .slice(0, 8) || 'user';
      const accountUsername = `${baseUser}${uniqueSuffix}`;

      const hostingService = await tx.hostingService.create({
        data: {
          userId,
          planId: hostingPlan.id,
          domain: primaryDomain,
          accountUsername,
          status: ServiceStatus.ACTIVE,
        },
      });

      // --- 3. Create PAID Invoice + Line Items (shows in Admin & Customer Billing/Invoices) ---
      const invoiceNumber = `INV-${new Date().getFullYear()}-${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

      const billingSnapshot = (order.billingSnapshot ?? {}) as {
        fullName?: string;
        email?: string;
      };

      const subtotalNum = Number(order.subtotal ?? order.total);
      const setupFeeNum = Number(order.setupFee ?? 0);
      const discountNum = Number(order.discountAmount ?? 0);
      const taxNum = Number(order.taxAmount ?? 0);
      const taxableBase = Math.max(0, subtotalNum + setupFeeNum - discountNum);
      const taxRatePct =
        taxableBase > 0 ? ((taxNum / taxableBase) * 100).toFixed(2) : '0.00';

      const now = new Date();
      const periodEnd = new Date(now);
      if (order.billingCycle === 'annual') {
        periodEnd.setFullYear(periodEnd.getFullYear() + 1);
      } else {
        periodEnd.setMonth(periodEnd.getMonth() + 1);
      }

      const rawItems = Array.isArray(snapshot.items) ? snapshot.items : [];
      const lineItemsData =
        rawItems.length > 0
          ? rawItems.map((item, idx) => ({
              description: item.label,
              quantity: 1,
              unitPrice: Number(item.amount ?? 0).toFixed(2),
              lineTotal: Number(item.amount ?? 0).toFixed(2),
              sortOrder: idx,
            }))
          : [
              {
                description: `${planName} (${order.billingCycle})`,
                quantity: 1,
                unitPrice: subtotalNum.toFixed(2),
                lineTotal: subtotalNum.toFixed(2),
                sortOrder: 0,
              },
            ];

      if (setupFeeNum > 0) {
        lineItemsData.push({
          description: 'One-Time Setup & Provisioning Fee',
          quantity: 1,
          unitPrice: setupFeeNum.toFixed(2),
          lineTotal: setupFeeNum.toFixed(2),
          sortOrder: lineItemsData.length,
        });
      }

      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId: userId,
          serviceId: hostingService.id,
          orderId: order.id,
          chargeType: InvoiceChargeType.INITIAL,
          billingCycle: order.billingCycle,
          currency: order.currency,
          subtotal: subtotalNum.toFixed(2),
          discountAmount: discountNum.toFixed(2),
          taxRatePct,
          taxAmount: taxNum.toFixed(2),
          amount: amountStr,
          paidAmount: amountStr,
          outstandingBalance: '0.00',
          status: InvoiceStatus.PAID,
          issuedAt: now,
          dueDate: now,
          paidAt: now,
          billingPeriodStart: now,
          billingPeriodEnd: periodEnd,
          customerSnapshot: {
            name: billingSnapshot.fullName || '',
            email: billingSnapshot.email || '',
          },
          lineItems: {
            create: lineItemsData,
          },
        },
      });

      // --- 4. Record PaymentTransaction for Invoice Payment History ---
      await tx.paymentTransaction.create({
        data: {
          transactionRef: paymentResult.paymentRef,
          customerId: userId,
          invoiceId: invoice.id,
          provider: paymentResult.provider,
          amount: amountStr,
          currency: order.currency,
          status: PaymentStatus.SUCCESSFUL,
        },
      });

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.SIMULATED_PAID,
          isSimulated: true,
          provisioningStatus: 'ACTIVE',
        },
        include: { payments: { orderBy: { createdAt: 'desc' } } },
      });

      return {
        order: this.formatOrderResponse(updatedOrder),
        payment: this.formatPaymentResponse(paymentRecord),
        hostingServiceId: hostingService.id,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        idempotentReplay: false,
      };
    });
  }

  private formatPaymentResponse(p: {
    id: string;
    paymentRef: string;
    provider: string;
    paymentMethod: string;
    status: CheckoutPaymentStatus;
    amount: Prisma.Decimal | string | number;
    currency: string;
    isSimulated: boolean;
    failureReason: string | null;
    createdAt: Date;
  }) {
    return {
      id: p.id,
      paymentRef: p.paymentRef,
      provider: p.provider,
      paymentMethod: p.paymentMethod,
      status: p.status,
      amount: Number(p.amount),
      currency: p.currency,
      isSimulated: p.isSimulated,
      failureReason: p.failureReason,
      createdAt: p.createdAt,
    };
  }

  private formatOrderResponse(order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    productSlug: string | null;
    productName: string | null;
    productTagline: string | null;
    billingCycle: string;
    setupMode: string;
    currency: string;
    subtotal: Prisma.Decimal | null;
    setupFee: Prisma.Decimal;
    taxAmount: Prisma.Decimal;
    discountAmount: Prisma.Decimal;
    promoCode: string | null;
    total: Prisma.Decimal;
    recurringAmount: Prisma.Decimal | null;
    configSnapshot: Prisma.JsonValue | null;
    billingSnapshot: Prisma.JsonValue | null;
    isSimulated: boolean;
    provisioningStatus: string;
    createdAt: Date;
    updatedAt: Date;
    payments?: Array<{
      id: string;
      paymentRef: string;
      provider: string;
      paymentMethod: string;
      status: CheckoutPaymentStatus;
      amount: Prisma.Decimal;
      currency: string;
      isSimulated: boolean;
      failureReason: string | null;
      createdAt: Date;
    }>;
  }) {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      productSlug: order.productSlug,
      productName: order.productName,
      productTagline: order.productTagline,
      billingCycle: order.billingCycle,
      setupMode: order.setupMode,
      currency: order.currency,
      subtotal:
        order.subtotal !== null ? Number(order.subtotal) : Number(order.total),
      setupFee: Number(order.setupFee),
      taxAmount: Number(order.taxAmount),
      discountAmount: Number(order.discountAmount),
      promoCode: order.promoCode,
      total: Number(order.total),
      recurringAmount:
        order.recurringAmount !== null ? Number(order.recurringAmount) : null,
      configSnapshot: order.configSnapshot,
      billingSnapshot: order.billingSnapshot,
      isSimulated: order.isSimulated,
      provisioningStatus: order.provisioningStatus,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      payments: (order.payments ?? []).map((p) =>
        this.formatPaymentResponse(p),
      ),
    };
  }
}