import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingAdjustmentType,
  InvoiceStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import {
  CreateBillingAdjustmentDto,
  ListBillingInvoicesQueryDto,
  UpdateBillingDatesDto,
} from './dto/admin-billing.dto.js';

function toCents(val: Prisma.Decimal | number | string): number {
  const num = Number(val.toString());
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

// Neutralize CSV formula injection (OWASP CSV Injection mitigation)
function safeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

@Injectable()
export class AdminBillingService {
  constructor(private readonly prisma: PrismaService) {}

  private buildWhereClause(
    query: ListBillingInvoicesQueryDto,
  ): Prisma.InvoiceWhereInput {
    const where: Prisma.InvoiceWhereInput = {};
    const now = new Date();

    if (query.status) {
      where.status = query.status;
    }

    if (query.chargeType) {
      where.chargeType = query.chargeType;
    }

    if (query.overdueOnly) {
      where.status = { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] };
      where.dueDate = { lt: now };
    } else if (query.dueFrom || query.dueTo) {
      where.dueDate = {
        ...(query.dueFrom ? { gte: new Date(query.dueFrom) } : {}),
        ...(query.dueTo ? { lte: new Date(query.dueTo) } : {}),
      };
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: term, mode: 'insensitive' } },
        { customer: { email: { contains: term, mode: 'insensitive' } } },
        { customer: { firstName: { contains: term, mode: 'insensitive' } } },
        { customer: { lastName: { contains: term, mode: 'insensitive' } } },
        { service: { domain: { contains: term, mode: 'insensitive' } } },
      ];
    }

    return where;
  }

  async listInvoices(query: ListBillingInvoicesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = this.buildWhereClause(query);
    const now = new Date();

    const [rows, total, outstandingAgg, overdueCount, paidAgg] =
      await Promise.all([
        this.prisma.invoice.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
          include: {
            customer: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
            service: {
              select: {
                id: true,
                domain: true,
                status: true,
                plan: { select: { name: true } },
              },
            },
          },
        }),
        this.prisma.invoice.count({ where }),
        this.prisma.invoice.aggregate({
          where: {
            status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] },
          },
          _sum: { outstandingBalance: true },
          _count: { _all: true },
        }),
        this.prisma.invoice.count({
          where: {
            status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] },
            dueDate: { lt: now },
          },
        }),
        this.prisma.invoice.aggregate({
          where: { status: InvoiceStatus.PAID },
          _sum: { paidAmount: true },
        }),
      ]);

    return {
      success: true,
      data: {
        items: rows.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          chargeType: inv.chargeType,
          billingCycle: inv.billingCycle,
          currency: inv.currency,
          amount: Number(inv.amount),
          paidAmount: Number(inv.paidAmount),
          outstandingBalance: Number(inv.outstandingBalance),
          status: inv.status,
          isOverdue:
            (inv.status === InvoiceStatus.UNPAID ||
              inv.status === InvoiceStatus.OVERDUE) &&
            inv.dueDate < now,
          issuedAt: inv.issuedAt,
          dueDate: inv.dueDate,
          paidAt: inv.paidAt,
          billingPeriodStart: inv.billingPeriodStart,
          billingPeriodEnd: inv.billingPeriodEnd,
          customer: {
            id: inv.customer.id,
            name: `${inv.customer.firstName} ${inv.customer.lastName}`.trim(),
            email: inv.customer.email,
          },
          service: inv.service
            ? {
                id: inv.service.id,
                domain: inv.service.domain,
                planName: inv.service.plan.name,
                status: inv.service.status,
              }
            : null,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        summary: {
          totalOutstanding: Number(outstandingAgg._sum.outstandingBalance ?? 0),
          unpaidInvoicesCount: outstandingAgg._count._all,
          overdueInvoicesCount: overdueCount,
          totalCollected: Number(paidAgg._sum.paidAmount ?? 0),
        },
      },
    };
  }

  async getInvoiceDetails(invoiceId: string) {
    const inv = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            status: true,
          },
        },
        service: {
          select: {
            id: true,
            domain: true,
            status: true,
            accountUsername: true,
            plan: { select: { name: true, monthlyPrice: true } },
          },
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
            productName: true,
            billingCycle: true,
            billingSnapshot: true,
            recurringAmount: true,
          },
        },
        transactions: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            transactionRef: true,
            provider: true,
            amount: true,
            currency: true,
            status: true,
            refundedAmount: true,
            createdAt: true,
          },
        },
        adjustments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!inv) {
      throw new NotFoundException('Billing record not found.');
    }

    const auditLogs = await this.prisma.auditLog.findMany({
      where: { entityType: 'Invoice', entityId: inv.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const now = new Date();
    return {
      success: true,
      data: {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        chargeType: inv.chargeType,
        billingCycle: inv.billingCycle,
        currency: inv.currency,
        amount: Number(inv.amount),
        paidAmount: Number(inv.paidAmount),
        outstandingBalance: Number(inv.outstandingBalance),
        status: inv.status,
        isOverdue:
          (inv.status === InvoiceStatus.UNPAID ||
            inv.status === InvoiceStatus.OVERDUE) &&
          inv.dueDate < now,
        issuedAt: inv.issuedAt,
        dueDate: inv.dueDate,
        paidAt: inv.paidAt,
        billingPeriodStart: inv.billingPeriodStart,
        billingPeriodEnd: inv.billingPeriodEnd,
        customer: inv.customer,
        service: inv.service
          ? {
              ...inv.service,
              planMonthlyPrice: Number(inv.service.plan.monthlyPrice),
            }
          : null,
        order: inv.order
          ? {
              ...inv.order,
              recurringAmount:
                inv.order.recurringAmount !== null
                  ? Number(inv.order.recurringAmount)
                  : null,
            }
          : null,
        transactions: inv.transactions.map((t) => ({
          ...t,
          amount: Number(t.amount),
          refundedAmount:
            t.refundedAmount !== null ? Number(t.refundedAmount) : null,
        })),
        adjustments: inv.adjustments.map((a) => ({
          id: a.id,
          type: a.type,
          amount: Number(a.amount),
          reason: a.reason,
          previousTotal: Number(a.previousTotal),
          newTotal: Number(a.newTotal),
          previousBalance: Number(a.previousBalance),
          newBalance: Number(a.newBalance),
          actorId: a.actorId,
          createdAt: a.createdAt,
        })),
        history: auditLogs,
      },
    };
  }

  async updateBillingDates(
    invoiceId: string,
    dto: UpdateBillingDatesDto,
    actor: AuthContext,
  ) {
    const dueDate = new Date(dto.dueDate);
    const periodStart = dto.billingPeriodStart
      ? new Date(dto.billingPeriodStart)
      : undefined;
    const periodEnd = dto.billingPeriodEnd
      ? new Date(dto.billingPeriodEnd)
      : undefined;

    if (periodStart && periodEnd && periodEnd < periodStart) {
      throw new BadRequestException(
        'Billing period end date must be on or after the start date.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!existing) throw new NotFoundException('Billing record not found.');

      const now = new Date();
      let nextStatus = existing.status;
      if (
        existing.status === InvoiceStatus.UNPAID ||
        existing.status === InvoiceStatus.OVERDUE
      ) {
        nextStatus = dueDate < now ? InvoiceStatus.OVERDUE : InvoiceStatus.UNPAID;
      }

      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          dueDate,
          ...(periodStart !== undefined ? { billingPeriodStart: periodStart } : {}),
          ...(periodEnd !== undefined ? { billingPeriodEnd: periodEnd } : {}),
          status: nextStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_DATES_UPDATED',
          entityType: 'Invoice',
          entityId: invoiceId,
          metadata: {
            invoiceNumber: existing.invoiceNumber,
            previousDueDate: existing.dueDate.toISOString(),
            newDueDate: dueDate.toISOString(),
            reason: dto.reason.trim(),
          },
        },
      });

      return { success: true, data: updated };
    });
  }

  async applyAdjustment(
    invoiceId: string,
    dto: CreateBillingAdjustmentDto,
    actor: AuthContext,
  ) {
    const adjustmentCents = toCents(dto.amount);
    if (adjustmentCents <= 0) {
      throw new BadRequestException('Adjustment amount must be greater than zero.');
    }

    return this.prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!inv) throw new NotFoundException('Billing record not found.');

      const prevTotalCents = toCents(inv.amount);
      const paidCents = toCents(inv.paidAmount);
      const prevBalanceCents = toCents(inv.outstandingBalance);

      const isReduction =
        dto.type === BillingAdjustmentType.CREDIT ||
        dto.type === BillingAdjustmentType.DISCOUNT ||
        dto.type === BillingAdjustmentType.WAIVER;

      const newTotalCents = isReduction
        ? Math.max(0, prevTotalCents - adjustmentCents)
        : prevTotalCents + adjustmentCents;

      const newBalanceCents = Math.max(0, newTotalCents - paidCents);

      const now = new Date();
      let nextStatus = inv.status;
      if (newBalanceCents === 0) {
        nextStatus = InvoiceStatus.PAID;
      } else if (inv.dueDate < now) {
        nextStatus = InvoiceStatus.OVERDUE;
      } else {
        nextStatus = InvoiceStatus.UNPAID;
      }

      await tx.billingAdjustment.create({
        data: {
          invoiceId: inv.id,
          actorId: actor.userId,
          type: dto.type,
          amount: fromCents(adjustmentCents),
          reason: dto.reason.trim(),
          previousTotal: fromCents(prevTotalCents),
          newTotal: fromCents(newTotalCents),
          previousBalance: fromCents(prevBalanceCents),
          newBalance: fromCents(newBalanceCents),
        },
      });

      const updated = await tx.invoice.update({
        where: { id: inv.id },
        data: {
          amount: fromCents(newTotalCents),
          outstandingBalance: fromCents(newBalanceCents),
          status: nextStatus,
          ...(nextStatus === InvoiceStatus.PAID && !inv.paidAt
            ? { paidAt: now }
            : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'INVOICE_ADJUSTMENT_APPLIED',
          entityType: 'Invoice',
          entityId: inv.id,
          metadata: {
            invoiceNumber: inv.invoiceNumber,
            type: dto.type,
            amount: fromCents(adjustmentCents),
            previousBalance: fromCents(prevBalanceCents),
            newBalance: fromCents(newBalanceCents),
            reason: dto.reason.trim(),
          },
        },
      });

      return { success: true, data: updated };
    });
  }

  async exportInvoicesCsv(
    query: ListBillingInvoicesQueryDto,
    actor: AuthContext,
  ) {
    const where = this.buildWhereClause(query);
    const rows = await this.prisma.invoice.findMany({
      where,
      take: 5000,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { firstName: true, lastName: true, email: true } },
        service: { select: { domain: true } },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'INVOICES_EXPORTED',
        entityType: 'Invoice',
        entityId: 'BULK_EXPORT',
        metadata: { count: rows.length, status: query.status ?? null },
      },
    });

    const header = [
      'Invoice Number',
      'Customer Name',
      'Customer Email',
      'Service Domain',
      'Charge Type',
      'Billing Cycle',
      'Currency',
      'Total Amount',
      'Paid Amount',
      'Outstanding Balance',
      'Status',
      'Due Date',
      'Paid At',
    ]
      .map(safeCsvCell)
      .join(',');

    const lines = rows.map((inv) =>
      [
        inv.invoiceNumber,
        `${inv.customer.firstName} ${inv.customer.lastName}`.trim(),
        inv.customer.email,
        inv.service?.domain ?? '',
        inv.chargeType,
        inv.billingCycle,
        inv.currency,
        inv.amount.toString(),
        inv.paidAmount.toString(),
        inv.outstandingBalance.toString(),
        inv.status,
        inv.dueDate.toISOString().slice(0, 10),
        inv.paidAt ? inv.paidAt.toISOString().slice(0, 10) : '',
      ]
        .map(safeCsvCell)
        .join(','),
    );

    return [header, ...lines].join('\r\n');
  }
}