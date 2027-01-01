import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OrderStatus,
  Prisma,
  ProvisioningJobStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import {
  AddOrderNoteDto,
  CancelAdminOrderDto,
  ListAdminOrdersQueryDto,
} from './dto/admin-orders.dto.js';

function extractDomains(configSnapshot: Prisma.JsonValue | null): string[] {
  if (!configSnapshot || typeof configSnapshot !== 'object') return [];
  const snap = configSnapshot as { domains?: Array<{ name?: string }> };
  if (!Array.isArray(snap.domains)) return [];
  return snap.domains
    .map((d) => (typeof d?.name === 'string' ? d.name.trim().toLowerCase() : ''))
    .filter(Boolean);
}

@Injectable()
export class AdminOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async listOrders(query: ListAdminOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
    };

    if (query.fromDate || query.toDate) {
      where.createdAt = {
        ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
        ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
      };
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { orderNumber: { contains: term, mode: 'insensitive' } },
        { productName: { contains: term, mode: 'insensitive' } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
        { user: { firstName: { contains: term, mode: 'insensitive' } } },
        { user: { lastName: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [
      rows,
      total,
      awaitingCount,
      paidCount,
      failedCount,
      cancelledCount,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true, provider: true, paymentRef: true },
          },
          invoices: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, invoiceNumber: true, status: true },
          },
        },
      }),
      this.prisma.order.count({ where }),
      this.prisma.order.count({
        where: {
          status: { in: [OrderStatus.PENDING, OrderStatus.AWAITING_PAYMENT] },
        },
      }),
      this.prisma.order.count({
        where: {
          status: { in: [OrderStatus.SIMULATED_PAID, OrderStatus.COMPLETED] },
        },
      }),
      this.prisma.order.count({ where: { status: OrderStatus.FAILED } }),
      this.prisma.order.count({ where: { status: OrderStatus.CANCELLED } }),
    ]);

    return {
      success: true,
      data: {
        items: rows.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          status: o.status,
          paymentStatus: o.payments[0]?.status ?? 'UNPAID',
          provisioningStatus: o.provisioningStatus,
          productName: o.productName ?? 'Hosting Plan',
          productSlug: o.productSlug,
          billingCycle: o.billingCycle,
          currency: o.currency,
          total: Number(o.total),
          createdAt: o.createdAt,
          customer: {
            id: o.user.id,
            name: `${o.user.firstName} ${o.user.lastName}`.trim(),
            email: o.user.email,
          },
          invoice: o.invoices[0] ?? null,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        summary: {
          totalOrders: total,
          awaitingPayment: awaitingCount,
          paidOrCompleted: paidCount,
          failed: failedCount,
          cancelled: cancelledCount,
        },
      },
    };
  }

  async getOrder(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            paymentRef: true,
            provider: true,
            paymentMethod: true,
            status: true,
            amount: true,
            currency: true,
            createdAt: true,
          },
        },
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            currency: true,
            amount: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    const domains = extractDomains(order.configSnapshot);

    const [services, provisioningJobs, timeline] = await Promise.all([
      domains.length > 0
        ? this.prisma.hostingService.findMany({
            where: {
              userId: order.userId,
              domain: { in: domains },
            },
            select: {
              id: true,
              domain: true,
              accountUsername: true,
              status: true,
              createdAt: true,
              plan: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
      domains.length > 0
        ? this.prisma.provisioningJob.findMany({
            where: { serviceDomain: { in: domains } },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              jobCode: true,
              serviceDomain: true,
              status: true,
              errorMessage: true,
              attemptsCount: true,
              createdAt: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]),
      this.prisma.auditLog.findMany({
        where: { entityType: 'Order', entityId: order.id },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    return {
      success: true,
      data: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.payments[0]?.status ?? 'UNPAID',
        provisioningStatus: order.provisioningStatus,
        productName: order.productName,
        productSlug: order.productSlug,
        productTagline: order.productTagline,
        billingCycle: order.billingCycle,
        setupMode: order.setupMode,
        currency: order.currency,
        subtotal: Number(order.subtotal ?? order.total),
        setupFee: Number(order.setupFee),
        taxAmount: Number(order.taxAmount),
        discountAmount: Number(order.discountAmount),
        total: Number(order.total),
        recurringAmount:
          order.recurringAmount !== null ? Number(order.recurringAmount) : null,
        configSnapshot: order.configSnapshot,
        billingSnapshot: order.billingSnapshot,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        customer: {
          id: order.user.id,
          name: `${order.user.firstName} ${order.user.lastName}`.trim(),
          email: order.user.email,
        },
        associatedInvoice: order.invoices[0]
          ? {
              ...order.invoices[0],
              amount: Number(order.invoices[0].amount),
            }
          : null,
        hostingServices: services,
        provisioningJobs,
        timeline: timeline.map((log) => ({
          id: log.id,
          action: log.action,
          actorEmail: log.actorEmail,
          actorRole: log.actorRole,
          metadata: log.metadata,
          createdAt: log.createdAt,
        })),
      },
    };
  }

  async cancelOrder(id: string, dto: CancelAdminOrderDto, actor: AuthContext) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    const cancellable: OrderStatus[] = [
      OrderStatus.PENDING,
      OrderStatus.AWAITING_PAYMENT,
      OrderStatus.FAILED,
    ];
    if (!cancellable.includes(order.status)) {
      throw new ConflictException(
        `Orders in status ${order.status} cannot be cancelled.`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.order.update({
        where: { id },
        data: { status: OrderStatus.CANCELLED },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'ORDER_CANCELLED',
          entityType: 'Order',
          entityId: id,
          metadata: {
            previousStatus: order.status,
            reason: dto.reason.trim(),
          },
        },
      });

      return res;
    });

    return { success: true, data: updated };
  }

  async retryProvisioning(id: string, actor: AuthContext) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    const domains = extractDomains(order.configSnapshot);
    if (domains.length === 0) {
      throw new BadRequestException('Order has no domains to provision.');
    }

    const failedJobs = await this.prisma.provisioningJob.findMany({
      where: {
        serviceDomain: { in: domains },
        status: ProvisioningJobStatus.FAILED,
      },
    });

    if (failedJobs.length === 0) {
      throw new ConflictException(
        'No failed provisioning jobs found for this order.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.provisioningJob.updateMany({
        where: { id: { in: failedJobs.map((j) => j.id) } },
        data: {
          status: ProvisioningJobStatus.QUEUED,
          errorMessage: null,
          attemptsCount: { increment: 1 },
        },
      });

      await tx.order.update({
        where: { id },
        data: { provisioningStatus: 'RETRYING' },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'ORDER_PROVISIONING_RETRIED',
          entityType: 'Order',
          entityId: id,
          metadata: { retriedJobCount: failedJobs.length },
        },
      });
    });

    return { success: true, data: { retriedCount: failedJobs.length } };
  }

  async addNote(id: string, dto: AddOrderNoteDto, actor: AuthContext) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    const entry = await this.prisma.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'ORDER_NOTE_ADDED',
        entityType: 'Order',
        entityId: id,
        metadata: { note: dto.note.trim() },
      },
    });

    return { success: true, data: entry };
  }
}