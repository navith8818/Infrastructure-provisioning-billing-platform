export type GroupProviderType = 'HESTIACP' | 'WHM_CPANEL' | 'PROXMOX' | 'OTHER';
export type AllocationStrategy =
  | 'PRIORITY_FIRST'
  | 'LEAST_LOADED'
  | 'FILL_FIRST'
  | 'ROUND_ROBIN';

export interface ServerGroupSummaryMetrics {
  totalServers: number;
  eligibleServers: number;
  usedCapacity: number;
  totalCapacity: number;
  utilizationPercent: number;
  linkedProductsCount: number;
  allocationRecordsCount: number;
}

export interface ServerGroupListItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  region: string | null;
  providerType: GroupProviderType;
  serverType: 'SHARED_HOSTING' | 'VPS' | 'DEDICATED' | 'CLOUD';
  allocationStrategy: AllocationStrategy;
  capacityThresholdPercent: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  summary: ServerGroupSummaryMetrics;
}

export interface ServerGroupMemberItem {
  membershipId: string;
  serverId: string;
  priority: number;
  isAllocationEnabled: boolean;
  addedAt: string;
  server: {
    id: string;
    name: string;
    hostname: string;
    ipAddress: string | null;
    apiPort: number;
    location: string | null;
    providerType: string;
    serverType: string;
    status: 'ACTIVE' | 'MAINTENANCE' | 'DISABLED' | 'OFFLINE';
    connectionStatus: 'CONNECTED' | 'FAILED' | 'UNKNOWN';
    healthStatus: 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN';
    allocationEnabled: boolean;
    usedAccounts: number;
    maxAccounts: number;
    utilizationPercent: number;
  };
}

export interface LinkedProductItem {
  linkId: string;
  productId: string;
  slug: string;
  name: string;
  tagline: string;
  type: 'SHARED' | 'VPS';
  priceMonthlyLkr: number;
  published: boolean;
  priority: number;
}

export interface ServerGroupDetail extends ServerGroupListItem {
  members: ServerGroupMemberItem[];
  linkedProducts: LinkedProductItem[];
}

export interface AvailableServerOption {
  id: string;
  name: string;
  hostname: string;
  ipAddress: string | null;
  location: string | null;
  providerType: string;
  status: 'ACTIVE' | 'MAINTENANCE' | 'DISABLED' | 'OFFLINE';
  connectionStatus: 'CONNECTED' | 'FAILED' | 'UNKNOWN';
  healthStatus: 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN';
  allocationEnabled: boolean;
  usedAccounts: number;
  maxAccounts: number;
  utilizationPercent: number;
}

export interface AvailableProductOption {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  type: 'SHARED' | 'VPS';
  priceMonthlyLkr: number;
  published: boolean;
  compatible: boolean;
}

export interface EvaluatedServerCandidate {
  serverId: string;
  serverName: string;
  hostname: string;
  ipAddress: string | null;
  status: string;
  connectionStatus: string;
  healthStatus: string;
  serverAllocationEnabled: boolean;
  membershipAllocationEnabled: boolean;
  priority: number;
  usedAccounts: number;
  maxAccounts: number;
  remainingCapacity: number;
  utilizationPercent: number;
  lastAllocatedAt: string | null;
  eligible: boolean;
  evaluationStatus:
    | 'ELIGIBLE'
    | 'GROUP_INACTIVE'
    | 'MAINTENANCE'
    | 'OFFLINE'
    | 'ALLOCATION_DISABLED'
    | 'CAPACITY_THRESHOLD_EXCEEDED';
  exclusionDetail: string | null;
}

export interface SimulationResult {
  eligible: boolean;
  code?: 'NO_ELIGIBLE_SERVER';
  serverGroupId: string;
  serverGroupName: string;
  strategyUsed: AllocationStrategy;
  capacityThresholdPercent: number;
  selectedServer: {
    id: string;
    name: string;
    hostname: string;
    priority: number;
    usedAccounts: number;
    maxAccounts: number;
    utilizationPercent: number;
  } | null;
  reason: string;
  evaluatedCandidates: EvaluatedServerCandidate[];
}

export interface AllocationHistoryItem {
  id: string;
  createdAt: string;
  strategyUsed: AllocationStrategy;
  reason: string;
  allocatedByUserId: string | null;
  server: { id: string; name: string; hostname: string } | null;
  hostingService: { id: string; domain: string; accountUsername: string } | null;
}

export const STRATEGY_META: Record<
  AllocationStrategy,
  { label: string; helper: string }
> = {
  LEAST_LOADED: {
    label: 'Least Loaded',
    helper: 'Picks the eligible server with the lowest capacity utilization % (tie-breaks by priority).',
  },
  PRIORITY_FIRST: {
    label: 'Priority First',
    helper: 'Always fills the lowest priority number first (1 = highest), tie-breaking by lowest utilization.',
  },
  FILL_FIRST: {
    label: 'Fill First',
    helper: 'Packs the highest-utilized eligible server under the threshold to consolidate workloads.',
  },
  ROUND_ROBIN: {
    label: 'Round Robin',
    helper: 'Cycles evenly across eligible servers by picking the one least recently allocated.',
  },
};

export const PROVIDER_LABELS: Record<string, string> = {
  HESTIACP: 'HestiaCP (Shared)',
  HESTIA: 'HestiaCP (Shared)',
  WHM_CPANEL: 'WHM / cPanel (Shared)',
  WHM: 'WHM / cPanel (Shared)',
  CPANEL: 'WHM / cPanel (Shared)',
  PROXMOX: 'Proxmox VE (VPS)',
  OTHER: 'Other / Cloud',
};