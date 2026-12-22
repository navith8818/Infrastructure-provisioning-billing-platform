// apps/api/src/admin/customers/admin-customers.service.ts
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountStatus,
  Prisma,
  Role,
  ServiceStatus,
  TicketStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AccessRevocationService } from '../../authorization/access-revocation.service.js';
import { AuthStateCacheService } from '../../authorization/auth-state-cache.service.js';
import { AuthService } from '../../auth/auth.service.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import {
  CreateCustomerDto,
  CreateCustomerNoteDto,
  CustomerFilterQueryDto,
  ListCustomersQueryDto,
  PaginationQueryDto,
  ReactivateCustomerDto,
  SuspendCustomerDto,
  UpdateCustomerDto,
} from './dto/admin-customers.dto.js';
import {
  buildCustomersCsv,
  type CustomerCsvRow,
} from './customer-csv.util.js';

const MAX_EXPORT_ROWS = 10_000;

@Injectable()
export class AdminCustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessRevocationService: AccessRevocationService,
    private readonly authCache: AuthStateCacheService,
    private readonly authService: AuthService,
  ) {}

  // ─── PRIVATE HELPERS ────────────────────────────────────────

  private normalizePagination(query: PaginationQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;
    return { page, limit, skip };
  }

  private async assertCustomerExists(customerId: string) {
    const customer = await this.prisma.user.findFirst({
      where: { id: customerId, role: Role.CUSTOMER },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        isSuspended: true,
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return customer;
  }

  private buildCustomerWhere(
    query: CustomerFilterQueryDto,
  ): Prisma.UserWhereInput {
    const where: Prisma.UserWhereInput = {
      role: Role.CUSTOMER,
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.registeredFrom || query.registeredTo) {
      const createdAtFilter: Prisma.DateTimeFilter = {};

      if (query.registeredFrom) {
        const fromDate = new Date(query.registeredFrom);
        if (Number.isNaN(fromDate.getTime())) {
          throw new BadRequestException('Invalid registeredFrom date');
        }
        createdAtFilter.gte = fromDate;
      }

      if (query.registeredTo) {
        const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(query.registeredTo);
        const toDate = isDateOnly
          ? new Date(`${query.registeredTo}T23:59:59.999Z`)
          : new Date(query.registeredTo);
        if (Number.isNaN(toDate.getTime())) {
          throw new BadRequestException('Invalid registeredTo date');
        }
        createdAtFilter.lte = toDate;
      }

      if (
        createdAtFilter.gte &&
        createdAtFilter.lte &&
        createdAtFilter.gte > createdAtFilter.lte
      ) {
        throw new BadRequestException(
          'registeredFrom must be earlier than or equal to registeredTo',
        );
      }

      where.createdAt = createdAtFilter;
    }

    if (query.search) {
      const term = query.search.trim();
      if (term.length > 0) {
        const orConditions: Prisma.UserWhereInput[] = [
          { id: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          {
            customerProfile: {
              is: {
                companyName: { contains: term, mode: 'insensitive' },
              },
            },
          },
        ];

        const parts = term.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
          orConditions.push({
            AND: [
              { firstName: { contains: parts[0], mode: 'insensitive' } },
              {
                lastName: {
                  contains: parts.slice(1).join(' '),
                  mode: 'insensitive',
                },
              },
            ],
          });
        }

        where.OR = orConditions;
      }
    }

    return where;
  }

  private buildCustomerOrderBy(
    query: CustomerFilterQueryDto,
  ): Prisma.UserOrderByWithRelationInput[] {
    const dir: Prisma.SortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    switch (query.sortBy) {
      case 'name':
        return [{ firstName: dir }, { lastName: dir }];
      case 'email':
        return [{ email: dir }];
      case 'status':
        return [{ status: dir }, { createdAt: 'desc' }];
      case 'createdAt':
      default:
        return [{ createdAt: dir }];
    }
  }

  private normalizeNullableText(value?: string): string | null | undefined {
    if (value === undefined) return undefined;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  // ─── 0. CREATE CUSTOMER (ADMINISTRATIVE REGISTRATION) ───────

  async createCustomer(dto: CreateCustomerDto, actor: AuthContext) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }

    const profileData = {
      companyName: this.normalizeNullableText(dto.companyName) ?? null,
      phone: this.normalizeNullableText(dto.phone) ?? null,
      billingAddressLine1:
        this.normalizeNullableText(dto.billingAddressLine1) ?? null,
      billingCity: this.normalizeNullableText(dto.billingCity) ?? null,
      billingCountry: this.normalizeNullableText(dto.billingCountry) ?? null,
      billingPostalCode:
        this.normalizeNullableText(dto.billingPostalCode) ?? null,
    };

    const hasProfileFields = Object.values(profileData).some((v) => v !== null);

    const createdUser = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          role: Role.CUSTOMER, // Strictly enforced — never from client input
          status: AccountStatus.ACTIVE,
          isSuspended: false,
          password: null, // Customer sets password securely via reset workflow
          emailVerifiedAt: null,
          ...(hasProfileFields
            ? {
                customerProfile: {
                  create: profileData,
                },
              }
            : {}),
        },
        select: { id: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'CUSTOMER_CREATED',
          entityType: 'User',
          entityId: user.id,
          metadata: {
            createdBy: 'ADMIN_PORTAL',
            hasProfile: hasProfileFields,
          } as Prisma.InputJsonValue,
        },
      });

      return user;
    });

    return this.getCustomerDetail(createdUser.id);
  }

  // ─── 1. LIST, SEARCH & FILTER CUSTOMERS ─────────────────────

  async listCustomers(query: ListCustomersQueryDto) {
    const { page, limit, skip } = this.normalizePagination(query);
    const where = this.buildCustomerWhere(query);
    const orderBy = this.buildCustomerOrderBy(query);

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          status: true,
          isSuspended: true,
          emailVerifiedAt: true,
          lastLoginAt: true,
          createdAt: true,
          customerProfile: {
            select: {
              phone: true,
              companyName: true,
              billingCity: true,
              billingCountry: true,
            },
          },
          _count: {
            select: {
              orders: true,
              services: { where: { status: ServiceStatus.ACTIVE } },
              tickets: { where: { status: { not: TicketStatus.CLOSED } } },
            },
          },
        },
      }),
    ]);

    const items = users.map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      fullName: `${u.firstName} ${u.lastName}`.trim(),
      email: u.email,
      status: u.status,
      isSuspended: u.isSuspended,
      emailVerified: Boolean(u.emailVerifiedAt),
      emailVerifiedAt: u.emailVerifiedAt,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      phone: u.customerProfile?.phone ?? null,
      companyName: u.customerProfile?.companyName ?? null,
      billingCity: u.customerProfile?.billingCity ?? null,
      billingCountry: u.customerProfile?.billingCountry ?? null,
      counts: {
        orders: u._count.orders,
        activeServices: u._count.services,
        openTickets: u._count.tickets,
      },
    }));

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // ─── 2. INDIVIDUAL CUSTOMER DETAILS ─────────────────────────

  async getCustomerDetail(customerId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: customerId, role: Role.CUSTOMER },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        isSuspended: true,
        suspendedAt: true,
        suspendedReason: true,
        suspendedById: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        customerProfile: true,
        _count: {
          select: {
            orders: true,
            invoices: true,
            services: true,
            tickets: true,
            customerNotes: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Customer not found');
    }

    const [activeServicesCount, openTicketsCount, suspendedByUser] =
      await Promise.all([
        this.prisma.hostingService.count({
          where: { userId: user.id, status: ServiceStatus.ACTIVE },
        }),
        this.prisma.supportTicket.count({
          where: { userId: user.id, status: { not: TicketStatus.CLOSED } },
        }),
        user.suspendedById
          ? this.prisma.user.findUnique({
              where: { id: user.suspendedById },
              select: { id: true, firstName: true, lastName: true, email: true },
            })
          : Promise.resolve(null),
      ]);

    const profile = user.customerProfile;

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName: `${user.firstName} ${user.lastName}`.trim(),
      email: user.email,
      registration: {
        customerId: user.id,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        status: user.status,
        isSuspended: user.isSuspended,
        lastLoginAt: user.lastLoginAt,
        suspendedAt: user.suspendedAt,
        suspendedReason: user.suspendedReason,
        suspendedBy: suspendedByUser
          ? {
              id: suspendedByUser.id,
              name: `${suspendedByUser.firstName} ${suspendedByUser.lastName}`.trim(),
              email: suspendedByUser.email,
            }
          : null,
      },
      emailVerification: {
        verified: Boolean(user.emailVerifiedAt),
        verifiedAt: user.emailVerifiedAt,
      },
      contact: {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: profile?.phone ?? null,
        addressLine1: profile?.addressLine1 ?? null,
        addressLine2: profile?.addressLine2 ?? null,
        city: profile?.city ?? null,
        state: profile?.state ?? null,
        postalCode: profile?.postalCode ?? null,
        country: profile?.country ?? null,
      },
      billing: {
        companyName: profile?.companyName ?? null,
        billingName: profile?.billingName ?? null,
        billingAddressLine1: profile?.billingAddressLine1 ?? null,
        billingAddressLine2: profile?.billingAddressLine2 ?? null,
        billingCity: profile?.billingCity ?? null,
        billingState: profile?.billingState ?? null,
        billingPostalCode: profile?.billingPostalCode ?? null,
        billingCountry: profile?.billingCountry ?? null,
        taxId: profile?.taxId ?? null,
        currency: profile?.currency ?? 'USD',
      },
      metrics: {
        totalOrders: user._count.orders,
        totalInvoices: user._count.invoices,
        totalServices: user._count.services,
        activeServices: activeServicesCount,
        totalTickets: user._count.tickets,
        openTickets: openTicketsCount,
        notesCount: user._count.customerNotes,
      },
    };
  }

  // ─── 3. EDIT PERMITTED CUSTOMER INFORMATION ─────────────────

  async updateCustomer(
    customerId: string,
    dto: UpdateCustomerDto,
    actor: AuthContext,
  ) {
    const existing = await this.prisma.user.findFirst({
      where: { id: customerId, role: Role.CUSTOMER },
      include: { customerProfile: true },
    });

    if (!existing) {
      throw new NotFoundException('Customer not found');
    }

    const userData: Prisma.UserUpdateInput = {};
    const changedFields: string[] = [];

    if (dto.firstName !== undefined && dto.firstName !== existing.firstName) {
      userData.firstName = dto.firstName;
      changedFields.push('firstName');
    }
    if (dto.lastName !== undefined && dto.lastName !== existing.lastName) {
      userData.lastName = dto.lastName;
      changedFields.push('lastName');
    }

    const profileFieldMap = {
      phone: this.normalizeNullableText(dto.phone),
      addressLine1: this.normalizeNullableText(dto.addressLine1),
      addressLine2: this.normalizeNullableText(dto.addressLine2),
      city: this.normalizeNullableText(dto.city),
      state: this.normalizeNullableText(dto.state),
      postalCode: this.normalizeNullableText(dto.postalCode),
      country: this.normalizeNullableText(dto.country),
      companyName: this.normalizeNullableText(dto.companyName),
      billingName: this.normalizeNullableText(dto.billingName),
      billingAddressLine1: this.normalizeNullableText(dto.billingAddressLine1),
      billingAddressLine2: this.normalizeNullableText(dto.billingAddressLine2),
      billingCity: this.normalizeNullableText(dto.billingCity),
      billingState: this.normalizeNullableText(dto.billingState),
      billingPostalCode: this.normalizeNullableText(dto.billingPostalCode),
      billingCountry: this.normalizeNullableText(dto.billingCountry),
      taxId: this.normalizeNullableText(dto.taxId),
      currency: dto.currency,
    };

    const profileUpdate: Prisma.CustomerProfileUpdateInput = {};
    const profileCreate: Prisma.CustomerProfileUncheckedCreateInput = {
      userId: customerId,
    };

    for (const [key, nextValue] of Object.entries(profileFieldMap)) {
      if (nextValue === undefined) continue;
      const currentValue =
        existing.customerProfile?.[
          key as keyof typeof existing.customerProfile
        ] ?? null;

      if (nextValue !== currentValue) {
        changedFields.push(key);
      }
      (profileUpdate as Record<string, unknown>)[key] = nextValue;
      (profileCreate as Record<string, unknown>)[key] = nextValue;
    }

    if (changedFields.length === 0) {
      return this.getCustomerDetail(customerId);
    }

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(userData).length > 0) {
        await tx.user.update({
          where: { id: customerId },
          data: userData,
        });
      }

      if (Object.keys(profileUpdate).length > 0) {
        await tx.customerProfile.upsert({
          where: { userId: customerId },
          create: profileCreate,
          update: profileUpdate,
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'CUSTOMER_UPDATED',
          entityType: 'User',
          entityId: customerId,
          metadata: {
            changedFields,
          } as Prisma.InputJsonValue,
        },
      });
    });

    return this.getCustomerDetail(customerId);
  }

  // ─── 4. CUSTOMER RELATED RECORDS (PAGINATED) ────────────────

  async getCustomerOrders(customerId: string, query: PaginationQueryDto) {
    await this.assertCustomerExists(customerId);
    const { page, limit, skip } = this.normalizePagination(query);

    const [total, orders] = await Promise.all([
      this.prisma.order.count({ where: { userId: customerId } }),
      this.prisma.order.findMany({
        where: { userId: customerId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          orderNumber: true,
          total: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return {
      items: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        date: o.createdAt,
        total: Number(o.total),
        currency: 'USD',
        orderStatus: o.status,
        paymentStatus: null,
        updatedAt: o.updatedAt,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      moduleAvailable: true,
    };
  }

  async getCustomerInvoices(customerId: string, query: PaginationQueryDto) {
    await this.assertCustomerExists(customerId);
    const { page, limit, skip } = this.normalizePagination(query);

    const [total, invoices] = await Promise.all([
      this.prisma.invoice.count({ where: { customerId } }),
      this.prisma.invoice.findMany({
        where: { customerId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          invoiceNumber: true,
          amount: true,
          paidAmount: true,
          outstandingBalance: true,
          status: true,
          dueDate: true,
          paidAt: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      items: invoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        issueDate: inv.createdAt,
        dueDate: inv.dueDate,
        paidAt: inv.paidAt,
        total: Number(inv.amount),
        paidAmount: Number(inv.paidAmount),
        outstandingBalance: Number(inv.outstandingBalance),
        currency: 'USD',
        paymentStatus: inv.status,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      moduleAvailable: true,
    };
  }

  async getCustomerPayments(customerId: string, query: PaginationQueryDto) {
    await this.assertCustomerExists(customerId);
    const { page, limit, skip } = this.normalizePagination(query);

    const [total, payments] = await Promise.all([
      this.prisma.paymentTransaction.count({ where: { customerId } }),
      this.prisma.paymentTransaction.findMany({
        where: { customerId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          transactionRef: true,
          invoiceId: true,
          provider: true,
          amount: true,
          currency: true,
          status: true,
          gatewayPaymentId: true,
          refundedAmount: true,
          refundedAt: true,
          createdAt: true,
          invoice: {
            select: {
              invoiceNumber: true,
            },
          },
        },
      }),
    ]);

    return {
      items: payments.map((p) => ({
        id: p.id,
        transactionRef: p.transactionRef,
        invoiceId: p.invoiceId,
        invoiceNumber: p.invoice.invoiceNumber,
        amount: Number(p.amount),
        currency: p.currency,
        provider: p.provider,
        status: p.status,
        verified: p.status === 'SUCCESSFUL',
        gatewayPaymentId: p.gatewayPaymentId,
        refundedAmount:
          p.refundedAmount !== null ? Number(p.refundedAmount) : null,
        refundedAt: p.refundedAt,
        date: p.createdAt,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      moduleAvailable: true,
    };
  }

  async getCustomerServices(customerId: string, query: PaginationQueryDto) {
    await this.assertCustomerExists(customerId);
    const { page, limit, skip } = this.normalizePagination(query);

    const [total, services] = await Promise.all([
      this.prisma.hostingService.count({ where: { userId: customerId } }),
      this.prisma.hostingService.findMany({
        where: { userId: customerId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          domain: true,
          accountUsername: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          plan: {
            select: {
              id: true,
              name: true,
              monthlyPrice: true,
            },
          },
          server: {
            select: {
              id: true,
              name: true,
              hostname: true,
              providerType: true,
            },
          },
        },
      }),
    ]);

    return {
      items: services.map((s) => ({
        id: s.id,
        domain: s.domain,
        accountUsername: s.accountUsername,
        packageName: s.plan.name,
        monthlyPrice: Number(s.plan.monthlyPrice),
        status: s.status,
        serverName: s.server?.name ?? null,
        serverHostname: s.server?.hostname ?? null,
        providerType: s.server?.providerType ?? null,
        activatedAt: s.createdAt,
        renewalDate: null,
        updatedAt: s.updatedAt,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      moduleAvailable: true,
    };
  }

  async getCustomerSubscriptions(
    customerId: string,
    query: PaginationQueryDto,
  ) {
    await this.assertCustomerExists(customerId);
    const { page, limit } = this.normalizePagination(query);

    return {
      items: [],
      total: 0,
      page,
      limit,
      totalPages: 0,
      moduleAvailable: false,
      message: 'Subscriptions module is not yet configured in the database schema.',
    };
  }

  async getCustomerTickets(customerId: string, query: PaginationQueryDto) {
    await this.assertCustomerExists(customerId);
    const { page, limit, skip } = this.normalizePagination(query);

    const [total, tickets] = await Promise.all([
      this.prisma.supportTicket.count({ where: { userId: customerId } }),
      this.prisma.supportTicket.findMany({
        where: { userId: customerId },
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          ticketNumber: true,
          subject: true,
          priority: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return {
      items: tickets.map((t) => ({
        id: t.id,
        ticketNumber: t.ticketNumber,
        subject: t.subject,
        department: null,
        priority: t.priority,
        status: t.status,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      moduleAvailable: true,
    };
  }

  async getCustomerActivity(customerId: string, query: PaginationQueryDto) {
    await this.assertCustomerExists(customerId);
    const { page, limit, skip } = this.normalizePagination(query);

    const where: Prisma.AuditLogWhereInput = {
      OR: [
        { entityType: 'User', entityId: customerId },
        { actorId: customerId },
      ],
    };

    const [total, logs] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          actorEmail: true,
          actorRole: true,
          metadata: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      items: logs,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      moduleAvailable: true,
    };
  }

  // ─── 5. INTERNAL CUSTOMER NOTES (ADMIN/STAFF ONLY) ──────────

  async listCustomerNotes(customerId: string, query: PaginationQueryDto) {
    await this.assertCustomerExists(customerId);
    const { page, limit, skip } = this.normalizePagination(query);

    const [total, notes] = await Promise.all([
      this.prisma.customerNote.count({ where: { customerId } }),
      this.prisma.customerNote.findMany({
        where: { customerId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          content: true,
          createdAt: true,
          updatedAt: true,
          author: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
            },
          },
        },
      }),
    ]);

    return {
      items: notes.map((n) => ({
        id: n.id,
        content: n.content,
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
        author: n.author
          ? {
              id: n.author.id,
              name: `${n.author.firstName} ${n.author.lastName}`.trim(),
              email: n.author.email,
              role: n.author.role,
            }
          : null,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async addCustomerNote(
    customerId: string,
    dto: CreateCustomerNoteDto,
    actor: AuthContext,
  ) {
    await this.assertCustomerExists(customerId);

    const note = await this.prisma.$transaction(async (tx) => {
      const created = await tx.customerNote.create({
        data: {
          customerId,
          authorId: actor.userId,
          content: dto.content,
        },
        select: {
          id: true,
          content: true,
          createdAt: true,
          updatedAt: true,
          author: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'CUSTOMER_NOTE_CREATED',
          entityType: 'User',
          entityId: customerId,
          metadata: {
            noteId: created.id,
            contentLength: created.content.length,
          } as Prisma.InputJsonValue,
        },
      });

      return created;
    });

    return {
      id: note.id,
      content: note.content,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      author: note.author
        ? {
            id: note.author.id,
            name: `${note.author.firstName} ${note.author.lastName}`.trim(),
            email: note.author.email,
            role: note.author.role,
          }
        : null,
    };
  }

  // ─── 6. SUSPEND CUSTOMER LOGIN ACCESS (SERVICES UNAFFECTED) ─

  async suspendCustomer(
    customerId: string,
    dto: SuspendCustomerDto,
    actor: AuthContext,
  ) {
    const customer = await this.assertCustomerExists(customerId);

    if (customer.status === AccountStatus.SUSPENDED && customer.isSuspended) {
      throw new BadRequestException('Customer login access is already suspended');
    }

    const revocation = await this.accessRevocationService.revokeUserAccess(
      customerId,
      actor.userId,
      dto.reason,
      {
        suspendAccount: true,
        actorEmail: actor.email,
        actorRole: actor.role,
        auditAction: 'CUSTOMER_LOGIN_SUSPENDED',
      },
    );

    return {
      success: true,
      customerId,
      status: revocation.status,
      revokedSessionsCount: revocation.revokedSessionsCount,
      hostingServicesAffected: 0,
      message:
        'Customer login access has been suspended. Active hosting services remain unaffected.',
    };
  }

  // ─── 7. REACTIVATE CUSTOMER ACCOUNT ─────────────────────────

  async reactivateCustomer(
    customerId: string,
    dto: ReactivateCustomerDto,
    actor: AuthContext,
  ) {
    const customer = await this.assertCustomerExists(customerId);

    if (customer.status === AccountStatus.ACTIVE && !customer.isSuspended) {
      throw new BadRequestException('Customer account is already active');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: customerId },
        data: {
          status: AccountStatus.ACTIVE,
          isSuspended: false,
          suspendedAt: null,
          suspendedReason: null,
          suspendedById: null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'CUSTOMER_ACCOUNT_REACTIVATED',
          entityType: 'User',
          entityId: customerId,
          metadata: {
            previousStatus: customer.status,
            note: dto.note ?? null,
          } as Prisma.InputJsonValue,
        },
      });
    });

    this.authCache.invalidateUser(customerId);

    return {
      success: true,
      customerId,
      status: AccountStatus.ACTIVE,
      message: 'Customer account has been reactivated.',
    };
  }

  // ─── 8. INITIATE PASSWORD-RESET WORKFLOW ────────────────────

  async initiatePasswordReset(customerId: string, actor: AuthContext) {
    const customer = await this.assertCustomerExists(customerId);

    const result = await this.authService.sendPasswordResetOtp({
      email: customer.email,
    });

    const sentAt = new Date().toISOString();

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CUSTOMER_PASSWORD_RESET_INITIATED',
        entityType: 'User',
        entityId: customerId,
        metadata: {
          initiatedBy: 'ADMIN_PORTAL',
          sentAt,
        } as Prisma.InputJsonValue,
      },
    });

    return {
      sent: true,
      sentAt,
      cooldownSeconds: result.cooldownSeconds,
    };
  }

  // ─── 9. EXPORT PERMITTED CUSTOMER RECORDS (CSV) ─────────────

  async exportCustomersCsv(query: CustomerFilterQueryDto, actor: AuthContext) {
    const where = this.buildCustomerWhere(query);
    const orderBy = this.buildCustomerOrderBy(query);

    const users = await this.prisma.user.findMany({
      where,
      orderBy,
      take: MAX_EXPORT_ROWS,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        customerProfile: {
          select: {
            phone: true,
            companyName: true,
            billingCity: true,
            billingCountry: true,
          },
        },
      },
    });

    const rows: CustomerCsvRow[] = users.map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      phone: u.customerProfile?.phone ?? null,
      status: u.status,
      emailVerified: Boolean(u.emailVerifiedAt),
      registeredAt: u.createdAt.toISOString(),
      companyName: u.customerProfile?.companyName ?? null,
      billingCity: u.customerProfile?.billingCity ?? null,
      billingCountry: u.customerProfile?.billingCountry ?? null,
    }));

    const csv = buildCustomersCsv(rows);
    const today = new Date().toISOString().slice(0, 10);
    const filename = `customers-export-${today}.csv`;

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CUSTOMERS_EXPORTED',
        entityType: 'User',
        entityId: 'BULK_EXPORT',
        metadata: {
          filters: {
            search: query.search ?? null,
            status: query.status ?? null,
            registeredFrom: query.registeredFrom ?? null,
            registeredTo: query.registeredTo ?? null,
          },
          exportedCount: rows.length,
        } as Prisma.InputJsonValue,
      },
    });

    return {
      csv,
      filename,
      exportedCount: rows.length,
    };
  }
}