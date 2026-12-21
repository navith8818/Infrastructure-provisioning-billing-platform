'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { AdminTable, Column } from '@/components/ui/AdminTable';
import { AdminBadge } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminConfirmDialog } from '@/components/ui/AdminConfirmDialog';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import { ServerGroupFormModal } from '@/components/server-groups/ServerGroupFormModal';
import {
  PROVIDER_LABELS,
  STRATEGY_META,
  type ServerGroupListItem,
} from '@/types/server-groups';
import {
  Plus,
  RefreshCw,
  ArrowLeft,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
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

export const ServerGroupsPage: React.FC = () => {
  const router = useRouter();
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('server_groups.manage');

  const [groups, setGroups] = useState<ServerGroupListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [providerFilter, setProviderFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingGroup, setEditingGroup] = useState<ServerGroupListItem | null>(
    null,
  );

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<ServerGroupListItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    params.set('limit', '100');
    if (providerFilter !== 'ALL') params.set('providerType', providerFilter);
    if (statusFilter === 'ACTIVE') params.set('isActive', 'true');
    if (statusFilter === 'INACTIVE') params.set('isActive', 'false');
    return params.toString();
  }, [providerFilter, statusFilter]);

  const fetchGroups = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const res = await apiFetch<{ data: ServerGroupListItem[] }>(
        `/admin/server-groups?${buildQueryString()}`,
      );
      setGroups(res.data || []);
    } catch (err: unknown) {
      setLoadError(getErr(err, 'Failed to load server groups.'));
    } finally {
      setIsLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadError('');
      try {
        const res = await apiFetch<{ data: ServerGroupListItem[] }>(
          `/admin/server-groups?${buildQueryString()}`,
        );
        if (active) setGroups(res.data || []);
      } catch (err: unknown) {
        if (active) setLoadError(getErr(err, 'Failed to load server groups.'));
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [buildQueryString]);

  const handleDeleteGroup = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      const res = await apiFetch<{ message: string }>(
        `/admin/server-groups/${deleteTarget.id}`,
        { method: 'DELETE' },
      );
      addToast('success', 'Server Group Deleted', res.message);
      setDeleteTarget(null);
      await fetchGroups();
    } catch (err: unknown) {
      setDeleteError(getErr(err, 'Unable to delete server group.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const totalGroups = groups.length;
  const activeGroups = groups.filter((g) => g.isActive).length;
  const totalEligible = groups.reduce((acc, g) => acc + g.summary.eligibleServers, 0);
  const totalMembers = groups.reduce((acc, g) => acc + g.summary.totalServers, 0);
  const totalUsed = groups.reduce((acc, g) => acc + g.summary.usedCapacity, 0);
  const totalCap = groups.reduce((acc, g) => acc + g.summary.totalCapacity, 0);
  const overallPct = totalCap > 0 ? Math.round((totalUsed / totalCap) * 100) : 0;

  const columns: Column<ServerGroupListItem>[] = [
    {
      key: 'name',
      header: 'Group Name & Slug',
      sortable: true,
      render: (g) => (
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => router.push(`/server-groups/${g.id}`)}
            className="font-semibold text-gray-900 hover:text-[#e8702a] transition-colors cursor-pointer text-left"
          >
            {g.name}
          </button>
          <div className="text-[11px] font-mono text-gray-400">
            {g.slug}
            {g.region ? ` • ${g.region}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'providerType',
      header: 'Provider / Type',
      sortable: true,
      render: (g) => (
        <AdminBadge
          variant={
            g.providerType === 'HESTIACP'
              ? 'primary'
              : g.providerType === 'WHM_CPANEL'
                ? 'warning'
                : 'neutral'
          }
          size="sm"
        >
          {PROVIDER_LABELS[g.providerType] || g.providerType}
        </AdminBadge>
      ),
    },
    {
      key: 'allocationStrategy',
      header: 'Strategy',
      sortable: true,
      render: (g) => (
        <span className="text-xs font-medium text-gray-700">
          {STRATEGY_META[g.allocationStrategy]?.label ?? g.allocationStrategy}
        </span>
      ),
    },
    {
      key: 'servers',
      header: 'Servers',
      render: (g) => (
        <div className="font-mono text-xs">
          <span
            className={
              g.summary.eligibleServers > 0
                ? 'font-semibold text-emerald-700'
                : 'font-semibold text-rose-600'
            }
          >
            {g.summary.eligibleServers} eligible
          </span>
          <span className="text-gray-400"> / {g.summary.totalServers} total</span>
        </div>
      ),
    },
    {
      key: 'capacity',
      header: 'Capacity Utilization',
      render: (g) => {
        const pct = Math.min(100, g.summary.utilizationPercent);
        const overThreshold = pct >= g.capacityThresholdPercent;
        return (
          <div className="w-40 space-y-1">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="font-semibold text-gray-900">
                {g.summary.usedCapacity}/{g.summary.totalCapacity}
              </span>
              <span className={overThreshold ? 'text-rose-600 font-semibold' : 'text-gray-500'}>
                {pct}% (cap {g.capacityThresholdPercent}%)
              </span>
            </div>
            <div className="relative w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  overThreshold
                    ? 'bg-rose-500'
                    : pct >= g.capacityThresholdPercent - 10
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'linkedProducts',
      header: 'Products',
      className: 'text-center',
      render: (g) => (
        <span className="font-mono text-xs font-semibold text-gray-800">
          {g.summary.linkedProductsCount}
        </span>
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      sortable: true,
      render: (g) => (
        <AdminBadge variant={g.isActive ? 'positive' : 'neutral'} size="sm">
          {g.isActive ? 'Active' : 'Inactive'}
        </AdminBadge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (g) => (
        <div className="flex items-center justify-end gap-1">
          <AdminButton
            variant="ghost"
            size="sm"
            icon={<Eye size={12} />}
            onClick={() => router.push(`/server-groups/${g.id}`)}
          >
            View
          </AdminButton>
          {canManage && (
            <>
              <AdminButton
                variant="ghost"
                size="sm"
                icon={<Pencil size={12} />}
                onClick={() => {
                  setModalMode('edit');
                  setEditingGroup(g);
                  setModalOpen(true);
                }}
              >
                Edit
              </AdminButton>
              <AdminButton
                variant="ghost"
                size="sm"
                icon={<Trash2 size={12} />}
                className="text-gray-400 hover:text-rose-600 hover:bg-rose-50"
                onClick={() => {
                  setDeleteError('');
                  setDeleteTarget(g);
                }}
              >
                Delete
              </AdminButton>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="hover:text-gray-900 flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={13} /> Dashboard
            </button>
            <span>/</span>
            <span className="text-[#e8702a] font-semibold">Server Groups</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Server Groups & Auto-Allocation
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Organize compatible hosting nodes into automated allocation pools with capacity guardrails.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <AdminButton
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />}
            onClick={() => void fetchGroups()}
            disabled={isLoading}
          >
            Refresh
          </AdminButton>
          {canManage && (
            <AdminButton
              variant="primary"
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => {
                setModalMode('create');
                setEditingGroup(null);
                setModalOpen(true);
              }}
            >
              Create Server Group
            </AdminButton>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Total Groups"
          value={totalGroups}
          badge={{
            text: `${activeGroups} Active`,
            variant: activeGroups > 0 ? 'positive' : 'neutral',
          }}
        />
        <AdminMetricCard
          label="Eligible Member Nodes"
          value={`${totalEligible} / ${totalMembers}`}
          badge={{
            text: totalEligible > 0 ? 'Ready' : 'None Ready',
            variant: totalEligible > 0 ? 'positive' : 'warning',
          }}
        />
        <AdminMetricCard
          label="Pooled Capacity"
          value={`${totalUsed} / ${totalCap}`}
          badge={{
            text: `${overallPct}% Used`,
            variant: overallPct >= 85 ? 'negative' : overallPct >= 70 ? 'warning' : 'neutral',
          }}
        />
        <AdminMetricCard
          label="Mapped Products"
          value={groups.reduce((acc, g) => acc + g.summary.linkedProductsCount, 0)}
          badge={{ text: 'Eligibility', variant: 'primary' }}
        />
      </div>

      {loadError && (
        <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs flex items-center justify-between">
          <span>{loadError}</span>
          <AdminButton variant="secondary" size="sm" onClick={() => void fetchGroups()}>
            Retry
          </AdminButton>
        </div>
      )}

      {/* Groups Table */}
      <AdminTable
        data={groups}
        columns={columns}
        keyExtractor={(g) => g.id}
        isLoading={isLoading}
        searchPlaceholder="Search groups by name, slug, or region..."
        searchFilter={(g, q) =>
          g.name.toLowerCase().includes(q) ||
          g.slug.toLowerCase().includes(q) ||
          (g.region || '').toLowerCase().includes(q)
        }
        secondaryFilters={
          <div className="flex items-center gap-2">
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-[#e8702a]"
            >
              <option value="ALL">All Providers</option>
              <option value="HESTIACP">HestiaCP</option>
              <option value="WHM_CPANEL">WHM / cPanel</option>
              <option value="PROXMOX">Proxmox VE</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-[#e8702a]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        }
      />

      {/* Create / Edit Modal */}
      <ServerGroupFormModal
        key={`${modalMode}-${editingGroup?.id ?? 'new'}-${modalOpen ? 'open' : 'closed'}`}
        isOpen={modalOpen}
        mode={modalMode}
        initialGroup={editingGroup}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => {
          addToast(
            'success',
            modalMode === 'edit' ? 'Server Group Updated' : 'Server Group Created',
            `${saved.name} saved successfully.`,
          );
          void fetchGroups();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <AdminConfirmDialog
        key={deleteTarget?.id ?? 'delete-closed'}
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        onConfirm={handleDeleteGroup}
        title="Delete Server Group"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Underlying servers, hosted services, and historical audit logs will NOT be deleted.`}
        confirmLabel="Delete Group"
        cancelLabel="Cancel"
        isDestructive={true}
        isLoading={isDeleting}
        errorMessage={deleteError}
      />

      {/* Toast Notifications */}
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