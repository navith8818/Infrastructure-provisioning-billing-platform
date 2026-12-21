// apps/api/src/authorization/guards/portal.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PortalScope } from '@prisma/client';
import { PORTAL_KEY } from '../decorators/portal.decorator.js';
import type { AuthContext } from '../auth-context.interface.js';

@Injectable()
export class PortalGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const requiredPortal = this.reflector.getAllAndOverride<PortalScope>(PORTAL_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredPortal) return true;

    const user = context.switchToHttp().getRequest().user as AuthContext | undefined;
    if (!user || user.portalScope !== requiredPortal) {
      throw new ForbiddenException('Token is not valid for this portal');
    }
    return true;
  }
}