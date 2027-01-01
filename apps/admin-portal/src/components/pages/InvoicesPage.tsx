'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  ShoppingBag,
  Printer,
  Mail,
  Ban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  X,
  Trash2,
  Edit3,
  ChevronLeft,
  ChevronRight,
  Save,
} from 'lucide-react';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import { AdminButton } from '@/components/ui/AdminButton';
import { apiFetch } from '@/lib/api';
import { useAdminAuth } from '@/context/AdminAuthContext';

type InvoiceStatus =
  | 'DRAFT'
  | 'UNPAID'
  | 'OVERDUE'
  | 'PAID'
  | 'CANCELLED'
  | 'VOID'
  | 'REFUNDED';

type InvoiceChargeType = 'INITIAL' | 'RECURRING' | 'ADDON' | 'ADJUSTMENT';

interface InvoiceListItem {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  chargeType: InvoiceChargeType;
  billingCycle: string;
  currency: string;
  amount: number;
  paidAmount: number;
  outstandingBalance: number;
  issuedAt: string;
  dueDate: string;
  lastSentAt: string | null;
  customer: {
    id: string;
    name: string;
    email: string;
  };
  service: { id: string; domain: string } | null;
  order: { id: string; orderNumber: string } | null;
  lineItemsCount: number;
}

interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  chargeType: InvoiceChargeType;
  billingCycle: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxRatePct: number;
  taxAmount: number;
  amount: number;
  paidAmount: number;
  outstandingBalance: number;
  issuedAt: string;
  dueDate: string;
  paidAt: string | null;
  lastSentAt: string | null;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  notes: string | null;
  voidReason: string | null;
  customerSnapshot: {
    name?: string;
    email?: string;
  } | null;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  service: {
    id: string;
    domain: string;
    status: string;
    plan: { name: string; monthlyPrice: number } | null;
  } | null;
  order: {
    id: string;
    orderNumber: string;
    productName: string | null;
    billingCycle: string | null;
  } | null;
  lineItems: {
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  transactions: {
    id: string;
    transactionRef: string;
    provider: string;
    amount: number;
    currency: string;
    status: string;
    createdAt: string;
  }[];
  adjustments: {
    id: string;
    type: string;
    amount: number;
    reason: string;
    newBalance: number;
    createdAt: string;
  }[];
  history: {
    id: string;
    action: string;
    createdAt: string;
    metadata: Record<string, unknown> | null;
  }[];
}

interface ListResponse {
  success: boolean;
  data: {
    items: InvoiceListItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    summary: {
      totalInvoices: number;
      draftCount: number;
      overdueCount: number;
      totalOutstanding: number;
    };
  };
}

interface LineItemDraft {
  description: string;
  quantity: string;
  unitPrice: string;
}

const ALLOWED_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  DRAFT: ['UNPAID', 'CANCELLED', 'VOID'],
  UNPAID: ['PAID', 'OVERDUE', 'CANCELLED', 'VOID'],
  OVERDUE: ['PAID', 'UNPAID', 'CANCELLED', 'VOID'],
  PAID: ['REFUNDED'],
  CANCELLED: [],
  VOID: [],
  REFUNDED: [],
};

function formatCurrency(amount: number, currency = 'LKR') {
  return `${currency} ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function toDateInput(value?: string | null) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function statusBadgeClasses(status: InvoiceStatus) {
  switch (status) {
    case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'UNPAID':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'OVERDUE':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'DRAFT':
      return 'bg-gray-100 text-gray-700 border-gray-200';
    case 'CANCELLED':
    case 'VOID':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    case 'REFUNDED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200';
  }
}

export function InvoicesPage() {
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('invoices.manage');

  const [items, setItems] = useState<InvoiceListItem[]>([]);
  const [summary, setSummary] = useState({
    totalInvoices: 0,
    draftCount: 0,
    overdueCount: 0,
    totalOutstanding: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [chargeTypeFilter, setChargeTypeFilter] = useState<string>('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Detail drawer state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Edit draft state
  const [isEditingDraft, setIsEditingDraft] = useState(false);
  const [editItems, setEditItems] = useState<LineItemDraft[]>([]);
  const [editDiscount, setEditDiscount] = useState('0');
  const [editTaxRate, setEditTaxRate] = useState('0');
  const [editDueDate, setEditDueDate] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Status / Void state in drawer
  const [nextStatus, setNextStatus] = useState<InvoiceStatus | ''>('');
  const [statusReason, setStatusReason] = useState('');
  const [voidAction, setVoidAction] = useState<'CANCELLED' | 'VOID'>('VOID');
  const [voidReason, setVoidReason] = useState('');

  // Create manual invoice modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [chargeType, setChargeType] = useState<InvoiceChargeType>('INITIAL');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [currency, setCurrency] = useState<'LKR' | 'USD'>('LKR');
  const [issuedAt, setIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxRatePct, setTaxRatePct] = useState('0');
  const [initialStatus, setInitialStatus] = useState<'DRAFT' | 'UNPAID'>('DRAFT');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([
    { description: '', quantity: '1', unitPrice: '0' },
  ]);

  // Quick generate modals
  const [showFromOrderModal, setShowFromOrderModal] = useState(false);
  const [generateOrderId, setGenerateOrderId] = useState('');
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [generateServiceId, setGenerateServiceId] = useState('');

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 4000);
  };

  const loadInvoices = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (appliedSearch) params.set('search', appliedSearch);
      if (statusFilter) params.set('status', statusFilter);
      if (chargeTypeFilter) params.set('chargeType', chargeTypeFilter);

      const res = await apiFetch<ListResponse>(`/admin/invoices?${params.toString()}`);
      setItems(res.data.items);
      setPagination(res.data.pagination);
      setSummary(res.data.summary);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load invoices.');
    } finally {
      setIsLoading(false);
    }
  }, [page, appliedSearch, statusFilter, chargeTypeFilter]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const loadDetail = useCallback(async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setIsEditingDraft(false);
    setNextStatus('');
    setStatusReason('');
    setVoidReason('');
    try {
      const res = await apiFetch<{ success: boolean; data: InvoiceDetail }>(
        `/admin/invoices/${id}`,
      );
      setDetail(res.data);
      setEditItems(
        res.data.lineItems.map((li) => ({
          description: li.description,
          quantity: String(li.quantity),
          unitPrice: String(li.unitPrice),
        })),
      );
      setEditDiscount(String(res.data.discountAmount));
      setEditTaxRate(String(res.data.taxRatePct));
      setEditDueDate(toDateInput(res.data.dueDate));
      setEditNotes(res.data.notes ?? '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load invoice details.');
      setSelectedId(null);
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setError('');
    try {
      const payload = {
        customerId: customerId.trim(),
        serviceId: serviceId.trim() || undefined,
        orderId: orderId.trim() || undefined,
        chargeType,
        billingCycle,
        currency,
        issuedAt: issuedAt ? new Date(`${issuedAt}T00:00:00.000Z`).toISOString() : undefined,
        dueDate: new Date(`${dueDate}T00:00:00.000Z`).toISOString(),
        discountAmount: Number(discountAmount || 0),
        taxRatePct: Number(taxRatePct || 0),
        initialStatus,
        notes: notes.trim() || undefined,
        lineItems: lineItems.map((li) => ({
          description: li.description.trim(),
          quantity: Number(li.quantity || 1),
          unitPrice: Number(li.unitPrice || 0),
        })),
      };

      const res = await apiFetch<{ success: boolean; data: { id: string; invoiceNumber: string } }>(
        '/admin/invoices',
        { method: 'POST', body: JSON.stringify(payload) },
      );

      setShowCreateModal(false);
      setCustomerId('');
      setServiceId('');
      setOrderId('');
      setNotes('');
      setDiscountAmount('0');
      setTaxRatePct('0');
      setLineItems([{ description: '', quantity: '1', unitPrice: '0' }]);
      showToast(`Invoice ${res.data.invoiceNumber} created.`);
      await loadInvoices();
      if (res.data?.id) {
        await loadDetail(res.data.id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create invoice.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleFromOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!generateOrderId.trim()) return;
    setActionBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ success: boolean; data: { id: string; invoiceNumber: string } }>(
        `/admin/invoices/from-order/${encodeURIComponent(generateOrderId.trim())}`,
        { method: 'POST' },
      );
      setShowFromOrderModal(false);
      setGenerateOrderId('');
      showToast(`Invoice ${res.data.invoiceNumber} generated from order.`);
      await loadInvoices();
      if (res.data?.id) await loadDetail(res.data.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate invoice from order.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!generateServiceId.trim()) return;
    setActionBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ success: boolean; data: { id: string; invoiceNumber: string } }>(
        `/admin/invoices/renew/${encodeURIComponent(generateServiceId.trim())}`,
        { method: 'POST' },
      );
      setShowRenewModal(false);
      setGenerateServiceId('');
      showToast(`Renewal invoice ${res.data.invoiceNumber} generated.`);
      await loadInvoices();
      if (res.data?.id) await loadDetail(res.data.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate renewal invoice.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!detail) return;
    setActionBusy(true);
    setError('');
    try {
      await apiFetch(`/admin/invoices/${detail.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          lineItems: editItems.map((li) => ({
            description: li.description.trim(),
            quantity: Number(li.quantity || 1),
            unitPrice: Number(li.unitPrice || 0),
          })),
          discountAmount: Number(editDiscount || 0),
          taxRatePct: Number(editTaxRate || 0),
          dueDate: editDueDate
            ? new Date(`${editDueDate}T00:00:00.000Z`).toISOString()
            : undefined,
          notes: editNotes.trim() || undefined,
        }),
      });
      setIsEditingDraft(false);
      showToast('Draft invoice updated.');
      await loadInvoices();
      await loadDetail(detail.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update draft invoice.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!detail || !nextStatus) return;
    setActionBusy(true);
    setError('');
    try {
      await apiFetch(`/admin/invoices/${detail.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          reason: statusReason.trim() || undefined,
        }),
      });
      showToast(`Invoice status updated to ${nextStatus}.`);
      setNextStatus('');
      setStatusReason('');
      await loadInvoices();
      await loadDetail(detail.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleVoid = async () => {
    if (!detail || voidReason.trim().length < 5) {
      setError('Void/cancel reason must be at least 5 characters.');
      return;
    }
    setActionBusy(true);
    setError('');
    try {
      await apiFetch(`/admin/invoices/${detail.id}/void`, {
        method: 'POST',
        body: JSON.stringify({
          action: voidAction,
          reason: voidReason.trim(),
        }),
      });
      showToast(`Invoice marked as ${voidAction}.`);
      setVoidReason('');
      await loadInvoices();
      await loadDetail(detail.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to void/cancel invoice.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResendEmail = async () => {
    if (!detail) return;
    setActionBusy(true);
    setError('');
    try {
      await apiFetch(`/admin/invoices/${detail.id}/send`, { method: 'POST' });
      showToast('Invoice email sent.');
      await loadDetail(detail.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to resend invoice email.');
    } finally {
      setActionBusy(false);
    }
  };

  const computePreviewTotals = (
    rows: LineItemDraft[],
    discountStr: string,
    taxStr: string,
  ) => {
    const subtotal = rows.reduce((sum, r) => {
      const q = Math.max(0, Number(r.quantity) || 0);
      const p = Math.max(0, Number(r.unitPrice) || 0);
      return sum + q * p;
    }, 0);
    const discount = Math.max(0, Number(discountStr) || 0);
    const taxRate = Math.max(0, Math.min(100, Number(taxStr) || 0));
    const taxable = Math.max(0, subtotal - discount);
    const tax = (taxable * taxRate) / 100;
    const total = taxable + tax;
    return { subtotal, discount, tax, total };
  };

  const createPreview = computePreviewTotals(lineItems, discountAmount, taxRatePct);
  const editPreview = computePreviewTotals(editItems, editDiscount, editTaxRate);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">
            Invoice Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Create, issue, track, resend, void, and print customer invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AdminButton
            variant="secondary"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={loadInvoices}
            disabled={isLoading}
          >
            Refresh
          </AdminButton>

          {canManage && (
            <>
              <AdminButton
                variant="secondary"
                icon={<ShoppingBag className="w-3.5 h-3.5" />}
                onClick={() => setShowFromOrderModal(true)}
              >
                From Order
              </AdminButton>
              <AdminButton
                variant="secondary"
                icon={<Clock className="w-3.5 h-3.5" />}
                onClick={() => setShowRenewModal(true)}
              >
                Renewal
              </AdminButton>
              <AdminButton
                variant="primary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowCreateModal(true)}
              >
                New Manual Invoice
              </AdminButton>
            </>
          )}
        </div>
      </div>

      {/* Feedback banners */}
      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-rose-600 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Total Invoices"
          value={summary.totalInvoices}
          subtext="Matching current filters"
          icon={<FileText className="w-4 h-4" />}
        />
        <AdminMetricCard
          label="Draft Invoices"
          value={summary.draftCount}
          subtext="Editable before issuing"
          badge={{ text: 'Editable', variant: 'neutral' }}
        />
        <AdminMetricCard
          label="Overdue"
          value={summary.overdueCount}
          subtext="Past due date"
          badge={
            summary.overdueCount > 0
              ? { text: 'Action needed', variant: 'negative' }
              : { text: 'All clear', variant: 'positive' }
          }
          valueClassName={summary.overdueCount > 0 ? 'text-rose-600' : 'text-gray-900'}
        />
        <AdminMetricCard
          label="Outstanding Balance"
          value={formatCurrency(summary.totalOutstanding, 'LKR')}
          subtext="Unpaid & overdue total"
          badge={{ text: 'Open AR', variant: 'warning' }}
        />
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/80 p-4">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col md:flex-row items-stretch md:items-center gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice #, customer, email, domain, order #..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="h-9 px-3 rounded-lg border border-gray-200 text-xs text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a]"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="UNPAID">Unpaid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="VOID">Void</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            value={chargeTypeFilter}
            onChange={(e) => {
              setPage(1);
              setChargeTypeFilter(e.target.value);
            }}
            className="h-9 px-3 rounded-lg border border-gray-200 text-xs text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#e8702a]/20 focus:border-[#e8702a]"
          >
            <option value="">All Charge Types</option>
            <option value="INITIAL">Initial</option>
            <option value="RECURRING">Recurring</option>
            <option value="ADDON">Add-on</option>
            <option value="ADJUSTMENT">Adjustment</option>
          </select>

          <AdminButton type="submit" variant="primary" size="md">
            Search
          </AdminButton>
        </form>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200/80 bg-gray-50/70 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                <th className="py-3 px-4">Invoice</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Linked To</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Balance</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                items.map((inv) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-gray-50/80 transition-colors cursor-pointer"
                    onClick={() => loadDetail(inv.id)}
                  >
                    <td className="py-3.5 px-4 font-semibold text-gray-900 whitespace-nowrap">
                      <div>{inv.invoiceNumber}</div>
                      <div className="text-[11px] font-normal text-gray-400">
                        Issued {formatDate(inv.issuedAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-gray-900">{inv.customer.name}</div>
                      <div className="text-[11px] text-gray-500">{inv.customer.email}</div>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600">
                      {inv.service?.domain && (
                        <div className="truncate max-w-[160px]">{inv.service.domain}</div>
                      )}
                      {inv.order?.orderNumber && (
                        <div className="text-[11px] text-gray-400">
                          Order {inv.order.orderNumber}
                        </div>
                      )}
                      {!inv.service?.domain && !inv.order?.orderNumber && (
                        <span className="text-gray-400">Manual</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                      <div>{inv.chargeType}</div>
                      <div className="text-[11px] text-gray-400 capitalize">
                        {inv.billingCycle}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-gray-900 whitespace-nowrap">
                      {formatCurrency(inv.amount, inv.currency)}
                    </td>
                    <td className="py-3.5 px-4 font-medium whitespace-nowrap">
                      <span
                        className={
                          inv.outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }
                      >
                        {formatCurrency(inv.outstandingBalance, inv.currency)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClasses(
                          inv.status,
                        )}`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td
                      className="py-3.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <AdminButton
                          variant="ghost"
                          size="sm"
                          onClick={() => loadDetail(inv.id)}
                        >
                          View
                        </AdminButton>
                        <Link
                          href={`/invoices/${inv.id}/print`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center h-7 px-2 rounded-lg text-[11px] text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                          title="Print / Download PDF"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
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

      {/* Invoice Detail Drawer */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {detail ? detail.invoiceNumber : 'Loading Invoice...'}
                </h2>
                {detail && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Issued {formatDate(detail.issuedAt)} · Due {formatDate(detail.dueDate)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {detail && (
                  <Link
                    href={`/invoices/${detail.id}/print`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / PDF
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setDetail(null);
                    setIsEditingDraft(false);
                  }}
                  className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailLoading || !detail ? (
                <div className="py-16 text-center text-xs text-gray-400">
                  Loading invoice details...
                </div>
              ) : (
                <>
                  {/* Status & quick actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 border border-gray-200/80 p-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadgeClasses(
                          detail.status,
                        )}`}
                      >
                        {detail.status}
                      </span>
                      <span className="text-xs text-gray-500">
                        {detail.chargeType} · {detail.billingCycle}
                      </span>
                    </div>

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-2">
                        {detail.status === 'DRAFT' && !isEditingDraft && (
                          <AdminButton
                            variant="secondary"
                            size="sm"
                            icon={<Edit3 className="w-3.5 h-3.5" />}
                            onClick={() => setIsEditingDraft(true)}
                          >
                            Edit Draft
                          </AdminButton>
                        )}
                        <AdminButton
                          variant="secondary"
                          size="sm"
                          icon={<Mail className="w-3.5 h-3.5" />}
                          isLoading={actionBusy}
                          onClick={handleResendEmail}
                        >
                          Resend Email
                        </AdminButton>
                      </div>
                    )}
                  </div>

                  {detail.voidReason && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                      <strong>Reason ({detail.status}):</strong> {detail.voidReason}
                    </div>
                  )}

                  {/* Customer & Linked Entities */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-gray-200/80 p-4 space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                        Customer (Snapshot)
                      </div>
                      <div className="text-sm font-semibold text-gray-900">
                        {detail.customerSnapshot?.name ||
                          `${detail.customer.firstName} ${detail.customer.lastName}`.trim()}
                      </div>
                      <div className="text-xs text-gray-500">
                        {detail.customerSnapshot?.email || detail.customer.email}
                      </div>
                    </div>

                    <div className="rounded-xl border border-gray-200/80 p-4 space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                        Linked Records
                      </div>
                      <div className="text-xs text-gray-700">
                        <strong>Service:</strong> {detail.service?.domain || 'None'}
                        {detail.service?.plan?.name ? ` (${detail.service.plan.name})` : ''}
                      </div>
                      <div className="text-xs text-gray-700">
                        <strong>Order:</strong> {detail.order?.orderNumber || 'None'}
                      </div>
                      {detail.lastSentAt && (
                        <div className="text-[11px] text-gray-400">
                          Last emailed: {formatDate(detail.lastSentAt)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Line items OR Edit Draft form */}
                  {isEditingDraft ? (
                    <div className="rounded-xl border border-[#e8702a]/40 bg-orange-50/30 p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                          Edit Draft Invoice
                        </h3>
                        <button
                          type="button"
                          onClick={() => setIsEditingDraft(false)}
                          className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="space-y-2">
                        {editItems.map((row, idx) => (
                          <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                            <input
                              className="col-span-6 h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-xs"
                              placeholder="Description"
                              value={row.description}
                              onChange={(e) => {
                                const next = [...editItems];
                                next[idx] = { ...next[idx], description: e.target.value };
                                setEditItems(next);
                              }}
                            />
                            <input
                              type="number"
                              min={1}
                              className="col-span-2 h-8 px-2 rounded-lg border border-gray-200 bg-white text-xs"
                              placeholder="Qty"
                              value={row.quantity}
                              onChange={(e) => {
                                const next = [...editItems];
                                next[idx] = { ...next[idx], quantity: e.target.value };
                                setEditItems(next);
                              }}
                            />
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              className="col-span-3 h-8 px-2 rounded-lg border border-gray-200 bg-white text-xs"
                              placeholder="Unit Price"
                              value={row.unitPrice}
                              onChange={(e) => {
                                const next = [...editItems];
                                next[idx] = { ...next[idx], unitPrice: e.target.value };
                                setEditItems(next);
                              }}
                            />
                            <button
                              type="button"
                              disabled={editItems.length <= 1}
                              onClick={() =>
                                setEditItems(editItems.filter((_, i) => i !== idx))
                              }
                              className="col-span-1 flex justify-center text-gray-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <AdminButton
                          variant="ghost"
                          size="sm"
                          icon={<Plus className="w-3.5 h-3.5" />}
                          onClick={() =>
                            setEditItems([
                              ...editItems,
                              { description: '', quantity: '1', unitPrice: '0' },
                            ])
                          }
                        >
                          Add Line Item
                        </AdminButton>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="text-xs text-gray-600">
                          Discount ({detail.currency})
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={editDiscount}
                            onChange={(e) => setEditDiscount(e.target.value)}
                            className="mt-1 w-full h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-xs"
                          />
                        </label>
                        <label className="text-xs text-gray-600">
                          Tax Rate (%)
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            value={editTaxRate}
                            onChange={(e) => setEditTaxRate(e.target.value)}
                            className="mt-1 w-full h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-xs"
                          />
                        </label>
                        <label className="text-xs text-gray-600">
                          Due Date
                          <input
                            type="date"
                            value={editDueDate}
                            onChange={(e) => setEditDueDate(e.target.value)}
                            className="mt-1 w-full h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-xs"
                          />
                        </label>
                      </div>

                      <label className="block text-xs text-gray-600">
                        Notes
                        <textarea
                          rows={2}
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          className="mt-1 w-full p-2.5 rounded-lg border border-gray-200 bg-white text-xs"
                        />
                      </label>

                      <div className="flex items-center justify-between pt-2 border-t border-gray-200">
                        <div className="text-xs text-gray-600">
                          Preview Total:{' '}
                          <strong className="text-gray-900">
                            {formatCurrency(editPreview.total, detail.currency)}
                          </strong>
                        </div>
                        <AdminButton
                          variant="primary"
                          icon={<Save className="w-3.5 h-3.5" />}
                          isLoading={actionBusy}
                          onClick={handleSaveDraft}
                        >
                          Save Draft Changes
                        </AdminButton>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-gray-200/80 overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-gray-50 border-b border-gray-200/80 text-[11px] uppercase text-gray-500">
                          <tr>
                            <th className="py-2.5 px-4">Description</th>
                            <th className="py-2.5 px-3 text-right">Qty</th>
                            <th className="py-2.5 px-3 text-right">Unit Price</th>
                            <th className="py-2.5 px-4 text-right">Line Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {detail.lineItems.map((li) => (
                            <tr key={li.id}>
                              <td className="py-2.5 px-4 text-gray-800">{li.description}</td>
                              <td className="py-2.5 px-3 text-right text-gray-600">
                                {li.quantity}
                              </td>
                              <td className="py-2.5 px-3 text-right text-gray-600 whitespace-nowrap">
                                {formatCurrency(li.unitPrice, detail.currency)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-medium text-gray-900 whitespace-nowrap">
                                {formatCurrency(li.lineTotal, detail.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="bg-gray-50/80 border-t border-gray-200/80 p-4 space-y-1.5 text-xs">
                        <div className="flex justify-between text-gray-600">
                          <span>Subtotal</span>
                          <span>{formatCurrency(detail.subtotal, detail.currency)}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                          <span>Discount</span>
                          <span>-{formatCurrency(detail.discountAmount, detail.currency)}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                          <span>Tax ({detail.taxRatePct}%)</span>
                          <span>{formatCurrency(detail.taxAmount, detail.currency)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-sm text-gray-900 pt-1.5 border-t border-gray-200">
                          <span>Total</span>
                          <span>{formatCurrency(detail.amount, detail.currency)}</span>
                        </div>
                        <div className="flex justify-between text-emerald-700">
                          <span>Paid</span>
                          <span>{formatCurrency(detail.paidAmount, detail.currency)}</span>
                        </div>
                        <div className="flex justify-between font-semibold text-amber-700">
                          <span>Outstanding Balance</span>
                          <span>
                            {formatCurrency(detail.outstandingBalance, detail.currency)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {detail.notes && !isEditingDraft && (
                    <div className="rounded-xl border border-gray-200/80 p-4 text-xs text-gray-700">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                        Notes
                      </div>
                      <p className="whitespace-pre-wrap">{detail.notes}</p>
                    </div>
                  )}

                  {/* Status transition & Void/Cancel controls */}
                  {canManage && ALLOWED_TRANSITIONS[detail.status].length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-gray-200/80 p-4 space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                          Update Status
                        </h3>
                        <select
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value as InvoiceStatus | '')}
                          className="w-full h-8 px-2.5 rounded-lg border border-gray-200 text-xs bg-white"
                        >
                          <option value="">Select next status...</option>
                          {ALLOWED_TRANSITIONS[detail.status].map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={statusReason}
                          onChange={(e) => setStatusReason(e.target.value)}
                          placeholder="Optional reason"
                          className="w-full h-8 px-2.5 rounded-lg border border-gray-200 text-xs"
                        />
                        <AdminButton
                          variant="secondary"
                          size="sm"
                          disabled={!nextStatus}
                          isLoading={actionBusy}
                          onClick={handleUpdateStatus}
                        >
                          Apply Status
                        </AdminButton>
                      </div>

                      {['DRAFT', 'UNPAID', 'OVERDUE'].includes(detail.status) && (
                        <div className="rounded-xl border border-rose-200/80 bg-rose-50/30 p-4 space-y-3">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700">
                            Cancel / Void Invoice
                          </h3>
                          <select
                            value={voidAction}
                            onChange={(e) =>
                              setVoidAction(e.target.value as 'CANCELLED' | 'VOID')
                            }
                            className="w-full h-8 px-2.5 rounded-lg border border-rose-200 text-xs bg-white"
                          >
                            <option value="VOID">Void</option>
                            <option value="CANCELLED">Cancel</option>
                          </select>
                          <input
                            type="text"
                            value={voidReason}
                            onChange={(e) => setVoidReason(e.target.value)}
                            placeholder="Required reason (min 5 chars)"
                            className="w-full h-8 px-2.5 rounded-lg border border-rose-200 text-xs bg-white"
                          />
                          <AdminButton
                            variant="danger"
                            size="sm"
                            icon={<Ban className="w-3.5 h-3.5" />}
                            isLoading={actionBusy}
                            onClick={handleVoid}
                          >
                            Confirm {voidAction}
                          </AdminButton>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Payment Transactions */}
                  <div className="rounded-xl border border-gray-200/80 p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                      Payment History ({detail.transactions.length})
                    </h3>
                    {detail.transactions.length === 0 ? (
                      <p className="text-xs text-gray-400">No payments recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-gray-100 text-xs">
                        {detail.transactions.map((t) => (
                          <div key={t.id} className="py-2 flex items-center justify-between">
                            <div>
                              <div className="font-medium text-gray-900">
                                {t.transactionRef} ({t.provider})
                              </div>
                              <div className="text-[11px] text-gray-400">
                                {formatDate(t.createdAt)} · {t.status}
                              </div>
                            </div>
                            <div className="font-semibold text-gray-900">
                              {formatCurrency(t.amount, t.currency)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Adjustments */}
                  {detail.adjustments.length > 0 && (
                    <div className="rounded-xl border border-gray-200/80 p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                        Billing Adjustments ({detail.adjustments.length})
                      </h3>
                      <div className="divide-y divide-gray-100 text-xs">
                        {detail.adjustments.map((a) => (
                          <div key={a.id} className="py-2 flex items-center justify-between">
                            <div>
                              <div className="font-medium text-gray-900">{a.type}</div>
                              <div className="text-[11px] text-gray-500">{a.reason}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold text-gray-900">
                                {formatCurrency(a.amount, detail.currency)}
                              </div>
                              <div className="text-[11px] text-gray-400">
                                Bal: {formatCurrency(a.newBalance, detail.currency)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Audit history */}
                  <div className="rounded-xl border border-gray-200/80 p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                      Audit History ({detail.history.length})
                    </h3>
                    {detail.history.length === 0 ? (
                      <p className="text-xs text-gray-400">No audit entries found.</p>
                    ) : (
                      <div className="divide-y divide-gray-100 text-xs">
                        {detail.history.map((h) => (
                          <div key={h.id} className="py-2 flex items-center justify-between">
                            <span className="font-medium text-gray-800">{h.action}</span>
                            <span className="text-[11px] text-gray-400">
                              {formatDate(h.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Manual Invoice Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCreateManual}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">New Manual Invoice</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="text-gray-700 font-medium">
                Customer UUID *
                <input
                  required
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
                />
              </label>
              <label className="text-gray-700 font-medium">
                Service UUID (optional)
                <input
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  placeholder="Link to hosting service"
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
                />
              </label>
              <label className="text-gray-700 font-medium">
                Order UUID (optional)
                <input
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="Link to order"
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
                />
              </label>
              <label className="text-gray-700 font-medium">
                Charge Type
                <select
                  value={chargeType}
                  onChange={(e) => setChargeType(e.target.value as InvoiceChargeType)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 bg-white font-normal"
                >
                  <option value="INITIAL">Initial</option>
                  <option value="RECURRING">Recurring</option>
                  <option value="ADDON">Add-on</option>
                  <option value="ADJUSTMENT">Adjustment</option>
                </select>
              </label>
              <label className="text-gray-700 font-medium">
                Billing Cycle
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as 'monthly' | 'annual')}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 bg-white font-normal"
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>
              </label>
              <label className="text-gray-700 font-medium">
                Currency &amp; Initial Status
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as 'LKR' | 'USD')}
                    className="h-9 px-2 rounded-lg border border-gray-200 bg-white font-normal"
                  >
                    <option value="LKR">LKR</option>
                    <option value="USD">USD</option>
                  </select>
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value as 'DRAFT' | 'UNPAID')}
                    className="h-9 px-2 rounded-lg border border-gray-200 bg-white font-normal"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="UNPAID">Issue (Unpaid)</option>
                  </select>
                </div>
              </label>
              <label className="text-gray-700 font-medium">
                Issue Date
                <input
                  type="date"
                  value={issuedAt}
                  onChange={(e) => setIssuedAt(e.target.value)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
                />
              </label>
              <label className="text-gray-700 font-medium">
                Due Date *
                <input
                  required
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
                />
              </label>
            </div>

            {/* Line Items */}
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Line Items
                </span>
                <AdminButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() =>
                    setLineItems([
                      ...lineItems,
                      { description: '', quantity: '1', unitPrice: '0' },
                    ])
                  }
                >
                  Add Item
                </AdminButton>
              </div>
              {lineItems.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    required
                    className="col-span-6 h-9 px-3 rounded-lg border border-gray-200 text-xs"
                    placeholder="Service / item description"
                    value={row.description}
                    onChange={(e) => {
                      const next = [...lineItems];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setLineItems(next);
                    }}
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    className="col-span-2 h-9 px-2 rounded-lg border border-gray-200 text-xs"
                    placeholder="Qty"
                    value={row.quantity}
                    onChange={(e) => {
                      const next = [...lineItems];
                      next[idx] = { ...next[idx], quantity: e.target.value };
                      setLineItems(next);
                    }}
                  />
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    className="col-span-3 h-9 px-2 rounded-lg border border-gray-200 text-xs"
                    placeholder="Unit Price"
                    value={row.unitPrice}
                    onChange={(e) => {
                      const next = [...lineItems];
                      next[idx] = { ...next[idx], unitPrice: e.target.value };
                      setLineItems(next);
                    }}
                  />
                  <button
                    type="button"
                    disabled={lineItems.length <= 1}
                    onClick={() => setLineItems(lineItems.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-gray-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="text-gray-700 font-medium">
                Discount Amount ({currency})
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
                />
              </label>
              <label className="text-gray-700 font-medium">
                Tax Rate (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(e.target.value)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
                />
              </label>
            </div>

            <label className="block text-xs text-gray-700 font-medium">
              Notes (optional)
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full p-2.5 rounded-lg border border-gray-200 font-normal"
              />
            </label>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-gray-200">
              <div className="text-xs text-gray-600">
                Subtotal: {formatCurrency(createPreview.subtotal, currency)} · Tax:{' '}
                {formatCurrency(createPreview.tax, currency)} ·{' '}
                <strong className="text-gray-900">
                  Total: {formatCurrency(createPreview.total, currency)}
                </strong>
              </div>
              <div className="flex items-center gap-2 justify-end">
                <AdminButton
                  type="button"
                  variant="secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </AdminButton>
                <AdminButton type="submit" variant="primary" isLoading={actionBusy}>
                  Create Invoice
                </AdminButton>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Generate from Order Modal */}
      {showFromOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleFromOrder}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                Generate Invoice from Order
              </h2>
              <button
                type="button"
                onClick={() => setShowFromOrderModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-xs text-gray-700 font-medium">
              Order ID or Order Number
              <input
                required
                value={generateOrderId}
                onChange={(e) => setGenerateOrderId(e.target.value)}
                placeholder="e.g. ORD-2026-XXXXXX or UUID"
                className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
              />
            </label>
            <div className="flex justify-end gap-2">
              <AdminButton
                type="button"
                variant="secondary"
                onClick={() => setShowFromOrderModal(false)}
              >
                Cancel
              </AdminButton>
              <AdminButton type="submit" variant="primary" isLoading={actionBusy}>
                Generate
              </AdminButton>
            </div>
          </form>
        </div>
      )}

      {/* Generate Renewal Invoice Modal */}
      {showRenewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleRenew}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                Generate Renewal Invoice
              </h2>
              <button
                type="button"
                onClick={() => setShowRenewModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-xs text-gray-700 font-medium">
              Hosting Service UUID
              <input
                required
                value={generateServiceId}
                onChange={(e) => setGenerateServiceId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                className="mt-1 w-full h-9 px-3 rounded-lg border border-gray-200 font-normal"
              />
            </label>
            <div className="flex justify-end gap-2">
              <AdminButton
                type="button"
                variant="secondary"
                onClick={() => setShowRenewModal(false)}
              >
                Cancel
              </AdminButton>
              <AdminButton type="submit" variant="primary" isLoading={actionBusy}>
                Generate Renewal
              </AdminButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}