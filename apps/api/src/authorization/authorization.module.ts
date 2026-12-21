// apps/api/src/authorization/authorization.module.ts
import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthStateCacheService } from './auth-state-cache.service.js';
import { PermissionsService } from './permissions.service.js';
import { AccessRevocationService } from './access-revocation.service.js';
import { AuthorizationPolicyService } from './policy.service.js';
import { WsConnectionRegistry } from './ws-connection.registry.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { PortalGuard } from './guards/portal.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { PolicyGuard } from './guards/policy.guard.js';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard.js';

@Global()
@Module({
  imports: [PrismaModule, JwtModule.register({})],
  providers: [
    AuthStateCacheService,
    PermissionsService,
    AccessRevocationService,
    AuthorizationPolicyService,
    WsConnectionRegistry,
    JwtAuthGuard,
    WsJwtAuthGuard,
    // Ordered global fail-closed pipeline:
    // 1) JWT + live session + tokenVersion -> 2) Portal -> 3) Roles -> 4) Permissions -> 5) Resource Policy
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PortalGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: PolicyGuard },
  ],
  exports: [
    AuthStateCacheService,
    PermissionsService,
    AccessRevocationService,
    AuthorizationPolicyService,
    WsConnectionRegistry,
    JwtAuthGuard,
    WsJwtAuthGuard,
  ],
})
export class AuthorizationModule {}