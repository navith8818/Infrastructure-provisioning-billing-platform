import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminLoginDto } from './dto/admin-login.dto.js';
import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const STAFF_ROLES: Role[] = [
  Role.ADMIN,
  Role.OPERATIONAL_STAFF,
  Role.SUPPORT_AGENT,
  Role.BILLING_STAFF,
];

@Injectable()
export class AdminAuthService {

    constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  // 1. ADMIN LOGIN: Server-side rejection of non-staff accounts
  async login(dto: AdminLoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
        
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid staff credentials');
    }
    if (user.isSuspended) {
      throw new ForbiddenException('Your staff account has been suspended.');
    }
    const passwordMatches = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid staff credentials');
    }
    // SERVER-SIDE ROLE GUARD: Fail-secure check BEFORE generating tokens
    if (!STAFF_ROLES.includes(user.role)) {
      throw new ForbiddenException(
        'Access denied: This portal is restricted to authorized staff members only.'
      );
    }
    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refreshToken);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  } 

   // 2. ADMIN REFRESH: Rotates admin session via cookie
  async refreshTokensFromCookie(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user || !user.refreshToken) {
        throw new ForbiddenException('Admin session revoked');
      }

      // Re-verify that user has not been downgraded to CUSTOMER
      if (!STAFF_ROLES.includes(user.role)) {
        throw new ForbiddenException('Staff privileges revoked');
      }

      const tokenMatches = await bcrypt.compare(refreshToken, user.refreshToken);
      if (!tokenMatches) {
        throw new ForbiddenException('Invalid admin session token');
      }

      const tokens = await this.generateTokens(user.id, user.email, user.role);
      await this.updateRefreshToken(user.id, tokens.refreshToken);
      return tokens;

    } catch {
      throw new ForbiddenException('Invalid or expired admin refresh token');
    }
  }


  // 3. ADMIN LOGOUT: Invalidate database session
  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });
  }

   // 4. ADMIN ME: Current staff identity
  async getStaffProfile(userId: string) {

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user || !STAFF_ROLES.includes(user.role)) {
      throw new ForbiddenException('Staff member profile not found');
    }
    return user;
  }

  private async generateTokens(userId: string, email: string, role: string) {

    const payload = { sub: userId, email, role, realm: 'ADMIN' };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m') as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d') as any,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async updateRefreshToken(userId: string, refreshToken: string) {

    const hashed = await bcrypt.hash(refreshToken, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: hashed },
    });
  }

  async logoutByRefreshToken(refreshToken: string) {
    try {
        const payload = await this.jwtService.verifyAsync(refreshToken, {
            secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        });
        
        if (payload?.sub) {
            await this.logout(payload.sub);
        }
    } catch {
        // If the token is already expired or corrupted, continue quietly
    }
  }


}