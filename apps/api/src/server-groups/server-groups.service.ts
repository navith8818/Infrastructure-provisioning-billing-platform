import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import {
  AllocationStrategy,
  ConnectionStatus,
  HealthStatus,
  Prisma,
  ProviderType,
  ServerStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';
import {
  AddServersToGroupDto,
  AllocationHistoryQueryDto,
  AssignProductsToGroupDto,
  CreateServerGroupDto,
  ListServerGroupsQueryDto,
  UpdateServerGroupDto,
  UpdateServerMembershipDto,
} from './dto/server-group.dto.js';
import {
  computeServerCapacity,
  deriveCanonicalProvider,
  deriveServerTypeFromProvider,
  isProductCompatibleWithGroup,
  isServerCompatibleWithGroup,
  normalizeProviderFamily,
  slugifyGroupName,
} from './server-groups.utils.js';

// Safe server projection used everywhere — NEVER selects credential or encrypted secrets
const SAFE_SERVER_SELECT = {
  id: true,
  name: true,
  hostname: true,
  ipAddress: true,
  publicIp: true,
  apiPort: true,
  location: true,
  providerType: true,
  serverType: true,
  status: true,
  connectionStatus: true,
  healthStatus: true,
  allocationEnabled: true,
  accountsCount: true,
  accountsLimit: true,
  maxHostingAccounts: true,
  metrics: {
    take: 1,
    orderBy: { recordedAt: 'desc' as const },
    select: { activeHostingAccounts: true },
  },
} satisfies Prisma.HostingServerSelect;

@Injectable()
export class ServerGroupsService {
  constructor(private readonly prisma: PrismaService) {}

  private async writeAudit(
    tx: Prisma.TransactionClient | PrismaService,
    actor: AuthContext,
    action: string,
    entityId: string,
    metadata: Record<string, unknown>,
  ) {
    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        actorEmail: actor.email ?? null,
        actorRole: actor.role ?? null,
        action,
        entityType: 'ServerGroup',
        entityId,
        metadata: metadata as Prisma.InputJsonValue,
      },
    });
  }

  private summarizeGroupMembers(group: {
    isActive: boolean;
    capacityThresholdPercent: number;
    memberships: Array<{
      isAllocationEnabled: boolean;
      server: {
        status: ServerStatus;
        connectionStatus: ConnectionStatus;
        healthStatus: HealthStatus;
        allocationEnabled: boolean;
        accountsCount: number;
        accountsLimit: number;
        maxHostingAccounts: number | null;
        metrics?: Array<{ activeHostingAccounts: number | null }>;
      };
    }>;
  }) {
    let eligibleServers = 0;
    let usedCapacity = 0;
    let totalCapacity = 0;

    for (const m of group.memberships) {
      const cap = computeServerCapacity(m.server);
      usedCapacity += cap.usedAccounts;
      totalCapacity += cap.maxAccounts;

      const isHealthyOnline =
        m.server.status === ServerStatus.ACTIVE &&
        m.server.connectionStatus !== ConnectionStatus.FAILED &&
        m.server.healthStatus !== HealthStatus.CRITICAL;

      if (
        group.isActive &&
        isHealthyOnline &&
        m.server.allocationEnabled &&
        m.isAllocationEnabled &&
        cap.utilizationPercent < group.capacityThresholdPercent &&
        cap.remainingCapacity > 0
      ) {
        eligibleServers += 1;
      }
    }

    const utilizationPercent =
      totalCapacity > 0
        ? Math.round((usedCapacity / totalCapacity) * 1000) / 10
        : 0;

    return {
      totalServers: group.memberships.length,
      eligibleServers,
      usedCapacity,
      totalCapacity,
      utilizationPercent,
    };
  }

  async listGroups(query: ListServerGroupsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ServerGroupWhereInput = {};
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { slug: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (query.providerType) {
      const family = normalizeProviderFamily(query.providerType);
      if (family === 'HESTIACP') {
        where.providerType = {
          in: [ProviderType.HESTIACP, ProviderType.HESTIA],
        };
      } else if (family === 'WHM_CPANEL') {
        where.providerType = {
          in: [ProviderType.WHM_CPANEL, ProviderType.WHM, ProviderType.CPANEL],
        };
      } else {
        where.providerType = query.providerType;
      }
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const [total, groups] = await Promise.all([
      this.prisma.serverGroup.count({ where }),
      this.prisma.serverGroup.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        include: {
          memberships: {
            include: { server: { select: SAFE_SERVER_SELECT } },
          },
          _count: { select: { productLinks: true, allocationRecords: true } },
        },
      }),
    ]);

    const data = groups.map((g) => {
      const summary = this.summarizeGroupMembers(g);
      return {
        id: g.id,
        name: g.name,
        slug: g.slug,
        description: g.description,
        region: g.region,
        providerType: g.providerType,
        serverType: g.serverType,
        allocationStrategy: g.allocationStrategy,
        capacityThresholdPercent: g.capacityThresholdPercent,
        isActive: g.isActive,
        createdAt: g.createdAt,
        updatedAt: g.updatedAt,
        summary: {
          ...summary,
          linkedProductsCount: g._count.productLinks,
          allocationRecordsCount: g._count.allocationRecords,
        },
      };
    });

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getGroupById(id: string) {
    const group = await this.prisma.serverGroup.findUnique({
      where: { id },
      include: {
        memberships: {
          orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
          include: {
            server: { select: SAFE_SERVER_SELECT },
          },
        },
        productLinks: {
          orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
          include: {
            product: {
              select: {
                id: true,
                slug: true,
                name: true,
                tagline: true,
                type: true,
                priceMonthlyLkr: true,
                published: true,
              },
            },
          },
        },
        _count: { select: { allocationRecords: true } },
      },
    });

    if (!group) {
      throw new NotFoundException('Server group not found');
    }

    const summary = this.summarizeGroupMembers(group);

    return {
      id: group.id,
      name: group.name,
      slug: group.slug,
      description: group.description,
      region: group.region,
      providerType: group.providerType,
      serverType: group.serverType,
      allocationStrategy: group.allocationStrategy,
      capacityThresholdPercent: group.capacityThresholdPercent,
      isActive: group.isActive,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt,
      summary: {
        ...summary,
        linkedProductsCount: group.productLinks.length,
        allocationRecordsCount: group._count.allocationRecords,
      },
      members: group.memberships.map((m) => {
        const cap = computeServerCapacity(m.server);
        return {
          membershipId: m.id,
          serverId: m.serverId,
          priority: m.priority,
          isAllocationEnabled: m.isAllocationEnabled,
          addedAt: m.createdAt,
          server: {
            id: m.server.id,
            name: m.server.name,
            hostname: m.server.hostname,
            ipAddress: m.server.publicIp ?? m.server.ipAddress,
            apiPort: m.server.apiPort,
            location: m.server.location,
            providerType: m.server.providerType,
            serverType: m.server.serverType,
            status: m.server.status,
            connectionStatus: m.server.connectionStatus,
            healthStatus: m.server.healthStatus,
            allocationEnabled: m.server.allocationEnabled,
            usedAccounts: cap.usedAccounts,
            maxAccounts: cap.maxAccounts,
            utilizationPercent: cap.utilizationPercent,
          },
        };
      }),
      linkedProducts: group.productLinks.map((link) => ({
        linkId: link.id,
        productId: link.product.id,
        slug: link.product.slug,
        name: link.product.name,
        tagline: link.product.tagline,
        type: link.product.type,
        priceMonthlyLkr: Number(link.product.priceMonthlyLkr),
        published: link.product.published,
        priority: link.priority,
      })),
    };
  }

  async createGroup(dto: CreateServerGroupDto, actor: AuthContext) {
    const name = dto.name.trim();
    const slug = dto.slug?.trim()
      ? dto.slug.trim().toLowerCase()
      : slugifyGroupName(name);
    const providerType = deriveCanonicalProvider(dto.providerType);
    const serverType = deriveServerTypeFromProvider(providerType);
    const allocationStrategy =
      dto.allocationStrategy ?? AllocationStrategy.LEAST_LOADED;
    const capacityThresholdPercent = dto.capacityThresholdPercent ?? 85;
    const isActive = dto.isActive ?? true;

    const existing = await this.prisma.serverGroup.findFirst({
      where: { OR: [{ name }, { slug }] },
      select: { id: true, name: true, slug: true },
    });
    if (existing) {
      throw new ConflictException(
        existing.name === name
          ? `Server group named "${name}" already exists`
          : `Server group with slug "${slug}" already exists`,
      );
    }

    const initialServers = dto.initialServers ?? [];
    if (initialServers.length > 0) {
      const uniqueIds = Array.from(
        new Set(initialServers.map((s) => s.serverId)),
      );
      const foundServers = await this.prisma.hostingServer.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true, name: true, providerType: true },
      });
      if (foundServers.length !== uniqueIds.length) {
        throw new BadRequestException(
          'One or more initial servers do not exist',
        );
      }
      const incompatible = foundServers.filter(
        (s) => !isServerCompatibleWithGroup(providerType, s.providerType),
      );
      if (incompatible.length > 0) {
        throw new BadRequestException(
          `Incompatible server provider type for group (${providerType}): ${incompatible
            .map((s) => `${s.name} [${s.providerType}]`)
            .join(', ')}`,
        );
      }
    }

    const createdId = await this.prisma.$transaction(async (tx) => {
      const group = await tx.serverGroup.create({
        data: {
          name,
          slug,
          description: dto.description?.trim() || null,
          region: dto.region?.trim() || null,
          providerType,
          serverType,
          allocationStrategy,
          capacityThresholdPercent,
          isActive,
        },
      });

      if (initialServers.length > 0) {
        await tx.serverGroupMembership.createMany({
          data: initialServers.map((s) => ({
            serverGroupId: group.id,
            serverId: s.serverId,
            priority: s.priority ?? 1,
            isAllocationEnabled: s.isAllocationEnabled ?? true,
          })),
          skipDuplicates: true,
        });
      }

      await this.writeAudit(tx, actor, 'SERVER_GROUP_CREATED', group.id, {
        name: group.name,
        slug: group.slug,
        providerType: group.providerType,
        allocationStrategy: group.allocationStrategy,
        capacityThresholdPercent: group.capacityThresholdPercent,
        initialServerCount: initialServers.length,
      });

      return group.id;
    });

    return this.getGroupById(createdId);
  }

  async updateGroup(id: string, dto: UpdateServerGroupDto, actor: AuthContext) {
    const existing = await this.prisma.serverGroup.findUnique({
      where: { id },
      include: {
        memberships: {
          include: {
            server: { select: { id: true, name: true, providerType: true } },
          },
        },
        productLinks: {
          include: {
            product: { select: { id: true, name: true, type: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Server group not found');
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    const nextSlug =
      dto.slug !== undefined ? dto.slug.trim().toLowerCase() : existing.slug;

    if (nextName !== existing.name || nextSlug !== existing.slug) {
      const clash = await this.prisma.serverGroup.findFirst({
        where: {
          id: { not: id },
          OR: [{ name: nextName }, { slug: nextSlug }],
        },
        select: { name: true, slug: true },
      });
      if (clash) {
        throw new ConflictException(
          clash.name === nextName
            ? `Server group named "${nextName}" already exists`
            : `Server group with slug "${nextSlug}" already exists`,
        );
      }
    }

    let nextProviderType = existing.providerType;
    let nextServerType = existing.serverType;

    if (dto.providerType !== undefined) {
      nextProviderType = deriveCanonicalProvider(dto.providerType);
      nextServerType = deriveServerTypeFromProvider(nextProviderType);

      if (
        normalizeProviderFamily(nextProviderType) !==
        normalizeProviderFamily(existing.providerType)
      ) {
        const incompatibleServers = existing.memberships.filter(
          (m) =>
            !isServerCompatibleWithGroup(
              nextProviderType,
              m.server.providerType,
            ),
        );
        if (incompatibleServers.length > 0) {
          throw new BadRequestException(
            `Cannot change provider type while incompatible member servers are attached: ${incompatibleServers
              .map((m) => m.server.name)
              .join(', ')}`,
          );
        }

        const incompatibleProducts = existing.productLinks.filter(
          (l) => !isProductCompatibleWithGroup(nextServerType, l.product.type),
        );
        if (incompatibleProducts.length > 0) {
          throw new BadRequestException(
            `Cannot change provider type while incompatible products are linked: ${incompatibleProducts
              .map((l) => l.product.name)
              .join(', ')}`,
          );
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.serverGroup.update({
        where: { id },
        data: {
          name: nextName,
          slug: nextSlug,
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.region !== undefined
            ? { region: dto.region?.trim() || null }
            : {}),
          providerType: nextProviderType,
          serverType: nextServerType,
          ...(dto.allocationStrategy !== undefined
            ? { allocationStrategy: dto.allocationStrategy }
            : {}),
          ...(dto.capacityThresholdPercent !== undefined
            ? { capacityThresholdPercent: dto.capacityThresholdPercent }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.writeAudit(tx, actor, 'SERVER_GROUP_UPDATED', id, {
        name: nextName,
        providerType: nextProviderType,
        allocationStrategy:
          dto.allocationStrategy ?? existing.allocationStrategy,
        capacityThresholdPercent:
          dto.capacityThresholdPercent ?? existing.capacityThresholdPercent,
        isActive: dto.isActive ?? existing.isActive,
      });
    });

    return this.getGroupById(id);
  }

  async deleteGroup(id: string, actor: AuthContext) {
    const group = await this.prisma.serverGroup.findUnique({
      where: { id },
      include: {
        productLinks: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                published: true,
                _count: { select: { serverGroupLinks: true } },
              },
            },
          },
        },
        memberships: { select: { serverId: true } },
      },
    });

    if (!group) {
      throw new NotFoundException('Server group not found');
    }

    // Dependency Check 1: Block deletion if published products are EXCLUSIVELY mapped to this group
    const exclusiveProducts = group.productLinks.filter(
      (l) => l.product.published && l.product._count.serverGroupLinks <= 1,
    );
    if (exclusiveProducts.length > 0) {
      throw new ConflictException(
        `Cannot delete "${group.name}" because published product(s) rely exclusively on this group: ${exclusiveProducts
          .map((l) => l.product.name)
          .join(', ')}. Assign another group or unlink them first.`,
      );
    }

    // Dependency Check 2: Block deletion if active/pending/suspended hosting services were allocated via this group
    const activeAllocatedServices = await this.prisma.allocationRecord.count({
      where: {
        serverGroupId: id,
        hostingService: {
          status: { in: ['PENDING', 'ACTIVE', 'SUSPENDED'] },
        },
      },
    });
    if (activeAllocatedServices > 0) {
      throw new ConflictException(
        `Cannot delete "${group.name}" while ${activeAllocatedServices} active hosting service(s) are tied to its allocations. Deactivate the group instead.`,
      );
    }

    // Never deletes HostingServer, HostingService, AuditLog, or AllocationRecord (SetNull preserves history)
    await this.prisma.$transaction(async (tx) => {
      await tx.serverGroup.delete({ where: { id } });
      await this.writeAudit(tx, actor, 'SERVER_GROUP_DELETED', id, {
        name: group.name,
        slug: group.slug,
        detachedServersCount: group.memberships.length,
      });
    });

    return {
      success: true,
      message: `Server group "${group.name}" has been deleted. Underlying servers and services were not affected.`,
    };
  }

  async getAvailableServersForGroup(groupId: string) {
    const group = await this.prisma.serverGroup.findUnique({
      where: { id: groupId },
      include: { memberships: { select: { serverId: true } } },
    });
    if (!group) throw new NotFoundException('Server group not found');

    const existingMemberIds = new Set(group.memberships.map((m) => m.serverId));
    const allServers = await this.prisma.hostingServer.findMany({
      select: SAFE_SERVER_SELECT,
      orderBy: { name: 'asc' },
    });

    return allServers
      .filter(
        (s) =>
          !existingMemberIds.has(s.id) &&
          isServerCompatibleWithGroup(group.providerType, s.providerType),
      )
      .map((s) => {
        const cap = computeServerCapacity(s);
        return {
          id: s.id,
          name: s.name,
          hostname: s.hostname,
          ipAddress: s.publicIp ?? s.ipAddress,
          location: s.location,
          providerType: s.providerType,
          status: s.status,
          connectionStatus: s.connectionStatus,
          healthStatus: s.healthStatus,
          allocationEnabled: s.allocationEnabled,
          usedAccounts: cap.usedAccounts,
          maxAccounts: cap.maxAccounts,
          utilizationPercent: cap.utilizationPercent,
        };
      });
  }

  async addServersToGroup(
    groupId: string,
    dto: AddServersToGroupDto,
    actor: AuthContext,
  ) {
    const group = await this.prisma.serverGroup.findUnique({
      where: { id: groupId },
    });
    if (!group) throw new NotFoundException('Server group not found');

    const uniqueIds = Array.from(new Set(dto.servers.map((s) => s.serverId)));
    const servers = await this.prisma.hostingServer.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, name: true, providerType: true },
    });

    if (servers.length !== uniqueIds.length) {
      throw new BadRequestException(
        'One or more selected servers were not found',
      );
    }

    const incompatible = servers.filter(
      (s) => !isServerCompatibleWithGroup(group.providerType, s.providerType),
    );
    if (incompatible.length > 0) {
      throw new BadRequestException(
        `Cannot add incompatible server(s) to ${group.providerType} group "${group.name}": ${incompatible
          .map((s) => `${s.name} (${s.providerType})`)
          .join(', ')}`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.servers) {
        await tx.serverGroupMembership.upsert({
          where: {
            serverGroupId_serverId: {
              serverGroupId: groupId,
              serverId: item.serverId,
            },
          },
          update: {
            ...(item.priority !== undefined ? { priority: item.priority } : {}),
            ...(item.isAllocationEnabled !== undefined
              ? { isAllocationEnabled: item.isAllocationEnabled }
              : {}),
          },
          create: {
            serverGroupId: groupId,
            serverId: item.serverId,
            priority: item.priority ?? 1,
            isAllocationEnabled: item.isAllocationEnabled ?? true,
          },
        });
      }

      await tx.hostingServer.updateMany({
        where: { id: { in: uniqueIds }, serverGroupId: null },
        data: { serverGroupId: groupId },
      });

      await this.writeAudit(tx, actor, 'SERVER_GROUP_SERVERS_ADDED', groupId, {
        groupName: group.name,
        serverIds: uniqueIds,
      });
    });

    return this.getGroupById(groupId);
  }

  async updateServerMembership(
    groupId: string,
    serverId: string,
    dto: UpdateServerMembershipDto,
    actor: AuthContext,
  ) {
    const membership = await this.prisma.serverGroupMembership.findUnique({
      where: { serverGroupId_serverId: { serverGroupId: groupId, serverId } },
      include: {
        server: { select: { name: true } },
        serverGroup: { select: { name: true } },
      },
    });
    if (!membership) {
      throw new NotFoundException('Server is not a member of this group');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.serverGroupMembership.update({
        where: { id: membership.id },
        data: {
          ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
          ...(dto.isAllocationEnabled !== undefined
            ? { isAllocationEnabled: dto.isAllocationEnabled }
            : {}),
        },
      });

      await this.writeAudit(
        tx,
        actor,
        'SERVER_GROUP_MEMBERSHIP_UPDATED',
        groupId,
        {
          groupName: membership.serverGroup.name,
          serverId,
          serverName: membership.server.name,
          priority: row.priority,
          isAllocationEnabled: row.isAllocationEnabled,
        },
      );

      return row;
    });

    return {
      success: true,
      data: updated,
    };
  }

  async removeServerFromGroup(
    groupId: string,
    serverId: string,
    actor: AuthContext,
  ) {
    const membership = await this.prisma.serverGroupMembership.findUnique({
      where: { serverGroupId_serverId: { serverGroupId: groupId, serverId } },
      include: {
        server: { select: { name: true } },
        serverGroup: { select: { name: true } },
      },
    });
    if (!membership) {
      throw new NotFoundException('Server is not a member of this group');
    }

    // Only removes the membership row; HostingServer and HostingService records are untouched
    await this.prisma.$transaction(async (tx) => {
      await tx.serverGroupMembership.delete({ where: { id: membership.id } });

      // Update primary serverGroupId if it pointed to this group
      const nextMembership = await tx.serverGroupMembership.findFirst({
        where: { serverId },
        orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
        select: { serverGroupId: true },
      });
      await tx.hostingServer.updateMany({
        where: { id: serverId, serverGroupId: groupId },
        data: { serverGroupId: nextMembership?.serverGroupId ?? null },
      });

      await this.writeAudit(tx, actor, 'SERVER_GROUP_SERVER_REMOVED', groupId, {
        groupName: membership.serverGroup.name,
        serverId,
        serverName: membership.server.name,
      });
    });

    return {
      success: true,
      message: `Removed "${membership.server.name}" from "${membership.serverGroup.name}". The server and its hosted services remain unaffected.`,
    };
  }

  async getAvailableProductsForGroup(groupId: string) {
    const group = await this.prisma.serverGroup.findUnique({
      where: { id: groupId },
      select: { id: true, serverType: true },
    });
    if (!group) throw new NotFoundException('Server group not found');

    const products = await this.prisma.hostingProduct.findMany({
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        tagline: true,
        type: true,
        priceMonthlyLkr: true,
        published: true,
      },
    });

    return products.map((p) => ({
      ...p,
      priceMonthlyLkr: Number(p.priceMonthlyLkr),
      compatible: isProductCompatibleWithGroup(group.serverType, p.type),
    }));
  }

  async assignProducts(
    groupId: string,
    dto: AssignProductsToGroupDto,
    actor: AuthContext,
  ) {
    const group = await this.prisma.serverGroup.findUnique({
      where: { id: groupId },
    });
    if (!group) throw new NotFoundException('Server group not found');

    const uniqueProductIds = Array.from(new Set(dto.productIds));
    if (uniqueProductIds.length > 0) {
      const products = await this.prisma.hostingProduct.findMany({
        where: { id: { in: uniqueProductIds } },
        select: { id: true, name: true, type: true },
      });

      if (products.length !== uniqueProductIds.length) {
        throw new BadRequestException(
          'One or more selected products do not exist',
        );
      }

      const incompatible = products.filter(
        (p) => !isProductCompatibleWithGroup(group.serverType, p.type),
      );
      if (incompatible.length > 0) {
        throw new BadRequestException(
          `Incompatible product(s) for ${group.serverType} server group "${group.name}": ${incompatible
            .map((p) => `${p.name} (${p.type})`)
            .join(', ')}`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.productServerGroup.deleteMany({
        where: {
          serverGroupId: groupId,
          ...(uniqueProductIds.length > 0
            ? { productId: { notIn: uniqueProductIds } }
            : {}),
        },
      });

      for (let i = 0; i < uniqueProductIds.length; i++) {
        await tx.productServerGroup.upsert({
          where: {
            productId_serverGroupId: {
              productId: uniqueProductIds[i],
              serverGroupId: groupId,
            },
          },
          update: { priority: i + 1 },
          create: {
            productId: uniqueProductIds[i],
            serverGroupId: groupId,
            priority: i + 1,
          },
        });
      }

      await this.writeAudit(
        tx,
        actor,
        'SERVER_GROUP_PRODUCTS_UPDATED',
        groupId,
        {
          groupName: group.name,
          productIds: uniqueProductIds,
        },
      );
    });

    return this.getGroupById(groupId);
  }

  async getAllocationHistory(
    groupId: string,
    query: AllocationHistoryQueryDto,
  ) {
    const exists = await this.prisma.serverGroup.findUnique({
      where: { id: groupId },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Server group not found');

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [total, rows] = await Promise.all([
      this.prisma.allocationRecord.count({ where: { serverGroupId: groupId } }),
      this.prisma.allocationRecord.findMany({
        where: { serverGroupId: groupId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          server: { select: { id: true, name: true, hostname: true } },
          hostingService: {
            select: { id: true, domain: true, accountUsername: true },
          },
        },
      }),
    ]);

    return {
      data: rows.map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        strategyUsed: r.strategyUsed,
        reason: r.reason,
        allocatedByUserId: r.allocatedByUserId,
        server: r.server,
        hostingService: r.hostingService,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
