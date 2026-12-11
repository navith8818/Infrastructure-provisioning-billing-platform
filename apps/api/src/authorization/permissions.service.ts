// apps/api/src/authorization/permissions.service.ts
import { Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves effective permissions for a user:
   * - ADMIN automatically holds all permissions in the catalog (fail-safe even if new permissions are added).
   * - Other roles receive RolePermission defaults merged with UserPermission grants/denies.
   */
  async resolveUserPermissions(userId: string, role: Role): Promise<string[]> {
    if (role === Role.CUSTOMER) return [];

    if (role === Role.ADMIN) {
      const all = await this.prisma.permission.findMany({ select: { key: true } });
      return all.map((p) => p.key);
    }

    const [rolePerms, userOverrides] = await Promise.all([
      this.prisma.rolePermission.findMany({
        where: { role },
        include: { permission: { select: { key: true } } },
      }),
      this.prisma.userPermission.findMany({
        where: { userId },
        include: { permission: { select: { key: true } } },
      }),
    ]);

    const effective = new Set<string>(rolePerms.map((rp) => rp.permission.key));

    for (const override of userOverrides) {
      if (override.granted) {
        effective.add(override.permission.key);
      } else {
        effective.delete(override.permission.key);
      }
    }

    return Array.from(effective).sort();
  }

  async getPermissionCatalog() {
    return this.prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { key: 'asc' }],
    });
  }

  async getRoleDefaults(): Promise<Record<string, string[]>> {
  const rows = await this.prisma.rolePermission.findMany({
    include: { permission: { select: { key: true } } },
  });
  const map: Record<string, string[]> = {};
  for (const row of rows) {
    map[row.role] = map[row.role] || [];
    map[row.role].push(row.permission.key);
  }
  return map;
}
}

