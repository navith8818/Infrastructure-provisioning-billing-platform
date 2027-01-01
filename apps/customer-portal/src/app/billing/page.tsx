'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Receipt,
  Search,
  RefreshCw,
  Printer,
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  CreditCard,
} from 'lucide-react';
import {
  fetchBillingSummary,
  fetchCustomerInvoiceDetail,
  fetchCustomerInvoices,
} from '@/lib/billing-api';
import type {
  CustomerBillingSummary,
  CustomerInvoiceDetail,
  CustomerInvoiceListItem,
  CustomerInvoiceStatus,
} from '@/types/billing';

function formatMoney(amount: number, currency = 'LKR') {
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

function statusBadge(status: CustomerInvoiceStatus) {
  switch (status) {
    case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'UNPAID':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'OVERDUE':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'REFUNDED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    default:
      return 'bg-gray-100 text-gray-600 border-gray-200';
  }
}

export default function BillingPage() {
  const [summary, setSummary] = useState<CustomerBillingSummary | null>(null);
  const [items, setItems] = useState<CustomerInvoiceListItem[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [chargeTypeFilter, setChargeTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Detail drawer state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerInvoiceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadBilling = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [sumData, listData] = await Promise.all([
        fetchBillingSummary(),
        fetchCustomerInvoices({
          page,
          limit: 15,
          search: appliedSearch || undefined,
          status: statusFilter || undefined,
          chargeType: chargeTypeFilter || undefined,
        }),
      ]);
      setSummary(sumData);
      setItems(listData.items);
      setPagination(listData.pagination);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to load billing records.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, appliedSearch, statusFilter, chargeTypeFilter]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const openDetail = async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setError('');
    try {
      const data = await fetchCustomerInvoiceDetail(id);
      setDetail(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to load invoice details.',
      );
      setSelectedId(null);
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">
              Billing &amp; Invoices
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              View your invoices, outstanding balances, payment history, and printable PDF receipts.
            </p>
          </div>
          <button
            type="button"
            onClick={loadBilling}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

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

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200/80 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              <span>Outstanding Balance</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-extrabold text-gray-900">
              {formatMoney(summary?.totalOutstanding ?? 0, 'LKR')}
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              {summary?.unpaidCount ?? 0} unpaid invoice(s)
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              <span>Overdue Invoices</span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  (summary?.overdueCount ?? 0) > 0 ? 'text-rose-500' : 'text-gray-300'
                }`}
              />
            </div>
            <div
              className={`text-2xl font-extrabold ${
                (summary?.overdueCount ?? 0) > 0 ? 'text-rose-600' : 'text-gray-900'
              }`}
            >
              {summary?.overdueCount ?? 0}
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              {(summary?.overdueCount ?? 0) > 0 ? 'Past due date' : 'All up to date'}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              <span>Total Paid</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-extrabold text-gray-900">
              {formatMoney(summary?.totalPaid ?? 0, 'LKR')}
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              Across {summary?.totalInvoices ?? 0} issued invoice(s)
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              <span>Next Due Date</span>
              <CreditCard className="w-4 h-4 text-[#e8702a]" />
            </div>
            <div className="text-2xl font-extrabold text-gray-900">
              {summary?.nextDueInvoice
                ? formatDate(summary.nextDueInvoice.dueDate)
                : 'None'}
            </div>
            <p className="text-xs text-gray-400 mt-1.5 truncate">
              {summary?.nextDueInvoice
                ? `${summary.nextDueInvoice.invoiceNumber} · ${formatMoney(
                    summary.nextDueInvoice.outstandingBalance,
                    summary.nextDueInvoice.currency,
                  )}`
                : 'No upcoming payments'}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4">
          <form
            onSubmit={handleSearch}
            className="flex flex-col md:flex-row items-stretch md:items-center gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by invoice #, domain, or order #..."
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
              <option value="">All Types</option>
              <option value="INITIAL">Initial</option>
              <option value="RECURRING">Renewal</option>
              <option value="ADJUSTMENT">Adjustment</option>
            </select>

            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#e8702a] hover:bg-[#d2611f] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>

        {/* Invoices Table */}
        <div className="bg-white rounded-2xl border border-gray-200/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200/80 bg-gray-50/70 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="py-3 px-4">Invoice</th>
                  <th className="py-3 px-4">Service / Order</th>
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
                    <td colSpan={8} className="py-12 text-center text-gray-400">
                      Loading your invoices...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 text-center">
                      <Receipt className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                      <p className="text-sm font-medium text-gray-700">
                        No invoices found
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Issued invoices for your hosting services will appear here.
                      </p>
                    </td>
                  </tr>
                ) : (
                  items.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => openDetail(inv.id)}
                      className="hover:bg-gray-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-gray-900">
                          {inv.invoiceNumber}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Issued {formatDate(inv.issuedAt)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-gray-700">
                        {inv.service?.domain && (
                          <div className="font-medium truncate max-w-[180px]">
                            {inv.service.domain}
                          </div>
                        )}
                        {inv.order?.orderNumber && (
                          <div className="text-[11px] text-gray-400">
                            Order {inv.order.orderNumber}
                          </div>
                        )}
                        {!inv.service?.domain && !inv.order?.orderNumber && (
                          <span className="text-gray-400">General charge</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                        <div>{inv.chargeType}</div>
                        <div className="text-[11px] text-gray-400 capitalize">
                          {inv.billingCycle}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-gray-900 whitespace-nowrap">
                        {formatMoney(inv.amount, inv.currency)}
                      </td>
                      <td className="py-3.5 px-4 font-medium whitespace-nowrap">
                        <span
                          className={
                            inv.outstandingBalance > 0
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          {formatMoney(inv.outstandingBalance, inv.currency)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-600 whitespace-nowrap">
                        {formatDate(inv.dueDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(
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
                          <button
                            type="button"
                            onClick={() => openDetail(inv.id)}
                            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
                          >
                            View
                          </button>
                          <Link
                            href={`/billing/invoices/${inv.id}/print`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center h-7 px-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100"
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
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Detail Drawer */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {detail ? detail.invoiceNumber : 'Loading Invoice...'}
                </h2>
                {detail && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Issued {formatDate(detail.issuedAt)} · Due{' '}
                    {formatDate(detail.dueDate)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {detail && (
                  <Link
                    href={`/billing/invoices/${detail.id}/print`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50"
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
                  }}
                  className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailLoading || !detail ? (
                <div className="py-16 text-center text-xs text-gray-400">
                  Loading invoice details...
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-gray-50 border border-gray-200/80 p-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadge(
                        detail.status,
                      )}`}
                    >
                      {detail.status}
                    </span>
                    <span className="text-xs text-gray-500">
                      {detail.chargeType} · {detail.billingCycle}
                    </span>
                  </div>

                  {detail.voidReason && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                      <strong>Reason ({detail.status}):</strong> {detail.voidReason}
                    </div>
                  )}

                  {/* Billed To & Linked Records */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-gray-200/80 p-4 space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                        Billed To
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
                        Service / Order
                      </div>
                      <div className="text-xs text-gray-700">
                        <strong>Service:</strong> {detail.service?.domain || 'None'}
                        {detail.service?.plan?.name
                          ? ` (${detail.service.plan.name})`
                          : ''}
                      </div>
                      <div className="text-xs text-gray-700">
                        <strong>Order:</strong> {detail.order?.orderNumber || 'None'}
                      </div>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="rounded-xl border border-gray-200/80 overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-gray-50 border-b border-gray-200/80 text-[11px] uppercase text-gray-500">
                        <tr>
                          <th className="py-2.5 px-4">Description</th>
                          <th className="py-2.5 px-3 text-right">Qty</th>
                          <th className="py-2.5 px-3 text-right">Unit Price</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {detail.lineItems.map((li) => (
                          <tr key={li.id}>
                            <td className="py-2.5 px-4 text-gray-800">
                              {li.description}
                            </td>
                            <td className="py-2.5 px-3 text-right text-gray-600">
                              {li.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-right text-gray-600 whitespace-nowrap">
                              {formatMoney(li.unitPrice, detail.currency)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-medium text-gray-900 whitespace-nowrap">
                              {formatMoney(li.lineTotal, detail.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="bg-gray-50/80 border-t border-gray-200/80 p-4 space-y-1.5 text-xs">
                      <div className="flex justify-between text-gray-600">
                        <span>Subtotal</span>
                        <span>{formatMoney(detail.subtotal, detail.currency)}</span>
                      </div>
                      <div className="flex justify-between text-gray-600">
                        <span>Discount</span>
                        <span>
                          -{formatMoney(detail.discountAmount, detail.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between text-gray-600">
                        <span>Tax ({detail.taxRatePct}%)</span>
                        <span>{formatMoney(detail.taxAmount, detail.currency)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-sm text-gray-900 pt-1.5 border-t border-gray-200">
                        <span>Total</span>
                        <span>{formatMoney(detail.amount, detail.currency)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-700">
                        <span>Paid</span>
                        <span>{formatMoney(detail.paidAmount, detail.currency)}</span>
                      </div>
                      <div className="flex justify-between font-semibold text-amber-700">
                        <span>Balance Due</span>
                        <span>
                          {formatMoney(detail.outstandingBalance, detail.currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {detail.notes && (
                    <div className="rounded-xl border border-gray-200/80 p-4 text-xs text-gray-700">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                        Notes
                      </div>
                      <p className="whitespace-pre-wrap">{detail.notes}</p>
                    </div>
                  )}

                  {/* Payment History */}
                  <div className="rounded-xl border border-gray-200/80 p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                      Payment History ({detail.transactions.length})
                    </h3>
                    {detail.transactions.length === 0 ? (
                      <p className="text-xs text-gray-400">
                        No payments recorded yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-gray-100 text-xs">
                        {detail.transactions.map((t) => (
                          <div
                            key={t.id}
                            className="py-2 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium text-gray-900">
                                {t.transactionRef} ({t.provider})
                              </div>
                              <div className="text-[11px] text-gray-400">
                                {formatDate(t.createdAt)} · {t.status}
                              </div>
                            </div>
                            <div className="font-semibold text-gray-900">
                              {formatMoney(t.amount, t.currency)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Billing Adjustments */}
                  {detail.adjustments.length > 0 && (
                    <div className="rounded-xl border border-gray-200/80 p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                        Adjustments ({detail.adjustments.length})
                      </h3>
                      <div className="divide-y divide-gray-100 text-xs">
                        {detail.adjustments.map((a) => (
                          <div
                            key={a.id}
                            className="py-2 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium text-gray-900">
                                {a.type}
                              </div>
                              <div className="text-[11px] text-gray-500">
                                {a.reason}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold text-gray-900">
                                {formatMoney(a.amount, detail.currency)}
                              </div>
                              <div className="text-[11px] text-gray-400">
                                Bal: {formatMoney(a.newBalance, detail.currency)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}