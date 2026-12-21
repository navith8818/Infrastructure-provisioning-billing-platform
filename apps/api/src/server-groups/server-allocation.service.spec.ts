import { describe, it, expect, vi } from 'vitest';
import {
  AllocationStrategy,
  ConnectionStatus,
  HealthStatus,
  ProductType,
  ProviderType,
  ServerStatus,
  ServerType,
} from '@prisma/client';
import { ServerAllocationService } from './server-allocation.service.js';
import {
  isProductCompatibleWithGroup,
  isServerCompatibleWithGroup,
} from './server-groups.utils.js';

function makeMember(overrides: {
  id: string;
  name: string;
  priority?: number;
  used?: number;
  max?: number;
  status?: ServerStatus;
  connectionStatus?: ConnectionStatus;
  healthStatus?: HealthStatus;
  serverAlloc?: boolean;
  memberAlloc?: boolean;
}) {
  return {
    id: `mem-${overrides.id}`,
    serverGroupId: 'grp-1',
    serverId: overrides.id,
    priority: overrides.priority ?? 1,
    isAllocationEnabled: overrides.memberAlloc ?? true,
    createdAt: new Date(),
    server: {
      id: overrides.id,
      name: overrides.name,
      hostname: `${overrides.id}.serversalad.com`,
      ipAddress: '10.0.0.10',
      publicIp: null,
      apiPort: 8083,
      providerType: ProviderType.HESTIACP,
      serverType: ServerType.SHARED_HOSTING,
      location: 'EU',
      defaultPackage: 'default',
      status: overrides.status ?? ServerStatus.ACTIVE,
      connectionStatus: overrides.connectionStatus ?? ConnectionStatus.CONNECTED,
      healthStatus: overrides.healthStatus ?? HealthStatus.HEALTHY,
      allocationEnabled: overrides.serverAlloc ?? true,
      accountsCount: overrides.used ?? 10,
      accountsLimit: overrides.max ?? 100,
      maxHostingAccounts: overrides.max ?? 100,
      metrics: [],
    },
  };
}

describe('ServerAllocationService & Compatibility Rules', () => {
  it('excludes MAINTENANCE, OFFLINE, disabled, and >= threshold servers', async () => {
    const mockPrisma = {
      serverGroup: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'grp-1',
          name: 'EU Shared',
          isActive: true,
          allocationStrategy: AllocationStrategy.LEAST_LOADED,
          capacityThresholdPercent: 85,
          memberships: [
            makeMember({ id: 's-maint', name: 'Maint', status: ServerStatus.MAINTENANCE }),
            makeMember({ id: 's-off', name: 'Off', status: ServerStatus.OFFLINE }),
            makeMember({ id: 's-paused', name: 'Paused', memberAlloc: false }),
            makeMember({ id: 's-full', name: 'Full', used: 85, max: 100 }),
            makeMember({ id: 's-ok-high', name: 'OkHigh', used: 60, max: 100 }),
            makeMember({ id: 's-ok-low', name: 'OkLow', used: 20, max: 100 }),
          ],
        }),
      },
      allocationRecord: {
        groupBy: vi.fn().mockResolvedValue([]),
      },
    };

    const service = new ServerAllocationService(mockPrisma as never);
    const res = await service.selectServerForGroup('grp-1', { dryRun: true });

    expect(res.eligible).toBe(true);
    expect(res.selectedServer?.id).toBe('s-ok-low');
    expect(res.evaluatedCandidates.find((c) => c.serverId === 's-maint')?.evaluationStatus).toBe('MAINTENANCE');
    expect(res.evaluatedCandidates.find((c) => c.serverId === 's-off')?.evaluationStatus).toBe('OFFLINE');
    expect(res.evaluatedCandidates.find((c) => c.serverId === 's-paused')?.evaluationStatus).toBe('ALLOCATION_DISABLED');
    expect(res.evaluatedCandidates.find((c) => c.serverId === 's-full')?.evaluationStatus).toBe('CAPACITY_THRESHOLD_EXCEEDED');
  });

  it('picks highest utilization under threshold for FILL_FIRST and oldest allocation for ROUND_ROBIN', async () => {
    const members = [
      makeMember({ id: 's1', name: 'Node-1', priority: 1, used: 20, max: 100 }),
      makeMember({ id: 's2', name: 'Node-2', priority: 2, used: 70, max: 100 }),
    ];

    const fillPrisma = {
      serverGroup: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'grp-fill',
          name: 'Fill Group',
          isActive: true,
          allocationStrategy: AllocationStrategy.FILL_FIRST,
          capacityThresholdPercent: 85,
          memberships: members,
        }),
      },
      allocationRecord: { groupBy: vi.fn().mockResolvedValue([]) },
    };
    const fillSvc = new ServerAllocationService(fillPrisma as never);
    const fillRes = await fillSvc.selectServerForGroup('grp-fill', { dryRun: true });
    expect(fillRes.selectedServer?.id).toBe('s2');

    const rrPrisma = {
      serverGroup: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'grp-rr',
          name: 'RR Group',
          isActive: true,
          allocationStrategy: AllocationStrategy.ROUND_ROBIN,
          capacityThresholdPercent: 85,
          memberships: members,
        }),
      },
      allocationRecord: {
        groupBy: vi.fn().mockResolvedValue([
          { serverId: 's1', _max: { createdAt: new Date('2026-12-01T10:00:00Z') } },
          { serverId: 's2', _max: { createdAt: new Date('2026-12-01T08:00:00Z') } },
        ]),
      },
    };
    const rrSvc = new ServerAllocationService(rrPrisma as never);
    const rrRes = await rrSvc.selectServerForGroup('grp-rr', { dryRun: true });
    expect(rrRes.selectedServer?.id).toBe('s2');
  });

  it('enforces server and product compatibility strictly', () => {
    expect(isServerCompatibleWithGroup(ProviderType.HESTIACP, ProviderType.HESTIA)).toBe(true);
    expect(isServerCompatibleWithGroup(ProviderType.HESTIACP, ProviderType.WHM_CPANEL)).toBe(false);
    expect(isProductCompatibleWithGroup(ServerType.SHARED_HOSTING, ProductType.SHARED)).toBe(true);
    expect(isProductCompatibleWithGroup(ServerType.SHARED_HOSTING, ProductType.VPS)).toBe(false);
    expect(isProductCompatibleWithGroup(ServerType.VPS, ProductType.VPS)).toBe(true);
  });
});