// apps/api/src/authorization/auth-context.interface.ts
import { AccountStatus, PortalScope, Role } from '@prisma/client';

export const STAFF_ROLES: Role[] = [
  Role.ADMIN,
  Role.OPERATIONAL_STAFF,
  Role.SUPPORT_AGENT,
  Role.BILLING_STAFF,
];

export interface JwtAccessPayload {
  sub: string;
  role: Role;
  tokenVersion: number;
  sessionId: string;
  portalScope: PortalScope;
  iat?: number;
  exp?: number;
}

export interface JwtRefreshPayload {
  sub: string;
  sessionId: string;
  tokenFamily: string;
  portalScope: PortalScope;
  iat?: number;
  exp?: number;
}

export interface AuthContext {
  userId: string;
  sub: string;       // Backward compatibility with existing req.user.sub usages
  id: string;        // Backward compatibility with existing req.user.id usages
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  status: AccountStatus;
  tokenVersion: number;
  sessionId: string;
  portalScope: PortalScope;
  permissions: string[];
  customerId: string | null;
  staffProfileId: string | null;
  department: string | null;
}