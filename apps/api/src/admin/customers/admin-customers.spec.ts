// apps/api/src/admin/customers/admin-customers.spec.ts
import 'reflect-metadata';
import {
  BadRequestException,
  ForbiddenException,
  ValidationPipe,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AdminCustomersService } from './admin-customers.service.js';
import { AdminCustomersController } from './admin-customers.controller.js';
import {
  ListCustomersQueryDto,
  UpdateCustomerDto,
} from './dto/admin-customers.dto.js';
import { buildCustomersCsv, escapeCsvCell } from './customer-csv.util.js';
import { RolesGuard } from '../../authorization/guards/roles.guard.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';

const mockAdminActor: AuthContext = {
  userId: '11111111-1111-1111-1111-111111111111',
  sub: '11111111-1111-1111-1111-111111111111',
  id: '11111111-1111-1111-1111-111111111111',
  email: 'admin@serversalad.com',
  firstName: 'Super',
  lastName: 'Admin',
  role: Role.ADMIN,
  status: AccountStatus.ACTIVE,
  tokenVersion: 1,
  sessionId: 'sess-1',
  portalScope: PortalScope.ADMIN_PORTAL,
  permissions: ['customers.read', 'customers.update', 'customers.suspend'],
  customerId: null,
  staffProfileId: 'staff-1',
  department: 'Administration',
};

describe('Admin Customer Management Security & Business Rules', () => {
  // ─── 1. CSV FORMULA INJECTION PROTECTION ────────────────────
  describe('CSV Export Escaping', () => {
    it('neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR, leading spaces)', () => {
      expect(escapeCsvCell('=CMD|\' /C calc\'!A0')).toBe('"\'=CMD|\' /C calc\'!A0"');
      expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
      expect(escapeCsvCell('-2+3')).toBe('"\'-2+3"');
      expect(escapeCsvCell('@SUM(1+1)')).toBe('"\'@SUM(1+1)"');
      expect(escapeCsvCell('\t=HYPERLINK("http://evil")')).toBe(
        '"\'\t=HYPERLINK(""http://evil"")"',
      );
      expect(escapeCsvCell('   =1+1')).toBe('"\'   =1+1"');
    });

    it('exports only allowlisted fields without sensitive data', () => {
      const csv = buildCustomersCsv([
        {
          id: 'cust-1',
          firstName: 'Alex',
          lastName: 'Johnson',
          email: 'alex@example.com',
          phone: '+94771234567',
          status: 'ACTIVE',
          emailVerified: true,
          registeredAt: '2026-01-10T00:00:00.000Z',
          companyName: 'Fresh "Kitchen" Co',
          billingCity: 'Colombo',
          billingCountry: 'Sri Lanka',
        },
      ]);

      expect(csv).toContain('"Customer ID","First Name","Last Name","Email"');
      expect(csv).toContain('"\'+94771234567"');
      expect(csv).toContain('"Fresh ""Kitchen"" Co"');
      expect(csv).not.toContain('password');
      expect(csv).not.toContain('refreshToken');
    });
  });

  // ─── 2. DTO FIELD WHITELISTING ──────────────────────────────
  describe('DTO Strict Whitelisting', () => {
    const validationPipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it('accepts permitted profile and billing fields', async () => {
      const result = await validationPipe.transform(
        {
          firstName: 'Alex',
          phone: '+94 77 123 4567',
          companyName: 'Salad Labs',
          currency: 'LKR',
        },
        { type: 'body', metatype: UpdateCustomerDto },
      );

      expect(result.firstName).toBe('Alex');
      expect(result.currency).toBe('LKR');
    });

    it('rejects sensitive or disallowed fields (role, password, status, email)', async () => {
      await expect(
        validationPipe.transform(
          { firstName: 'Alex', role: 'ADMIN' },
          { type: 'body', metatype: UpdateCustomerDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        validationPipe.transform(
          { password: 'hacked' },
          { type: 'body', metatype: UpdateCustomerDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        validationPipe.transform(
          { status: 'ACTIVE', isSuspended: false },
          { type: 'body', metatype: UpdateCustomerDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        validationPipe.transform(
          { email: 'hijack@example.com' },
          { type: 'body', metatype: UpdateCustomerDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects pagination limit above hard cap of 100', async () => {
      await expect(
        validationPipe.transform(
          { page: '1', limit: '500' },
          { type: 'query', metatype: ListCustomersQueryDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── 3. RBAC ENFORCEMENT (NON-ADMIN / CUSTOMER DENIED) ─────
  describe('RBAC Enforcement', () => {
    it('denies CUSTOMER role access to AdminCustomersController', () => {
      const guard = new RolesGuard(new Reflector());
      const fakeContext = {
        getType: () => 'http',
        getHandler: () => AdminCustomersController.prototype.listCustomers,
        getClass: () => AdminCustomersController,
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              ...mockAdminActor,
              role: Role.CUSTOMER,
              portalScope: PortalScope.CUSTOMER_PORTAL,
            },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(fakeContext)).toThrow(ForbiddenException);
    });
  });

  // ─── 4. SERVICE ISOLATION & PASSWORD RESET SAFETY ───────────
  describe('AdminCustomersService Business Rules', () => {
    let service: AdminCustomersService;
    let prismaMock: any;
    let revocationMock: any;
    let authCacheMock: any;
    let authServiceMock: any;

    const customerId = '22222222-2222-2222-2222-222222222222';

    beforeEach(() => {
      prismaMock = {
        user: {
          findFirst: vi.fn().mockResolvedValue({
            id: customerId,
            email: 'alex@example.com',
            firstName: 'Alex',
            lastName: 'Johnson',
            status: AccountStatus.ACTIVE,
            isSuspended: false,
          }),
        },
        hostingService: {
          update: vi.fn(),
          updateMany: vi.fn(),
        },
        auditLog: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      };

      revocationMock = {
        revokeUserAccess: vi.fn().mockResolvedValue({
          success: true,
          userId: customerId,
          revokedSessionsCount: 2,
          disconnectedSockets: 0,
          status: AccountStatus.SUSPENDED,
          tokenVersion: 2,
        }),
      };

      authCacheMock = {
        invalidateUser: vi.fn(),
      };

      authServiceMock = {
        sendPasswordResetOtp: vi.fn().mockResolvedValue({
          message: 'A 6-digit reset code has been sent to this email.',
          cooldownSeconds: 60,
        }),
      };

      service = new AdminCustomersService(
        prismaMock,
        revocationMock,
        authCacheMock,
        authServiceMock,
      );
    });

    it('suspends customer login without ever touching hosting services', async () => {
      const result = await service.suspendCustomer(
        customerId,
        { reason: 'Suspected account compromise' },
        mockAdminActor,
      );

      expect(revocationMock.revokeUserAccess).toHaveBeenCalledWith(
        customerId,
        mockAdminActor.userId,
        'Suspected account compromise',
        expect.objectContaining({
          suspendAccount: true,
          auditAction: 'CUSTOMER_LOGIN_SUSPENDED',
        }),
      );
      expect(prismaMock.hostingService.update).not.toHaveBeenCalled();
      expect(prismaMock.hostingService.updateMany).not.toHaveBeenCalled();
      expect(result.hostingServicesAffected).toBe(0);
      expect(result.status).toBe(AccountStatus.SUSPENDED);
    });

    it('triggers password reset via AuthService without returning any token or OTP', async () => {
      const result = await service.initiatePasswordReset(
        customerId,
        mockAdminActor,
      );

      expect(authServiceMock.sendPasswordResetOtp).toHaveBeenCalledWith({
        email: 'alex@example.com',
      });
      expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'CUSTOMER_PASSWORD_RESET_INITIATED',
            entityId: customerId,
          }),
        }),
      );
      expect(result.sent).toBe(true);
      expect(result).not.toHaveProperty('otp');
      expect(result).not.toHaveProperty('token');
      expect(result).not.toHaveProperty('resetLink');
    });

    it('returns moduleAvailable: false with empty items for subscriptions gap', async () => {
      const result = await service.getCustomerSubscriptions(customerId, {
        page: 1,
        limit: 20,
      });

      expect(result.moduleAvailable).toBe(false);
      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });
  });
});