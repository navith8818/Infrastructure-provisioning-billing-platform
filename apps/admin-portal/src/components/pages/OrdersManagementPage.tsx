'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ShoppingCart,
  Search,
  RefreshCw,
  X,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Ban,
  Receipt,
  HardDrive,
  MessageSquarePlus,
} from 'lucide-react';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import { AdminButton } from '@/components/ui/AdminButton';
import { apiFetch } from '@/lib/api';
import { useAdminAuth } from '@/context/AdminAuthContext';

interface OrderListItem {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  provisioningStatus: string;
  productName: string;
  productSlug: string | null;
  billingCycle: string;
  currency: string;
  total: number;
  createdAt: string;
  customer: { id: string; name: string; email: string };
  invoice: { id: string; invoiceNumber: string; status: string } | null;
}

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  provisioningStatus: string;
  productName: string | null;
  productSlug: string | null;
  productTagline: string | null;
  billingCycle: string;
  setupMode: string;
  currency: string;
  subtotal: number;
  setupFee: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  recurringAmount: number | null;
  configSnapshot: {
    domains?: Array<{ name: string; type?: string }>;
    emailPlan?: { name?: string; assignedDomain?: string | null } | null;
    includeAutoBackup?: boolean;
    product?: { cpu?: string; storage?: string; domainsAllowed?: number };
    osTemplate?: string;
  } | null;
  billingSnapshot: {
    fullName?: string;
    email?: string;
    companyName?: string | null;
    country?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; email: string };
  associatedInvoice: {
    id: string;
    invoiceNumber: string;
    status: string;
    currency: string;
    amount: number;
  } | null;
  hostingServices: Array<{
    id: string;
    domain: string;
    accountUsername: string;
    status: string;
    createdAt: string;
    plan: { name: string } | null;
  }>;
  provisioningJobs: Array<{
    id: string;
    jobCode: string;
    serviceDomain: string;
    status: string;
    errorMessage: string | null;
    attemptsCount: number;
    updatedAt: string;
  }>;
  timeline: Array<{
    id: string;
    action: string;
    actorEmail: string | null;
    actorRole: string | null;
    metadata: { note?: string; reason?: string; previousStatus?: string } | null;
    createdAt: string;
  }>;
}

function fmtMoney(amount: number, currency = 'LKR') {
  return `${currency} ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtDate(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function fmtDateTime(val?: string | null) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function badgeClass(status: string) {
  switch (status.toUpperCase()) {
    case 'COMPLETED':
    case 'ACTIVE':
    case 'SUCCEEDED':
    case 'SIMULATED_PAID':
    case 'SIMULATED_SUCCESS':
    case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'PENDING':
    case 'AWAITING_PAYMENT':
    case 'AWAITING_PROVISIONING':
    case 'QUEUED':
    case 'RETRYING':
    case 'PROCESSING':
    case 'RUNNING':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'FAILED':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'CANCELLED':
    case 'VOID':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200';
  }
}

export function OrdersManagementPage() {
  const searchParams = useSearchParams();
  const { hasPermission } = useAdminAuth();
  const canCancel = hasPermission('orders.manage');
  const canRetry = hasPermission('provisioning.manage');

  const [items, setItems] = useState<OrderListItem[]>([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    awaitingPayment: 0,
    paidOrCompleted: 0,
    failed: 0,
    cancelled: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [cancelReason, setCancelReason] = useState('');
  const [noteText, setNoteText] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 4000);
  };

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('limit', '20');
      if (appliedSearch) qs.set('search', appliedSearch);
      if (statusFilter) qs.set('status', statusFilter);
      if (fromDate) qs.set('fromDate', new Date(`${fromDate}T00:00:00.000Z`).toISOString());
      if (toDate) qs.set('toDate', new Date(`${toDate}T23:59:59.999Z`).toISOString());

      const res = await apiFetch<{
        success: boolean;
        data: {
          items: OrderListItem[];
          pagination: typeof pagination;
          summary: typeof summary;
        };
      }>(`/admin/orders?${qs.toString()}`);

      setItems(res.data.items);
      setPagination(res.data.pagination);
      setSummary(res.data.summary);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setIsLoading(false);
    }
  }, [page, appliedSearch, statusFilter, fromDate, toDate]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openDetail = useCallback(async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setCancelReason('');
    setNoteText('');
    try {
      const res = await apiFetch<{ success: boolean; data: OrderDetail }>(
        `/admin/orders/${id}`,
      );
      setDetail(res.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load order details.');
      setSelectedId(null);
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Support deep-link from Invoices page: /orders?orderId=<uuid>
  useEffect(() => {
    const deepId = searchParams.get('orderId');
    if (deepId) openDetail(deepId);
  }, [searchParams, openDetail]);

  const handleCancelOrder = async () => {
    if (!detail || cancelReason.trim().length < 5) {
      setError('Cancellation reason must be at least 5 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/admin/orders/${detail.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setCancelReason('');
      showToast(`Order ${detail.orderNumber} cancelled.`);
      await loadOrders();
      await openDetail(detail.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetryProvisioning = async () => {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/admin/orders/${detail.id}/retry-provisioning`, {
        method: 'POST',
      });
      showToast('Failed provisioning jobs queued for retry.');
      await loadOrders();
      await openDetail(detail.id);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to retry provisioning.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || noteText.trim().length < 2) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/admin/orders/${detail.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ note: noteText.trim() }),
      });
      setNoteText('');
      showToast('Internal note added.');
      await openDetail(detail.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add note.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">
            Orders
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Track customer purchases, frozen configurations, and provisioning fulfillment.
          </p>
        </div>
        <AdminButton
          variant="secondary"
          icon={<RefreshCw className="w-3.5 h-3.5" />}
          onClick={loadOrders}
          disabled={isLoading}
        >
          Refresh
        </AdminButton>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {error}
          </span>
          <button type="button" onClick={() => setError('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Total Orders"
          value={summary.totalOrders}
          subtext="Matching current filters"
          icon={<ShoppingCart className="w-4 h-4" />}
        />
        <AdminMetricCard
          label="Awaiting Payment"
          value={summary.awaitingPayment}
          subtext="Pending / unpaid orders"
          badge={{ text: 'Open', variant: 'warning' }}
        />
        <AdminMetricCard
          label="Paid / Completed"
          value={summary.paidOrCompleted}
          subtext="Fulfilled or ready"
          badge={{ text: 'Active', variant: 'positive' }}
        />
        <AdminMetricCard
          label="Failed"
          value={summary.failed}
          subtext={`${summary.cancelled} cancelled`}
          badge={
            summary.failed > 0
              ? { text: 'Needs review', variant: 'negative' }
              : { text: 'Clear', variant: 'neutral' }
          }
          valueClassName={summary.failed > 0 ? 'text-rose-600' : 'text-gray-900'}
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedSearch(search.trim());
          }}
          className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, customer name, email, or plan..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="h-9 px-3 rounded-lg border border-gray-200 text-xs bg-white"
          >
            <option value="">All Order Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="AWAITING_PAYMENT">Awaiting Payment</option>
            <option value="PROCESSING">Processing</option>
            <option value="SIMULATED_PAID">Paid</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setPage(1);
              setFromDate(e.target.value);
            }}
            className="h-9 px-3 rounded-lg border border-gray-200 text-xs"
            aria-label="From date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setPage(1);
              setToDate(e.target.value);
            }}
            className="h-9 px-3 rounded-lg border border-gray-200 text-xs"
            aria-label="To date"
          />

          <AdminButton type="submit" variant="primary" size="md">
            Search
          </AdminButton>
        </form>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200/80 bg-gray-50/70 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Product &amp; Cycle</th>
                <th className="py-3 px-4">Order Total</th>
                <th className="py-3 px-4">Order Status</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Provisioning</th>
                <th className="py-3 px-4">Order Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    Loading orders...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    No orders found.
                  </td>
                </tr>
              ) : (
                items.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => openDetail(o.id)}
                    className="hover:bg-gray-50/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-gray-900 whitespace-nowrap">
                      {o.orderNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-gray-900">{o.customer.name}</div>
                      <div className="text-[11px] text-gray-500">{o.customer.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-gray-800">{o.productName}</div>
                      <div className="text-[11px] text-gray-400 capitalize">
                        {o.billingCycle}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-gray-900 whitespace-nowrap">
                      {fmtMoney(o.total, o.currency)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass(
                          o.status,
                        )}`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass(
                          o.paymentStatus,
                        )}`}
                      >
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass(
                          o.provisioningStatus,
                        )}`}
                      >
                        {o.provisioningStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                      {fmtDate(o.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200/80 text-xs text-gray-500">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <AdminButton
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              icon={<ChevronLeft className="w-3.5 h-3.5" />}
            >
              Prev
            </AdminButton>
            <AdminButton
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              icon={<ChevronRight className="w-3.5 h-3.5" />}
              iconPosition="right"
            >
              Next
            </AdminButton>
          </div>
        </div>
      </div>

      {/* Order Detail Drawer */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {detail ? detail.orderNumber : 'Loading Order...'}
                </h2>
                {detail && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Placed {fmtDateTime(detail.createdAt)} · {detail.customer.name}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {detailLoading || !detail ? (
                <div className="py-16 text-center text-xs text-gray-400">
                  Loading order details...
                </div>
              ) : (
                <>
                  {/* Separate status badges */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-gray-200/80 p-3">
                      <div className="text-[10px] font-semibold uppercase text-gray-400 mb-1">
                        Order Status
                      </div>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass(
                          detail.status,
                        )}`}
                      >
                        {detail.status}
                      </span>
                    </div>
                    <div className="rounded-xl border border-gray-200/80 p-3">
                      <div className="text-[10px] font-semibold uppercase text-gray-400 mb-1">
                        Payment Status
                      </div>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass(
                          detail.paymentStatus,
                        )}`}
                      >
                        {detail.paymentStatus}
                      </span>
                    </div>
                    <div className="rounded-xl border border-gray-200/80 p-3">
                      <div className="text-[10px] font-semibold uppercase text-gray-400 mb-1">
                        Provisioning
                      </div>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass(
                          detail.provisioningStatus,
                        )}`}
                      >
                        {detail.provisioningStatus}
                      </span>
                    </div>
                  </div>

                  {/* Frozen product & configuration snapshot */}
                  <div className="rounded-xl border border-gray-200/80 p-4 space-y-2 text-xs">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Frozen Product &amp; Configuration Snapshot
                    </div>
                    <div className="grid grid-cols-2 gap-y-1.5 text-gray-700">
                      <span className="text-gray-400">Package:</span>
                      <span className="font-semibold text-gray-900">
                        {detail.productName || '—'} ({detail.billingCycle})
                      </span>
                      <span className="text-gray-400">Setup Mode:</span>
                      <span className="capitalize">{detail.setupMode}</span>
                      <span className="text-gray-400">Domains:</span>
                      <span>
                        {detail.configSnapshot?.domains?.map((d) => d.name).join(', ') ||
                          '—'}
                      </span>
                      {detail.configSnapshot?.osTemplate && (
                        <>
                          <span className="text-gray-400">OS Template:</span>
                          <span>{detail.configSnapshot.osTemplate}</span>
                        </>
                      )}
                      <span className="text-gray-400">Add-ons:</span>
                      <span>
                        {[
                          detail.configSnapshot?.emailPlan?.name,
                          detail.configSnapshot?.includeAutoBackup
                            ? 'Daily AutoBackup'
                            : null,
                        ]
                          .filter(Boolean)
                          .join(', ') || 'None'}
                      </span>
                      <span className="text-gray-400">Order Total (Snapshot):</span>
                      <span className="font-bold text-gray-900">
                        {fmtMoney(detail.total, detail.currency)}
                      </span>
                    </div>
                  </div>

                  {/* Compact cross-link to Associated Invoice */}
                  <div className="rounded-xl border border-gray-200/80 p-4 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <Receipt className="w-4 h-4 text-[#e8702a]" />
                      <div>
                        <div className="font-semibold text-gray-900">
                          Associated Invoice
                        </div>
                        <div className="text-gray-500">
                          {detail.associatedInvoice
                            ? `${detail.associatedInvoice.invoiceNumber} · ${detail.associatedInvoice.status}`
                            : 'No invoice issued yet'}
                        </div>
                      </div>
                    </div>
                    {detail.associatedInvoice && (
                      <Link
                        href={`/invoices?invoiceId=${detail.associatedInvoice.id}`}
                        className="h-7 px-3 inline-flex items-center rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        Open Invoice
                      </Link>
                    )}
                  </div>

                  {/* Hosting Services & Provisioning Jobs */}
                  <div className="rounded-xl border border-gray-200/80 p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5" />
                        Fulfillment &amp; Services
                      </span>
                      {canRetry &&
                        detail.provisioningJobs.some((j) => j.status === 'FAILED') && (
                          <AdminButton
                            variant="secondary"
                            size="sm"
                            icon={<RotateCcw className="w-3.5 h-3.5" />}
                            isLoading={busy}
                            onClick={handleRetryProvisioning}
                          >
                            Retry Failed
                          </AdminButton>
                        )}
                    </div>

                    {detail.hostingServices.length === 0 ? (
                      <p className="text-gray-400">No hosting services linked yet.</p>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {detail.hostingServices.map((s) => (
                          <div key={s.id} className="py-2 flex items-center justify-between">
                            <div>
                              <div className="font-medium text-gray-900">{s.domain}</div>
                              <div className="text-[11px] text-gray-400">
                                {s.plan?.name || 'Plan'} · {s.accountUsername}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass(
                                s.status,
                              )}`}
                            >
                              {s.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {detail.provisioningJobs.length > 0 && (
                      <div className="pt-2 border-t border-gray-100 space-y-1.5">
                        {detail.provisioningJobs.map((j) => (
                          <div
                            key={j.id}
                            className="flex items-center justify-between text-[11px]"
                          >
                            <span className="text-gray-700 font-mono">
                              {j.jobCode} ({j.serviceDomain})
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold border ${badgeClass(
                                j.status,
                              )}`}
                            >
                              {j.status} · #{j.attemptsCount}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Cancel eligible unpaid/pending order */}
                  {canCancel &&
                    ['PENDING', 'AWAITING_PAYMENT', 'FAILED'].includes(detail.status) && (
                      <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 space-y-2.5 text-xs">
                        <div className="font-bold uppercase tracking-wider text-rose-700">
                          Cancel Order
                        </div>
                        <input
                          type="text"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Reason for cancellation (min 5 chars)"
                          className="w-full h-8 px-3 rounded-lg border border-rose-200 bg-white text-xs"
                        />
                        <AdminButton
                          variant="danger"
                          size="sm"
                          icon={<Ban className="w-3.5 h-3.5" />}
                          isLoading={busy}
                          onClick={handleCancelOrder}
                        >
                          Cancel Order
                        </AdminButton>
                      </div>
                    )}

                  {/* Internal notes & chronological timeline */}
                  <div className="rounded-xl border border-gray-200/80 p-4 space-y-3 text-xs">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Internal Notes &amp; Timeline
                    </div>
                    <form onSubmit={handleAddNote} className="flex gap-2">
                      <input
                        type="text"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add an internal note..."
                        className="flex-1 h-8 px-3 rounded-lg border border-gray-200 text-xs"
                      />
                      <AdminButton
                        type="submit"
                        variant="secondary"
                        size="sm"
                        icon={<MessageSquarePlus className="w-3.5 h-3.5" />}
                        isLoading={busy}
                      >
                        Add
                      </AdminButton>
                    </form>

                    <div className="divide-y divide-gray-100">
                      {detail.timeline.length === 0 ? (
                        <p className="py-2 text-gray-400">No timeline events yet.</p>
                      ) : (
                        detail.timeline.map((ev) => (
                          <div key={ev.id} className="py-2 space-y-0.5">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-gray-800">
                                {ev.action}
                              </span>
                              <span className="text-[11px] text-gray-400">
                                {fmtDateTime(ev.createdAt)}
                              </span>
                            </div>
                            {(ev.metadata?.note || ev.metadata?.reason) && (
                              <p className="text-gray-600">
                                {ev.metadata.note || ev.metadata.reason}
                              </p>
                            )}
                            {ev.actorEmail && (
                              <div className="text-[10px] text-gray-400">
                                {ev.actorEmail} ({ev.actorRole})
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}