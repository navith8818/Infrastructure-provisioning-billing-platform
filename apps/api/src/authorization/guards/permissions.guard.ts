// apps/api/src/authorization/guards/permissions.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.js';
import type { AuthContext } from '../auth-context.interface.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredPermissions || requiredPermissions.length === 0) return true;

    const user = context.switchToHttp().getRequest().user as AuthContext | undefined;
    if (!user) throw new ForbiddenException('Authentication required');

    // ADMIN retains full system access
    if (user.role === Role.ADMIN) return true;

    const missing = requiredPermissions.filter(
      (perm) => !user.permissions.includes(perm),
    );
    if (missing.length > 0) {
      throw new ForbiddenException('Insufficient permissions for this action');
    }
    return true;
  }
}