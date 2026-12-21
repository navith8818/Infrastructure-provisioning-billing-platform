'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { AdminBadge } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import { AdminTabs } from '@/components/ui/AdminTabs';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminConfirmDialog } from '@/components/ui/AdminConfirmDialog';
import { ServerGroupFormModal } from '@/components/server-groups/ServerGroupFormModal';
import { SimulateAllocationModal } from '@/components/server-groups/SimulateAllocationModal';
import {
  PROVIDER_LABELS,
  STRATEGY_META,
  type AllocationHistoryItem,
  type AvailableProductOption,
  type AvailableServerOption,
  type ServerGroupDetail,
  type ServerGroupMemberItem,
  type SimulationResult,
} from '@/types/server-groups';
import {
  ArrowLeft,
  Pencil,
  Play,
  Plus,
  Trash2,
  Package,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
} from 'lucide-react';

interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  title: string;
  description?: string;
}

function getErr(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

export const ServerGroupDetailPage: React.FC<{ groupId: string }> = ({
  groupId,
}) => {
  const router = useRouter();
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('server_groups.manage');

  const [group, setGroup] = useState<ServerGroupDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<'members' | 'products' | 'history'>(
    'members',
  );

  // Edit Group Modal
  const [editModalOpen, setEditModalOpen] = useState(false);

  // Simulate Allocation Modal
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simError, setSimError] = useState('');

  // Add Servers Modal
  const [addServersOpen, setAddServersOpen] = useState(false);
  const [availableServers, setAvailableServers] = useState<
    AvailableServerOption[]
  >([]);
  const [serverSearch, setServerSearch] = useState('');
  const [selectedServerIds, setSelectedServerIds] = useState<string[]>([]);
  const [initialPriority, setInitialPriority] = useState<number>(1);
  const [isAddingServers, setIsAddingServers] = useState(false);

  // Remove Server Confirmation
  const [memberToRemove, setMemberToRemove] =
    useState<ServerGroupMemberItem | null>(null);
  const [isRemovingMember, setIsRemovingMember] = useState(false);

  // Assign Products Modal
  const [productsModalOpen, setProductsModalOpen] = useState(false);
  const [availableProducts, setAvailableProducts] = useState<
    AvailableProductOption[]
  >([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isSavingProducts, setIsSavingProducts] = useState(false);

  // Allocation History Tab
  const [historyItems, setHistoryItems] = useState<AllocationHistoryItem[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (type: 'success' | 'error', title: string, description?: string) => {
      const id = Math.random().toString(36).slice(2, 9);
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    [],
  );

  const fetchGroup = useCallback(async () => {
    setLoadError('');
    try {
      const data = await apiFetch<ServerGroupDetail>(
        `/admin/server-groups/${groupId}`,
      );
      setGroup(data);
    } catch (err: unknown) {
      setLoadError(getErr(err, 'Unable to load server group details.'));
    } finally {
      setIsLoading(false);
    }
  }, [groupId]);

  const fetchHistory = useCallback(
    async (page = 1) => {
      setIsLoadingHistory(true);
      try {
        const res = await apiFetch<{
          data: AllocationHistoryItem[];
          pagination: { page: number; totalPages: number };
        }>(`/admin/server-groups/${groupId}/allocations?page=${page}&limit=15`);
        setHistoryItems(res.data || []);
        setHistoryPage(res.pagination?.page ?? 1);
        setHistoryTotalPages(res.pagination?.totalPages ?? 1);
      } catch {
        setHistoryItems([]);
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [groupId],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<ServerGroupDetail>(
          `/admin/server-groups/${groupId}`,
        );
        if (active) setGroup(data);
      } catch (err: unknown) {
        if (active)
          setLoadError(getErr(err, 'Unable to load server group details.'));
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [groupId]);

  const runSimulation = async () => {
    setSimModalOpen(true);
    setSimLoading(true);
    setSimError('');
    try {
      const res = await apiFetch<SimulationResult>(
        `/admin/server-groups/${groupId}/simulate-allocation`,
        { method: 'POST', body: JSON.stringify({ requiredCapacity: 1 }) },
      );
      setSimResult(res);
    } catch (err: unknown) {
      setSimError(getErr(err, 'Simulation failed.'));
      setSimResult(null);
    } finally {
      setSimLoading(false);
    }
  };

  const openAddServersModal = async () => {
    setSelectedServerIds([]);
    setServerSearch('');
    setInitialPriority(1);
    setAddServersOpen(true);
    try {
      const list = await apiFetch<AvailableServerOption[]>(
        `/admin/server-groups/${groupId}/available-servers`,
      );
      setAvailableServers(list || []);
    } catch (err: unknown) {
      addToast('error', 'Load Error', getErr(err, 'Unable to load compatible servers.'));
    }
  };

  const handleAddServersSubmit = async () => {
    if (selectedServerIds.length === 0 || isAddingServers) return;
    setIsAddingServers(true);
    try {
      const updated = await apiFetch<ServerGroupDetail>(
        `/admin/server-groups/${groupId}/servers`,
        {
          method: 'POST',
          body: JSON.stringify({
            servers: selectedServerIds.map((serverId) => ({
              serverId,
              priority: Number(initialPriority) || 1,
              isAllocationEnabled: true,
            })),
          }),
        },
      );
      setGroup(updated);
      setAddServersOpen(false);
      addToast(
        'success',
        'Servers Added',
        `Added ${selectedServerIds.length} server(s) to group.`,
      );
    } catch (err: unknown) {
      addToast('error', 'Failed to Add Servers', getErr(err, 'Request failed.'));
    } finally {
      setIsAddingServers(false);
    }
  };

  const handleUpdateMembership = async (
    serverId: string,
    patch: { priority?: number; isAllocationEnabled?: boolean },
  ) => {
    try {
      await apiFetch(`/admin/server-groups/${groupId}/servers/${serverId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await fetchGroup();
      addToast('success', 'Membership Updated', 'Server allocation rule saved.');
    } catch (err: unknown) {
      addToast('error', 'Update Failed', getErr(err, 'Unable to update membership.'));
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove || isRemovingMember) return;
    setIsRemovingMember(true);
    try {
      const res = await apiFetch<{ message: string }>(
        `/admin/server-groups/${groupId}/servers/${memberToRemove.serverId}`,
        { method: 'DELETE' },
      );
      setMemberToRemove(null);
      await fetchGroup();
      addToast('success', 'Server Removed from Group', res.message);
    } catch (err: unknown) {
      addToast('error', 'Removal Failed', getErr(err, 'Unable to remove server.'));
    } finally {
      setIsRemovingMember(false);
    }
  };

  const openProductsModal = async () => {
    setSelectedProductIds((group?.linkedProducts || []).map((p) => p.productId));
    setProductsModalOpen(true);
    try {
      const list = await apiFetch<AvailableProductOption[]>(
        `/admin/server-groups/${groupId}/available-products`,
      );
      setAvailableProducts(list || []);
    } catch (err: unknown) {
      addToast('error', 'Load Error', getErr(err, 'Unable to load products.'));
    }
  };

  const handleSaveProducts = async () => {
    if (isSavingProducts) return;
    setIsSavingProducts(true);
    try {
      const updated = await apiFetch<ServerGroupDetail>(
        `/admin/server-groups/${groupId}/products`,
        {
          method: 'PUT',
          body: JSON.stringify({ productIds: selectedProductIds }),
        },
      );
      setGroup(updated);
      setProductsModalOpen(false);
      addToast('success', 'Eligible Products Updated', 'Product mappings saved.');
    } catch (err: unknown) {
      addToast('error', 'Save Failed', getErr(err, 'Unable to update products.'));
    } finally {
      setIsSavingProducts(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[360px] flex flex-col items-center justify-center text-gray-500">
        <RefreshCw className="w-6 h-6 animate-spin text-[#e8702a] mb-2" />
        <p className="text-xs uppercase tracking-wider text-gray-400">
          Loading server group...
        </p>
      </div>
    );
  }

  if (loadError || !group) {
    return (
      <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs flex items-center justify-between">
        <span>{loadError || 'Server group not found.'}</span>
        <AdminButton variant="secondary" size="sm" onClick={() => router.push('/server-groups')}>
          Back to Server Groups
        </AdminButton>
      </div>
    );
  }

  const filteredAvailableServers = availableServers.filter((s) => {
    const q = serverSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.hostname.toLowerCase().includes(q) ||
      (s.ipAddress || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <button
              type="button"
              onClick={() => router.push('/server-groups')}
              className="hover:text-gray-900 flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={13} /> Server Groups
            </button>
            <span>/</span>
            <span className="text-[#e8702a] font-semibold">{group.slug}</span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
              {group.name}
            </h1>
            <AdminBadge variant={group.isActive ? 'positive' : 'neutral'} size="sm">
              {group.isActive ? 'Active' : 'Inactive'}
            </AdminBadge>
            <AdminBadge variant="primary" size="sm">
              {PROVIDER_LABELS[group.providerType] || group.providerType}
            </AdminBadge>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {group.description || 'Managed auto-allocation server pool'} &bull; Strategy:{' '}
            <span className="font-semibold text-gray-700">
              {STRATEGY_META[group.allocationStrategy]?.label ?? group.allocationStrategy}
            </span>{' '}
            &bull; Threshold:{' '}
            <span className="font-mono font-semibold text-gray-700">
              {group.capacityThresholdPercent}%
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canManage && (
            <>
              <AdminButton
                variant="secondary"
                size="sm"
                icon={<Pencil size={13} />}
                onClick={() => setEditModalOpen(true)}
              >
                Edit Group
              </AdminButton>
              <AdminButton
                variant="primary"
                size="sm"
                icon={<Play size={13} />}
                onClick={() => void runSimulation()}
              >
                Test Auto-Allocation
              </AdminButton>
            </>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Total Servers"
          value={group.summary.totalServers}
          badge={{ text: group.region || 'Global', variant: 'neutral' }}
        />
        <AdminMetricCard
          label="Eligible for Allocation"
          value={`${group.summary.eligibleServers} / ${group.summary.totalServers}`}
          badge={{
            text: group.summary.eligibleServers > 0 ? 'Healthy' : 'Exhausted',
            variant: group.summary.eligibleServers > 0 ? 'positive' : 'negative',
          }}
        />
        <AdminMetricCard
          label="Aggregate Capacity"
          value={`${group.summary.usedCapacity} / ${group.summary.totalCapacity}`}
          badge={{
            text: `${group.summary.utilizationPercent}% Used`,
            variant:
              group.summary.utilizationPercent >= group.capacityThresholdPercent
                ? 'negative'
                : 'positive',
          }}
        />
        <AdminMetricCard
          label="Linked Products"
          value={group.summary.linkedProductsCount}
          badge={{ text: `${group.summary.allocationRecordsCount} Allocations`, variant: 'primary' }}
        />
      </div>

      {/* Tab Navigation */}
      <div className="bg-white border border-gray-200/90 rounded-2xl p-5 space-y-5 shadow-2xs">
        <AdminTabs
          tabs={[
            { id: 'members', label: 'Member Servers', count: group.members.length },
            { id: 'products', label: 'Eligible Products', count: group.linkedProducts.length },
            {
              id: 'history',
              label: 'Allocation History',
              count: group.summary.allocationRecordsCount,
            },
          ]}
          activeTab={activeTab}
          onChange={(tab) => {
            const next = tab as 'members' | 'products' | 'history';
            setActiveTab(next);
            if (next === 'history') void fetchHistory(1);
          }}
        />

        {/* TAB 1: MEMBER SERVERS */}
        {activeTab === 'members' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-gray-500">
                Lower priority numbers are preferred first. Pausing allocation here only affects this group.
              </p>
              {canManage && (
                <AdminButton
                  variant="primary"
                  size="sm"
                  icon={<Plus size={13} />}
                  onClick={() => void openAddServersModal()}
                >
                  Add Servers
                </AdminButton>
              )}
            </div>

            {group.members.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-gray-200 rounded-xl text-xs text-gray-400">
                No compatible servers attached to this group yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-gray-200 rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      <th className="py-2.5 px-3.5">Server</th>
                      <th className="py-2.5 px-3.5">Health / Status</th>
                      <th className="py-2.5 px-3.5">Global Flag</th>
                      <th className="py-2.5 px-3.5">Capacity</th>
                      <th className="py-2.5 px-3.5">Priority</th>
                      <th className="py-2.5 px-3.5 text-center">Group Allocation</th>
                      {canManage && <th className="py-2.5 px-3.5 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {group.members.map((m) => (
                      <tr key={m.membershipId} className="hover:bg-gray-50/50">
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-gray-900">{m.server.name}</div>
                          <div className="text-[11px] font-mono text-gray-400">
                            {m.server.hostname}
                            {m.server.ipAddress && m.server.ipAddress !== m.server.hostname
                              ? ` • ${m.server.ipAddress}`
                              : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <AdminBadge
                              variant={
                                m.server.status === 'ACTIVE'
                                  ? 'positive'
                                  : m.server.status === 'MAINTENANCE'
                                    ? 'warning'
                                    : 'negative'
                              }
                              size="sm"
                            >
                              {m.server.status}
                            </AdminBadge>
                            <span className="text-[10px] font-mono text-gray-500 uppercase">
                              {m.server.healthStatus}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <AdminBadge
                            variant={m.server.allocationEnabled ? 'positive' : 'neutral'}
                            size="sm"
                          >
                            {m.server.allocationEnabled ? 'Allowed' : 'Paused Globally'}
                          </AdminBadge>
                        </td>
                        <td className="py-3 px-3.5 font-mono">
                          <div className="text-[11px] text-gray-800">
                            {m.server.usedAccounts}/{m.server.maxAccounts} ({m.server.utilizationPercent}%)
                          </div>
                          <div className="w-24 bg-gray-100 rounded-full h-1.5 mt-1 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                m.server.utilizationPercent >= group.capacityThresholdPercent
                                  ? 'bg-rose-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, m.server.utilizationPercent)}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          {canManage ? (
                            <input
                              type="number"
                              min={1}
                              max={1000}
                              defaultValue={m.priority}
                              onBlur={(e) => {
                                const val = Number(e.target.value);
                                if (val >= 1 && val !== m.priority) {
                                  void handleUpdateMembership(m.serverId, { priority: val });
                                }
                              }}
                              className="w-16 bg-white border border-gray-200 rounded-md px-2 py-1 text-xs font-mono text-gray-900 focus:outline-none focus:border-[#e8702a]"
                            />
                          ) : (
                            <span className="font-mono text-gray-700">#{m.priority}</span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <button
                            type="button"
                            disabled={!canManage}
                            onClick={() =>
                              void handleUpdateMembership(m.serverId, {
                                isAllocationEnabled: !m.isAllocationEnabled,
                              })
                            }
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                              canManage ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                            } ${m.isAllocationEnabled ? 'bg-emerald-500' : 'bg-gray-300'}`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                m.isAllocationEnabled ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </td>
                        {canManage && (
                          <td className="py-3 px-3.5 text-right">
                            <AdminButton
                              variant="ghost"
                              size="sm"
                              icon={<Trash2 size={12} />}
                              className="text-gray-400 hover:text-rose-600 hover:bg-rose-50"
                              onClick={() => setMemberToRemove(m)}
                            >
                              Remove
                            </AdminButton>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ELIGIBLE PRODUCTS */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-gray-500">
                Only products compatible with <span className="font-semibold">{group.serverType}</span> can be provisioned onto this group.
              </p>
              {canManage && (
                <AdminButton
                  variant="primary"
                  size="sm"
                  icon={<Package size={13} />}
                  onClick={() => void openProductsModal()}
                >
                  Manage Products
                </AdminButton>
              )}
            </div>

            {group.linkedProducts.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-gray-200 rounded-xl text-xs text-gray-400">
                No hosting products are mapped to this server group yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {group.linkedProducts.map((p) => (
                  <div
                    key={p.linkId}
                    className="p-3.5 rounded-xl border border-gray-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900 text-xs">{p.name}</span>
                        <AdminBadge variant="neutral" size="sm">
                          {p.type}
                        </AdminBadge>
                        <AdminBadge variant={p.published ? 'positive' : 'warning'} size="sm">
                          {p.published ? 'Published' : 'Draft'}
                        </AdminBadge>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">{p.tagline}</p>
                    </div>
                    <div className="text-right font-mono text-xs font-semibold text-gray-800 shrink-0">
                      LKR {p.priceMonthlyLkr.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ALLOCATION HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {isLoadingHistory ? (
              <div className="py-8 text-center text-xs text-gray-400">
                Loading allocation history...
              </div>
            ) : historyItems.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-gray-200 rounded-xl text-xs text-gray-400">
                No automated or manual allocations recorded for this group yet.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto border border-gray-200 rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-semibold uppercase text-gray-500">
                        <th className="py-2.5 px-3.5">Timestamp</th>
                        <th className="py-2.5 px-3.5">Selected Server</th>
                        <th className="py-2.5 px-3.5">Service Reference</th>
                        <th className="py-2.5 px-3.5">Strategy</th>
                        <th className="py-2.5 px-3.5">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {historyItems.map((h) => (
                        <tr key={h.id}>
                          <td className="py-2.5 px-3.5 text-[11px] text-gray-500 whitespace-nowrap">
                            {new Date(h.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3.5 font-semibold text-gray-900">
                            {h.server ? h.server.name : 'Removed Server'}
                          </td>
                          <td className="py-2.5 px-3.5 font-mono text-[11px] text-gray-600">
                            {h.hostingService
                              ? `${h.hostingService.domain} (${h.hostingService.accountUsername})`
                              : h.allocatedByUserId
                                ? 'Manual Allocation'
                                : 'System Provisioning'}
                          </td>
                          <td className="py-2.5 px-3.5">
                            <AdminBadge variant="neutral" size="sm">
                              {STRATEGY_META[h.strategyUsed]?.label ?? h.strategyUsed}
                            </AdminBadge>
                          </td>
                          <td className="py-2.5 px-3.5 text-[11px] text-gray-600">
                            {h.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {historyTotalPages > 1 && (
                  <div className="flex items-center justify-end gap-2">
                    <AdminButton
                      variant="secondary"
                      size="sm"
                      disabled={historyPage <= 1}
                      onClick={() => void fetchHistory(historyPage - 1)}
                    >
                      Previous
                    </AdminButton>
                    <span className="text-xs text-gray-500 font-mono">
                      Page {historyPage} / {historyTotalPages}
                    </span>
                    <AdminButton
                      variant="secondary"
                      size="sm"
                      disabled={historyPage >= historyTotalPages}
                      onClick={() => void fetchHistory(historyPage + 1)}
                    >
                      Next
                    </AdminButton>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <ServerGroupFormModal
        key={`edit-${group.id}-${editModalOpen ? 'open' : 'closed'}`}
        isOpen={editModalOpen}
        mode="edit"
        initialGroup={group}
        onClose={() => setEditModalOpen(false)}
        onSaved={() => {
          addToast('success', 'Server Group Updated', 'Configuration saved.');
          void fetchGroup();
        }}
      />

      <SimulateAllocationModal
        isOpen={simModalOpen}
        onClose={() => setSimModalOpen(false)}
        result={simResult}
        isLoading={simLoading}
        error={simError}
        onRerun={() => void runSimulation()}
      />

      {/* Add Servers Modal */}
      <AdminModal
        isOpen={addServersOpen}
        onClose={() => setAddServersOpen(false)}
        title="Add Compatible Servers"
        subtitle={`Showing ${PROVIDER_LABELS[group.providerType] || group.providerType} servers not yet in this group.`}
        maxWidth="lg"
        footer={
          <>
            <AdminButton
              variant="secondary"
              size="md"
              onClick={() => setAddServersOpen(false)}
              disabled={isAddingServers}
            >
              Cancel
            </AdminButton>
            <AdminButton
              variant="primary"
              size="md"
              isLoading={isAddingServers}
              disabled={selectedServerIds.length === 0}
              onClick={() => void handleAddServersSubmit()}
            >
              Add Selected ({selectedServerIds.length})
            </AdminButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search compatible servers..."
                value={serverSearch}
                onChange={(e) => setServerSearch(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-lg pl-8 pr-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-[#e8702a]"
              />
            </div>
            <div>
              <input
                type="number"
                min={1}
                max={1000}
                value={initialPriority}
                onChange={(e) => setInitialPriority(Number(e.target.value))}
                placeholder="Priority (1)"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:border-[#e8702a]"
                title="Initial priority for selected servers (1 = highest)"
              />
            </div>
          </div>

          {filteredAvailableServers.length === 0 ? (
            <div className="p-6 text-center border border-gray-200 rounded-xl text-gray-400">
              No additional compatible servers available.
            </div>
          ) : (
            <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl max-h-72 overflow-y-auto">
              {filteredAvailableServers.map((s) => {
                const checked = selectedServerIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className="flex items-center justify-between gap-3 p-3 hover:bg-gray-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedServerIds((prev) =>
                            checked ? prev.filter((id) => id !== s.id) : [...prev, s.id],
                          )
                        }
                        className="h-4 w-4 accent-[#e8702a] rounded border-gray-300"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900 truncate">{s.name}</div>
                        <div className="text-[11px] font-mono text-gray-400 truncate">
                          {s.hostname} &bull; {s.usedAccounts}/{s.maxAccounts} ({s.utilizationPercent}%)
                        </div>
                      </div>
                    </div>
                    <AdminBadge
                      variant={s.status === 'ACTIVE' ? 'positive' : 'warning'}
                      size="sm"
                    >
                      {s.status}
                    </AdminBadge>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </AdminModal>

      {/* Assign Compatible Products Modal */}
      <AdminModal
        isOpen={productsModalOpen}
        onClose={() => setProductsModalOpen(false)}
        title="Assign Eligible Products"
        subtitle={`Select hosting products eligible for auto-allocation in ${group.name}.`}
        maxWidth="lg"
        footer={
          <>
            <AdminButton
              variant="secondary"
              size="md"
              onClick={() => setProductsModalOpen(false)}
              disabled={isSavingProducts}
            >
              Cancel
            </AdminButton>
            <AdminButton
              variant="primary"
              size="md"
              isLoading={isSavingProducts}
              onClick={() => void handleSaveProducts()}
            >
              Save Product Links
            </AdminButton>
          </>
        }
      >
        <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl max-h-80 overflow-y-auto">
          {availableProducts.map((p) => {
            const checked = selectedProductIds.includes(p.id);
            return (
              <label
                key={p.id}
                className={`flex items-center justify-between gap-3 p-3 ${
                  p.compatible ? 'hover:bg-gray-50 cursor-pointer' : 'opacity-50 cursor-not-allowed bg-gray-50/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    disabled={!p.compatible}
                    checked={checked}
                    onChange={() =>
                      setSelectedProductIds((prev) =>
                        checked ? prev.filter((id) => id !== p.id) : [...prev, p.id],
                      )
                    }
                    className="h-4 w-4 accent-[#e8702a] rounded border-gray-300"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-900 flex items-center gap-2">
                      <span>{p.name}</span>
                      <AdminBadge variant="neutral" size="sm">
                        {p.type}
                      </AdminBadge>
                    </div>
                    <p className="text-[11px] text-gray-400 truncate">
                      {p.compatible
                        ? p.tagline
                        : `Incompatible with ${group.serverType} group`}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-gray-700 shrink-0">
                  LKR {p.priceMonthlyLkr.toLocaleString()}
                </span>
              </label>
            );
          })}
        </div>
      </AdminModal>

      {/* Remove Member Confirmation Dialog */}
      <AdminConfirmDialog
        isOpen={!!memberToRemove}
        onClose={() => !isRemovingMember && setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        title="Remove Server from Group"
        description={`Remove "${memberToRemove?.server.name}" from "${group.name}"? The server itself and all existing customer accounts hosted on it will NOT be deleted or interrupted.`}
        confirmLabel="Remove from Group"
        cancelLabel="Cancel"
        isDestructive={true}
        isLoading={isRemovingMember}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed top-5 right-5 z-[200] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto border rounded-xl p-3 shadow-lg flex items-start gap-2.5 bg-white ${
                t.type === 'success' ? 'border-emerald-200' : 'border-rose-200'
              }`}
            >
              {t.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-semibold text-gray-900">{t.title}</h4>
                {t.description && (
                  <p className="text-[11px] text-gray-500 mt-0.5">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};