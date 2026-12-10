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
import { InternalServerErrorException } from '@nestjs/common'; // merge into existing @nestjs/common import
import { OAuth2Client } from 'google-auth-library';
import { GoogleAuthDto } from './dto/google-auth.dto.js';

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const PROOF_TOKEN_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_OTP_ATTEMPTS = 5;
const MX_LOOKUP_TIMEOUT_MS = 5000;

@Injectable()
export class AuthService {

    private readonly googleClient: OAuth2Client;
    private readonly googleClientId: string;

    constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private mailService: MailService,
  ) {
    this.googleClientId = this.configService.get<string>('GOOGLE_CLIENT_ID') || '';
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
      throw new ConflictException('Email is already registered. Please sign in instead.');
    }

    // 3. Enforce 60-second resend cooldown
    const existingVerification = await this.prisma.emailVerification.findUnique({
      where: { email },
    });

    if (existingVerification) {
      const elapsedMs = Date.now() - existingVerification.lastSentAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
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
    const proofTokenHash = this.sha256(`${email}:proof:${verificationProofToken}`);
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

    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refreshToken);

    return tokens;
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
          setTimeout(() => reject(new Error('DNS_TIMEOUT')), MX_LOOKUP_TIMEOUT_MS),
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

  // LOGIN 
    // LOGIN
  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.isSuspended) {
      throw new ForbiddenException(
        'Your account has been suspended. Please contact support.',
      );
    }

    if (!user.password) {
      throw new UnauthorizedException(
        'This account uses Google Sign-In. Please continue with Google or set a password via Forgot Password.',
      );
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password);

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  // ─── REFRESH TOKENS ────────────────────────────────────
  async refreshTokens(userId: string, refreshToken: string) {
    
    // 1. Find the user
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.refreshToken || user.isSuspended) {
      throw new ForbiddenException('Access denied');
    }

    // 2. Reject if user doesn't exist or has no stored refresh token (logged out)
    if (!user || !user.refreshToken) {
      throw new ForbiddenException('Access denied');
    }

    // 3. Compare the provided refresh token with the stored hash
    const tokenMatches = await bcrypt.compare(refreshToken, user.refreshToken);

    if (!tokenMatches) {
      throw new ForbiddenException('Access denied');
    }

    // 4. Rotate: generate new token pair and update stored hash
    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  // Verify token from cookie, rotate tokens, and update database
  async refreshTokensFromCookie(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {

        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),

      });

      return await this.refreshTokens(payload.sub, refreshToken);

    } catch {
      
      throw new ForbiddenException('Invalid or expired refresh token');

    }
  }

  async logoutByRefreshToken(refreshToken: string) {
    try {

      const payload = await this.jwtService.verifyAsync(refreshToken, {

        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),

      });

      await this.logout(payload.sub);

    } catch {
      // Token might already be invalid, proceed quietly
    }
  }

  // Verify access token and return user profile
  async getMeFromToken(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
      });
      return this.getMe(payload.sub);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  // ─── LOGOUT ────────────────────────────────────────────
  async logout(userId: string) {
    // Set refreshToken to null — this invalidates all refresh tokens for this user
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });
  }

  // ─── GET CURRENT USER PROFILE ──────────────────────────
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        createdAt: true,
        // Never return password or refreshToken!
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  // ─── HELPER: Generate Access + Refresh Tokens ──────────
  private async generateTokens(userId: string, email: string, role: string) {
    const payload = { sub: userId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      // Access token: short-lived (15 minutes)
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m') as any,
      }),
      // Refresh token: long-lived (7 days)
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d') as any,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  // ─── HELPER: Hash and store refresh token in DB ────────
  private async updateRefreshToken(userId: string, refreshToken: string) {
    // Hash the refresh token before storing (so even DB leaks don't expose it)
    const hashedToken = await bcrypt.hash(refreshToken, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: hashedToken },
    });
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

    let payload: {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      given_name?: string;
      family_name?: string;
    } | undefined;

    if (dto.idToken) {
      try {
        const ticket = await this.googleClient.verifyIdToken({
          idToken: dto.idToken,
          audience: this.googleClientId,
        });
        payload = ticket.getPayload();
      } catch {
        throw new UnauthorizedException('Invalid or expired Google credential.');
      }
    } else if (dto.accessToken) {
      try {
        // 1. Verify token audience matches our GOOGLE_CLIENT_ID (prevents confused-deputy replay)
        const tokenInfoRes = await fetch('https://oauth2.googleapis.com/tokeninfo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ access_token: dto.accessToken }),
          signal: AbortSignal.timeout(5000),
        });

        if (!tokenInfoRes.ok) {
          throw new UnauthorizedException('Invalid or expired Google credential.');
        }

        const tokenInfo = (await tokenInfoRes.json()) as { aud?: string };
        if (tokenInfo.aud !== this.googleClientId) {
          throw new UnauthorizedException('Google token audience mismatch.');
        }

        // 2. Fetch verified user profile
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${dto.accessToken}` },
          signal: AbortSignal.timeout(5000),
        });

        if (!userInfoRes.ok) {
          throw new UnauthorizedException('Invalid or expired Google credential.');
        }

        payload = (await userInfoRes.json()) as typeof payload;
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        throw new UnauthorizedException('Invalid or expired Google credential.');
      }
    }

    if (!payload || !payload.sub || !payload.email) {
      throw new UnauthorizedException('Unable to read verified Google account details.');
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
        if (existing.isSuspended) {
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

    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refreshToken);

    return tokens;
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
        const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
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
    const proofTokenHash = this.sha256(`${email}:pwd-reset-proof:${resetProofToken}`);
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

    await this.prisma.$transaction(async (tx) => {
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

      // Atomically consume the reset record (blocks concurrent replay attacks)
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

      // Update password AND revoke any active refresh token/session
      await tx.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          refreshToken: null,
        },
      });
    });

    return {
      message: 'Your password has been reset successfully. Please sign in with your new password.',
    };
  }
}