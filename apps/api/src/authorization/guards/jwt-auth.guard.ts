// apps/api/src/authorization/guards/jwt-auth.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthStateCacheService } from '../auth-state-cache.service.js';
import { PermissionsService } from '../permissions.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import type {
  AuthContext,
  JwtAccessPayload,
} from '../auth-context.interface.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly authCache: AuthStateCacheService,
    private readonly permissionsService: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers?.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authorization token required');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Authorization token required');
    }

    const authContext = await this.verifyAccessToken(token);
    request.user = authContext;
    return true;
  }

  /**
   * Shared verification pipeline used by both HTTP JwtAuthGuard and WebSocket WsJwtAuthGuard.
   */
  async verifyAccessToken(token: string): Promise<AuthContext> {
    let payload: JwtAccessPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtAccessPayload>(token, {
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    if (!payload?.sub || !payload.sessionId || typeof payload.tokenVersion !== 'number') {
      throw new UnauthorizedException('Malformed access token');
    }

    // 1. Load live user auth state & permissions (from 10s cache or DB)
    let userState = this.authCache.getUser(payload.sub);
    if (!userState) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
          isSuspended: true,
          tokenVersion: true,
          authInvalidatedAt: true,
          staffProfile: { select: { id: true, department: true, isActive: true } },
        },
      });

      if (!dbUser) {
        throw new UnauthorizedException('Account not found');
      }

      const permissions = await this.permissionsService.resolveUserPermissions(
        dbUser.id,
        dbUser.role,
      );

      const resolved = {
        id: dbUser.id,
        email: dbUser.email,
        firstName: dbUser.firstName,
        lastName: dbUser.lastName,
        role: dbUser.role,
        status: dbUser.status,
        isSuspended: dbUser.isSuspended,
        tokenVersion: dbUser.tokenVersion,
        authInvalidatedAt: dbUser.authInvalidatedAt,
        staffProfileId: dbUser.staffProfile?.id ?? null,
        department: dbUser.staffProfile?.department ?? null,
        permissions,
      };
      this.authCache.setUser(resolved);
      userState = { ...resolved, expiresAt: Date.now() + 10_000 };
    }

    // 2. Reject suspended or deactivated accounts cleanly with 403 Forbidden
    if (userState.status !== AccountStatus.ACTIVE || userState.isSuspended) {
      throw new ForbiddenException(
        'Your account is suspended or deactivated. Please contact support.',
      );
    }

    // 3. Fast check against known revoked sessions
    if (this.authCache.isSessionKnownRevoked(payload.sessionId)) {
      throw new UnauthorizedException('Session has been revoked');
    }

    // 4. Verify live session row is still active in DB
    const session = await this.prisma.userSession.findUnique({
      where: { id: payload.sessionId },
      select: { id: true, userId: true, revokedAt: true, expiresAt: true, portalScope: true },
    });

    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt !== null ||
      session.expiresAt < new Date()
    ) {
      this.authCache.markSessionRevoked(payload.sessionId);
      throw new UnauthorizedException('Session expired or revoked');
    }

    // 5. Enforce immediate tokenVersion & authInvalidatedAt checks
    if (userState.tokenVersion !== payload.tokenVersion) {
      throw new UnauthorizedException('Session invalidated — please sign in again');
    }

    if (
      userState.authInvalidatedAt &&
      payload.iat &&
      payload.iat * 1000 < userState.authInvalidatedAt.getTime()
    ) {
      throw new UnauthorizedException('Session invalidated — please sign in again');
    }

    const portalScope = payload.portalScope ?? session.portalScope ?? PortalScope.CUSTOMER_PORTAL;

    return {
      userId: userState.id,
      sub: userState.id,
      id: userState.id,
      email: userState.email,
      firstName: userState.firstName,
      lastName: userState.lastName,
      role: userState.role,
      status: userState.status,
      tokenVersion: userState.tokenVersion,
      sessionId: session.id,
      portalScope,
      permissions: userState.permissions,
      customerId: userState.role === Role.CUSTOMER ? userState.id : null,
      staffProfileId: userState.staffProfileId,
      department: userState.department,
    };
  }
}