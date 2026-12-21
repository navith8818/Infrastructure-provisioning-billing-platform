import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import {
  AllocationStrategy,
  ConnectionStatus,
  HealthStatus,
  ProviderType,
  ServerStatus,
  ServerType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { computeServerCapacity } from './server-groups.utils.js';

export type CandidateExclusionReason =
  | 'ELIGIBLE'
  | 'GROUP_INACTIVE'
  | 'MAINTENANCE'
  | 'OFFLINE'
  | 'ALLOCATION_DISABLED'
  | 'CAPACITY_THRESHOLD_EXCEEDED';

export interface EvaluatedServerCandidate {
  serverId: string;
  serverName: string;
  hostname: string;
  ipAddress: string | null;
  providerType: ProviderType;
  status: ServerStatus;
  connectionStatus: ConnectionStatus;
  healthStatus: HealthStatus;
  serverAllocationEnabled: boolean;
  membershipAllocationEnabled: boolean;
  priority: number;
  usedAccounts: number;
  maxAccounts: number;
  remainingCapacity: number;
  utilizationPercent: number;
  lastAllocatedAt: string | null;
  eligible: boolean;
  evaluationStatus: CandidateExclusionReason;
  exclusionDetail: string | null;
}

export interface SafeSelectedServer {
  id: string;
  name: string;
  hostname: string;
  ipAddress: string | null;
  publicIp: string | null;
  apiPort: number;
  providerType: ProviderType;
  serverType: ServerType;
  location: string | null;
  defaultPackage: string | null;
  priority: number;
  usedAccounts: number;
  maxAccounts: number;
  utilizationPercent: number;
}

export interface AllocationSelectionResult {
  eligible: boolean;
  code?: 'NO_ELIGIBLE_SERVER';
  serverGroupId: string;
  serverGroupName: string;
  strategyUsed: AllocationStrategy;
  capacityThresholdPercent: number;
  selectedServer: SafeSelectedServer | null;
  reason: string;
  allocationRecordId?: string;
  evaluatedCandidates: EvaluatedServerCandidate[];
}

export interface SelectServerOptions {
  requiredCapacity?: number;
  dryRun?: boolean;
  hostingServiceId?: string;
  allocatedByUserId?: string | null;
}

/**
 * Reusable Auto-Allocation Engine exported for both Admin Diagnostics and the Provisioning Engine.
 * NEVER selects or returns server credentials/secrets.
 */
@Injectable()
export class ServerAllocationService {
  constructor(private readonly prisma: PrismaService) {}

  async selectServerForGroup(
    serverGroupId: string,
    options: SelectServerOptions = {},
  ): Promise<AllocationSelectionResult> {
    const requiredCapacity = Math.max(1, options.requiredCapacity ?? 1);
    const dryRun = options.dryRun ?? false;

    const group = await this.prisma.serverGroup.findUnique({
      where: { id: serverGroupId },
      include: {
        memberships: {
          orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
          include: {
            server: {
              // Explicit safe projection: NEVER read credentials
              select: {
                id: true,
                name: true,
                hostname: true,
                ipAddress: true,
                publicIp: true,
                apiPort: true,
                providerType: true,
                serverType: true,
                location: true,
                defaultPackage: true,
                status: true,
                connectionStatus: true,
                healthStatus: true,
                allocationEnabled: true,
                accountsCount: true,
                accountsLimit: true,
                maxHostingAccounts: true,
                metrics: {
                  take: 1,
                  orderBy: { recordedAt: 'desc' },
                  select: { activeHostingAccounts: true },
                },
              },
            },
          },
        },
      },
    });

    if (!group) {
      throw new NotFoundException('Server group not found');
    }

    // Fetch last AllocationRecord timestamp per member server (needed for ROUND_ROBIN + diagnostics)
    const memberServerIds = group.memberships.map((m) => m.serverId);
    const lastAllocationsMap = new Map<string, Date>();

    if (memberServerIds.length > 0) {
      const grouped = await this.prisma.allocationRecord.groupBy({
        by: ['serverId'],
        where: {
          serverGroupId: group.id,
          serverId: { in: memberServerIds },
        },
        _max: { createdAt: true },
      });
      for (const row of grouped) {
        if (row.serverId && row._max.createdAt) {
          lastAllocationsMap.set(row.serverId, row._max.createdAt);
        }
      }
    }

    const evaluatedCandidates: EvaluatedServerCandidate[] = [];
    const eligiblePool: Array<{
      candidate: EvaluatedServerCandidate;
      server: (typeof group.memberships)[number]['server'];
      lastAllocatedAtMs: number;
    }> = [];

    for (const membership of group.memberships) {
      const srv = membership.server;
      const cap = computeServerCapacity(srv);
      const lastAllocDate = lastAllocationsMap.get(srv.id) ?? null;

      let evaluationStatus: CandidateExclusionReason = 'ELIGIBLE';
      let exclusionDetail: string | null = null;

      if (!group.isActive) {
        evaluationStatus = 'GROUP_INACTIVE';
        exclusionDetail = 'Server group is currently inactive';
      } else if (srv.status === ServerStatus.MAINTENANCE) {
        evaluationStatus = 'MAINTENANCE';
        exclusionDetail = 'Server is in maintenance mode';
      } else if (
        srv.status === ServerStatus.OFFLINE ||
        srv.status === ServerStatus.DISABLED ||
        srv.connectionStatus === ConnectionStatus.FAILED ||
        srv.healthStatus === HealthStatus.CRITICAL
      ) {
        evaluationStatus = 'OFFLINE';
        exclusionDetail = `Server unhealthy or offline (status: ${srv.status}, connection: ${srv.connectionStatus}, health: ${srv.healthStatus})`;
      } else if (!srv.allocationEnabled) {
        evaluationStatus = 'ALLOCATION_DISABLED';
        exclusionDetail = 'Global server allocation is disabled';
      } else if (!membership.isAllocationEnabled) {
        evaluationStatus = 'ALLOCATION_DISABLED';
        exclusionDetail = 'Allocation is paused for this server inside the group';
      } else if (
        cap.utilizationPercent >= group.capacityThresholdPercent ||
        cap.remainingCapacity < requiredCapacity
      ) {
        evaluationStatus = 'CAPACITY_THRESHOLD_EXCEEDED';
        exclusionDetail =
          cap.remainingCapacity < requiredCapacity
            ? `Insufficient remaining slots (${cap.remainingCapacity} free, ${requiredCapacity} required)`
            : `Utilization ${cap.utilizationPercent}% meets or exceeds ${group.capacityThresholdPercent}% threshold`;
      }

      const candidate: EvaluatedServerCandidate = {
        serverId: srv.id,
        serverName: srv.name,
        hostname: srv.hostname,
        ipAddress: srv.publicIp ?? srv.ipAddress,
        providerType: srv.providerType,
        status: srv.status,
        connectionStatus: srv.connectionStatus,
        healthStatus: srv.healthStatus,
        serverAllocationEnabled: srv.allocationEnabled,
        membershipAllocationEnabled: membership.isAllocationEnabled,
        priority: membership.priority,
        usedAccounts: cap.usedAccounts,
        maxAccounts: cap.maxAccounts,
        remainingCapacity: cap.remainingCapacity,
        utilizationPercent: cap.utilizationPercent,
        lastAllocatedAt: lastAllocDate ? lastAllocDate.toISOString() : null,
        eligible: evaluationStatus === 'ELIGIBLE',
        evaluationStatus,
        exclusionDetail,
      };

      evaluatedCandidates.push(candidate);

      if (candidate.eligible) {
        eligiblePool.push({
          candidate,
          server: srv,
          lastAllocatedAtMs: lastAllocDate ? lastAllocDate.getTime() : 0,
        });
      }
    }

    if (!group.isActive || eligiblePool.length === 0) {
      const noServerReason = !group.isActive
        ? `Server group "${group.name}" is inactive.`
        : group.memberships.length === 0
          ? `Server group "${group.name}" has no member servers.`
          : `No eligible server available in "${group.name}" (${evaluatedCandidates.length} evaluated, 0 eligible).`;

      const failureResult: AllocationSelectionResult = {
        eligible: false,
        code: 'NO_ELIGIBLE_SERVER',
        serverGroupId: group.id,
        serverGroupName: group.name,
        strategyUsed: group.allocationStrategy,
        capacityThresholdPercent: group.capacityThresholdPercent,
        selectedServer: null,
        reason: noServerReason,
        evaluatedCandidates,
      };

      if (!dryRun) {
        throw new ConflictException(failureResult);
      }
      return failureResult;
    }

    // Rank eligible candidates according to group.allocationStrategy
    eligiblePool.sort((a, b) => {
      switch (group.allocationStrategy) {
        case AllocationStrategy.PRIORITY_FIRST: {
          if (a.candidate.priority !== b.candidate.priority) {
            return a.candidate.priority - b.candidate.priority;
          }
          if (a.candidate.utilizationPercent !== b.candidate.utilizationPercent) {
            return a.candidate.utilizationPercent - b.candidate.utilizationPercent;
          }
          return a.candidate.serverName.localeCompare(b.candidate.serverName);
        }

        case AllocationStrategy.LEAST_LOADED: {
          if (a.candidate.utilizationPercent !== b.candidate.utilizationPercent) {
            return a.candidate.utilizationPercent - b.candidate.utilizationPercent;
          }
          if (a.candidate.priority !== b.candidate.priority) {
            return a.candidate.priority - b.candidate.priority;
          }
          return a.candidate.serverName.localeCompare(b.candidate.serverName);
        }

        case AllocationStrategy.FILL_FIRST: {
          if (a.candidate.utilizationPercent !== b.candidate.utilizationPercent) {
            return b.candidate.utilizationPercent - a.candidate.utilizationPercent;
          }
          if (a.candidate.priority !== b.candidate.priority) {
            return a.candidate.priority - b.candidate.priority;
          }
          return a.candidate.serverName.localeCompare(b.candidate.serverName);
        }

        case AllocationStrategy.ROUND_ROBIN: {
          if (a.lastAllocatedAtMs !== b.lastAllocatedAtMs) {
            return a.lastAllocatedAtMs - b.lastAllocatedAtMs;
          }
          if (a.candidate.priority !== b.candidate.priority) {
            return a.candidate.priority - b.candidate.priority;
          }
          return a.candidate.serverName.localeCompare(b.candidate.serverName);
        }
      }
    });

    const winner = eligiblePool[0];
    const reason = this.buildSelectionReason(
      group.allocationStrategy,
      winner.candidate,
      eligiblePool.length,
      group.capacityThresholdPercent,
    );

    const selectedServer: SafeSelectedServer = {
      id: winner.server.id,
      name: winner.server.name,
      hostname: winner.server.hostname,
      ipAddress: winner.server.ipAddress,
      publicIp: winner.server.publicIp,
      apiPort: winner.server.apiPort,
      providerType: winner.server.providerType,
      serverType: winner.server.serverType,
      location: winner.server.location,
      defaultPackage: winner.server.defaultPackage,
      priority: winner.candidate.priority,
      usedAccounts: winner.candidate.usedAccounts,
      maxAccounts: winner.candidate.maxAccounts,
      utilizationPercent: winner.candidate.utilizationPercent,
    };

    let allocationRecordId: string | undefined;

    if (!dryRun) {
      const record = await this.prisma.$transaction(async (tx) => {
        return tx.allocationRecord.create({
          data: {
            serverGroupId: group.id,
            serverId: winner.server.id,
            hostingServiceId: options.hostingServiceId ?? null,
            strategyUsed: group.allocationStrategy,
            reason,
            allocatedByUserId: options.allocatedByUserId ?? null,
          },
        });
      });
      allocationRecordId = record.id;
    }

    return {
      eligible: true,
      serverGroupId: group.id,
      serverGroupName: group.name,
      strategyUsed: group.allocationStrategy,
      capacityThresholdPercent: group.capacityThresholdPercent,
      selectedServer,
      reason,
      ...(allocationRecordId ? { allocationRecordId } : {}),
      evaluatedCandidates,
    };
  }

  /**
   * Resolves eligible server groups mapped to a HostingProduct and selects the best server.
   */
  async selectServerForProduct(
    productId: string,
    options: SelectServerOptions = {},
  ): Promise<AllocationSelectionResult> {
    const product = await this.prisma.hostingProduct.findUnique({
      where: { id: productId },
      include: {
        serverGroupLinks: {
          orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
          include: {
            serverGroup: {
              select: { id: true, name: true, isActive: true, allocationStrategy: true, capacityThresholdPercent: true },
            },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Hosting product "${productId}" not found`);
    }

    const activeLinks = product.serverGroupLinks.filter((l) => l.serverGroup.isActive);
    if (activeLinks.length === 0) {
      const result: AllocationSelectionResult = {
        eligible: false,
        code: 'NO_ELIGIBLE_SERVER',
        serverGroupId: '',
        serverGroupName: product.name,
        strategyUsed: AllocationStrategy.LEAST_LOADED,
        capacityThresholdPercent: 85,
        selectedServer: null,
        reason: `No active server group is mapped to product "${product.name}".`,
        evaluatedCandidates: [],
      };
      if (!options.dryRun) {
        throw new ConflictException(result);
      }
      return result;
    }

    const allCandidates: EvaluatedServerCandidate[] = [];
    for (const link of activeLinks) {
      const attempt = await this.selectServerForGroup(link.serverGroupId, {
        ...options,
        dryRun: true, // Dry-run probe first so we only persist once a winning group is found
      });

      if (attempt.eligible && attempt.selectedServer) {
        if (options.dryRun) {
          return attempt;
        }
        return this.selectServerForGroup(link.serverGroupId, {
          ...options,
          dryRun: false,
        });
      }
      allCandidates.push(...attempt.evaluatedCandidates);
    }

    const lastGroup = activeLinks[activeLinks.length - 1].serverGroup;
    const failure: AllocationSelectionResult = {
      eligible: false,
      code: 'NO_ELIGIBLE_SERVER',
      serverGroupId: lastGroup.id,
      serverGroupName: lastGroup.name,
      strategyUsed: lastGroup.allocationStrategy,
      capacityThresholdPercent: lastGroup.capacityThresholdPercent,
      selectedServer: null,
      reason: `No eligible server found across ${activeLinks.length} active group(s) linked to "${product.name}".`,
      evaluatedCandidates: allCandidates,
    };

    if (!options.dryRun) {
      throw new ConflictException(failure);
    }
    return failure;
  }

  private buildSelectionReason(
    strategy: AllocationStrategy,
    winner: EvaluatedServerCandidate,
    eligibleCount: number,
    threshold: number,
  ): string {
    switch (strategy) {
      case AllocationStrategy.PRIORITY_FIRST:
        return `Selected ${winner.serverName} via PRIORITY_FIRST (priority #${winner.priority}, ${winner.utilizationPercent}% used < ${threshold}% threshold; ${eligibleCount} eligible).`;
      case AllocationStrategy.LEAST_LOADED:
        return `Selected ${winner.serverName} via LEAST_LOADED (lowest utilization at ${winner.utilizationPercent}%, priority #${winner.priority}; ${eligibleCount} eligible).`;
      case AllocationStrategy.FILL_FIRST:
        return `Selected ${winner.serverName} via FILL_FIRST (highest utilization under ${threshold}% threshold at ${winner.utilizationPercent}%; ${eligibleCount} eligible).`;
      case AllocationStrategy.ROUND_ROBIN:
        return `Selected ${winner.serverName} via ROUND_ROBIN (${
          winner.lastAllocatedAt
            ? `least recently allocated at ${winner.lastAllocatedAt}`
            : 'never previously allocated'
        }; ${eligibleCount} eligible).`;
    }
  }
}