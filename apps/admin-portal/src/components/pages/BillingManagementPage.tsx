'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Download,
  Eye,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import { AdminButton } from '@/components/ui/AdminButton';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { apiFetch, getApiAccessToken } from '@/lib/api';

interface BillingRow {
  id: string;
  invoiceNumber: string;
  chargeType: 'INITIAL' | 'RECURRING' | 'ADJUSTMENT';
  billingCycle: string;
  currency: string;
  amount: number;
  paidAmount: number;
  outstandingBalance: number;
  status: string;
  isOverdue: boolean;
  dueDate: string;
  paidAt: string | null;
  customer: { id: string; name: string; email: string };
  service: { id: string; domain: string; planName: string; status: string } | null;
}

const formatMoney = (amount: number, currency = 'LKR') =>
  `${currency} ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const statusBadge = (status: string, isOverdue: boolean) => {
  if (isOverdue) return 'bg-rose-50 text-rose-700 border-rose-200';
  switch (status) {
    case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'OVERDUE':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'UNPAID':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-gray-100 text-gray-600 border-gray-200';
  }
};

export const BillingManagementPage: React.FC = () => {
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('invoices.manage');
  const canExport = hasPermission('invoices.export');

  const [rows, setRows] = useState<BillingRow[]>([]);
  const [summary, setSummary] = useState({
    totalOutstanding: 0,
    unpaidInvoicesCount: 0,
    overdueInvoicesCount: 0,
    totalCollected: 0,
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [chargeTypeFilter, setChargeTypeFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const [selectedDetail, setSelectedDetail] = useState<any | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);

  const [newDueDate, setNewDueDate] = useState('');
  const [dateReason, setDateReason] = useState('');
  const [adjType, setAdjType] = useState<'CREDIT' | 'DEBIT' | 'DISCOUNT' | 'WAIVER'>('CREDIT');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [isMutating, setIsMutating] = useState(false);

  const buildQueryString = useCallback(
    (includePaging = true) => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (chargeTypeFilter) params.set('chargeType', chargeTypeFilter);
      if (overdueOnly) params.set('overdueOnly', 'true');
      if (includePaging) {
        params.set('page', String(page));
        params.set('limit', '20');
      }
      return params.toString();
    },
    [search, statusFilter, chargeTypeFilter, overdueOnly, page],
  );

  const loadInvoices = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      const qs = buildQueryString(true);
      const res = await apiFetch<{ success: boolean; data: any }>(
        `/admin/billing/invoices?${qs}`,
      );
      setRows(res.data.items);
      setSummary(res.data.summary);
      setTotalPages(res.data.pagination.totalPages);
    } catch (err: any) {
      setError(err.message || 'Failed to load billing records.');
    } finally {
      setIsLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const openDetails = async (id: string) => {
    setIsDetailLoading(true);
    setActionMessage('');
    setActionError('');
    try {
      const res = await apiFetch<{ success: boolean; data: any }>(
        `/admin/billing/invoices/${id}`,
      );
      setSelectedDetail(res.data);
      setNewDueDate(res.data.dueDate.slice(0, 10));
      setDateReason('');
      setAdjAmount('');
      setAdjReason('');
    } catch (err: any) {
      setError(err.message || 'Failed to load invoice details.');
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleUpdateDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setIsMutating(true);
    setActionError('');
    setActionMessage('');
    try {
      await apiFetch(`/admin/billing/invoices/${selectedDetail.id}/dates`, {
        method: 'PATCH',
        body: JSON.stringify({
          dueDate: new Date(newDueDate).toISOString(),
          reason: dateReason.trim(),
        }),
      });
      setActionMessage('Billing due date updated.');
      await Promise.all([openDetails(selectedDetail.id), loadInvoices()]);
    } catch (err: any) {
      setActionError(err.message || 'Could not update billing dates.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleApplyAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setIsMutating(true);
    setActionError('');
    setActionMessage('');
    try {
      await apiFetch(`/admin/billing/invoices/${selectedDetail.id}/adjustments`, {
        method: 'POST',
        body: JSON.stringify({
          type: adjType,
          amount: Number(adjAmount),
          reason: adjReason.trim(),
        }),
      });
      setActionMessage('Billing adjustment applied and audited.');
      await Promise.all([openDetails(selectedDetail.id), loadInvoices()]);
    } catch (err: any) {
      setActionError(err.message || 'Could not apply billing adjustment.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const qs = buildQueryString(false);
      const token = getApiAccessToken();
      const base = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
      const res = await fetch(`${base}/admin/billing/invoices/export?${qs}`, {
        credentials: 'include',
        headers: {
          'X-Portal-Scope': 'ADMIN_PORTAL',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) throw new Error('Export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'billing-records.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Unable to export billing records.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Billing Management
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Manage customer charges, outstanding balances, overdue tracking, billing dates, and authorized adjustments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <AdminButton
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} />}
            onClick={loadInvoices}
          >
            Refresh
          </AdminButton>
          {canExport && (
            <AdminButton
              variant="primary"
              size="sm"
              isLoading={isExporting}
              icon={<Download size={14} />}
              onClick={handleExport}
            >
              Export CSV
            </AdminButton>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Outstanding Balance"
          value={formatMoney(summary.totalOutstanding)}
          subtext={`${summary.unpaidInvoicesCount} unpaid/overdue invoices`}
          badge={{ text: 'Receivable', variant: 'warning' }}
        />
        <AdminMetricCard
          label="Overdue Invoices"
          value={summary.overdueInvoicesCount}
          subtext="Past due date and unsettled"
          badge={{
            text: summary.overdueInvoicesCount > 0 ? 'Action Needed' : 'Clear',
            variant: summary.overdueInvoicesCount > 0 ? 'negative' : 'positive',
          }}
          onClick={() => {
            setOverdueOnly((prev) => !prev);
            setPage(1);
          }}
        />
        <AdminMetricCard
          label="Total Collected"
          value={formatMoney(summary.totalCollected)}
          subtext="Settled invoices"
          badge={{ text: 'Paid', variant: 'positive' }}
        />
        <AdminMetricCard
          label="Current View Records"
          value={rows.length}
          subtext={`Page ${page} of ${totalPages}`}
          badge={{ text: 'Live', variant: 'neutral' }}
        />
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/80 p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice #, customer name, email, or domain..."
            className="w-full h-9 pl-9 pr-3 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-gray-400 hidden sm:block" />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 text-xs border border-gray-200 rounded-lg bg-white text-gray-700"
          >
            <option value="">All Statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            value={chargeTypeFilter}
            onChange={(e) => {
              setChargeTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 text-xs border border-gray-200 rounded-lg bg-white text-gray-700"
          >
            <option value="">All Charge Types</option>
            <option value="INITIAL">Initial Charge</option>
            <option value="RECURRING">Recurring Charge</option>
            <option value="ADJUSTMENT">Adjustment</option>
          </select>

          <label className="inline-flex items-center gap-2 text-xs text-gray-700 px-2.5 h-9 border border-gray-200 rounded-lg cursor-pointer select-none">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
              className="accent-[#e8702a]"
            />
            Overdue only
          </label>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Records Table */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4 font-semibold">Invoice</th>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold">Service</th>
                <th className="py-3 px-4 font-semibold">Type</th>
                <th className="py-3 px-4 font-semibold text-right">Total</th>
                <th className="py-3 px-4 font-semibold text-right">Balance</th>
                <th className="py-3 px-4 font-semibold">Due Date</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    Loading billing records...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    No billing records match the current filters.
                  </td>
                </tr>
              ) : (
                rows.map((inv) => (
                  <tr key={inv.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-gray-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">{inv.customer.name}</div>
                      <div className="text-[11px] text-gray-500">{inv.customer.email}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      {inv.service ? (
                        <div>
                          <div className="font-medium">{inv.service.domain}</div>
                          <div className="text-[11px] text-gray-400">{inv.service.planName}</div>
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-gray-600">{inv.chargeType}</td>
                    <td className="py-3 px-4 text-right font-medium text-gray-900">
                      {formatMoney(inv.amount, inv.currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-gray-900">
                      {formatMoney(inv.outstandingBalance, inv.currency)}
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      {new Date(inv.dueDate).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(inv.status, inv.isOverdue)}`}
                      >
                        {inv.isOverdue ? 'OVERDUE' : inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <AdminButton
                        variant="outline"
                        size="sm"
                        icon={<Eye size={13} />}
                        onClick={() => openDetails(inv.id)}
                      >
                        View
                      </AdminButton>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <AdminButton
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </AdminButton>
            <AdminButton
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </AdminButton>
          </div>
        </div>
      </div>

      {/* Individual Billing Detail Drawer */}
      {(isDetailLoading || selectedDetail) && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-gray-200 p-6 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {selectedDetail?.invoiceNumber || 'Loading...'}
                </h2>
                <p className="text-xs text-gray-500">
                  Individual billing record, adjustments &amp; history
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-500 cursor-pointer"
                aria-label="Close detail panel"
              >
                <X size={18} />
              </button>
            </div>

            {isDetailLoading || !selectedDetail ? (
              <p className="text-xs text-gray-500">Loading billing details...</p>
            ) : (
              <>
                {actionMessage && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg">
                    {actionMessage}
                  </div>
                )}
                {actionError && (
                  <div
                    role="alert"
                    className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg"
                  >
                    {actionError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
                    <span className="font-semibold text-gray-500 uppercase text-[10px]">
                      Customer Billing Info
                    </span>
                    <p className="font-bold text-gray-900">
                      {selectedDetail.customer.firstName}{' '}
                      {selectedDetail.customer.lastName}
                    </p>
                    <p className="text-gray-600">{selectedDetail.customer.email}</p>
                    {selectedDetail.order?.billingSnapshot?.country && (
                      <p className="text-gray-500">
                        {selectedDetail.order.billingSnapshot.country}
                      </p>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
                    <span className="font-semibold text-gray-500 uppercase text-[10px]">
                      Financial Summary
                    </span>
                    <p className="text-gray-700">
                      Total:{' '}
                      <strong>
                        {formatMoney(selectedDetail.amount, selectedDetail.currency)}
                      </strong>
                    </p>
                    <p className="text-gray-700">
                      Paid:{' '}
                      <strong>
                        {formatMoney(selectedDetail.paidAmount, selectedDetail.currency)}
                      </strong>
                    </p>
                    <p className="text-gray-900">
                      Outstanding:{' '}
                      <strong>
                        {formatMoney(
                          selectedDetail.outstandingBalance,
                          selectedDetail.currency,
                        )}
                      </strong>
                    </p>
                  </div>
                </div>

                {canManage && (
                  <form
                    onSubmit={handleUpdateDates}
                    className="p-4 rounded-xl border border-gray-200 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
                      <Calendar size={14} className="text-[#e8702a]" />
                      Manage Billing Dates
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="date"
                        value={newDueDate}
                        onChange={(e) => setNewDueDate(e.target.value)}
                        required
                        className="h-9 px-3 text-xs border border-gray-200 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Reason for date change (required)"
                        value={dateReason}
                        onChange={(e) => setDateReason(e.target.value)}
                        required
                        minLength={5}
                        className="h-9 px-3 text-xs border border-gray-200 rounded-lg"
                      />
                    </div>
                    <AdminButton
                      type="submit"
                      variant="secondary"
                      size="sm"
                      isLoading={isMutating}
                    >
                      Save Due Date
                    </AdminButton>
                  </form>
                )}

                {canManage && (
                  <form
                    onSubmit={handleApplyAdjustment}
                    className="p-4 rounded-xl border border-gray-200 space-y-3"
                  >
                    <h3 className="text-xs font-bold text-gray-900">
                      Apply Authorized Adjustment
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={adjType}
                        onChange={(e) => setAdjType(e.target.value as any)}
                        className="h-9 px-3 text-xs border border-gray-200 rounded-lg bg-white"
                      >
                        <option value="CREDIT">Credit (Reduce)</option>
                        <option value="DISCOUNT">Discount (Reduce)</option>
                        <option value="WAIVER">Waiver (Reduce)</option>
                        <option value="DEBIT">Debit (Add Charge)</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="Amount"
                        value={adjAmount}
                        onChange={(e) => setAdjAmount(e.target.value)}
                        required
                        className="h-9 px-3 text-xs border border-gray-200 rounded-lg"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Audit reason (min 5 characters)"
                      value={adjReason}
                      onChange={(e) => setAdjReason(e.target.value)}
                      required
                      minLength={5}
                      className="w-full h-9 px-3 text-xs border border-gray-200 rounded-lg"
                    />
                    <AdminButton
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={isMutating}
                    >
                      Apply Adjustment
                    </AdminButton>
                  </form>
                )}

                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                    Adjustment &amp; Audit History
                  </h3>
                  {selectedDetail.adjustments.length === 0 &&
                  selectedDetail.history.length === 0 ? (
                    <p className="text-xs text-gray-400">No history entries yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedDetail.adjustments.map((a: any) => (
                        <div
                          key={a.id}
                          className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs"
                        >
                          <div className="flex justify-between font-semibold text-gray-900">
                            <span>{a.type}</span>
                            <span>{formatMoney(a.amount, selectedDetail.currency)}</span>
                          </div>
                          <p className="text-gray-600 mt-0.5">{a.reason}</p>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            Balance: {formatMoney(a.previousBalance)} →{' '}
                            {formatMoney(a.newBalance)} ·{' '}
                            {new Date(a.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))}
                      {selectedDetail.history.map((h: any) => (
                        <div
                          key={h.id}
                          className="p-3 rounded-lg bg-white border border-gray-200 text-xs"
                        >
                          <span className="font-mono font-semibold text-gray-800">
                            {h.action}
                          </span>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            {h.actorEmail} · {new Date(h.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};