// apps/api/src/authorization/access-revocation.service.ts
import { Injectable } from '@nestjs/common';
import { AccountStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthStateCacheService } from './auth-state-cache.service.js';
import { WsConnectionRegistry } from './ws-connection.registry.js';

export interface RevokeAccessOptions {
  deactivateAccount?: boolean;
  suspendAccount?: boolean;
  actorEmail?: string | null;
  actorRole?: Role | string | null;
  auditAction?: string;
}

@Injectable()
export class AccessRevocationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authCache: AuthStateCacheService,
    private readonly wsRegistry: WsConnectionRegistry,
  ) {}

  /**
   * Atomically revokes ALL active sessions, increments tokenVersion (invalidating every
   * unexpired JWT immediately), optionally deactivates/suspends the account, disconnects
   * live WebSockets, and writes a structured AuditLog record.
   */
  async revokeUserAccess(
    targetUserId: string,
    actorId: string,
    reason: string,
    options: RevokeAccessOptions = {},
  ) {
    const now = new Date();
    const nextStatus = options.deactivateAccount
      ? AccountStatus.DEACTIVATED
      : options.suspendAccount
        ? AccountStatus.SUSPENDED
        : undefined;

    const result = await this.prisma.$transaction(async (tx) => {
      const activeSessions = await tx.userSession.findMany({
        where: { userId: targetUserId, revokedAt: null },
        select: { id: true },
      });

      await tx.userSession.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: {
          revokedAt: now,
          revokedById: actorId,
          revokedReason: reason,
        },
      });

      const updatedUser = await tx.user.update({
        where: { id: targetUserId },
        data: {
          tokenVersion: { increment: 1 },
          authInvalidatedAt: now,
          refreshToken: null,
          ...(nextStatus
            ? {
                status: nextStatus,
                isSuspended:
                  nextStatus === AccountStatus.SUSPENDED ||
                  nextStatus === AccountStatus.DEACTIVATED,
              }
            : {}),
          ...(options.suspendAccount
            ? {
                suspendedAt: now,
                suspendedReason: reason,
                suspendedById: actorId,
              }
            : {}),
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          tokenVersion: true,
        },
      });
      if (options.deactivateAccount) {
        await tx.staffProfile.updateMany({
          where: { userId: targetUserId },
          data: { isActive: false, deactivatedAt: now },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          actorEmail: options.actorEmail ?? null,
          actorRole: options.actorRole ? String(options.actorRole) : null,
          action:
            options.auditAction ??
            (options.deactivateAccount ? 'STAFF_DEACTIVATED' : 'ACCESS_REVOKED'),
          entityType: 'User',
          entityId: targetUserId,
          metadata: {
            reason,
            revokedSessionsCount: activeSessions.length,
            newStatus: updatedUser.status,
            newTokenVersion: updatedUser.tokenVersion,
          } as Prisma.InputJsonValue,
        },
      });

      return {
        user: updatedUser,
        revokedSessionIds: activeSessions.map((s) => s.id),
      };
    });

    // Synchronous immediate in-memory & WebSocket invalidation
    this.authCache.invalidateUser(targetUserId);
    for (const sid of result.revokedSessionIds) {
      this.authCache.markSessionRevoked(sid);
    }
    const disconnectedSockets = this.wsRegistry.disconnectUser(targetUserId, reason);

    return {
      success: true,
      userId: targetUserId,
      revokedSessionsCount: result.revokedSessionIds.length,
      disconnectedSockets,
      status: result.user.status,
      tokenVersion: result.user.tokenVersion,
    };
  }

  async revokeSingleSession(
    targetUserId: string,
    sessionId: string,
    actorId: string,
    reason: string,
    actorMeta?: { email?: string | null; role?: string | null },
  ) {
    const now = new Date();
    const updated = await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId: targetUserId, revokedAt: null },
      data: {
        revokedAt: now,
        revokedById: actorId,
        revokedReason: reason,
      },
    });

    this.authCache.markSessionRevoked(sessionId);

    if (updated.count > 0) {
      await this.prisma.auditLog.create({
        data: {
          actorId,
          actorEmail: actorMeta?.email ?? null,
          actorRole: actorMeta?.role ?? null,
          action: 'SESSION_REVOKED',
          entityType: 'UserSession',
          entityId: sessionId,
          metadata: { targetUserId, reason },
        },
      });
    }

    return { success: true, revoked: updated.count > 0 };
  }

  /**
   * Call whenever role or permissions are reduced so downgraded privileges take effect immediately.
   */
  async bumpTokenVersion(targetUserId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        tokenVersion: { increment: 1 },
        authInvalidatedAt: new Date(),
      },
    });
    this.authCache.invalidateUser(targetUserId);
  }
}