// apps/api/src/authorization/decorators/portal.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { PortalScope } from '@prisma/client';

export const PORTAL_KEY = 'requiredPortalScope';
export const RequirePortal = (portalScope: PortalScope) =>
  SetMetadata(PORTAL_KEY, portalScope);