import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceChargeType, InvoiceStatus, Prisma } from '@prisma/client';
import crypto from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MailService } from '../../mail/mail.service.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import {
  CreateManualInvoiceDto,
  InvoiceLineItemInputDto,
  ListInvoicesQueryDto,
  UpdateDraftInvoiceDto,
  UpdateInvoiceStatusDto,
  VoidInvoiceDto,
} from './dto/admin-invoices.dto.js';

function toCents(val: Prisma.Decimal | number | string): number {
  const num = Number(val.toString());
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

function calculateTotals(
  lineItems: InvoiceLineItemInputDto[],
  discountAmount = 0,
  taxRatePct = 0,
) {
  const normalizedItems = lineItems.map((item, idx) => {
    const unitCents = toCents(item.unitPrice);
    const lineCents = unitCents * item.quantity;
    return {
      description: item.description.trim(),
      quantity: item.quantity,
      unitPriceCents: unitCents,
      lineTotalCents: lineCents,
      sortOrder: idx,
    };
  });

  const subtotalCents = normalizedItems.reduce(
    (sum, i) => sum + i.lineTotalCents,
    0,
  );
  const rawDiscountCents = toCents(discountAmount);
  if (rawDiscountCents > subtotalCents) {
    throw new BadRequestException('Discount cannot exceed invoice subtotal.');
  }

  const taxableCents = subtotalCents - rawDiscountCents;
  const taxCents = Math.round((taxableCents * taxRatePct) / 100);
  const totalCents = taxableCents + taxCents;

  return {
    normalizedItems,
    subtotalCents,
    discountCents: rawDiscountCents,
    taxCents,
    totalCents,
  };
}

// Strict state transition allowlist (prevents illegal tampering with PAID/VOID invoices)
const ALLOWED_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  DRAFT: [InvoiceStatus.UNPAID, InvoiceStatus.CANCELLED, InvoiceStatus.VOID],
  UNPAID: [InvoiceStatus.PAID, InvoiceStatus.OVERDUE, InvoiceStatus.CANCELLED, InvoiceStatus.VOID],
  OVERDUE: [InvoiceStatus.PAID, InvoiceStatus.UNPAID, InvoiceStatus.CANCELLED, InvoiceStatus.VOID],
  PAID: [InvoiceStatus.REFUNDED],
  CANCELLED: [],
  VOID: [],
  REFUNDED: [],
};

@Injectable()
export class AdminInvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  private generateInvoiceNumber(): string {
    const year = new Date().getFullYear();
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `INV-${year}-${rand}`;
  }

  async listInvoices(query: ListInvoicesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InvoiceWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.chargeType ? { chargeType: query.chargeType } : {}),
      ...(query.customerId ? { customerId: query.customerId } : {}),
      ...(query.orderId ? { orderId: query.orderId } : {}),
      ...(query.serviceId ? { serviceId: query.serviceId } : {}),
    };

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: term, mode: 'insensitive' } },
        { customer: { email: { contains: term, mode: 'insensitive' } } },
        { customer: { firstName: { contains: term, mode: 'insensitive' } } },
        { customer: { lastName: { contains: term, mode: 'insensitive' } } },
        { service: { domain: { contains: term, mode: 'insensitive' } } },
        { order: { orderNumber: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [rows, total, draftCount, unpaidAgg, overdueCount] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          service: { select: { id: true, domain: true } },
          order: { select: { id: true, orderNumber: true } },
          _count: { select: { lineItems: true, transactions: true } },
        },
      }),
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.count({ where: { status: InvoiceStatus.DRAFT } }),
      this.prisma.invoice.aggregate({
        where: { status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] } },
        _sum: { outstandingBalance: true },
      }),
      this.prisma.invoice.count({
        where: {
          status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] },
          dueDate: { lt: new Date() },
        },
      }),
    ]);

    return {
      success: true,
      data: {
        items: rows.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          status: inv.status,
          chargeType: inv.chargeType,
          billingCycle: inv.billingCycle,
          currency: inv.currency,
          amount: Number(inv.amount),
          paidAmount: Number(inv.paidAmount),
          outstandingBalance: Number(inv.outstandingBalance),
          issuedAt: inv.issuedAt,
          dueDate: inv.dueDate,
          lastSentAt: inv.lastSentAt,
          customer: {
            id: inv.customer.id,
            name: `${inv.customer.firstName} ${inv.customer.lastName}`.trim(),
            email: inv.customer.email,
          },
          service: inv.service,
          order: inv.order,
          lineItemsCount: inv._count.lineItems,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        summary: {
          totalInvoices: total,
          draftCount,
          overdueCount,
          totalOutstanding: Number(unpaidAgg._sum.outstandingBalance ?? 0),
        },
      },
    };
  }

  async getInvoice(id: string) {
    const inv = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        service: {
          select: {
            id: true,
            domain: true,
            status: true,
            plan: { select: { name: true, monthlyPrice: true } },
          },
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
            productName: true,
            billingCycle: true,
          },
        },
        lineItems: { orderBy: { sortOrder: 'asc' } },
        transactions: { orderBy: { createdAt: 'desc' } },
        adjustments: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!inv) throw new NotFoundException('Invoice not found.');

    const auditLogs = await this.prisma.auditLog.findMany({
      where: { entityType: 'Invoice', entityId: inv.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return {
      success: true,
      data: {
        ...inv,
        subtotal: Number(inv.subtotal),
        discountAmount: Number(inv.discountAmount),
        taxRatePct: Number(inv.taxRatePct),
        taxAmount: Number(inv.taxAmount),
        amount: Number(inv.amount),
        paidAmount: Number(inv.paidAmount),
        outstandingBalance: Number(inv.outstandingBalance),
        lineItems: inv.lineItems.map((i) => ({
          id: i.id,
          description: i.description,
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
          lineTotal: Number(i.lineTotal),
        })),
        transactions: inv.transactions.map((t) => ({
          id: t.id,
          transactionRef: t.transactionRef,
          provider: t.provider,
          amount: Number(t.amount),
          currency: t.currency,
          status: t.status,
          createdAt: t.createdAt,
        })),
        adjustments: inv.adjustments.map((a) => ({
          id: a.id,
          type: a.type,
          amount: Number(a.amount),
          reason: a.reason,
          newBalance: Number(a.newBalance),
          createdAt: a.createdAt,
        })),
        history: auditLogs,
      },
    };
  }

  async createManualInvoice(dto: CreateManualInvoiceDto, actor: AuthContext) {
    const customer = await this.prisma.user.findUnique({
      where: { id: dto.customerId },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    if (!customer) throw new NotFoundException('Customer not found.');

    const calc = calculateTotals(
      dto.lineItems,
      dto.discountAmount ?? 0,
      dto.taxRatePct ?? 0,
    );

    const issuedAt = dto.issuedAt ? new Date(dto.issuedAt) : new Date();
    const dueDate = new Date(dto.dueDate);
    if (dueDate < issuedAt) {
      throw new BadRequestException('Due date cannot be before issue date.');
    }

    const invoice = await this.prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          invoiceNumber: this.generateInvoiceNumber(),
          customerId: customer.id,
          serviceId: dto.serviceId ?? null,
          orderId: dto.orderId ?? null,
          chargeType: dto.chargeType ?? InvoiceChargeType.INITIAL,
          billingCycle: dto.billingCycle ?? 'monthly',
          currency: dto.currency ?? 'LKR',
          subtotal: fromCents(calc.subtotalCents),
          discountAmount: fromCents(calc.discountCents),
          taxRatePct: (dto.taxRatePct ?? 0).toFixed(2),
          taxAmount: fromCents(calc.taxCents),
          amount: fromCents(calc.totalCents),
          paidAmount: '0.00',
          outstandingBalance: fromCents(calc.totalCents),
          status:
            dto.initialStatus === 'UNPAID'
              ? InvoiceStatus.UNPAID
              : InvoiceStatus.DRAFT,
          issuedAt,
          dueDate,
          billingPeriodStart: dto.billingPeriodStart
            ? new Date(dto.billingPeriodStart)
            : null,
          billingPeriodEnd: dto.billingPeriodEnd
            ? new Date(dto.billingPeriodEnd)
            : null,
          notes: dto.notes?.trim() || null,
          customerSnapshot: {
            fullName: `${customer.firstName} ${customer.lastName}`.trim(),
            email: customer.email,
          },
          lineItems: {
            create: calc.normalizedItems.map((item) => ({
              description: item.description,
              quantity: item.quantity,
              unitPrice: fromCents(item.unitPriceCents),
              lineTotal: fromCents(item.lineTotalCents),
              sortOrder: item.sortOrder,
            })),
          },
        },
        include: { lineItems: { orderBy: { sortOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_CREATED',
          entityType: 'Invoice',
          entityId: created.id,
          metadata: {
            invoiceNumber: created.invoiceNumber,
            status: created.status,
            total: fromCents(calc.totalCents),
          },
        },
      });

      return created;
    });

    return { success: true, data: invoice };
  }

  async generateFromOrder(orderId: string, actor: AuthContext) {
    const order = await this.prisma.order.findFirst({
      where: { OR: [{ id: orderId }, { orderNumber: orderId }] },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        invoices: { take: 1 },
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.invoices.length > 0) {
      throw new ConflictException(
        `An invoice already exists for order ${order.orderNumber}.`,
      );
    }

    const totalCents = toCents(order.total);
    const subtotalCents = order.subtotal !== null ? toCents(order.subtotal) : totalCents;
    const discountCents = toCents(order.discountAmount);
    const taxCents = toCents(order.taxAmount);
    const now = new Date();
    const dueDate = new Date(now.getTime() + 7 * 86400000);

    const inv = await this.prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          invoiceNumber: this.generateInvoiceNumber(),
          customerId: order.userId,
          orderId: order.id,
          chargeType: InvoiceChargeType.INITIAL,
          billingCycle: order.billingCycle,
          currency: order.currency,
          subtotal: fromCents(subtotalCents),
          discountAmount: fromCents(discountCents),
          taxRatePct: '0.00',
          taxAmount: fromCents(taxCents),
          amount: fromCents(totalCents),
          paidAmount: '0.00',
          outstandingBalance: fromCents(totalCents),
          status: InvoiceStatus.UNPAID,
          issuedAt: now,
          dueDate,
          customerSnapshot: (order.billingSnapshot as Prisma.InputJsonValue) ?? {
            fullName: `${order.user.firstName} ${order.user.lastName}`.trim(),
            email: order.user.email,
          },
          lineItems: {
            create: [
              {
                description: `${order.productName || 'Hosting Service'} (${order.billingCycle})`,
                quantity: 1,
                unitPrice: fromCents(subtotalCents),
                lineTotal: fromCents(subtotalCents),
                sortOrder: 0,
              },
            ],
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_GENERATED_FROM_ORDER',
          entityType: 'Invoice',
          entityId: created.id,
          metadata: { orderNumber: order.orderNumber, invoiceNumber: created.invoiceNumber },
        },
      });

      return created;
    });

    return { success: true, data: inv };
  }

  async generateRenewalInvoice(serviceId: string, actor: AuthContext) {
    const service = await this.prisma.hostingService.findUnique({
      where: { id: serviceId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        plan: true,
      },
    });
    if (!service) throw new NotFoundException('Hosting service not found.');

    const priceCents = toCents(service.plan.monthlyPrice);
    const periodStart = new Date();
    const periodEnd = new Date(periodStart.getTime() + 30 * 86400000);
    const dueDate = new Date(periodStart.getTime() + 7 * 86400000);

    const inv = await this.prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          invoiceNumber: this.generateInvoiceNumber(),
          customerId: service.userId,
          serviceId: service.id,
          chargeType: InvoiceChargeType.RECURRING,
          billingCycle: 'monthly',
          currency: 'LKR',
          subtotal: fromCents(priceCents),
          discountAmount: '0.00',
          taxRatePct: '0.00',
          taxAmount: '0.00',
          amount: fromCents(priceCents),
          paidAmount: '0.00',
          outstandingBalance: fromCents(priceCents),
          status: InvoiceStatus.UNPAID,
          issuedAt: periodStart,
          dueDate,
          billingPeriodStart: periodStart,
          billingPeriodEnd: periodEnd,
          customerSnapshot: {
            fullName: `${service.user.firstName} ${service.user.lastName}`.trim(),
            email: service.user.email,
          },
          lineItems: {
            create: [
              {
                description: `Renewal: ${service.plan.name} — ${service.domain}`,
                quantity: 1,
                unitPrice: fromCents(priceCents),
                lineTotal: fromCents(priceCents),
                sortOrder: 0,
              },
            ],
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_RENEWAL_GENERATED',
          entityType: 'Invoice',
          entityId: created.id,
          metadata: { domain: service.domain, invoiceNumber: created.invoiceNumber },
        },
      });

      return created;
    });

    return { success: true, data: inv };
  }

  async updateDraftInvoice(
    id: string,
    dto: UpdateDraftInvoiceDto,
    actor: AuthContext,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({
        where: { id },
        include: { lineItems: { orderBy: { sortOrder: 'asc' } } },
      });
      if (!existing) throw new NotFoundException('Invoice not found.');

      // Issued invoices MUST retain immutable historical pricing
      if (existing.status !== InvoiceStatus.DRAFT) {
        throw new ConflictException(
          'Only DRAFT invoices can be edited. Use Billing Adjustments for issued invoices.',
        );
      }

      const itemsInput: InvoiceLineItemInputDto[] =
        dto.lineItems ??
        existing.lineItems.map((i) => ({
          description: i.description,
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
        }));

      const discountVal =
        dto.discountAmount !== undefined
          ? dto.discountAmount
          : Number(existing.discountAmount);
      const taxRateVal =
        dto.taxRatePct !== undefined
          ? dto.taxRatePct
          : Number(existing.taxRatePct);

      const calc = calculateTotals(itemsInput, discountVal, taxRateVal);

      if (dto.lineItems) {
        await tx.invoiceLineItem.deleteMany({ where: { invoiceId: id } });
      }

      const updated = await tx.invoice.update({
        where: { id },
        data: {
          subtotal: fromCents(calc.subtotalCents),
          discountAmount: fromCents(calc.discountCents),
          taxRatePct: taxRateVal.toFixed(2),
          taxAmount: fromCents(calc.taxCents),
          amount: fromCents(calc.totalCents),
          outstandingBalance: fromCents(calc.totalCents),
          ...(dto.issuedAt ? { issuedAt: new Date(dto.issuedAt) } : {}),
          ...(dto.dueDate ? { dueDate: new Date(dto.dueDate) } : {}),
          ...(dto.billingPeriodStart
            ? { billingPeriodStart: new Date(dto.billingPeriodStart) }
            : {}),
          ...(dto.billingPeriodEnd
            ? { billingPeriodEnd: new Date(dto.billingPeriodEnd) }
            : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
          ...(dto.lineItems
            ? {
                lineItems: {
                  create: calc.normalizedItems.map((i) => ({
                    description: i.description,
                    quantity: i.quantity,
                    unitPrice: fromCents(i.unitPriceCents),
                    lineTotal: fromCents(i.lineTotalCents),
                    sortOrder: i.sortOrder,
                  })),
                },
              }
            : {}),
        },
        include: { lineItems: { orderBy: { sortOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_DRAFT_UPDATED',
          entityType: 'Invoice',
          entityId: id,
          metadata: { invoiceNumber: existing.invoiceNumber, newTotal: fromCents(calc.totalCents) },
        },
      });

      return { success: true, data: updated };
    });
  }

  async updateStatus(
    id: string,
    dto: UpdateInvoiceStatusDto,
    actor: AuthContext,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Invoice not found.');

      const allowed = ALLOWED_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw new ConflictException(
          `Cannot transition invoice from ${existing.status} to ${dto.status}.`,
        );
      }

      const updated = await tx.invoice.update({
        where: { id },
        data: {
          status: dto.status,
          ...(dto.status === InvoiceStatus.PAID
            ? {
                paidAmount: existing.amount,
                outstandingBalance: '0.00',
                paidAt: new Date(),
              }
            : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_STATUS_UPDATED',
          entityType: 'Invoice',
          entityId: id,
          metadata: {
            invoiceNumber: existing.invoiceNumber,
            from: existing.status,
            to: dto.status,
            reason: dto.reason?.trim() || null,
          },
        },
      });

      return { success: true, data: updated };
    });
  }

  async voidOrCancelInvoice(id: string, dto: VoidInvoiceDto, actor: AuthContext) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Invoice not found.');

      if (
        existing.status === InvoiceStatus.PAID ||
        existing.status === InvoiceStatus.REFUNDED ||
        existing.status === InvoiceStatus.VOID ||
        existing.status === InvoiceStatus.CANCELLED
      ) {
        throw new ConflictException(
          `Invoices with status ${existing.status} cannot be cancelled or voided.`,
        );
      }

      const targetStatus =
        dto.action === 'VOID' ? InvoiceStatus.VOID : InvoiceStatus.CANCELLED;

      const updated = await tx.invoice.update({
        where: { id },
        data: {
          status: targetStatus,
          outstandingBalance: '0.00',
          voidReason: dto.reason.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: `INVOICE_${targetStatus}`,
          entityType: 'Invoice',
          entityId: id,
          metadata: {
            invoiceNumber: existing.invoiceNumber,
            reason: dto.reason.trim(),
          },
        },
      });

      return { success: true, data: updated };
    });
  }

  async resendInvoiceEmail(id: string, actor: AuthContext) {
    const inv = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: { select: { firstName: true, lastName: true, email: true } },
        lineItems: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!inv) throw new NotFoundException('Invoice not found.');

    const snap = inv.customerSnapshot as { fullName?: string; email?: string } | null;
    const recipientEmail = snap?.email || inv.customer.email;
    const recipientName =
      snap?.fullName || `${inv.customer.firstName} ${inv.customer.lastName}`.trim();

    await this.mailService.sendInvoiceEmail({
      toEmail: recipientEmail,
      customerName: recipientName,
      invoiceNumber: inv.invoiceNumber,
      currency: inv.currency,
      total: inv.amount.toString(),
      outstandingBalance: inv.outstandingBalance.toString(),
      dueDate: inv.dueDate.toISOString().slice(0, 10),
      status: inv.status,
      lineItems:
        inv.lineItems.length > 0
          ? inv.lineItems.map((i) => ({
              description: i.description,
              quantity: i.quantity,
              lineTotal: i.lineTotal.toString(),
            }))
          : [
              {
                description: `Hosting charge (${inv.billingCycle})`,
                quantity: 1,
                lineTotal: inv.amount.toString(),
              },
            ],
    });

    await this.prisma.$transaction([
      this.prisma.invoice.update({
        where: { id },
        data: { lastSentAt: new Date() },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_EMAIL_SENT',
          entityType: 'Invoice',
          entityId: id,
          metadata: { invoiceNumber: inv.invoiceNumber },
        },
      }),
    ]);

    return { success: true, message: 'Invoice email sent.' };
  }
}