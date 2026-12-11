// apps/api/src/admin/staff/staff-management.service.ts
import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AccountStatus, Prisma, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PermissionsService } from '../../authorization/permissions.service.js';
import { AccessRevocationService } from '../../authorization/access-revocation.service.js';
import { AuthStateCacheService } from '../../authorization/auth-state-cache.service.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import {
  CreateStaffAccountDto,
  UpdateStaffAccountDto,
  RevokeStaffAccessDto,
} from './dto/staff-management.dto.js';

@Injectable()
export class StaffManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionsService: PermissionsService,
    private readonly revocationService: AccessRevocationService,
    private readonly authCache: AuthStateCacheService,
  ) {}

  private async assertNotLastActiveAdmin(targetUserId: string) {
    const otherActiveAdmins = await this.prisma.user.count({
      where: {
        role: Role.ADMIN,
        status: AccountStatus.ACTIVE,
        isSuspended: false,
        id: { not: targetUserId },
      },
    });
    if (otherActiveAdmins === 0) {
      throw new BadRequestException(
        'Cannot revoke, demote, or deactivate the last remaining active Administrator.',
      );
    }
  }

    private async syncUserPermissionOverrides(
    tx: Prisma.TransactionClient,
    targetUserId: string,
    effectiveRole: Role,
    desiredKeys: string[],
    actorId: string,
  ) {
    if (effectiveRole === Role.ADMIN) return;

    const [allPerms, roleDefaults] = await Promise.all([
      tx.permission.findMany({ select: { id: true, key: true } }),
      tx.rolePermission.findMany({
        where: { role: effectiveRole },
        include: { permission: { select: { key: true } } },
      }),
    ]);

    const desiredSet = new Set(desiredKeys);
    const defaultSet = new Set(roleDefaults.map((r) => r.permission.key));

    await tx.userPermission.deleteMany({ where: { userId: targetUserId } });

    const overrides: Prisma.UserPermissionCreateManyInput[] = [];
    for (const perm of allPerms) {
      const want = desiredSet.has(perm.key);
      const hasDefault = defaultSet.has(perm.key);
      if (want && !hasDefault) {
        overrides.push({
          userId: targetUserId,
          permissionId: perm.id,
          granted: true,
          grantedById: actorId,
        });
      } else if (!want && hasDefault) {
        overrides.push({
          userId: targetUserId,
          permissionId: perm.id,
          granted: false,
          grantedById: actorId,
        });
      }
    }

    if (overrides.length > 0) {
      await tx.userPermission.createMany({ data: overrides });
    }
  }

  async listStaff(query: { search?: string; role?: Role; status?: AccountStatus }) {
    const where: Prisma.UserWhereInput = {
      role: query.role && query.role !== Role.CUSTOMER ? query.role : { not: Role.CUSTOMER },
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const staff = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        staffProfile: {
          select: { department: true, jobTitle: true, isActive: true, deactivatedAt: true },
        },
        _count: {
          select: {
            sessions: {
              where: { revokedAt: null, expiresAt: { gt: new Date() } },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: staff.map((s) => ({
        id: s.id,
        email: s.email,
        firstName: s.firstName,
        lastName: s.lastName,
        role: s.role,
        status: s.status,
        department: s.staffProfile?.department ?? null,
        jobTitle: s.staffProfile?.jobTitle ?? null,
        activeSessionsCount: s._count.sessions,
        lastLoginAt: s.lastLoginAt,
        createdAt: s.createdAt,
      })),
    };
  }

  async getStaffDetail(id: string) {
    const staff = await this.prisma.user.findFirst({
      where: { id, role: { not: Role.CUSTOMER } },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        tokenVersion: true,
        lastLoginAt: true,
        createdAt: true,
        staffProfile: true,
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          select: {
            id: true,
            portalScope: true,
            ipAddress: true,
            userAgent: true,
            lastUsedAt: true,
            createdAt: true,
            expiresAt: true,
          },
          orderBy: { lastUsedAt: 'desc' },
        },
      },
    });

    if (!staff) throw new NotFoundException('Staff account not found');

    const [effectivePermissions, recentAudit] = await Promise.all([
      this.permissionsService.resolveUserPermissions(staff.id, staff.role),
      this.prisma.auditLog.findMany({
        where: { OR: [{ entityId: staff.id }, { actorId: staff.id }] },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    return {
      success: true,
      data: {
        ...staff,
        department: staff.staffProfile?.department ?? null,
        jobTitle: staff.staffProfile?.jobTitle ?? null,
        permissions: effectivePermissions,
        activeSessions: staff.sessions,
        recentAudit,
      },
    };
  }

  async createStaff(dto: CreateStaffAccountDto, actor: AuthContext) {
    if (dto.role === Role.CUSTOMER) {
      throw new BadRequestException('Cannot assign CUSTOMER role through staff creation');
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email is already registered');

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          role: dto.role,
          status: AccountStatus.ACTIVE,
          emailVerifiedAt: new Date(),
          staffProfile: {
            create: {
              department: dto.department?.trim() || null,
              jobTitle: dto.jobTitle?.trim() || null,
              isActive: true,
              createdById: actor.userId,
            },
          },
        },
        select: { id: true, email: true, firstName: true, lastName: true, role: true, status: true },
      });

    if (dto.permissions !== undefined && dto.role !== Role.ADMIN) {
        await this.syncUserPermissionOverrides(
          tx,
          user.id,
          dto.role,
          dto.permissions,
          actor.userId,
        );
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'STAFF_CREATED',
          entityType: 'User',
          entityId: user.id,
          metadata: {
            email: user.email,
            role: user.role,
            department: dto.department ?? null,
            explicitPermissionsCount: dto.permissions?.length ?? 0,
          },
        },
      });

      return user;
    });

    return { success: true, data: created };
  }

  async updateStaff(id: string, dto: UpdateStaffAccountDto, actor: AuthContext) {
    const target = await this.prisma.user.findFirst({
      where: { id, role: { not: Role.CUSTOMER } },
    });
    if (!target) throw new NotFoundException('Staff account not found');

    if (dto.role === Role.CUSTOMER) {
      throw new BadRequestException('Cannot convert staff account to CUSTOMER via this endpoint');
    }

    // Block self-role modification
    if (target.id === actor.userId && dto.role && dto.role !== target.role) {
      throw new ForbiddenException('You cannot modify your own role');
    }

    // Block demoting the last active ADMIN
    if (target.role === Role.ADMIN && dto.role && dto.role !== Role.ADMIN) {
      await this.assertNotLastActiveAdmin(target.id);
    }

    const previousPerms = await this.permissionsService.resolveUserPermissions(
      target.id,
      target.role,
    );

    const effectiveRole = dto.role ?? target.role;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(dto.firstName ? { firstName: dto.firstName.trim() } : {}),
          ...(dto.lastName ? { lastName: dto.lastName.trim() } : {}),
          ...(dto.role ? { role: dto.role } : {}),
        },
      });

      if (dto.department !== undefined || dto.jobTitle !== undefined) {
        await tx.staffProfile.upsert({
          where: { userId: id },
          create: {
            userId: id,
            department: dto.department?.trim() || null,
            jobTitle: dto.jobTitle?.trim() || null,
            createdById: actor.userId,
          },
          update: {
            ...(dto.department !== undefined ? { department: dto.department?.trim() || null } : {}),
            ...(dto.jobTitle !== undefined ? { jobTitle: dto.jobTitle?.trim() || null } : {}),
          },
        });
      }

        if (dto.permissions !== undefined && effectiveRole !== Role.ADMIN) {
            await this.syncUserPermissionOverrides(
            tx,
            id,
            effectiveRole,
            dto.permissions,
            actor.userId,
            );
        }
    });

    const newPerms = await this.permissionsService.resolveUserPermissions(id, effectiveRole);
    const roleChanged = dto.role !== undefined && dto.role !== target.role;
    const permissionsReduced = previousPerms.some((p) => !newPerms.includes(p));

    // Immediately invalidate active JWTs if role changed or any permission was revoked
    if (roleChanged || permissionsReduced) {
      await this.revocationService.bumpTokenVersion(id);
    } else {
      this.authCache.invalidateUser(id);
    }

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: roleChanged ? 'ROLE_CHANGED' : 'PERMISSIONS_UPDATED',
        entityType: 'User',
        entityId: id,
        metadata: {
          previousRole: target.role,
          newRole: effectiveRole,
          tokenVersionBumped: roleChanged || permissionsReduced,
        },
      },
    });

    return this.getStaffDetail(id);
  }

  async revokeAccess(id: string, dto: RevokeStaffAccessDto, actor: AuthContext) {
    if (id === actor.userId) {
      throw new ForbiddenException('You cannot revoke your own access');
    }

    const target = await this.prisma.user.findFirst({
      where: { id, role: { not: Role.CUSTOMER } },
    });
    if (!target) throw new NotFoundException('Staff account not found');

    if (target.role === Role.ADMIN) {
      await this.assertNotLastActiveAdmin(target.id);
    }

    return this.revocationService.revokeUserAccess(id, actor.userId, dto.reason.trim(), {
      deactivateAccount: Boolean(dto.deactivateAccount),
      actorEmail: actor.email,
      actorRole: actor.role,
    });
  }

  async revokeSession(id: string, sessionId: string, actor: AuthContext) {
    return this.revocationService.revokeSingleSession(
      id,
      sessionId,
      actor.userId,
      'Revoked by administrator',
      { email: actor.email, role: actor.role },
    );
  }

  async reactivateStaff(id: string, actor: AuthContext) {
    const target = await this.prisma.user.findFirst({
      where: { id, role: { not: Role.CUSTOMER } },
    });
    if (!target) throw new NotFoundException('Staff account not found');

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { status: AccountStatus.ACTIVE, isSuspended: false },
      }),
      this.prisma.staffProfile.updateMany({
        where: { userId: id },
        data: { isActive: true, deactivatedAt: null },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.userId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'STAFF_REACTIVATED',
          entityType: 'User',
          entityId: id,
          metadata: { email: target.email, role: target.role },
        },
      }),
    ]);

    this.authCache.invalidateUser(id);
    return { success: true, message: 'Staff account reactivated' };
  }
}