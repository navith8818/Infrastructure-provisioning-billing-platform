// apps/admin-portal/src/components/pages/StaffManagementPage.tsx
'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AdminAuthContext';
import type { StaffRole } from '@/lib/auth-api';
import { AdminTable, Column } from '@/components/ui/AdminTable';
import { AdminBadge } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminDrawer } from '@/components/ui/AdminDrawer';
import {
  Plus,
  RefreshCw,
  ShieldAlert,
  Laptop,
  RotateCcw,
  Ban,
  AlertCircle,
} from 'lucide-react';

interface StaffSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'PENDING_VERIFICATION';
  department: string | null;
  jobTitle: string | null;
  activeSessionsCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

interface StaffSession {
  id: string;
  portalScope: string;
  ipAddress: string | null;
  userAgent: string | null;
  lastUsedAt: string;
  createdAt: string;
}

interface StaffDetail extends StaffSummary {
  permissions: string[];
  activeSessions: StaffSession[];
}

interface PermissionItem {
  id: string;
  key: string;
  module: string;
  description: string;
}

function getErr(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

export const StaffManagementPage: React.FC = () => {
  const { user, hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [staffList, setStaffList] = useState<StaffSummary[]>([]);
  const [catalog, setCatalog] = useState<PermissionItem[]>([]);
  const [roleDefaults, setRoleDefaults] = useState<Record<string, string[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  // Create Staff Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cFirstName, setCFirstName] = useState('');
  const [cLastName, setCLastName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPassword, setCPassword] = useState('');
  const [cRole, setCRole] = useState<StaffRole>('OPERATIONAL_STAFF');
  const [cDept, setCDept] = useState('');
  const [cPerms, setCPerms] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Detail & Permission Editor Drawer
  const [selected, setSelected] = useState<StaffDetail | null>(null);
  const [editRole, setEditRole] = useState<StaffRole>('OPERATIONAL_STAFF');
  const [editDept, setEditDept] = useState('');
  const [editPerms, setEditPerms] = useState<string[]>([]);

  // Revoke Access Modal
  const [revokeTarget, setRevokeTarget] = useState<StaffSummary | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [deactivateOnRevoke, setDeactivateOnRevoke] = useState(true);
  const [isRevoking, setIsRevoking] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setPageError('');
    try {
      const [staffRes, permRes] = await Promise.all([
        apiFetch<{ data: StaffSummary[] }>('/admin/staff'),
        apiFetch<{ data: PermissionItem[]; roleDefaults?: Record<string, string[]> }>(
          '/admin/staff/permissions-catalog',
        ),
      ]);
      setStaffList(staffRes.data || []);
      setCatalog(permRes.data || []);
      const defaults = permRes.roleDefaults || {};
      setRoleDefaults(defaults);
      setCPerms((prev) =>
        prev.length > 0 ? prev : defaults['OPERATIONAL_STAFF'] || [],
      );
    } catch (err: unknown) {
      setPageError(getErr(err, 'Failed to load staff accounts'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;

    (async () => {
      try {
        const [staffRes, permRes] = await Promise.all([
          apiFetch<{ data: StaffSummary[] }>('/admin/staff'),
          apiFetch<{ data: PermissionItem[]; roleDefaults?: Record<string, string[]> }>(
            '/admin/staff/permissions-catalog',
          ),
        ]);
        if (!active) return;
        setStaffList(staffRes.data || []);
        setCatalog(permRes.data || []);
        const defaults = permRes.roleDefaults || {};
        setRoleDefaults(defaults);
        setCPerms(defaults['OPERATIONAL_STAFF'] || []);
      } catch (err: unknown) {
        if (active) setPageError(getErr(err, 'Failed to load staff accounts'));
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isAdmin]);

  const groupedCatalog = useMemo(() => {
    return catalog.reduce<Record<string, PermissionItem[]>>((acc, item) => {
      acc[item.module] = acc[item.module] || [];
      acc[item.module].push(item);
      return acc;
    }, {});
  }, [catalog]);

  if (!isAdmin) {
    return (
      <div className="p-8 max-w-md mx-auto mt-12 bg-white border border-gray-200 rounded-2xl text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-gray-900">
          403 — Administrator Access Required
        </h2>
        <p className="text-xs text-gray-500">
          Only Super Administrators can manage staff roles, granular permissions, and access revocation.
        </p>
      </div>
    );
  }

  const openCreateModal = () => {
    setFormError('');
    setCRole('OPERATIONAL_STAFF');
    setCPerms(roleDefaults['OPERATIONAL_STAFF'] || []);
    setCreateOpen(true);
  };

  const openManageDrawer = async (row: StaffSummary) => {
    try {
      const res = await apiFetch<{ data: StaffDetail }>(`/admin/staff/${row.id}`);
      setSelected(res.data);
      setEditRole(res.data.role);
      setEditDept(res.data.department || '');
      setEditPerms(res.data.permissions || []);
    } catch (err: unknown) {
      setPageError(getErr(err, 'Unable to load staff details'));
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIsSaving(true);
    try {
      await apiFetch('/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          firstName: cFirstName.trim(),
          lastName: cLastName.trim(),
          email: cEmail.trim(),
          password: cPassword,
          role: cRole,
          department: cDept.trim() || undefined,
          permissions: cRole === 'ADMIN' ? undefined : cPerms,
        }),
      });
      setCreateOpen(false);
      setCFirstName('');
      setCLastName('');
      setCEmail('');
      setCPassword('');
      setCDept('');
      setCPerms(roleDefaults['OPERATIONAL_STAFF'] || []);
      await loadData();
    } catch (err: unknown) {
      setFormError(getErr(err, 'Failed to create staff account'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveStaffEdits = async () => {
    if (!selected) return;
    setIsSaving(true);
    try {
      const res = await apiFetch<{ data: StaffDetail }>(`/admin/staff/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: editRole,
          department: editDept,
          permissions: editRole === 'ADMIN' ? undefined : editPerms,
        }),
      });
      setSelected(res.data);
      await loadData();
    } catch (err: unknown) {
      setPageError(getErr(err, 'Failed to update staff permissions'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleRevokeAll = async () => {
    if (!revokeTarget || revokeReason.trim().length < 5) return;
    setIsRevoking(true);
    try {
      await apiFetch(`/admin/staff/${revokeTarget.id}/revoke-access`, {
        method: 'POST',
        body: JSON.stringify({
          reason: revokeReason.trim(),
          deactivateAccount: deactivateOnRevoke,
        }),
      });
      setRevokeTarget(null);
      setRevokeReason('');
      setSelected(null);
      await loadData();
    } catch (err: unknown) {
      setPageError(getErr(err, 'Failed to revoke access'));
    } finally {
      setIsRevoking(false);
    }
  };

  const handleRevokeSession = async (staffId: string, sessionId: string) => {
    await apiFetch(`/admin/staff/${staffId}/sessions/${sessionId}`, { method: 'DELETE' });
    if (selected?.id === staffId) {
      const res = await apiFetch<{ data: StaffDetail }>(`/admin/staff/${staffId}`);
      setSelected(res.data);
    }
    await loadData();
  };

  const handleReactivate = async (staffId: string) => {
    await apiFetch(`/admin/staff/${staffId}/reactivate`, { method: 'POST' });
    setSelected(null);
    await loadData();
  };

  const togglePerm = (list: string[], setter: (v: string[]) => void, key: string) => {
    setter(list.includes(key) ? list.filter((p) => p !== key) : [...list, key]);
  };

  const columns: Column<StaffSummary>[] = [
    {
      key: 'firstName',
      header: 'Staff Member',
      sortable: true,
      render: (s) => (
        <div>
          <div className="font-semibold text-gray-900">
            {s.firstName} {s.lastName}
          </div>
          <div className="text-[11px] text-gray-500 font-mono">{s.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      render: (s) => (
        <AdminBadge
          variant={
            s.role === 'ADMIN'
              ? 'negative'
              : s.role === 'BILLING_STAFF'
                ? 'warning'
                : s.role === 'SUPPORT_AGENT'
                  ? 'positive'
                  : 'primary'
          }
        >
          {s.role.replace(/_/g, ' ')}
        </AdminBadge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <AdminBadge variant={s.status === 'ACTIVE' ? 'positive' : 'negative'}>
          {s.status}
        </AdminBadge>
      ),
    },
    {
      key: 'activeSessionsCount',
      header: 'Active Sessions',
      render: (s) => (
        <span className="font-mono font-semibold text-gray-900">
          {s.activeSessionsCount}
        </span>
      ),
    },
    {
      key: 'lastLoginAt',
      header: 'Last Login',
      render: (s) => (
        <span className="text-[11px] text-gray-500">
          {s.lastLoginAt ? new Date(s.lastLoginAt).toLocaleString() : 'Never'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1.5">
          <AdminButton variant="secondary" size="sm" onClick={() => openManageDrawer(s)}>
            Manage
          </AdminButton>
          {s.id !== user?.id && s.status === 'ACTIVE' && (
            <AdminButton
              variant="ghost"
              size="sm"
              icon={<Ban size={12} />}
              className="text-gray-500 hover:text-rose-600 hover:bg-rose-50"
              onClick={() => {
                setRevokeReason('');
                setDeactivateOnRevoke(true);
                setRevokeTarget(s);
              }}
            >
              Revoke Access
            </AdminButton>
          )}
          {s.status !== 'ACTIVE' && (
            <AdminButton
              variant="secondary"
              size="sm"
              icon={<RotateCcw size={12} />}
              onClick={() => handleReactivate(s.id)}
            >
              Reactivate
            </AdminButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Staff & Access Control
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Manage internal staff roles, granular permissions, active sessions, and immediate access revocation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminButton
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />}
            onClick={loadData}
          >
            Refresh
          </AdminButton>
          <AdminButton
            variant="primary"
            size="sm"
            icon={<Plus size={14} />}
            onClick={openCreateModal}
          >
            Add Staff
          </AdminButton>
        </div>
      </div>

      {pageError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle size={14} /> {pageError}
        </div>
      )}

      <AdminTable
        data={staffList}
        columns={columns}
        keyExtractor={(s) => s.id}
        isLoading={isLoading}
        searchPlaceholder="Search staff by name or email..."
        searchFilter={(s, q) =>
          `${s.firstName} ${s.lastName} ${s.email}`.toLowerCase().includes(q)
        }
      />

      {/* Centered Create Staff Modal */}
      <AdminModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Provision Staff Account"
        subtitle="Creates a unified staff account with role-based and granular permissions."
        maxWidth="xl"
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton variant="primary" isLoading={isSaving} onClick={handleCreateStaff}>
              Create Staff
            </AdminButton>
          </>
        }
      >
        <form onSubmit={handleCreateStaff} className="space-y-4">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">First Name *</label>
              <input
                required
                value={cFirstName}
                onChange={(e) => setCFirstName(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Last Name *</label>
              <input
                required
                value={cLastName}
                onChange={(e) => setCLastName(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Work Email *</label>
              <input
                type="email"
                required
                value={cEmail}
                onChange={(e) => setCEmail(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Temporary Password *
              </label>
              <input
                type="password"
                required
                minLength={10}
                value={cPassword}
                onChange={(e) => setCPassword(e.target.value)}
                placeholder="Min 10 chars, upper, lower, digit, symbol"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Role *</label>
              <select
                value={cRole}
                onChange={(e) => {
                  const nextRole = e.target.value as StaffRole;
                  setCRole(nextRole);
                  setCPerms(roleDefaults[nextRole] || []);
                }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs"
              >
                <option value="OPERATIONAL_STAFF">
                  Operational Staff (Permission-Scoped)
                </option>
                <option value="SUPPORT_AGENT">Support Agent</option>
                <option value="BILLING_STAFF">Billing Staff</option>
                <option value="ADMIN">Administrator (Full Access)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Department</label>
              <input
                value={cDept}
                onChange={(e) => setCDept(e.target.value)}
                placeholder="e.g. Cloud Operations"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs"
              />
            </div>
          </div>

          {cRole !== 'ADMIN' && (
            <div className="pt-3 border-t border-gray-100 space-y-2">
              <div className="text-[11px] font-semibold uppercase text-gray-400">
                Role Defaults & Granular Permission Grants
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-56 overflow-y-auto pr-1">
                {Object.entries(groupedCatalog).map(([mod, items]) => (
                  <div key={mod} className="border border-gray-100 rounded-lg p-2.5 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-gray-500">{mod}</div>
                    {items.map((p) => (
                      <label
                        key={p.key}
                        title={p.description}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={cPerms.includes(p.key)}
                          onChange={() => togglePerm(cPerms, setCPerms, p.key)}
                          className="accent-[#e8702a]"
                        />
                        <span className="font-mono text-[11px] text-gray-800">{p.key}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      </AdminModal>

      {/* Staff Detail, Permission Override & Active Sessions Drawer */}
      <AdminDrawer
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.firstName} ${selected.lastName}` : 'Staff Details'}
        subtitle={selected?.email}
        width="xl"
        footer={
          selected && (
            <div className="w-full flex items-center justify-between">
              {selected.id !== user?.id && selected.status === 'ACTIVE' ? (
                <AdminButton
                  variant="danger"
                  size="sm"
                  icon={<Ban size={13} />}
                  onClick={() => {
                    setRevokeReason('');
                    setDeactivateOnRevoke(true);
                    setRevokeTarget(selected);
                  }}
                >
                  Revoke All Access
                </AdminButton>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <AdminButton variant="secondary" size="sm" onClick={() => setSelected(null)}>
                  Close
                </AdminButton>
                <AdminButton
                  variant="primary"
                  size="sm"
                  isLoading={isSaving}
                  onClick={handleSaveStaffEdits}
                >
                  Save Changes
                </AdminButton>
              </div>
            </div>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Role</label>
                <select
                  value={editRole}
                  disabled={selected.id === user?.id}
                  onChange={(e) => {
                    const nextRole = e.target.value as StaffRole;
                    setEditRole(nextRole);
                    setEditPerms(roleDefaults[nextRole] || []);
                  }}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs disabled:bg-gray-50"
                >
                  <option value="OPERATIONAL_STAFF">
                    Operational Staff (Permission-Scoped)
                  </option>
                  <option value="SUPPORT_AGENT">Support Agent</option>
                  <option value="BILLING_STAFF">Billing Staff</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Department</label>
                <input
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>
            </div>

            {editRole !== 'ADMIN' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase text-gray-400">
                    Effective Permissions
                  </span>
                  <span className="text-[11px] text-amber-700">
                    Removing permissions immediately invalidates active sessions.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto">
                  {Object.entries(groupedCatalog).map(([mod, items]) => (
                    <div key={mod} className="border border-gray-100 rounded-lg p-2.5 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-gray-500">{mod}</div>
                      {items.map((p) => (
                        <label
                          key={p.key}
                          title={p.description}
                          className="flex items-center gap-2 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={editPerms.includes(p.key)}
                            onChange={() => togglePerm(editPerms, setEditPerms, p.key)}
                            className="accent-[#e8702a]"
                          />
                          <span className="font-mono text-[11px]">{p.key}</span>
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Sessions */}
            <div className="space-y-2 pt-3 border-t border-gray-100">
              <div className="text-[11px] font-semibold uppercase text-gray-400 flex items-center gap-1.5">
                <Laptop size={13} /> Active Sessions ({selected.activeSessions.length})
              </div>
              {selected.activeSessions.length === 0 ? (
                <p className="text-xs text-gray-400">No active sessions.</p>
              ) : (
                <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                  {selected.activeSessions.map((sess) => (
                    <div key={sess.id} className="p-3 flex items-center justify-between gap-2 bg-white">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-gray-900 truncate">
                          {sess.userAgent || 'Unknown device'}
                        </div>
                        <div className="text-[11px] text-gray-400 font-mono">
                          IP: {sess.ipAddress || 'n/a'} • Last used:{' '}
                          {new Date(sess.lastUsedAt).toLocaleString()}
                        </div>
                      </div>
                      <AdminButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleRevokeSession(selected.id, sess.id)}
                      >
                        Revoke
                      </AdminButton>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </AdminDrawer>

      {/* Centered Immediate Revoke Access Confirmation Modal (Neutral Cancel Button) */}
      <AdminModal
        isOpen={!!revokeTarget}
        onClose={() => !isRevoking && setRevokeTarget(null)}
        title="Revoke Staff Access Immediately"
        subtitle={
          revokeTarget
            ? `${revokeTarget.firstName} ${revokeTarget.lastName} (${revokeTarget.email})`
            : undefined
        }
        maxWidth="md"
        footer={
          <>
            <AdminButton
              variant="secondary"
              onClick={() => setRevokeTarget(null)}
              disabled={isRevoking}
            >
              Cancel
            </AdminButton>
            <AdminButton
              variant="danger"
              isLoading={isRevoking}
              disabled={revokeReason.trim().length < 5}
              onClick={handleRevokeAll}
            >
              Confirm Revoke Access
            </AdminButton>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-gray-600 leading-relaxed">
            This will immediately terminate all active REST sessions, invalidate unexpired JWT tokens, and disconnect active WebSockets for this account.
          </p>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Revocation Reason (Recorded in Audit Log) *
            </label>
            <textarea
              rows={3}
              required
              placeholder="e.g. Employee offboarding / suspected credential compromise"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#e8702a]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={deactivateOnRevoke}
              onChange={(e) => setDeactivateOnRevoke(e.target.checked)}
              className="accent-[#e8702a]"
            />
            <span>Also deactivate staff account (prevents future sign-in until reactivated)</span>
          </label>
        </div>
      </AdminModal>
    </div>
  );
};