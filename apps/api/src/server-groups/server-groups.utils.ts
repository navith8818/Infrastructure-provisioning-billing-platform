// apps/api/src/server-groups/server-groups.utils.ts
import { ProductType, ProviderType, ServerType } from '@prisma/client';

export type CanonicalProviderFamily = 'HESTIACP' | 'WHM_CPANEL' | 'PROXMOX' | 'OTHER';

export function normalizeProviderFamily(provider: ProviderType): CanonicalProviderFamily {
  switch (provider) {
    case ProviderType.HESTIACP:
    case ProviderType.HESTIA:
      return 'HESTIACP';
    case ProviderType.WHM_CPANEL:
    case ProviderType.WHM:
    case ProviderType.CPANEL:
      return 'WHM_CPANEL';
    case ProviderType.PROXMOX:
      return 'PROXMOX';
    default:
      return 'OTHER';
  }
}

export function deriveCanonicalProvider(provider: ProviderType): ProviderType {
  const family = normalizeProviderFamily(provider);
  if (family === 'HESTIACP') return ProviderType.HESTIACP;
  if (family === 'WHM_CPANEL') return ProviderType.WHM_CPANEL;
  if (family === 'PROXMOX') return ProviderType.PROXMOX;
  return ProviderType.OTHER;
}

export function deriveServerTypeFromProvider(provider: ProviderType): ServerType {
  const family = normalizeProviderFamily(provider);
  if (family === 'HESTIACP' || family === 'WHM_CPANEL') {
    return ServerType.SHARED_HOSTING;
  }
  if (family === 'PROXMOX') {
    return ServerType.VPS;
  }
  return ServerType.CLOUD;
}

export function isServerCompatibleWithGroup(
  groupProvider: ProviderType,
  serverProvider: ProviderType,
): boolean {
  return normalizeProviderFamily(groupProvider) === normalizeProviderFamily(serverProvider);
}

export function isProductCompatibleWithGroup(
  groupServerType: ServerType,
  productType: ProductType,
): boolean {
  if (productType === ProductType.SHARED) {
    return groupServerType === ServerType.SHARED_HOSTING;
  }
  if (productType === ProductType.VPS) {
    return (
      groupServerType === ServerType.VPS ||
      groupServerType === ServerType.CLOUD ||
      groupServerType === ServerType.DEDICATED
    );
  }
  return false;
}

export function slugifyGroupName(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return slug || 'server-group';
}

export function computeServerCapacity(server: {
  accountsCount: number;
  accountsLimit: number;
  maxHostingAccounts: number | null;
  metrics?: Array<{ activeHostingAccounts: number | null }>;
}) {
  const usedAccounts = server.metrics?.[0]?.activeHostingAccounts ?? server.accountsCount ?? 0;
  const maxAccounts = server.maxHostingAccounts ?? server.accountsLimit ?? 100;
  const remainingCapacity = Math.max(0, maxAccounts - usedAccounts);
  const utilizationPercent =
    maxAccounts > 0
      ? Math.round((usedAccounts / maxAccounts) * 1000) / 10
      : 100;

  return { usedAccounts, maxAccounts, remainingCapacity, utilizationPercent };
}