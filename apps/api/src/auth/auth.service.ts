import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  // REGISTER 
  async register(dto: RegisterDto) {
    
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    
    const hashedPassword = await bcrypt.hash(dto.password, 12);

    //  Create the user 
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashedPassword,
        firstName: dto.firstName,
        lastName: dto.lastName,
      },
    });

    
    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  // LOGIN 
  async login(dto: LoginDto) {
    
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      
      throw new UnauthorizedException('Invalid email or password');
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
}