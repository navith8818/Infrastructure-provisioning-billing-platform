import { Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';
import { ListCustomerInvoicesQueryDto } from './dto/customer-billing.dto.js';

@Injectable()
export class CustomerBillingService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(actor: AuthContext) {
    const baseWhere: Prisma.InvoiceWhereInput = {
      customerId: actor.userId,
      status: { not: InvoiceStatus.DRAFT },
    };

    const [
      totalInvoices,
      unpaidCount,
      overdueCount,
      outstandingAgg,
      paidAgg,
      nextDue,
    ] = await Promise.all([
      this.prisma.invoice.count({ where: baseWhere }),
      this.prisma.invoice.count({
        where: { ...baseWhere, status: InvoiceStatus.UNPAID },
      }),
      this.prisma.invoice.count({
        where: {
          customerId: actor.userId,
          status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] },
          dueDate: { lt: new Date() },
        },
      }),
      this.prisma.invoice.aggregate({
        where: {
          customerId: actor.userId,
          status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] },
        },
        _sum: { outstandingBalance: true },
      }),
      this.prisma.invoice.aggregate({
        where: { customerId: actor.userId, status: InvoiceStatus.PAID },
        _sum: { paidAmount: true },
      }),
      this.prisma.invoice.findFirst({
        where: {
          customerId: actor.userId,
          status: { in: [InvoiceStatus.UNPAID, InvoiceStatus.OVERDUE] },
        },
        orderBy: { dueDate: 'asc' },
        select: {
          id: true,
          invoiceNumber: true,
          currency: true,
          outstandingBalance: true,
          dueDate: true,
          status: true,
        },
      }),
    ]);

    return {
      success: true,
      data: {
        totalInvoices,
        unpaidCount,
        overdueCount,
        totalOutstanding: Number(outstandingAgg._sum.outstandingBalance ?? 0),
        totalPaid: Number(paidAgg._sum.paidAmount ?? 0),
        nextDueInvoice: nextDue
          ? {
              id: nextDue.id,
              invoiceNumber: nextDue.invoiceNumber,
              currency: nextDue.currency,
              outstandingBalance: Number(nextDue.outstandingBalance),
              dueDate: nextDue.dueDate,
              status: nextDue.status,
            }
          : null,
      },
    };
  }

  async listInvoices(actor: AuthContext, query: ListCustomerInvoicesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    // Customers may never view DRAFT invoices
    const effectiveStatus =
      query.status === InvoiceStatus.DRAFT ? undefined : query.status;

    const where: Prisma.InvoiceWhereInput = {
      customerId: actor.userId,
      status: effectiveStatus
        ? effectiveStatus
        : { not: InvoiceStatus.DRAFT },
      ...(query.chargeType ? { chargeType: query.chargeType } : {}),
    };

    if (query.status === InvoiceStatus.DRAFT) {
      return {
        success: true,
        data: {
          items: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        },
      };
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: term, mode: 'insensitive' } },
        { service: { domain: { contains: term, mode: 'insensitive' } } },
        { order: { orderNumber: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { issuedAt: 'desc' },
        include: {
          service: { select: { id: true, domain: true } },
          order: { select: { id: true, orderNumber: true } },
          _count: { select: { lineItems: true } },
        },
      }),
      this.prisma.invoice.count({ where }),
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
          paidAt: inv.paidAt,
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
      },
    };
  }

  async getInvoice(actor: AuthContext, id: string) {
    // Enforce ownership + exclude DRAFT to prevent IDOR enumeration
    const inv = await this.prisma.invoice.findFirst({
      where: {
        id,
        customerId: actor.userId,
        status: { not: InvoiceStatus.DRAFT },
      },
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

    if (!inv) {
      throw new NotFoundException('Invoice not found.');
    }

    return {
      success: true,
      data: {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        status: inv.status,
        chargeType: inv.chargeType,
        billingCycle: inv.billingCycle,
        currency: inv.currency,
        subtotal: Number(inv.subtotal),
        discountAmount: Number(inv.discountAmount),
        taxRatePct: Number(inv.taxRatePct),
        taxAmount: Number(inv.taxAmount),
        amount: Number(inv.amount),
        paidAmount: Number(inv.paidAmount),
        outstandingBalance: Number(inv.outstandingBalance),
        issuedAt: inv.issuedAt,
        dueDate: inv.dueDate,
        paidAt: inv.paidAt,
        billingPeriodStart: inv.billingPeriodStart,
        billingPeriodEnd: inv.billingPeriodEnd,
        notes: inv.notes,
        voidReason: inv.voidReason,
        customerSnapshot: inv.customerSnapshot,
        customer: inv.customer,
        service: inv.service,
        order: inv.order,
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
      },
    };
  }
}