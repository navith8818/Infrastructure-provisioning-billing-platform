// apps/api/src/authorization/authorization.security.spec.ts
import { describe, it, expect, vi } from 'vitest';
import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { AuthorizationPolicyService } from './policy.service.js';
import { AuthStateCacheService } from './auth-state-cache.service.js';
import type { AuthContext } from './auth-context.interface.js';

describe('Unified Auth, RBAC, Policy & Immediate Revocation', () => {
  const jwt = new JwtService();
  const secret = 'unit_test_jwt_access_secret_32_chars_long';
  const config = {
    get: (k: string) => (k === 'JWT_ACCESS_SECRET' ? secret : undefined),
  } as ConfigService;

  it('immediately rejects an unexpired JWT when tokenVersion is bumped (revocation)', async () => {
    const token = await jwt.signAsync(
      {
        sub: 'u1',
        role: Role.OPERATIONAL_STAFF,
        tokenVersion: 1,
        sessionId: 's1',
        portalScope: PortalScope.ADMIN_PORTAL,
      },
      { secret, expiresIn: '15m' },
    );

    let dbTokenVersion = 1;
    const prismaMock: any = {
      userSession: {
        findUnique: vi.fn().mockResolvedValue({
          id: 's1',
          userId: 'u1',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          portalScope: PortalScope.ADMIN_PORTAL,
        }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(async () => ({
          id: 'u1',
          email: 'staff@serversalad.com',
          firstName: 'Sam',
          lastName: 'Ops',
          role: Role.OPERATIONAL_STAFF,
          status: AccountStatus.ACTIVE,
          isSuspended: false,
          tokenVersion: dbTokenVersion,
          authInvalidatedAt: null,
          staffProfile: { id: 'sp1', department: 'Ops', isActive: true },
        })),
      },
    };
    const permsMock: any = {
      resolveUserPermissions: vi.fn().mockResolvedValue(['dashboard.read']),
    };
    const cache = new AuthStateCacheService();
    const guard = new JwtAuthGuard(
      new Reflector(),
      jwt,
      config,
      prismaMock,
      cache,
      permsMock,
    );

    // 1. Valid before revocation
    const ctx = await guard.verifyAccessToken(token);
    expect(ctx.userId).toBe('u1');

    // 2. Simulate immediate revocation (tokenVersion increment + cache eviction)
    dbTokenVersion = 2;
    cache.invalidateUser('u1');

    // 3. Same unexpired access token is IMMEDIATELY rejected with 401
    await expect(guard.verifyAccessToken(token)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('denies SUPPORT_AGENT access to invoices.refund via PermissionsGuard (403)', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(['invoices.refund']),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    const mockExecutionContext: any = {
      getType: () => 'http',
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: {
            userId: 'sup-1',
            role: Role.SUPPORT_AGENT,
            permissions: ['tickets.read', 'tickets.reply'],
          } as Partial<AuthContext>,
        }),
      }),
    };

    expect(() => guard.canActivate(mockExecutionContext)).toThrow(
      ForbiddenException,
    );
  });

  it('prevents Customer A from reading Customer B order (IDOR defense)', async () => {
    const prismaMock: any = {
      order: { findUnique: vi.fn().mockResolvedValue({ userId: 'customer-B' }) },
    };
    const policy = new AuthorizationPolicyService(prismaMock);

    const customerA: AuthContext = {
      userId: 'customer-A',
      sub: 'customer-A',
      id: 'customer-A',
      email: 'a@example.com',
      firstName: 'A',
      lastName: 'User',
      role: Role.CUSTOMER,
      status: AccountStatus.ACTIVE,
      tokenVersion: 1,
      sessionId: 'sess-a',
      portalScope: PortalScope.CUSTOMER_PORTAL,
      permissions: [],
      customerId: 'customer-A',
      staffProfileId: null,
      department: null,
    };

    await expect(
      policy.assertCanAccessById(customerA, 'read', 'Order', 'order-of-b'),
    ).rejects.toThrow(NotFoundException);
  });
});