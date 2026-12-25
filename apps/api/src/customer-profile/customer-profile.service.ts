// apps/api/src/customer-profile/customer-profile.service.ts
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PortalScope, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from '../auth/auth.service.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { AccessRevocationService } from '../authorization/access-revocation.service.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';
import {
  ActivityQueryDto,
  UpdateCustomerBillingDto,
  UpdateCustomerProfileDto,
  UpdateNotificationPreferencesDto,
} from './dto/customer-profile.dto.js';

const DEFAULT_NOTIFICATION_PREFERENCES = {
  emailAccountSecurity: true,
  emailBillingInvoices: true,
  emailServiceProvisioning: true,
  emailRenewalReminders: true,
  emailSupportTickets: true,
  emailWeeklyDigest: false,
  inAppNotifications: true,
} as const;

// Explicit allowlist of audit actions safe to surface to the customer
const CUSTOMER_VISIBLE_AUDIT_ACTIONS = [
  'CUSTOMER_PROFILE_UPDATED',
  'CUSTOMER_BILLING_UPDATED',
  'CUSTOMER_NOTIFICATION_PREFERENCES_UPDATED',
  'PASSWORD_CHANGED',
  'PASSWORD_RESET_REVOCATION',
  'SESSION_REVOKED',
  'REFRESH_TOKEN_REUSE_DETECTED',
  'CUSTOMER_PASSWORD_RESET_INITIATED',
  'CUSTOMER_REACTIVATED',
  'CUSTOMER_LOGIN_SUSPENDED',
] as const;

@Injectable()
export class CustomerProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly accessRevocationService: AccessRevocationService,
  ) {}

  private normalizeNullableText(value?: string): string | null | undefined {
    if (value === undefined) return undefined;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  // ─── 1. VIEW FULL CUSTOMER PROFILE (100% LIVE DB) ──────
  async getProfile(actor: AuthContext) {
    const user = await this.prisma.user.findFirst({
      where: {
        id: actor.userId,
        role: Role.CUSTOMER,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        // Read only for boolean capability flags — NEVER returned to client
        password: true,
        googleId: true,
        customerProfile: {
          select: {
            phone: true,
            addressLine1: true,
            addressLine2: true,
            city: true,
            state: true,
            postalCode: true,
            country: true,
            companyName: true,
            billingName: true,
            billingAddressLine1: true,
            billingAddressLine2: true,
            billingCity: true,
            billingState: true,
            billingPostalCode: true,
            billingCountry: true,
            taxId: true,
            currency: true,
            timezone: true,
            language: true,
            updatedAt: true,
          },
        },
        notificationPreference: {
          select: {
            emailAccountSecurity: true,
            emailBillingInvoices: true,
            emailServiceProvisioning: true,
            emailRenewalReminders: true,
            emailSupportTickets: true,
            emailWeeklyDigest: true,
            inAppNotifications: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            services: true,
            orders: true,
            invoices: true,
            tickets: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Customer profile not found');
    }

    const cp = user.customerProfile;
    const np = user.notificationPreference;

    return {
      account: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        status: user.status,
        emailVerified: Boolean(user.emailVerifiedAt),
        emailVerifiedAt: user.emailVerifiedAt,
        hasPassword: Boolean(user.password),
        isGoogleLinked: Boolean(user.googleId),
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      contact: {
        phone: cp?.phone ?? null,
        addressLine1: cp?.addressLine1 ?? null,
        addressLine2: cp?.addressLine2 ?? null,
        city: cp?.city ?? null,
        state: cp?.state ?? null,
        postalCode: cp?.postalCode ?? null,
        country: cp?.country ?? null,
      },
      billing: {
        companyName: cp?.companyName ?? null,
        billingName: cp?.billingName ?? null,
        billingAddressLine1: cp?.billingAddressLine1 ?? null,
        billingAddressLine2: cp?.billingAddressLine2 ?? null,
        billingCity: cp?.billingCity ?? null,
        billingState: cp?.billingState ?? null,
        billingPostalCode: cp?.billingPostalCode ?? null,
        billingCountry: cp?.billingCountry ?? null,
        taxId: cp?.taxId ?? null,
        currency: cp?.currency ?? 'USD',
      },
      preferences: {
        timezone: cp?.timezone ?? 'UTC',
        language: cp?.language ?? 'en',
      },
      notificationPreferences: {
        emailAccountSecurity:
          np?.emailAccountSecurity ??
          DEFAULT_NOTIFICATION_PREFERENCES.emailAccountSecurity,
        emailBillingInvoices:
          np?.emailBillingInvoices ??
          DEFAULT_NOTIFICATION_PREFERENCES.emailBillingInvoices,
        emailServiceProvisioning:
          np?.emailServiceProvisioning ??
          DEFAULT_NOTIFICATION_PREFERENCES.emailServiceProvisioning,
        emailRenewalReminders:
          np?.emailRenewalReminders ??
          DEFAULT_NOTIFICATION_PREFERENCES.emailRenewalReminders,
        emailSupportTickets:
          np?.emailSupportTickets ??
          DEFAULT_NOTIFICATION_PREFERENCES.emailSupportTickets,
        emailWeeklyDigest:
          np?.emailWeeklyDigest ??
          DEFAULT_NOTIFICATION_PREFERENCES.emailWeeklyDigest,
        inAppNotifications:
          np?.inAppNotifications ??
          DEFAULT_NOTIFICATION_PREFERENCES.inAppNotifications,
      },
      summary: {
        servicesCount: user._count.services,
        ordersCount: user._count.orders,
        invoicesCount: user._count.invoices,
        ticketsCount: user._count.tickets,
      },
    };
  }

  // ─── 2. UPDATE PERMITTED PROFILE & CONTACT INFO ────────
  async updateProfile(actor: AuthContext, dto: UpdateCustomerProfileDto) {
    const userUpdateData: Prisma.UserUpdateInput = {};
    const profileUpdateData: Prisma.CustomerProfileUncheckedUpdateInput = {};
    const updatedFields: string[] = [];

    if (dto.firstName !== undefined) {
      userUpdateData.firstName = dto.firstName;
      updatedFields.push('firstName');
    }
    if (dto.lastName !== undefined) {
      userUpdateData.lastName = dto.lastName;
      updatedFields.push('lastName');
    }

    const contactTextFields = [
      'phone',
      'addressLine1',
      'addressLine2',
      'city',
      'state',
      'postalCode',
      'country',
    ] as const;

    for (const field of contactTextFields) {
      if (dto[field] !== undefined) {
        profileUpdateData[field] = this.normalizeNullableText(dto[field]);
        updatedFields.push(field);
      }
    }

    if (dto.timezone !== undefined) {
      profileUpdateData.timezone = dto.timezone;
      updatedFields.push('timezone');
    }
    if (dto.language !== undefined) {
      profileUpdateData.language = dto.language;
      updatedFields.push('language');
    }

    if (updatedFields.length === 0) {
      throw new BadRequestException(
        'At least one permitted profile or contact field must be provided.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(userUpdateData).length > 0) {
        await tx.user.update({
          where: { id: actor.userId },
          data: userUpdateData,
        });
      }

      if (Object.keys(profileUpdateData).length > 0) {
        await tx.customerProfile.upsert({
          where: { userId: actor.userId },
          create: {
            userId: actor.userId,
            phone:
              (profileUpdateData.phone as string | null | undefined) ?? null,
            addressLine1:
              (profileUpdateData.addressLine1 as string | null | undefined) ??
              null,
            addressLine2:
              (profileUpdateData.addressLine2 as string | null | undefined) ??
              null,
            city: (profileUpdateData.city as string | null | undefined) ?? null,
            state:
              (profileUpdateData.state as string | null | undefined) ?? null,
            postalCode:
              (profileUpdateData.postalCode as string | null | undefined) ??
              null,
            country:
              (profileUpdateData.country as string | null | undefined) ?? null,
            timezone: (profileUpdateData.timezone as string | undefined) ?? 'UTC',
            language: (profileUpdateData.language as string | undefined) ?? 'en',
          },
          update: profileUpdateData,
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'CUSTOMER_PROFILE_UPDATED',
          entityType: 'User',
          entityId: actor.userId,
          metadata: {
            updatedFields,
            source: 'CUSTOMER_PORTAL',
          } as Prisma.InputJsonValue,
        },
      });
    });

    return this.getProfile(actor);
  }

  // ─── 3. UPDATE BILLING INFORMATION ─────────────────────
  async updateBilling(actor: AuthContext, dto: UpdateCustomerBillingDto) {
    const billingUpdateData: Prisma.CustomerProfileUncheckedUpdateInput = {};
    const updatedFields: string[] = [];

    const billingTextFields = [
      'companyName',
      'billingName',
      'billingAddressLine1',
      'billingAddressLine2',
      'billingCity',
      'billingState',
      'billingPostalCode',
      'billingCountry',
      'taxId',
    ] as const;

    for (const field of billingTextFields) {
      if (dto[field] !== undefined) {
        billingUpdateData[field] = this.normalizeNullableText(dto[field]);
        updatedFields.push(field);
      }
    }

    if (dto.currency !== undefined) {
      billingUpdateData.currency = dto.currency;
      updatedFields.push('currency');
    }

    if (updatedFields.length === 0) {
      throw new BadRequestException(
        'At least one permitted billing field must be provided.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.customerProfile.upsert({
        where: { userId: actor.userId },
        create: {
          userId: actor.userId,
          companyName:
            (billingUpdateData.companyName as string | null | undefined) ??
            null,
          billingName:
            (billingUpdateData.billingName as string | null | undefined) ??
            null,
          billingAddressLine1:
            (billingUpdateData.billingAddressLine1 as
              | string
              | null
              | undefined) ?? null,
          billingAddressLine2:
            (billingUpdateData.billingAddressLine2 as
              | string
              | null
              | undefined) ?? null,
          billingCity:
            (billingUpdateData.billingCity as string | null | undefined) ??
            null,
          billingState:
            (billingUpdateData.billingState as string | null | undefined) ??
            null,
          billingPostalCode:
            (billingUpdateData.billingPostalCode as
              | string
              | null
              | undefined) ?? null,
          billingCountry:
            (billingUpdateData.billingCountry as string | null | undefined) ??
            null,
          taxId: (billingUpdateData.taxId as string | null | undefined) ?? null,
          currency: (billingUpdateData.currency as string | undefined) ?? 'USD',
        },
        update: billingUpdateData,
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'CUSTOMER_BILLING_UPDATED',
          entityType: 'User',
          entityId: actor.userId,
          metadata: {
            updatedFields,
            source: 'CUSTOMER_PORTAL',
          } as Prisma.InputJsonValue,
        },
      });
    });

    return this.getProfile(actor);
  }

  // ─── 4. UPDATE NOTIFICATION PREFERENCES ────────────────
  async updateNotificationPreferences(
    actor: AuthContext,
    dto: UpdateNotificationPreferencesDto,
  ) {
    const prefUpdateData: Prisma.CustomerNotificationPreferenceUncheckedUpdateInput =
      {};
    const updatedFields: string[] = [];

    const booleanFields = [
      'emailAccountSecurity',
      'emailBillingInvoices',
      'emailServiceProvisioning',
      'emailRenewalReminders',
      'emailSupportTickets',
      'emailWeeklyDigest',
      'inAppNotifications',
    ] as const;

    for (const field of booleanFields) {
      if (dto[field] !== undefined) {
        prefUpdateData[field] = dto[field];
        updatedFields.push(field);
      }
    }

    if (updatedFields.length === 0) {
      throw new BadRequestException(
        'At least one notification preference must be provided.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.customerNotificationPreference.upsert({
        where: { userId: actor.userId },
        create: {
          userId: actor.userId,
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          ...(prefUpdateData as Partial<
            typeof DEFAULT_NOTIFICATION_PREFERENCES
          >),
        },
        update: prefUpdateData,
        select: {
          emailAccountSecurity: true,
          emailBillingInvoices: true,
          emailServiceProvisioning: true,
          emailRenewalReminders: true,
          emailSupportTickets: true,
          emailWeeklyDigest: true,
          inAppNotifications: true,
          updatedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'CUSTOMER_NOTIFICATION_PREFERENCES_UPDATED',
          entityType: 'User',
          entityId: actor.userId,
          metadata: {
            updatedFields,
            source: 'CUSTOMER_PORTAL',
          } as Prisma.InputJsonValue,
        },
      });

      return record;
    });

    return updated;
  }

  // ─── 5. CHANGE PASSWORD (DELEGATED TO MEMBER 01 AUTH) ──
  async changePassword(actor: AuthContext, dto: ChangePasswordDto) {
    return this.authService.changePassword(actor.userId, dto);
  }

  // ─── 6. VIEW LIVE ACCOUNT ACTIVITY & ACTIVE SESSIONS ───
  async getAccountActivity(actor: AuthContext, query: ActivityQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;
    const now = new Date();

    const auditWhere: Prisma.AuditLogWhereInput = {
      action: { in: [...CUSTOMER_VISIBLE_AUDIT_ACTIONS] },
      OR: [
        { entityType: 'User', entityId: actor.userId },
        { actorId: actor.userId, entityType: 'UserSession' },
      ],
    };

    const [activeSessions, activityLogs, totalActivities] = await Promise.all([
      this.prisma.userSession.findMany({
        where: {
          userId: actor.userId,
          portalScope: PortalScope.CUSTOMER_PORTAL,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        orderBy: { lastUsedAt: 'desc' },
        select: {
          id: true,
          portalScope: true,
          ipAddress: true,
          userAgent: true,
          lastUsedAt: true,
          createdAt: true,
          expiresAt: true,
        },
      }),
      this.prisma.auditLog.findMany({
        where: auditWhere,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          actorId: true,
          action: true,
          metadata: true,
          createdAt: true,
        },
      }),
      this.prisma.auditLog.count({ where: auditWhere }),
    ]);

    return {
      activeSessions: activeSessions.map((session) => ({
        id: session.id,
        portalScope: session.portalScope,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        lastUsedAt: session.lastUsedAt,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        isCurrent: session.id === actor.sessionId,
      })),
      recentActivity: activityLogs.map((log) => {
        const meta =
          log.metadata && typeof log.metadata === 'object'
            ? (log.metadata as Record<string, unknown>)
            : null;
        const updatedFields = Array.isArray(meta?.updatedFields)
          ? meta.updatedFields.filter((f): f is string => typeof f === 'string')
          : undefined;

        return {
          id: log.id,
          action: log.action,
          actorType: log.actorId === actor.userId ? 'SELF' : 'SYSTEM',
          updatedFields,
          createdAt: log.createdAt,
        };
      }),
      pagination: {
        page,
        limit,
        total: totalActivities,
        totalPages: Math.max(1, Math.ceil(totalActivities / limit)),
      },
    };
  }

  // ─── 7. REVOKE ANOTHER ACTIVE CUSTOMER SESSION ─────────
  async revokeSession(actor: AuthContext, sessionId: string) {
    if (sessionId === actor.sessionId) {
      throw new BadRequestException(
        'Cannot revoke your current active session here. Please use Sign Out instead.',
      );
    }

    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        userId: actor.userId,
        portalScope: PortalScope.CUSTOMER_PORTAL,
        revokedAt: null,
      },
      select: { id: true },
    });

    if (!session) {
      throw new NotFoundException('Active session not found');
    }

    await this.accessRevocationService.revokeSingleSession(
      actor.userId,
      session.id,
      actor.userId,
      'REVOKED_BY_CUSTOMER',
      { email: actor.email, role: actor.role },
    );

    return {
      success: true,
      revokedSessionId: session.id,
      message: 'Session revoked successfully.',
    };
  }
}