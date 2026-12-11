// apps/api/src/authorization/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'requiredRoles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);