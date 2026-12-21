// apps/api/src/authorization/auth-state-cache.service.ts
import { Injectable } from '@nestjs/common';
import type { AccountStatus, Role } from '@prisma/client';

export interface CachedUserAuthState {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  status: AccountStatus;
  isSuspended: boolean;
  tokenVersion: number;
  authInvalidatedAt: Date | null;
  staffProfileId: string | null;
  department: string | null;
  permissions: string[];
  expiresAt: number;
}

@Injectable()
export class AuthStateCacheService {
  private readonly userCache = new Map<string, CachedUserAuthState>();
  private readonly revokedSessionIds = new Set<string>();
  private readonly TTL_MS = 10_000;
  private readonly MAX_ENTRIES = 2000;

  getUser(userId: string): CachedUserAuthState | null {
    const entry = this.userCache.get(userId);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.userCache.delete(userId);
      return null;
    }
    return entry;
  }

  setUser(state: Omit<CachedUserAuthState, 'expiresAt'>): void {
    if (this.userCache.size >= this.MAX_ENTRIES) {
      const oldest = this.userCache.keys().next().value;
      if (oldest) this.userCache.delete(oldest);
    }
    this.userCache.set(state.id, {
      ...state,
      expiresAt: Date.now() + this.TTL_MS,
    });
  }

  invalidateUser(userId: string): void {
    this.userCache.delete(userId);
  }

  markSessionRevoked(sessionId: string): void {
    if (this.revokedSessionIds.size > 10_000) {
      this.revokedSessionIds.clear();
    }
    this.revokedSessionIds.add(sessionId);
  }

  isSessionKnownRevoked(sessionId: string): boolean {
    return this.revokedSessionIds.has(sessionId);
  }
}