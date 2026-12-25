import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import { StaffManagementService } from './staff-management.service.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';

describe('StaffManagementService (RBAC & safety invariants)', () => {
  let prisma: any;
  let permissions: any;
  let revocation: any;
  let authCache: any;
  let service: StaffManagementService;

  const adminActor: AuthContext = {
    userId: 'admin-1',
    sub: 'admin-1',
    id: 'admin-1',
    email: 'admin@serversalad.com',
    firstName: 'Super',
    lastName: 'Admin',
    role: Role.ADMIN,
    status: AccountStatus.ACTIVE,
    tokenVersion: 1,
    sessionId: 'sess-admin',
    portalScope: PortalScope.ADMIN_PORTAL,
    permissions: ['*'],
    customerId: null,
    staffProfileId: 'sp-admin',
    department: 'Management',
  };

  beforeEach(() => {
    prisma = {
      user: { count: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
      staffProfile: { upsert: vi.fn() },
      auditLog: { create: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn((cb: any) => cb(prisma)),
    };
    permissions = { resolveUserPermissions: vi.fn().mockResolvedValue(['servers.read']) };
    revocation = {
      bumpTokenVersion: vi.fn().mockResolvedValue(undefined),
      revokeUserAccess: vi.fn().mockResolvedValue({ success: true }),
    };
    authCache = { invalidateUser: vi.fn() };
    service = new StaffManagementService(prisma, permissions, revocation, authCache);
  });

  it('rejects assigning CUSTOMER role via createStaff (400)', async () => {
    await expect(
      service.createStaff(
        {
          email: 'x@example.com',
          password: 'StrongPassword1!',
          firstName: 'X',
          lastName: 'Y',
          role: Role.CUSTOMER,
        },
        adminActor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks an admin from modifying their own role (403)', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'admin-1', role: Role.ADMIN });

    await expect(
      service.updateStaff('admin-1', { role: Role.SUPPORT_AGENT }, adminActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks demoting or revoking the last active ADMIN (400)', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'admin-2', role: Role.ADMIN });
    prisma.user.count.mockResolvedValue(0);

    await expect(
      service.updateStaff('admin-2', { role: Role.OPERATIONAL_STAFF }, adminActor),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.revokeAccess('admin-2', { reason: 'Offboarding' }, adminActor),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks self-revocation (403)', async () => {
    await expect(
      service.revokeAccess('admin-1', { reason: 'Self test' }, adminActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('immediately bumps tokenVersion when a staff member role changes', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'staff-1',
      email: 'ops@serversalad.com',
      firstName: 'Ops',
      lastName: 'User',
      role: Role.OPERATIONAL_STAFF,
      status: AccountStatus.ACTIVE,
      tokenVersion: 1,
      sessions: [],
      staffProfile: null,
    });

    await service.updateStaff('staff-1', { role: Role.SUPPORT_AGENT }, adminActor);

    expect(revocation.bumpTokenVersion).toHaveBeenCalledWith('staff-1');
  });
});