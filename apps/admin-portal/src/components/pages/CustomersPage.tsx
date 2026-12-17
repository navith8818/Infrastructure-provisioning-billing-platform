// apps/admin-portal/src/components/pages/CustomersPage.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Inbox,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { AdminBadge, type BadgeVariant } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import {
  ReactivateCustomerModal,
  SuspendCustomerModal,
} from '@/components/customers/CustomerActionModals';
import {
  downloadCustomersCsv,
  fetchCustomers,
  type CustomerAccountStatus,
  type CustomerListItem,
  type CustomerSortField,
} from '@/lib/customers-api';

const PAGE_LIMIT = 15;

const STATUS_OPTIONS: Array<{ value: CustomerAccountStatus | ''; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'PENDING_VERIFICATION', label: 'Pending Verification' },
  { value: 'DEACTIVATED', label: 'Deactivated' },
];

function getStatusBadgeVariant(status: CustomerAccountStatus): BadgeVariant {
  switch (status) {
    case 'ACTIVE':
      return 'positive';
    case 'SUSPENDED':
      return 'negative';
    case 'PENDING_VERIFICATION':
      return 'warning';
    case 'DEACTIVATED':
    default:
      return 'neutral';
  }
}

function formatStatusLabel(status: CustomerAccountStatus): string {
  return status.replace(/_/g, ' ');
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getInitials(firstName: string, lastName: string, email: string): string {
  const a = firstName.trim().charAt(0);
  const b = lastName.trim().charAt(0);
  if (a || b) return `${a}${b}`.toUpperCase();
  return email.trim().charAt(0).toUpperCase() || 'C';
}

export const CustomersPage: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { hasPermission } = useAdminAuth();

  const canRead = hasPermission('customers.read');
  const canExport = hasPermission('customers.export');
  const canSuspend = hasPermission('customers.suspend');

  // Read filters/sorting/pagination from URL so refresh & back navigation preserve state
  const urlSearch = searchParams.get('search') || '';
  const statusFilter = (searchParams.get('status') || '') as
    | CustomerAccountStatus
    | '';
  const registeredFrom = searchParams.get('registeredFrom') || '';
  const registeredTo = searchParams.get('registeredTo') || '';
  const sortBy = (searchParams.get('sortBy') || 'createdAt') as CustomerSortField;
  const sortOrder = (searchParams.get('sortOrder') === 'asc'
    ? 'asc'
    : 'desc') as 'asc' | 'desc';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  // Derived draft state for search input (stays synced with browser Back/Forward without useEffect)
  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string }>(
    () => ({ base: urlSearch, value: urlSearch }),
  );
  const searchInput =
    searchDraft.base === urlSearch ? searchDraft.value : urlSearch;

  // Data state
  const [items, setItems] = useState<CustomerListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(canRead);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Action feedback & quick modals
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<CustomerListItem | null>(null);
  const [reactivateTarget, setReactivateTarget] =
    useState<CustomerListItem | null>(null);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const updateUrlParams = useCallback(
    (updates: Record<string, string | number | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '' || value === undefined) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      }
      const qs = next.toString();
      setIsLoading(true);
      setError(null);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Debounce search input -> URL sync
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;
    const timer = setTimeout(() => {
      updateUrlParams({ search: trimmed || null, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateUrlParams]);

  // Fetch customer list asynchronously
  useEffect(() => {
    if (!canRead) return;
    let isMounted = true;

    (async () => {
      try {
        const res = await fetchCustomers({
          page,
          limit: PAGE_LIMIT,
          search: urlSearch || undefined,
          status: statusFilter || undefined,
          registeredFrom: registeredFrom || undefined,
          registeredTo: registeredTo || undefined,
          sortBy,
          sortOrder,
        });
        if (isMounted) {
          setItems(res.items);
          setTotal(res.total);
          setTotalPages(Math.max(1, res.totalPages));
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load customer records.',
          );
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [
    canRead,
    page,
    urlSearch,
    statusFilter,
    registeredFrom,
    registeredTo,
    sortBy,
    sortOrder,
    reloadTick,
  ]);

  const handleRefresh = () => {
    setIsLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  };

  const handleSort = (field: CustomerSortField) => {
    if (sortBy === field) {
      updateUrlParams({
        sortOrder: sortOrder === 'asc' ? 'desc' : 'asc',
        page: 1,
      });
    } else {
      updateUrlParams({
        sortBy: field,
        sortOrder: field === 'createdAt' ? 'desc' : 'asc',
        page: 1,
      });
    }
  };

  const hasActiveFilters = Boolean(
    urlSearch || statusFilter || registeredFrom || registeredTo,
  );

  const handleClearFilters = () => {
    setSearchDraft({ base: '', value: '' });
    updateUrlParams({
      search: null,
      status: null,
      registeredFrom: null,
      registeredTo: null,
      page: 1,
    });
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      await downloadCustomersCsv({
        search: urlSearch || undefined,
        status: statusFilter || undefined,
        registeredFrom: registeredFrom || undefined,
        registeredTo: registeredTo || undefined,
        sortBy,
        sortOrder,
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to export CSV file.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const renderSortIcon = (field: CustomerSortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#e8702a]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#e8702a]" />
    );
  };

  // Summary counts from current result set
  const activeCount = items.filter((c) => c.status === 'ACTIVE').length;
  const verifiedCount = items.filter((c) => c.emailVerified).length;
  const suspendedCount = items.filter(
    (c) => c.status === 'SUSPENDED' || c.isSuspended,
  ).length;

  if (!canRead) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center max-w-lg mx-auto mt-10">
        <AlertCircle className="w-9 h-9 text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-bold text-gray-900">Access Restricted</h2>
        <p className="text-sm text-gray-500 mt-1">
          You do not have permission to view customer records.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1.5">
            <Link
              href="/"
              className="hover:text-gray-900 inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </Link>
            <span>/</span>
            <span className="text-[#e8702a] font-semibold">Customers</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
              Customer Directory
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#fcf5f1] border border-[#e8702a]/25 text-xs font-bold text-[#e8702a] font-mono">
              {total}
            </span>
          </div>
          <p className="text-sm text-gray-600 mt-1">
            Manage customer accounts, billing details, login access, and cross-module records.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <AdminButton
            variant="secondary"
            size="lg"
            icon={
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
              />
            }
            onClick={handleRefresh}
            disabled={isLoading}
          >
            Refresh
          </AdminButton>

          {canExport && (
            <AdminButton
              variant="primary"
              size="lg"
              icon={<Download className="w-4 h-4" />}
              isLoading={isExporting}
              onClick={handleExportCsv}
            >
              Export CSV
            </AdminButton>
          )}
        </div>
      </div>

      {/* KPI Metric Cards Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Total Customers"
          value={total}
          subtext="Matching current filter criteria"
          icon={<Users className="w-4 h-4 text-[#e8702a]" />}
          onClick={() => updateUrlParams({ status: null, page: 1 })}
        />
        <AdminMetricCard
          label="Active Accounts"
          value={activeCount}
          badge={{ text: 'On page', variant: 'positive' }}
          subtext="Click to filter active accounts"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
          onClick={() => updateUrlParams({ status: 'ACTIVE', page: 1 })}
        />
        <AdminMetricCard
          label="Email Verified"
          value={verifiedCount}
          badge={{ text: 'Verified', variant: 'primary' }}
          subtext="Verified customer emails on page"
          icon={<ShieldCheck className="w-4 h-4 text-[#e8702a]" />}
        />
        <AdminMetricCard
          label="Login Suspended"
          value={suspendedCount}
          badge={
            suspendedCount > 0
              ? { text: 'Restricted', variant: 'negative' }
              : { text: 'Clear', variant: 'neutral' }
          }
          subtext="Click to filter suspended logins"
          icon={<Lock className="w-4 h-4 text-rose-500" />}
          onClick={() => updateUrlParams({ status: 'SUSPENDED', page: 1 })}
        />
      </div>

      {/* Action Success Banner */}
      {actionBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Export Error Banner */}
      {exportError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{exportError}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="text-rose-600 hover:text-rose-800 cursor-pointer"
            aria-label="Dismiss export error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Card: Filters + Table + Pagination */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden">
        {/* Filter & Search Bar */}
        <div className="p-5 sm:p-6 border-b border-gray-100 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* Debounced Search */}
            <div className="md:col-span-5">
              <label
                htmlFor="customer-search"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Search Customers
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="customer-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) =>
                    setSearchDraft({ base: urlSearch, value: e.target.value })
                  }
                  placeholder="Name, email, company, or customer ID..."
                  className="w-full bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 rounded-xl py-2.5 pl-10 pr-3.5 text-sm font-medium text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a] transition-all"
                />
              </div>
            </div>

            {/* Status Filter */}
            <div className="md:col-span-2">
              <label
                htmlFor="customer-status"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Account Status
              </label>
              <select
                id="customer-status"
                value={statusFilter}
                onChange={(e) =>
                  updateUrlParams({ status: e.target.value || null, page: 1 })
                }
                className="w-full bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 rounded-xl py-2.5 px-3 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a] transition-all"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value || 'ALL'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Registered From */}
            <div className="md:col-span-2">
              <label
                htmlFor="registered-from"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Registered From
              </label>
              <input
                id="registered-from"
                type="date"
                value={registeredFrom}
                onChange={(e) =>
                  updateUrlParams({
                    registeredFrom: e.target.value || null,
                    page: 1,
                  })
                }
                className="w-full bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 rounded-xl py-2 px-3 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a] transition-all"
              />
            </div>

            {/* Registered To */}
            <div className="md:col-span-2">
              <label
                htmlFor="registered-to"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Registered To
              </label>
              <input
                id="registered-to"
                type="date"
                value={registeredTo}
                onChange={(e) =>
                  updateUrlParams({
                    registeredTo: e.target.value || null,
                    page: 1,
                  })
                }
                className="w-full bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 rounded-xl py-2 px-3 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a] transition-all"
              />
            </div>

            {/* Clear Filters */}
            <div className="md:col-span-1 flex justify-end">
              {hasActiveFilters && (
                <AdminButton
                  variant="outline"
                  size="lg"
                  icon={<X className="w-3.5 h-3.5" />}
                  onClick={handleClearFilters}
                  className="w-full"
                >
                  Clear
                </AdminButton>
              )}
            </div>
          </div>
        </div>

        {/* Fetch Error Banner */}
        {error && (
          <div
            role="alert"
            className="mx-6 my-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
            <AdminButton variant="secondary" size="md" onClick={handleRefresh}>
              Retry
            </AdminButton>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-600 font-bold tracking-wider uppercase text-xs select-none">
                <th className="py-3.5 px-6">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1.5 hover:text-gray-900 cursor-pointer"
                  >
                    <span>Customer</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th className="py-3.5 px-6">
                  <button
                    type="button"
                    onClick={() => handleSort('email')}
                    className="inline-flex items-center gap-1.5 hover:text-gray-900 cursor-pointer"
                  >
                    <span>Email &amp; Verification</span>
                    {renderSortIcon('email')}
                  </button>
                </th>
                <th className="py-3.5 px-6">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1.5 hover:text-gray-900 cursor-pointer"
                  >
                    <span>Account Status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-3.5 px-6">
                  <button
                    type="button"
                    onClick={() => handleSort('createdAt')}
                    className="inline-flex items-center gap-1.5 hover:text-gray-900 cursor-pointer"
                  >
                    <span>Member Since</span>
                    {renderSortIcon('createdAt')}
                  </button>
                </th>
                <th className="py-3.5 px-6">Services &amp; Orders</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 text-gray-800">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gray-200 shrink-0" />
                        <div>
                          <div className="h-4 w-36 bg-gray-200 rounded mb-1.5" />
                          <div className="h-3 w-24 bg-gray-100 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="h-4 w-48 bg-gray-200 rounded mb-1.5" />
                      <div className="h-3 w-20 bg-gray-100 rounded" />
                    </td>
                    <td className="py-4 px-6">
                      <div className="h-6 w-24 bg-gray-200 rounded" />
                    </td>
                    <td className="py-4 px-6">
                      <div className="h-4 w-28 bg-gray-200 rounded" />
                    </td>
                    <td className="py-4 px-6">
                      <div className="h-4 w-32 bg-gray-200 rounded" />
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="h-8 w-24 bg-gray-200 rounded ml-auto" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-gray-500">
                    <div className="w-12 h-12 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center mx-auto mb-3 text-gray-400">
                      <Inbox className="w-6 h-6" />
                    </div>
                    <p className="font-semibold text-gray-900 text-sm mb-1">
                      No customers found
                    </p>
                    <p className="text-xs text-gray-500 max-w-sm mx-auto">
                      {hasActiveFilters
                        ? 'Try adjusting or clearing your search and date filters.'
                        : 'No registered customer accounts exist yet.'}
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((customer) => {
                  const isSuspended =
                    customer.status === 'SUSPENDED' || customer.isSuspended;

                  return (
                    <tr
                      key={customer.id}
                      className="hover:bg-[#fcf5f1]/40 transition-colors"
                    >
                      {/* Customer Avatar + Name + Company + ID */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#fcf5f1] border border-[#e8702a]/25 text-[#e8702a] font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(
                              customer.firstName,
                              customer.lastName,
                              customer.email,
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/customers/${customer.id}`}
                                className="font-semibold text-gray-900 hover:text-[#e8702a] transition-colors truncate"
                              >
                                {customer.fullName || 'Unnamed Customer'}
                              </Link>
                              {customer.companyName && (
                                <span className="text-xs text-gray-400 truncate max-w-[150px]">
                                  ({customer.companyName})
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-mono text-gray-400 mt-0.5">
                              {customer.id.slice(0, 8)}…{customer.id.slice(-4)}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Email & Verification */}
                      <td className="py-4 px-6">
                        <div className="text-gray-900 font-medium">
                          {customer.email}
                        </div>
                        <div className="mt-1">
                          {customer.emailVerified ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Unverified
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Account Status */}
                      <td className="py-4 px-6">
                        <div className="space-y-1">
                          <AdminBadge
                            variant={getStatusBadgeVariant(customer.status)}
                            size="md"
                          >
                            {formatStatusLabel(customer.status)}
                          </AdminBadge>
                          {isSuspended && (
                            <div className="text-[11px] font-semibold text-rose-600">
                              Login Suspended
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Member Since */}
                      <td className="py-4 px-6 text-gray-700 whitespace-nowrap font-medium">
                        {formatDate(customer.createdAt)}
                      </td>

                      {/* Quick Stats */}
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-800 font-semibold">
                            {customer.counts.activeServices} Service
                            {customer.counts.activeServices === 1 ? '' : 's'}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 font-medium">
                            {customer.counts.orders} Order
                            {customer.counts.orders === 1 ? '' : 's'}
                          </span>
                        </div>
                      </td>

                      {/* Row Actions */}
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/customers/${customer.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-[#fcf5f1] hover:border-[#e8702a]/40 hover:text-[#e8702a] text-xs font-semibold text-gray-700 transition-colors"
                          >
                            <span>Inspect</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>

                          {canSuspend && (
                            <AdminButton
                              variant={isSuspended ? 'primary' : 'secondary'}
                              size="md"
                              onClick={() =>
                                isSuspended
                                  ? setReactivateTarget(customer)
                                  : setSuspendTarget(customer)
                              }
                              title={
                                isSuspended
                                  ? 'Reactivate customer login'
                                  : 'Suspend customer login'
                              }
                              aria-label={
                                isSuspended
                                  ? `Reactivate ${customer.fullName}`
                                  : `Suspend ${customer.fullName}`
                              }
                            >
                              {isSuspended ? (
                                <Unlock className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                            </AdminButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Footer */}
        {!isLoading && total > 0 && (
          <div className="p-4 px-6 border-t border-gray-100 bg-gray-50/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-gray-600 font-medium">
            <div>
              Showing{' '}
              <span className="font-bold text-gray-900 font-mono">
                {(page - 1) * PAGE_LIMIT + 1}
              </span>{' '}
              to{' '}
              <span className="font-bold text-gray-900 font-mono">
                {Math.min(page * PAGE_LIMIT, total)}
              </span>{' '}
              of{' '}
              <span className="font-bold text-gray-900 font-mono">{total}</span>{' '}
              customers
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateUrlParams({ page: Math.max(1, page - 1) })}
                disabled={page <= 1}
                className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4 text-gray-700" />
              </button>
              <span className="px-2 text-xs font-semibold text-gray-700">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateUrlParams({ page: Math.min(totalPages, page + 1) })
                }
                disabled={page >= totalPages}
                className="p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4 text-gray-700" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Suspend / Reactivate Modals from Table Row */}
      {canSuspend && suspendTarget && (
        <SuspendCustomerModal
          isOpen
          onClose={() => setSuspendTarget(null)}
          customerId={suspendTarget.id}
          customerName={suspendTarget.fullName || suspendTarget.email}
          customerEmail={suspendTarget.email}
          onSuspended={(msg) => {
            setActionBanner(msg);
            handleRefresh();
          }}
        />
      )}

      {canSuspend && reactivateTarget && (
        <ReactivateCustomerModal
          isOpen
          onClose={() => setReactivateTarget(null)}
          customerId={reactivateTarget.id}
          customerName={reactivateTarget.fullName || reactivateTarget.email}
          customerEmail={reactivateTarget.email}
          onReactivated={(msg) => {
            setActionBanner(msg);
            handleRefresh();
          }}
        />
      )}
    </div>
  );
};