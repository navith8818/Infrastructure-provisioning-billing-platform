// apps/admin-portal/src/types/servers.ts
export type ProviderType =
  | 'HESTIACP'
  | 'WHM_CPANEL'
  | 'HESTIA'
  | 'WHM'
  | 'CPANEL'
  | 'PROXMOX'
  | 'OTHER';

export type ServerType = 'SHARED_HOSTING' | 'VPS' | 'DEDICATED' | 'CLOUD';
export type ServerStatus = 'ACTIVE' | 'MAINTENANCE' | 'DISABLED' | 'OFFLINE';
export type ConnectionStatus = 'CONNECTED' | 'FAILED' | 'UNKNOWN';
export type HealthStatus = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN';
export type HypervisorType = 'NONE' | 'PROXMOX_VE' | 'VIRTUALIZOR';
export type ProxmoxGuestType = 'qemu' | 'lxc';
export type VirtualizorApiMode = 'ADMIN' | 'ENDUSER';

export interface ServerGroupOption {
  id: string;
  name: string;
  region?: string | null;
}

export interface HypervisorMetadata {
  host?: string;
  port?: number;
  node?: string;
  vmId?: number;
  vmType?: ProxmoxGuestType;
  apiMode?: VirtualizorApiMode;
  vpsId?: number;
  verifySsl?: boolean;
}

export interface HostingServerMetric {
  id: string;
  cpuUsagePercent: number | null;
  memoryUsagePercent: number | null;
  diskUsagePercent: number | null;
  usedMemoryGB: number | null;
  usedDiskGB: number | null;
  uptimeSeconds: number | string | null;
  activeHostingAccounts: number | null;
  activeWebDomains: number | null;
  recordedAt: string;
}

export interface HostingServerSyncLog {
  id: string;
  operation: string;
  status: string;
  message: string | null;
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
}

export interface HostingServerItem {
  id: string;
  name: string;
  hostname: string;
  ipAddress: string | null;
  publicIp: string | null;
  apiPort: number;
  verifySsl: boolean;
  nameservers: string[];
  ns1?: string;
  ns2?: string;
  defaultPackage: string | null;
  location: string | null;
  operatingSystem: string | null;
  providerType: ProviderType;
  serverType: ServerType;
  panelUrl: string | null;
  apiEndpoint: string | null;
  hypervisorType: HypervisorType;
  hypervisorConfig: HypervisorMetadata | null;
  serverGroupId: string | null;
  serverGroup?: ServerGroupOption | null;
  cpuCores: number | null;
  totalMemoryGB: number | null;
  totalDiskGB: number | null;
  maxHostingAccounts: number | null;
  maxAccounts?: number;
  status: ServerStatus;
  connectionStatus: ConnectionStatus;
  healthStatus: HealthStatus;
  allocationEnabled: boolean;
  lastConnectionTestAt: string | null;
  lastHealthCheckAt: string | null;
  accountsCount: number;
  accountsLimit: number;
  cpuUsagePct: number;
  ramUsageGb: number;
  storageUsageGb: number;
  hasCredentialsConfigured: boolean;
  hasPanelCredentials?: boolean;
  hasHypervisorCredentials?: boolean;
  panelKeyPrefix?: string | null;
  hypervisorKeyPrefix?: string | null;
  metrics?: HostingServerMetric[];
  syncLogs?: HostingServerSyncLog[];
  createdAt: string;
  updatedAt: string;
}

export interface PanelConnectionTestResponse {
  connected: boolean;
  latencyMs: number;
  packages?: string[];
  message: string;
}

export interface HypervisorTestResponse {
  connected: boolean;
  latencyMs: number;
  preview?: {
    status: string;
    cpuPercent: number | null;
    ramUsedMb: number | null;
    ramTotalMb: number | null;
  };
  message: string;
}

export interface UnifiedServerMetrics {
  source: 'PROXMOX_VE' | 'VIRTUALIZOR' | 'HESTIACP';
  status: string;
  cpuPercent: number | null;
  ramUsedMb: number | null;
  ramTotalMb: number | null;
  diskUsedGb: number | null;
  diskTotalGb: number | null;
  netInBytes: number | null;
  netOutBytes: number | null;
  uptimeSeconds: number | null;
  loadAverage?: string | null;
  services?: Array<{ name: string; state: 'running' | 'stopped' | 'unknown' }>;
  collectedAt: string;
}