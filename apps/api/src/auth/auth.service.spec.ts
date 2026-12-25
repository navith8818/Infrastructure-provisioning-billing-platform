import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { AuthService } from './auth.service.js';

describe('AuthService (security & session lifecycle)', () => {
  const jwt = new JwtService();
  const accessSecret = 'test_access_secret_32_characters_long';
  const refreshSecret = 'test_refresh_secret_32_characters_long';

  let prisma: any;
  let mail: any;
  let permissions: any;
  let revocation: any;
  let service: AuthService;

  beforeEach(() => {
    prisma = {
      user: { findUnique: vi.fn(), update: vi.fn() },
      emailVerification: { findUnique: vi.fn(), update: vi.fn() },
      userSession: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
      auditLog: { create: vi.fn() },
      $transaction: vi.fn((ops: any) => (Array.isArray(ops) ? Promise.all(ops) : ops(prisma))),
    };
    mail = { sendRegistrationOtp: vi.fn() };
    permissions = { resolveUserPermissions: vi.fn().mockResolvedValue([]) };
    revocation = {
      revokeUserAccess: vi.fn().mockResolvedValue(undefined),
      revokeSingleSession: vi.fn().mockResolvedValue(undefined),
    };
    const config = {
      get: (k: string) =>
        k === 'JWT_ACCESS_SECRET'
          ? accessSecret
          : k === 'JWT_REFRESH_SECRET'
            ? refreshSecret
            : undefined,
    } as ConfigService;

    service = new AuthService(prisma, jwt, config, mail, permissions, revocation);
  });

  it('rejects expired OTP and enforces max attempt lockout (429)', async () => {
    prisma.emailVerification.findUnique.mockResolvedValueOnce({
      id: 'v1',
      email: 'user@example.com',
      otpHash: 'deadbeef',
      attempts: 0,
      expiresAt: new Date(Date.now() - 1000),
    });

    await expect(
      service.verifyRegistrationOtp({ email: 'user@example.com', otp: '123456' }),
    ).rejects.toThrow(BadRequestException);

    prisma.emailVerification.findUnique.mockResolvedValueOnce({
      id: 'v1',
      email: 'user@example.com',
      otpHash: 'deadbeef',
      attempts: 5,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.verifyRegistrationOtp({ email: 'user@example.com', otp: '123456' }),
    ).rejects.toThrow(HttpException);
  });

  it('clears otpHash after valid OTP verification to prevent replay', async () => {
    const email = 'new@example.com';
    const otp = '654321';
    const otpHash = crypto.createHash('sha256').update(`${email}:otp:${otp}`).digest('hex');

    prisma.emailVerification.findUnique.mockResolvedValue({
      id: 'v2',
      email,
      otpHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prisma.emailVerification.update.mockResolvedValue({});

    const res = await service.verifyRegistrationOtp({ email: ' NEW@Example.com ', otp });

    expect(res.verified).toBe(true);
    expect(res.verificationProofToken).toHaveLength(64);
    expect(prisma.emailVerification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ otpHash: null }),
      }),
    );
  });

  it('blocks suspended customers from logging in (403)', async () => {
    const passwordHash = await bcrypt.hash('StrongPass1!', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'c1',
      email: 'cust@example.com',
      password: passwordHash,
      role: Role.CUSTOMER,
      status: AccountStatus.SUSPENDED,
      isSuspended: true,
      tokenVersion: 1,
    });

    await expect(
      service.login({ email: 'CUST@example.com', password: 'StrongPass1!' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks CUSTOMER accounts from staffLogin and writes an audit log', async () => {
    const passwordHash = await bcrypt.hash('StrongPass1!', 4);
    prisma.user.findUnique.mockResolvedValue({
      id: 'c1',
      email: 'cust@example.com',
      password: passwordHash,
      role: Role.CUSTOMER,
      status: AccountStatus.ACTIVE,
      isSuspended: false,
      tokenVersion: 1,
      staffProfile: null,
    });

    await expect(
      service.staffLogin({ email: 'cust@example.com', password: 'StrongPass1!' }),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'STAFF_LOGIN_FAILED' }),
      }),
    );
  });

  it('revokes entire token family and user access when a rotated refresh token is replayed', async () => {
    const replayedToken = await jwt.signAsync(
      {
        sub: 'u1',
        sessionId: 'sess-1',
        tokenFamily: 'fam-1',
        portalScope: PortalScope.CUSTOMER_PORTAL,
      },
      { secret: refreshSecret, expiresIn: '7d' },
    );

    prisma.userSession.findUnique.mockResolvedValue({
      id: 'sess-1',
      userId: 'u1',
      tokenFamily: 'fam-1',
      portalScope: PortalScope.CUSTOMER_PORTAL,
      revokedAt: new Date(Date.now() - 5000),
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'u1',
        role: Role.CUSTOMER,
        status: AccountStatus.ACTIVE,
        isSuspended: false,
        tokenVersion: 1,
      },
    });

    await expect(
      service.refreshTokensFromCookie(replayedToken, PortalScope.CUSTOMER_PORTAL),
    ).rejects.toThrow(UnauthorizedException);

    expect(prisma.userSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tokenFamily: 'fam-1', revokedAt: null },
      }),
    );
    expect(revocation.revokeUserAccess).toHaveBeenCalledWith(
      'u1',
      'u1',
      expect.stringMatching(/reuse detected/i),
      { auditAction: 'REFRESH_TOKEN_REUSE_DETECTED' },
    );
  });

  it('rejects refresh token when portal scope mismatches', async () => {
    const token = await jwt.signAsync(
      {
        sub: 'u1',
        sessionId: 'sess-2',
        tokenFamily: 'fam-2',
        portalScope: PortalScope.CUSTOMER_PORTAL,
      },
      { secret: refreshSecret, expiresIn: '7d' },
    );

    prisma.userSession.findUnique.mockResolvedValue({
      id: 'sess-2',
      userId: 'u1',
      tokenFamily: 'fam-2',
      portalScope: PortalScope.CUSTOMER_PORTAL,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'u1',
        role: Role.CUSTOMER,
        status: AccountStatus.ACTIVE,
        isSuspended: false,
        tokenVersion: 1,
      },
    });

    await expect(
      service.refreshTokensFromCookie(token, PortalScope.ADMIN_PORTAL),
    ).rejects.toThrow(ForbiddenException);
  });
});