// apps/api/src/customer-profile/customer-profile.spec.ts
import 'reflect-metadata';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerProfileController } from './customer-profile.controller.js';
import { CustomerProfileService } from './customer-profile.service.js';
import {
  UpdateCustomerBillingDto,
  UpdateCustomerProfileDto,
} from './dto/customer-profile.dto.js';
import { ChangePasswordDto } from '../auth/dto/change-password.dto.js';
import { AuthService } from '../auth/auth.service.js';
import { PortalGuard } from '../authorization/guards/portal.guard.js';
import { RolesGuard } from '../authorization/guards/roles.guard.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';

const mockCustomerActor: AuthContext = {
  userId: '22222222-2222-2222-2222-222222222222',
  sub: '22222222-2222-2222-2222-222222222222',
  id: '22222222-2222-2222-2222-222222222222',
  email: 'customer@example.com',
  firstName: 'Sithum',
  lastName: 'Sandaruwan',
  role: Role.CUSTOMER,
  status: AccountStatus.ACTIVE,
  tokenVersion: 1,
  sessionId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  portalScope: PortalScope.CUSTOMER_PORTAL,
  permissions: [],
  customerId: '22222222-2222-2222-2222-222222222222',
  staffProfileId: null,
  department: null,
};

const mockAdminActor: AuthContext = {
  ...mockCustomerActor,
  userId: '11111111-1111-1111-1111-111111111111',
  email: 'admin@serversalad.com',
  role: Role.ADMIN,
  portalScope: PortalScope.ADMIN_PORTAL,
  customerId: null,
  staffProfileId: 'staff-1',
};

function makeHttpContext(
  user: AuthContext | undefined,
  handler: Function,
): ExecutionContext {
  return {
    getType: () => 'http',
    getClass: () => CustomerProfileController,
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('Customer Profile Management — Security & Business Rules', () => {
  // ─── 1. PORTAL & ROLE GUARD ISOLATION ───────────────────────
  describe('Portal & RBAC Isolation', () => {
    const reflector = new Reflector();
    const portalGuard = new PortalGuard(reflector);
    const rolesGuard = new RolesGuard(reflector);

    it('blocks ADMIN_PORTAL tokens from accessing customer profile routes', () => {
      const ctx = makeHttpContext(
        mockAdminActor,
        CustomerProfileController.prototype.getProfile,
      );
      expect(() => portalGuard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('blocks non-CUSTOMER roles even with CUSTOMER_PORTAL scope', () => {
      const spoofedActor: AuthContext = {
        ...mockAdminActor,
        portalScope: PortalScope.CUSTOMER_PORTAL,
      };
      const ctx = makeHttpContext(
        spoofedActor,
        CustomerProfileController.prototype.updateProfile,
      );
      expect(() => rolesGuard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('allows CUSTOMER role with CUSTOMER_PORTAL scope', () => {
      const ctx = makeHttpContext(
        mockCustomerActor,
        CustomerProfileController.prototype.getProfile,
      );
      expect(portalGuard.canActivate(ctx)).toBe(true);
      expect(rolesGuard.canActivate(ctx)).toBe(true);
    });
  });

  // ─── 2. DTO ALLOWLIST & MASS-ASSIGNMENT PROTECTION ──────────
  describe('DTO Validation & Mass-Assignment Protection', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it('rejects sensitive account fields injected into UpdateCustomerProfileDto', async () => {
      await expect(
        pipe.transform(
          {
            firstName: 'Sithum',
            role: 'ADMIN',
            email: 'attacker@evil.com',
            status: 'ACTIVE',
            emailVerifiedAt: '2026-01-01T00:00:00.000Z',
          },
          { type: 'body', metatype: UpdateCustomerProfileDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects unsupported timezone and invalid phone characters', async () => {
      await expect(
        pipe.transform(
          { timezone: 'Mars/Olympus', phone: '+94<script>' },
          { type: 'body', metatype: UpdateCustomerProfileDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects unsupported currency in UpdateCustomerBillingDto', async () => {
      await expect(
        pipe.transform(
          { currency: 'BTC', taxId: 'VAT-123' },
          { type: 'body', metatype: UpdateCustomerBillingDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects weak passwords in ChangePasswordDto', async () => {
      await expect(
        pipe.transform(
          { currentPassword: 'OldPassword1', newPassword: 'weak' },
          { type: 'body', metatype: ChangePasswordDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── 3. SERVICE CREDENTIAL SAFETY & IDOR PROTECTION ─────────
  describe('CustomerProfileService Security & Data Isolation', () => {
    let prismaMock: {
      user: { findFirst: ReturnType<typeof vi.fn> };
      userSession: {
        findFirst: ReturnType<typeof vi.fn>;
        findMany: ReturnType<typeof vi.fn>;
      };
      auditLog: {
        findMany: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
      };
    };
    let accessRevocationMock: { revokeSingleSession: ReturnType<typeof vi.fn> };
    let authServiceMock: { changePassword: ReturnType<typeof vi.fn> };
    let service: CustomerProfileService;

    beforeEach(() => {
      prismaMock = {
        user: { findFirst: vi.fn() },
        userSession: { findFirst: vi.fn(), findMany: vi.fn() },
        auditLog: { findMany: vi.fn(), count: vi.fn() },
      };
      accessRevocationMock = { revokeSingleSession: vi.fn() };
      authServiceMock = { changePassword: vi.fn() };
      service = new CustomerProfileService(
        prismaMock as any,
        authServiceMock as any,
        accessRevocationMock as any,
      );
    });

    it('never exposes raw password hash or googleId in getProfile()', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        id: mockCustomerActor.userId,
        email: mockCustomerActor.email,
        firstName: 'Sithum',
        lastName: 'Sandaruwan',
        role: Role.CUSTOMER,
        status: AccountStatus.ACTIVE,
        emailVerifiedAt: new Date('2026-12-14T00:00:00.000Z'),
        lastLoginAt: new Date('2026-12-24T00:00:00.000Z'),
        createdAt: new Date('2026-12-14T00:00:00.000Z'),
        updatedAt: new Date('2026-12-24T00:00:00.000Z'),
        password: '$2a$12$secretHashedPasswordValue',
        googleId: 'google-sub-secret-999',
        customerProfile: null,
        notificationPreference: null,
        _count: { services: 1, orders: 2, invoices: 3, tickets: 0 },
      });

      const result = await service.getProfile(mockCustomerActor);
      const serialized = JSON.stringify(result);

      expect(result.account.hasPassword).toBe(true);
      expect(result.account.isGoogleLinked).toBe(true);
      expect(result.account.emailVerified).toBe(true);
      expect(serialized).not.toContain('secretHashedPasswordValue');
      expect(serialized).not.toContain('google-sub-secret-999');
    });

    it('prevents revoking the current active session via revokeSession()', async () => {
      await expect(
        service.revokeSession(mockCustomerActor, mockCustomerActor.sessionId),
      ).rejects.toThrow(BadRequestException);
      expect(accessRevocationMock.revokeSingleSession).not.toHaveBeenCalled();
    });

    it('blocks IDOR when attempting to revoke another customer session', async () => {
      prismaMock.userSession.findFirst.mockResolvedValue(null);

      await expect(
        service.revokeSession(
          mockCustomerActor,
          'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(prismaMock.userSession.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
            userId: mockCustomerActor.userId,
            portalScope: PortalScope.CUSTOMER_PORTAL,
          }),
        }),
      );
      expect(accessRevocationMock.revokeSingleSession).not.toHaveBeenCalled();
    });

    it('sanitizes audit logs and never leaks staff emails in getAccountActivity()', async () => {
      prismaMock.userSession.findMany.mockResolvedValue([
        {
          id: mockCustomerActor.sessionId,
          portalScope: PortalScope.CUSTOMER_PORTAL,
          ipAddress: '127.0.0.1',
          userAgent: 'Mozilla/5.0',
          lastUsedAt: new Date(),
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 3600_000),
        },
      ]);
      prismaMock.auditLog.findMany.mockResolvedValue([
        {
          id: 'log-1',
          actorId: 'admin-999',
          action: 'CUSTOMER_REACTIVATED',
          metadata: {
            updatedFields: ['status'],
            internalStaffEmail: 'secret-staff@serversalad.com',
          },
          createdAt: new Date(),
        },
      ]);
      prismaMock.auditLog.count.mockResolvedValue(1);

      const activity = await service.getAccountActivity(mockCustomerActor, {
        page: 1,
        limit: 20,
      });

      expect(activity.activeSessions[0].isCurrent).toBe(true);
      expect(activity.recentActivity[0].actorType).toBe('SYSTEM');
      expect(JSON.stringify(activity)).not.toContain(
        'secret-staff@serversalad.com',
      );
    });
  });

  // ─── 4. MEMBER 01 SHARED CHANGE PASSWORD WORKFLOW ───────────
  describe('AuthService.changePassword() Security', () => {
    it('rejects passwordless / Google-only accounts safely without crashing bcrypt', async () => {
      const prismaMock = {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: mockCustomerActor.userId,
            email: mockCustomerActor.email,
            role: Role.CUSTOMER,
            password: null,
            status: AccountStatus.ACTIVE,
            isSuspended: false,
          }),
          update: vi.fn(),
        },
      };
      const accessRevocationMock = { revokeUserAccess: vi.fn() };
      const authService = new AuthService(
        prismaMock as any,
        {} as any,
        { get: vi.fn().mockReturnValue('') } as any,
        {} as any,
        {} as any,
        accessRevocationMock as any,
      );

      await expect(
        authService.changePassword(mockCustomerActor.userId, {
          currentPassword: 'AnyPassword1',
          newPassword: 'NewPassword2',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(accessRevocationMock.revokeUserAccess).not.toHaveBeenCalled();
    });

    it('rejects incorrect current password and does not revoke sessions', async () => {
      const currentHash = await bcrypt.hash('CorrectPass1', 4);
      const prismaMock = {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: mockCustomerActor.userId,
            email: mockCustomerActor.email,
            role: Role.CUSTOMER,
            password: currentHash,
            status: AccountStatus.ACTIVE,
            isSuspended: false,
          }),
          update: vi.fn(),
        },
      };
      const accessRevocationMock = { revokeUserAccess: vi.fn() };
      const authService = new AuthService(
        prismaMock as any,
        {} as any,
        { get: vi.fn().mockReturnValue('') } as any,
        {} as any,
        {} as any,
        accessRevocationMock as any,
      );

      await expect(
        authService.changePassword(mockCustomerActor.userId, {
          currentPassword: 'WrongPassword1',
          newPassword: 'NewPassword2',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(prismaMock.user.update).not.toHaveBeenCalled();
      expect(accessRevocationMock.revokeUserAccess).not.toHaveBeenCalled();
    });

    it('hashes new password and triggers global session revocation on valid password change', async () => {
      const currentHash = await bcrypt.hash('CorrectPass1', 4);
      const prismaMock = {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: mockCustomerActor.userId,
            email: mockCustomerActor.email,
            role: Role.CUSTOMER,
            password: currentHash,
            status: AccountStatus.ACTIVE,
            isSuspended: false,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      };
      const accessRevocationMock = {
        revokeUserAccess: vi.fn().mockResolvedValue({ success: true }),
      };
      const authService = new AuthService(
        prismaMock as any,
        {} as any,
        { get: vi.fn().mockReturnValue('') } as any,
        {} as any,
        {} as any,
        accessRevocationMock as any,
      );

      const res = await authService.changePassword(mockCustomerActor.userId, {
        currentPassword: 'CorrectPass1',
        newPassword: 'NewStrongPass2',
      });

      expect(res.requiresReLogin).toBe(true);
      expect(prismaMock.user.update).toHaveBeenCalledTimes(1);
      const updateCall = prismaMock.user.update.mock.calls[0][0];
      expect(updateCall.data.password).not.toBe('NewStrongPass2');
      expect(
        await bcrypt.compare('NewStrongPass2', updateCall.data.password),
      ).toBe(true);
      expect(accessRevocationMock.revokeUserAccess).toHaveBeenCalledWith(
        mockCustomerActor.userId,
        mockCustomerActor.userId,
        'Password changed by user',
        expect.objectContaining({ auditAction: 'PASSWORD_CHANGED' }),
      );
    });
  });
});