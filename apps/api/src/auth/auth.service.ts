import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { SendOtpDto } from './dto/send-otp.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { InternalServerErrorException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import { GoogleAuthDto } from './dto/google-auth.dto.js';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import { PermissionsService } from '../authorization/permissions.service.js';
import { AccessRevocationService } from '../authorization/access-revocation.service.js';
import {
  STAFF_ROLES,
  type JwtAccessPayload,
  type JwtRefreshPayload,
} from '../authorization/auth-context.interface.js';

// Precomputed dummy bcrypt hash for constant-time anti-enumeration when user does not exist
const DUMMY_PASSWORD_HASH =
  '$2a$12$C6UzMDM.H6dfI/f/IKxGhu5u6c2o9h9tN0F8xL9m5r8mQ0R6K8z7S';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const PROOF_TOKEN_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_OTP_ATTEMPTS = 5;
const MX_LOOKUP_TIMEOUT_MS = 5000;

export interface RequestClientMeta {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  private readonly googleClient: OAuth2Client;
  private readonly googleClientId: string;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private mailService: MailService,
    private permissionsService: PermissionsService,
    private accessRevocationService: AccessRevocationService,
  ) {
    this.googleClientId =
      this.configService.get<string>('GOOGLE_CLIENT_ID') || '';
    this.googleClient = new OAuth2Client(this.googleClientId);
  }

  // ─── STEP 1: SEND REGISTRATION OTP ─────────────────────
  async sendRegistrationOtp(dto: SendOtpDto) {
    const email = dto.email.trim().toLowerCase();

    // 1. Verify email domain has valid MX records (bounded timeout)
    await this.assertDomainHasMxRecords(email);

    // 2. Reject if email is already registered
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(
        'Email is already registered. Please sign in instead.',
      );
    }

    // 3. Enforce 60-second resend cooldown
    const existingVerification = await this.prisma.emailVerification.findUnique(
      {
        where: { email },
      },
    );

    if (existingVerification) {
      const elapsedMs = Date.now() - existingVerification.lastSentAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil(
          (RESEND_COOLDOWN_MS - elapsedMs) / 1000,
        );
        throw new HttpException(
          `Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // 4. Generate CSPRNG 6-digit OTP and hash it (bound to email)
    const otpCode = crypto.randomInt(100000, 1000000).toString();
    const otpHash = this.sha256(`${email}:otp:${otpCode}`);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

    // 5. Upsert verification record (invalidates any previous OTP or proof token)
    await this.prisma.emailVerification.upsert({
      where: { email },
      create: {
        email,
        otpHash,
        proofTokenHash: null,
        attempts: 0,
        lastSentAt: now,
        expiresAt,
        proofExpiresAt: null,
      },
      update: {
        otpHash,
        proofTokenHash: null,
        attempts: 0,
        lastSentAt: now,
        expiresAt,
        proofExpiresAt: null,
      },
    });

    // 6. Send OTP via Resend
    await this.mailService.sendRegistrationOtp(email, otpCode);

    return {
      message: 'Verification code sent to your email address.',
      cooldownSeconds: 60,
    };
  }

  // ─── STEP 2: VERIFY REGISTRATION OTP ───────────────────
  async verifyRegistrationOtp(dto: VerifyOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const otp = dto.otp.trim();

    const record = await this.prisma.emailVerification.findUnique({
      where: { email },
    });

    if (!record || !record.otpHash) {
      throw new BadRequestException(
        'No active verification code found. Please request a new code.',
      );
    }

    if (record.expiresAt < new Date()) {
      throw new BadRequestException(
        'Verification code has expired. Please request a new code.',
      );
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new HttpException(
        'Too many failed attempts. Please request a new verification code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const candidateHash = this.sha256(`${email}:otp:${otp}`);
    const isMatch = this.safeHashEqual(candidateHash, record.otpHash);

    if (!isMatch) {
      const updated = await this.prisma.emailVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });

      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - updated.attempts);
      if (remaining === 0) {
        throw new HttpException(
          'Too many failed attempts. Please request a new verification code.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new BadRequestException(
        `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      );
    }

    // Generate single-use 256-bit proof token (valid for 15 minutes)
    const verificationProofToken = crypto.randomBytes(32).toString('hex');
    const proofTokenHash = this.sha256(
      `${email}:proof:${verificationProofToken}`,
    );
    const proofExpiresAt = new Date(Date.now() + PROOF_TOKEN_EXPIRY_MS);

    // Clear otpHash so the same OTP cannot be replayed
    await this.prisma.emailVerification.update({
      where: { id: record.id },
      data: {
        otpHash: null,
        proofTokenHash,
        proofExpiresAt,
      },
    });

    return {
      verified: true,
      verificationProofToken,
    };
  }

  // ─── STEP 3: COMPLETE REGISTRATION ─────────────────────
  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const expectedProofHash = this.sha256(
      `${email}:proof:${dto.verificationProofToken}`,
    );

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    // Atomic transaction: verify & consume proof token + create verified user
    const user = await this.prisma.$transaction(async (tx) => {
      const verification = await tx.emailVerification.findUnique({
        where: { email },
      });

      if (
        !verification ||
        !verification.proofTokenHash ||
        !verification.proofExpiresAt ||
        verification.proofExpiresAt < new Date() ||
        !this.safeHashEqual(expectedProofHash, verification.proofTokenHash)
      ) {
        throw new UnauthorizedException(
          'Email verification is invalid or expired. Please verify your email again.',
        );
      }

      // Atomically consume the proof record (blocks concurrent replay attacks)
      const deleted = await tx.emailVerification.deleteMany({
        where: {
          id: verification.id,
          proofTokenHash: verification.proofTokenHash,
        },
      });

      if (deleted.count !== 1) {
        throw new UnauthorizedException(
          'Email verification has already been used. Please verify your email again.',
        );
      }

      const existingUser = await tx.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (existingUser) {
        throw new ConflictException('Email already registered');
      }

      return tx.user.create({
        data: {
          email,
          password: hashedPassword,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          emailVerifiedAt: new Date(),
        },
      });
    });

    return this.issueSessionTokens(user, PortalScope.CUSTOMER_PORTAL);
  }

  // ─── PRIVATE SECURITY HELPERS ──────────────────────────
  private sha256(input: string): string {
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  private safeHashEqual(hashA: string, hashB: string): boolean {
    const bufA = Buffer.from(hashA, 'hex');
    const bufB = Buffer.from(hashB, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  private async assertDomainHasMxRecords(email: string): Promise<void> {
    const domain = email.split('@')[1];
    if (!domain) {
      throw new BadRequestException('Please provide a valid email address.');
    }

    try {
      const records = await Promise.race([
        dns.resolveMx(domain),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('DNS_TIMEOUT')),
            MX_LOOKUP_TIMEOUT_MS,
          ),
        ),
      ]);

      if (!records || records.length === 0) {
        throw new BadRequestException(
          'This email domain cannot receive emails. Please use a valid email address.',
        );
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(
        'Could not verify email domain mail servers. Please check for typos and try again.',
      );
    }
  }

  // ─── SHARED SESSION ISSUANCE (USED BY CUSTOMER LOGIN, REGISTER, GOOGLE, STAFF LOGIN) ──
  private async issueSessionTokens(
    user: { id: string; role: Role; tokenVersion: number },
    portalScope: PortalScope,
    meta?: { ipAddress?: string; userAgent?: string },
    existingTokenFamily?: string,
  ) {
    const sessionId = crypto.randomUUID();
    const tokenFamily = existingTokenFamily ?? crypto.randomUUID();
    const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);
    const accessPayload: JwtAccessPayload = {
      sub: user.id,
      role: user.role,
      tokenVersion: user.tokenVersion,
      sessionId,
      portalScope,
    };
    const refreshPayload: JwtRefreshPayload = {
      sub: user.id,
      sessionId,
      tokenFamily,
      portalScope,
    };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ||
          '15m') as any,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ||
          '7d') as any,
      }),
    ]);
    const tokenHash = this.sha256(refreshToken);
    await this.prisma.$transaction([
      this.prisma.userSession.create({
        data: {
          id: sessionId,
          userId: user.id,
          tokenHash,
          tokenFamily,
          portalScope,
          ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
          userAgent: meta?.userAgent?.slice(0, 255) ?? null,
          expiresAt,
        },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);
    return { accessToken, refreshToken, sessionId };
  }

  // ─── CUSTOMER LOGIN ────────────────────────────────────
  async login(
    dto: LoginDto,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Constant-time bcrypt check even when user does not exist (anti-enumeration)
    const passwordHash = user?.password ?? DUMMY_PASSWORD_HASH;
    const matches = await bcrypt.compare(dto.password, passwordHash);
    if (!user || !user.password || !matches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status !== AccountStatus.ACTIVE || user.isSuspended) {
      throw new ForbiddenException(
        'Your account is suspended or deactivated. Please contact support.',
      );
    }
    return this.issueSessionTokens(user, PortalScope.CUSTOMER_PORTAL, meta);
  }

  // ─── STAFF LOGIN (POST /auth/staff/login) ──────────────
  async staffLogin(
    dto: LoginDto,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { staffProfile: true },
    });
    // Constant-time verification (prevents timing-based email enumeration)
    const passwordHash = user?.password ?? DUMMY_PASSWORD_HASH;
    const passwordMatches = await bcrypt.compare(dto.password, passwordHash);
    if (!user || !user.password || !passwordMatches) {
      if (user) {
        await this.prisma.auditLog.create({
          data: {
            actorId: user.id,
            actorEmail: user.email,
            actorRole: user.role,
            action: 'STAFF_LOGIN_FAILED',
            entityType: 'User',
            entityId: user.id,
            metadata: {
              reason: 'INVALID_CREDENTIALS',
              ipAddress: meta?.ipAddress ?? null,
            },
          },
        });
      }
      throw new UnauthorizedException('Invalid staff credentials');
    }
    // Strict Staff Role Gate — reject CUSTOMER accounts
    if (!STAFF_ROLES.includes(user.role)) {
      await this.prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'STAFF_LOGIN_FAILED',
          entityType: 'User',
          entityId: user.id,
          metadata: {
            reason: 'NON_STAFF_ROLE',
            ipAddress: meta?.ipAddress ?? null,
          },
        },
      });
      throw new ForbiddenException(
        'Access denied: Staff authorization required.',
      );
    }
    // Enforce account & staff profile active status
    if (
      user.status !== AccountStatus.ACTIVE ||
      user.isSuspended ||
      (user.staffProfile && !user.staffProfile.isActive)
    ) {
      await this.prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'STAFF_LOGIN_FAILED',
          entityType: 'User',
          entityId: user.id,
          metadata: { reason: 'ACCOUNT_INACTIVE', status: user.status },
        },
      });
      throw new ForbiddenException(
        'Your staff account has been suspended or deactivated. Contact an administrator.',
      );
    }
    const [tokens, permissions] = await Promise.all([
      this.issueSessionTokens(user, PortalScope.ADMIN_PORTAL, meta),
      this.permissionsService.resolveUserPermissions(user.id, user.role),
    ]);
    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'STAFF_LOGIN_SUCCESS',
        entityType: 'UserSession',
        entityId: tokens.sessionId,
        metadata: {
          portalScope: PortalScope.ADMIN_PORTAL,
          ipAddress: meta?.ipAddress ?? null,
        },
      },
    });
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        status: user.status,
        department: user.staffProfile?.department ?? null,
        permissions,
        portalScope: PortalScope.ADMIN_PORTAL,
      },
    };
  }

  // ─── SHARED REFRESH TOKEN ROTATION + REUSE DETECTION ───
  async refreshTokensFromCookie(
    refreshToken: string,
    expectedScope?: PortalScope,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    let payload: JwtRefreshPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtRefreshPayload>(
        refreshToken,
        {
          secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    const tokenHash = this.sha256(refreshToken);
    const session = await this.prisma.userSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (
      !session ||
      session.userId !== payload.sub ||
      session.id !== payload.sessionId ||
      session.tokenFamily !== payload.tokenFamily
    ) {
      throw new UnauthorizedException('Refresh session not found');
    }
    if (
      session.user.status !== AccountStatus.ACTIVE ||
      session.user.isSuspended
    ) {
      throw new ForbiddenException('Account is suspended or deactivated');
    }
    // REUSE DETECTION: A previously rotated/revoked refresh token was replayed!
    if (session.revokedAt !== null) {
      await this.prisma.userSession.updateMany({
        where: { tokenFamily: session.tokenFamily, revokedAt: null },
        data: {
          revokedAt: new Date(),
          revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED',
        },
      });
      await this.accessRevocationService.revokeUserAccess(
        session.userId,
        session.userId,
        'Refresh token reuse detected — all sessions revoked',
        { auditAction: 'REFRESH_TOKEN_REUSE_DETECTED' },
      );
      throw new UnauthorizedException(
        'Security alert: Session token reuse detected. Please sign in again.',
      );
    }
    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh session expired');
    }
    if (expectedScope && session.portalScope !== expectedScope) {
      throw new ForbiddenException('Refresh token scope mismatch');
    }
    const user = session.user;
    if (
      session.portalScope === PortalScope.ADMIN_PORTAL &&
      !STAFF_ROLES.includes(user.role)
    ) {
      throw new ForbiddenException('Staff privileges revoked');
    }
    // Rotate: mark old session rotated & issue new session in the SAME tokenFamily
    await this.prisma.userSession.update({
      where: { id: session.id },
      data: {
        revokedAt: new Date(),
        revokedReason: 'TOKEN_ROTATED',
        lastUsedAt: new Date(),
      },
    });
    return this.issueSessionTokens(
      user,
      session.portalScope,
      meta,
      session.tokenFamily,
    );
  }

  // ─── SHARED LOGOUT (REVOKES CURRENT SESSION IMMEDIATELY) ─
  async logoutByRefreshToken(refreshToken: string) {
    try {
      const tokenHash = this.sha256(refreshToken);
      const session = await this.prisma.userSession.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true },
      });
      if (session) {
        await this.accessRevocationService.revokeSingleSession(
          session.userId,
          session.id,
          session.userId,
          'USER_LOGOUT',
        );
      }
    } catch {
      // Proceed silently if token is already expired/invalid
    }
  }

  // ─── SHARED /auth/me PROFILE WITH RESOLVED PERMISSIONS ─
  async getMeFromAuthContext(userId: string, portalScope: PortalScope) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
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
          select: {
            id: true,
            department: true,
            jobTitle: true,
            isActive: true,
          },
        },
      },
    });
    if (!user) throw new UnauthorizedException('User not found');
    const permissions = await this.permissionsService.resolveUserPermissions(
      user.id,
      user.role,
    );
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      department: user.staffProfile?.department ?? null,
      jobTitle: user.staffProfile?.jobTitle ?? null,
      permissions,
      portalScope,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }

  // ─── GOOGLE SIGN-IN / ACCOUNT LINKING ──────────────────
  async googleLogin(dto: GoogleAuthDto) {
    if (!this.googleClientId) {
      throw new InternalServerErrorException(
        'Google Sign-In is not configured on the server.',
      );
    }

    if (!dto.idToken && !dto.accessToken) {
      throw new BadRequestException('Google credential is required.');
    }

    let payload:
      | {
          sub?: string;
          email?: string;
          email_verified?: boolean;
          name?: string;
          given_name?: string;
          family_name?: string;
        }
      | undefined;

    if (dto.idToken) {
      try {
        const ticket = await this.googleClient.verifyIdToken({
          idToken: dto.idToken,
          audience: this.googleClientId,
        });
        payload = ticket.getPayload();
      } catch {
        throw new UnauthorizedException(
          'Invalid or expired Google credential.',
        );
      }
    } else if (dto.accessToken) {
      try {
        // 1. Verify token audience matches our GOOGLE_CLIENT_ID (prevents confused-deputy replay)
        const tokenInfoRes = await fetch(
          'https://oauth2.googleapis.com/tokeninfo',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ access_token: dto.accessToken }),
            signal: AbortSignal.timeout(5000),
          },
        );

        if (!tokenInfoRes.ok) {
          throw new UnauthorizedException(
            'Invalid or expired Google credential.',
          );
        }

        const tokenInfo = (await tokenInfoRes.json()) as { aud?: string };
        if (tokenInfo.aud !== this.googleClientId) {
          throw new UnauthorizedException('Google token audience mismatch.');
        }

        // 2. Fetch verified user profile
        const userInfoRes = await fetch(
          'https://www.googleapis.com/oauth2/v3/userinfo',
          {
            headers: { Authorization: `Bearer ${dto.accessToken}` },
            signal: AbortSignal.timeout(5000),
          },
        );

        if (!userInfoRes.ok) {
          throw new UnauthorizedException(
            'Invalid or expired Google credential.',
          );
        }

        payload = (await userInfoRes.json()) as typeof payload;
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        throw new UnauthorizedException(
          'Invalid or expired Google credential.',
        );
      }
    }

    if (!payload || !payload.sub || !payload.email) {
      throw new UnauthorizedException(
        'Unable to read verified Google account details.',
      );
    }

    if (payload.email_verified !== true) {
      throw new ForbiddenException(
        'Your Google account email is not verified. Please verify it with Google first.',
      );
    }

    const googleId = payload.sub;
    const email = payload.email.trim().toLowerCase();

    // Derive firstName / lastName safely from Google profile
    const rawName = (payload.name || '').trim();
    const nameParts = rawName ? rawName.split(/\s+/) : [];
    const firstName = (
      payload.given_name ||
      nameParts[0] ||
      email.split('@')[0] ||
      'Customer'
    ).slice(0, 50);
    const lastName = (
      payload.family_name ||
      nameParts.slice(1).join(' ') ||
      ''
    ).slice(0, 50);

    // Atomic lookup, linking, or creation
    const user = await this.prisma.$transaction(async (tx) => {
      // 1. Lookup by immutable googleId first
      let existing = await tx.user.findUnique({
        where: { googleId },
      });

      // 2. Fallback to normalized email
      if (!existing) {
        existing = await tx.user.findUnique({
          where: { email },
        });
      }

      if (existing) {
        if (
          existing.status !== AccountStatus.ACTIVE ||
          existing.isSuspended
        ) {
          throw new ForbiddenException(
            'Your account has been suspended. Please contact support.',
          );
        }

        // Prevent hijacking if email is already linked to a different Google sub
        if (existing.googleId && existing.googleId !== googleId) {
          throw new ForbiddenException(
            'This email is already linked to a different Google account.',
          );
        }

        // Attach googleId and backfill emailVerifiedAt if needed
        if (!existing.googleId || !existing.emailVerifiedAt) {
          return tx.user.update({
            where: { id: existing.id },
            data: {
              googleId,
              emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
            },
          });
        }

        return existing;
      }

      // 3. Create new verified CUSTOMER account (skips OTP step)
      return tx.user.create({
        data: {
          email,
          password: null,
          googleId,
          firstName,
          lastName,
          role: 'CUSTOMER',
          emailVerifiedAt: new Date(),
        },
      });
    });

    return this.issueSessionTokens(user, PortalScope.CUSTOMER_PORTAL);
  }

  // ─── FORGOT PASSWORD STEP 1: SEND RESET OTP ────────────
  async sendPasswordResetOtp(dto: SendOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const now = new Date();

    // 1. Enforce 60-second resend cooldown uniformly (prevents timing/cooldown enumeration)
    const existingReset = await this.prisma.passwordReset.findUnique({
      where: { email },
    });

    if (existingReset) {
      const elapsedMs = now.getTime() - existingReset.lastSentAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil(
          (RESEND_COOLDOWN_MS - elapsedMs) / 1000,
        );
        throw new HttpException(
          `Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // 2. Look up user; NEVER reveal whether the email exists
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (!user) {
      // Record cooldown marker only (no OTP issued) so non-existent emails behave identically
      await this.prisma.passwordReset.upsert({
        where: { email },
        create: {
          email,
          otpHash: null,
          proofTokenHash: null,
          attempts: 0,
          lastSentAt: now,
          expiresAt: now,
          proofExpiresAt: null,
        },
        update: {
          otpHash: null,
          proofTokenHash: null,
          attempts: 0,
          lastSentAt: now,
          expiresAt: now,
          proofExpiresAt: null,
        },
      });

      return {
        message: 'A 6-digit reset code has been sent to this email.',
        cooldownSeconds: 60,
      };
    }

    // 3. Generate CSPRNG 6-digit OTP and store domain-separated SHA-256 hash
    const otpCode = crypto.randomInt(100000, 1000000).toString();
    const otpHash = this.sha256(`${email}:pwd-reset-otp:${otpCode}`);
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

    await this.prisma.passwordReset.upsert({
      where: { email },
      create: {
        email,
        otpHash,
        proofTokenHash: null,
        attempts: 0,
        lastSentAt: now,
        expiresAt,
        proofExpiresAt: null,
      },
      update: {
        otpHash,
        proofTokenHash: null,
        attempts: 0,
        lastSentAt: now,
        expiresAt,
        proofExpiresAt: null,
      },
    });

    // 4. Send OTP via Resend
    await this.mailService.sendPasswordResetOtp(email, otpCode);

    return {
      message: 'A 6-digit reset code has been sent to this email.',
      cooldownSeconds: 60,
    };
  }

  // ─── FORGOT PASSWORD STEP 2: VERIFY RESET OTP ──────────
  async verifyPasswordResetOtp(dto: VerifyOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const otp = dto.otp.trim();

    const record = await this.prisma.passwordReset.findUnique({
      where: { email },
    });

    if (!record || !record.otpHash || record.expiresAt < new Date()) {
      throw new BadRequestException(
        'Invalid or expired reset code. Please request a new code.',
      );
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new HttpException(
        'Too many failed attempts. Please request a new reset code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const candidateHash = this.sha256(`${email}:pwd-reset-otp:${otp}`);
    const isMatch = this.safeHashEqual(candidateHash, record.otpHash);

    if (!isMatch) {
      const updated = await this.prisma.passwordReset.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });

      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - updated.attempts);
      if (remaining === 0) {
        throw new HttpException(
          'Too many failed attempts. Please request a new reset code.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new BadRequestException(
        `Invalid reset code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      );
    }

    // Generate single-use 256-bit reset proof token (valid for 15 minutes)
    const resetProofToken = crypto.randomBytes(32).toString('hex');
    const proofTokenHash = this.sha256(
      `${email}:pwd-reset-proof:${resetProofToken}`,
    );
    const proofExpiresAt = new Date(Date.now() + PROOF_TOKEN_EXPIRY_MS);

    // Clear otpHash so the same OTP cannot be replayed
    await this.prisma.passwordReset.update({
      where: { id: record.id },
      data: {
        otpHash: null,
        proofTokenHash,
        proofExpiresAt,
      },
    });

    return {
      verified: true,
      resetProofToken,
    };
  }

  // ─── FORGOT PASSWORD STEP 3: RESET PASSWORD ────────────
  async resetPassword(dto: ResetPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const expectedProofHash = this.sha256(
      `${email}:pwd-reset-proof:${dto.resetProofToken}`,
    );

    const hashedPassword = await bcrypt.hash(dto.newPassword, 12);

    const resetUserId = await this.prisma.$transaction(async (tx) => {
      const record = await tx.passwordReset.findUnique({
        where: { email },
      });

      if (
        !record ||
        !record.proofTokenHash ||
        !record.proofExpiresAt ||
        record.proofExpiresAt < new Date() ||
        !this.safeHashEqual(expectedProofHash, record.proofTokenHash)
      ) {
        throw new UnauthorizedException(
          'Password reset session is invalid or expired. Please request a new code.',
        );
      }

      const deleted = await tx.passwordReset.deleteMany({
        where: {
          id: record.id,
          proofTokenHash: record.proofTokenHash,
        },
      });

      if (deleted.count !== 1) {
        throw new UnauthorizedException(
          'Password reset token has already been used. Please request a new code.',
        );
      }

      const user = await tx.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (!user) {
        throw new UnauthorizedException(
          'Password reset session is invalid or expired.',
        );
      }

      await tx.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          refreshToken: null,
        },
      });

      return user.id;
    });

    await this.accessRevocationService.revokeUserAccess(
      resetUserId,
      resetUserId,
      'Password reset completed',
      { auditAction: 'PASSWORD_RESET_REVOCATION' },
    );

    return {
      message:
        'Your password has been reset successfully. Please sign in with your new password.',
    };
  }

  // ─── AUTHENTICATED CHANGE PASSWORD (SHARED WORKFLOW) ───
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        password: true,
        status: true,
        isSuspended: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account not found.');
    }

    if (user.status !== AccountStatus.ACTIVE || user.isSuspended) {
      throw new ForbiddenException(
        'Your account is not active. Password changes are not permitted.',
      );
    }

    if (!user.password) {
      throw new BadRequestException(
        'This account does not have a local password configured. Please use the Forgot Password workflow to set one securely via email verification.',
      );
    }

    const isCurrentValid = await bcrypt.compare(
      dto.currentPassword,
      user.password,
    );

    if (!isCurrentValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 12);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        refreshToken: null,
      },
    });

    await this.accessRevocationService.revokeUserAccess(
      user.id,
      user.id,
      'Password changed by user',
      {
        actorEmail: user.email,
        actorRole: user.role,
        auditAction: 'PASSWORD_CHANGED',
      },
    );

    return {
      message:
        'Your password has been changed successfully. Please sign in again with your new password.',
      requiresReLogin: true,
    };
  }
}