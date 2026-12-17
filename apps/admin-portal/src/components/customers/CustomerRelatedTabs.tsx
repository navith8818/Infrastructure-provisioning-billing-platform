// apps/admin-portal/src/components/customers/CustomerRelatedTabs.tsx
'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  Info,
  Lock,
  Plus,
  Shield,
} from 'lucide-react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { AdminBadge, type BadgeVariant } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
import {
  addCustomerNote,
  fetchCustomerActivity,
  fetchCustomerInvoices,
  fetchCustomerNotes,
  fetchCustomerOrders,
  fetchCustomerPayments,
  fetchCustomerServices,
  fetchCustomerSubscriptions,
  fetchCustomerTickets,
  type CustomerActivityItem,
  type CustomerInvoiceItem,
  type CustomerNoteItem,
  type CustomerOrderItem,
  type CustomerPaymentItem,
  type CustomerServiceItem,
  type CustomerSubscriptionItem,
  type CustomerTicketItem,
  type PaginatedResponse,
} from '@/lib/customers-api';

export type CustomerRelatedTabId =
  | 'orders'
  | 'invoices'
  | 'payments'
  | 'services'
  | 'subscriptions'
  | 'tickets'
  | 'notes'
  | 'activity';

interface CustomerRelatedTabsProps {
  customerId: string;
  activeTab: CustomerRelatedTabId;
  onNoteAdded?: () => void;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatMoney(amount: number, currency = 'USD'): string {
  return `${currency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function statusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'COMPLETED':
    case 'PAID':
    case 'SUCCESSFUL':
    case 'ACTIVE':
    case 'CLOSED':
      return 'positive';
    case 'FAILED':
    case 'CANCELLED':
    case 'OVERDUE':
    case 'SUSPENDED':
    case 'TERMINATED':
    case 'URGENT':
    case 'HIGH':
      return 'negative';
    case 'PENDING':
    case 'AWAITING_PAYMENT':
    case 'PROCESSING':
    case 'UNPAID':
    case 'WAITING_FOR_CUSTOMER':
    case 'IN_PROGRESS':
    case 'REFUND_PENDING':
    case 'MEDIUM':
      return 'warning';
    default:
      return 'neutral';
  }
}

interface PaginationBarProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}

const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalPages,
  total,
  onPageChange,
}) => {
  if (total === 0) return null;
  return (
    <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/60 flex items-center justify-between text-xs text-gray-600">
      <span>
        Total: <strong className="text-gray-900 font-mono">{total}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
          className="p-1 rounded border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="px-2 text-[11px]">
          Page {page} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="p-1 rounded border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const EmptyTabState: React.FC<{ title: string; subtitle: string }> = ({
  title,
  subtitle,
}) => (
  <div className="py-12 px-6 text-center text-gray-500">
    <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center mx-auto mb-2 text-gray-400">
      <Inbox className="w-5 h-5" />
    </div>
    <p className="font-semibold text-gray-800 text-xs">{title}</p>
    <p className="text-[11px] text-gray-400 mt-0.5 max-w-sm mx-auto">
      {subtitle}
    </p>
  </div>
);

const CustomerRelatedTabsContent: React.FC<CustomerRelatedTabsProps> = ({
  customerId,
  activeTab,
  onNoteAdded,
}) => {
  const { hasPermission } = useAdminAuth();

  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [ordersData, setOrdersData] =
    useState<PaginatedResponse<CustomerOrderItem> | null>(null);
  const [invoicesData, setInvoicesData] =
    useState<PaginatedResponse<CustomerInvoiceItem> | null>(null);
  const [paymentsData, setPaymentsData] =
    useState<PaginatedResponse<CustomerPaymentItem> | null>(null);
  const [servicesData, setServicesData] =
    useState<PaginatedResponse<CustomerServiceItem> | null>(null);
  const [subscriptionsData, setSubscriptionsData] =
    useState<PaginatedResponse<CustomerSubscriptionItem> | null>(null);
  const [ticketsData, setTicketsData] =
    useState<PaginatedResponse<CustomerTicketItem> | null>(null);
  const [notesData, setNotesData] =
    useState<PaginatedResponse<CustomerNoteItem> | null>(null);
  const [activityData, setActivityData] =
    useState<PaginatedResponse<CustomerActivityItem> | null>(null);

  // Add Note form state
  const [noteContent, setNoteContent] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSuccess, setNoteSuccess] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        switch (activeTab) {
          case 'orders': {
            const res = await fetchCustomerOrders(customerId, page);
            if (isMounted) setOrdersData(res);
            break;
          }
          case 'invoices': {
            const res = await fetchCustomerInvoices(customerId, page);
            if (isMounted) setInvoicesData(res);
            break;
          }
          case 'payments': {
            const res = await fetchCustomerPayments(customerId, page);
            if (isMounted) setPaymentsData(res);
            break;
          }
          case 'services': {
            const res = await fetchCustomerServices(customerId, page);
            if (isMounted) setServicesData(res);
            break;
          }
          case 'subscriptions': {
            const res = await fetchCustomerSubscriptions(customerId, page);
            if (isMounted) setSubscriptionsData(res);
            break;
          }
          case 'tickets': {
            const res = await fetchCustomerTickets(customerId, page);
            if (isMounted) setTicketsData(res);
            break;
          }
          case 'notes': {
            const res = await fetchCustomerNotes(customerId, page);
            if (isMounted) setNotesData(res);
            break;
          }
          case 'activity': {
            const res = await fetchCustomerActivity(customerId, page);
            if (isMounted) setActivityData(res);
            break;
          }
        }
        if (isMounted) setError(null);
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error ? err.message : 'Failed to load tab records.',
          );
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [activeTab, customerId, page, reloadTick]);

  const handlePageChange = (nextPage: number) => {
    setIsLoading(true);
    setError(null);
    setPage(nextPage);
  };

  const handleRetry = () => {
    setIsLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError(null);
    setNoteSuccess(null);

    const trimmed = noteContent.trim();
    if (!trimmed) {
      setNoteError('Please enter a note before saving.');
      return;
    }

    setIsSavingNote(true);
    try {
      await addCustomerNote(customerId, trimmed);
      setNoteContent('');
      setNoteSuccess('Internal note saved.');
      setIsLoading(true);
      setPage(1);
      setReloadTick((t) => t + 1);
      onNoteAdded?.();
    } catch (err) {
      setNoteError(
        err instanceof Error ? err.message : 'Failed to save internal note.',
      );
    } finally {
      setIsSavingNote(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3 animate-pulse">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-9 bg-gray-100 rounded-lg" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="bg-white rounded-xl border border-rose-200 p-6 flex items-center justify-between gap-4 text-xs text-rose-800"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
        <AdminButton variant="secondary" size="sm" onClick={handleRetry}>
          Retry
        </AdminButton>
      </div>
    );
  }

  /* ─── ORDERS TAB ─────────────────────────────────────────────────── */
  if (activeTab === 'orders' && ordersData) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {ordersData.items.length === 0 ? (
          <EmptyTabState
            title="No orders found"
            subtitle="This customer has not placed any orders yet."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-700 font-bold uppercase text-[11px]">
                  <th className="py-3 px-5">Order Number</th>
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-5">Total</th>
                  <th className="py-3 px-5">Payment Status</th>
                  <th className="py-3 px-5">Order Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ordersData.items.map((o) => (
                  <tr key={o.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-5 font-mono font-semibold text-gray-900">
                      {o.orderNumber}
                    </td>
                    <td className="py-3 px-5 text-gray-600">
                      {formatDateTime(o.date)}
                    </td>
                    <td className="py-3 px-5 font-semibold text-gray-900">
                      {formatMoney(o.total, o.currency)}
                    </td>
                    <td className="py-3 px-5 text-gray-500">
                      {o.paymentStatus ? (
                        <AdminBadge variant={statusVariant(o.paymentStatus)}>
                          {o.paymentStatus.replace(/_/g, ' ')}
                        </AdminBadge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-5">
                      <AdminBadge variant={statusVariant(o.orderStatus)}>
                        {o.orderStatus.replace(/_/g, ' ')}
                      </AdminBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={ordersData.page}
          totalPages={ordersData.totalPages}
          total={ordersData.total}
          onPageChange={handlePageChange}
        />
      </div>
    );
  }

  /* ─── INVOICES TAB ───────────────────────────────────────────────── */
  if (activeTab === 'invoices' && invoicesData) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {invoicesData.items.length === 0 ? (
          <EmptyTabState
            title="No invoices found"
            subtitle="No invoices have been issued to this customer yet."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-700 font-bold uppercase text-[11px]">
                  <th className="py-3 px-5">Invoice #</th>
                  <th className="py-3 px-5">Issue Date</th>
                  <th className="py-3 px-5">Due Date</th>
                  <th className="py-3 px-5">Total</th>
                  <th className="py-3 px-5">Outstanding</th>
                  <th className="py-3 px-5">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoicesData.items.map((inv) => (
                  <tr key={inv.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-5 font-mono font-semibold text-gray-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-5 text-gray-600">
                      {formatDate(inv.issueDate)}
                    </td>
                    <td className="py-3 px-5 text-gray-600">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="py-3 px-5 font-semibold text-gray-900">
                      {formatMoney(inv.total, inv.currency)}
                    </td>
                    <td className="py-3 px-5 text-gray-700">
                      {formatMoney(inv.outstandingBalance, inv.currency)}
                    </td>
                    <td className="py-3 px-5">
                      <AdminBadge variant={statusVariant(inv.paymentStatus)}>
                        {inv.paymentStatus.replace(/_/g, ' ')}
                      </AdminBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={invoicesData.page}
          totalPages={invoicesData.totalPages}
          total={invoicesData.total}
          onPageChange={handlePageChange}
        />
      </div>
    );
  }

  /* ─── PAYMENTS TAB ───────────────────────────────────────────────── */
  if (activeTab === 'payments' && paymentsData) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {paymentsData.items.length === 0 ? (
          <EmptyTabState
            title="No payment transactions found"
            subtitle="No payment transactions are recorded for this customer."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-700 font-bold uppercase text-[11px]">
                  <th className="py-3 px-5">Transaction Ref</th>
                  <th className="py-3 px-5">Invoice #</th>
                  <th className="py-3 px-5">Amount</th>
                  <th className="py-3 px-5">Provider</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paymentsData.items.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-5 font-mono font-semibold text-gray-900">
                      {p.transactionRef}
                    </td>
                    <td className="py-3 px-5 font-mono text-gray-700">
                      {p.invoiceNumber}
                    </td>
                    <td className="py-3 px-5 font-semibold text-gray-900">
                      {formatMoney(p.amount, p.currency)}
                    </td>
                    <td className="py-3 px-5 text-gray-600">{p.provider}</td>
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-1.5">
                        <AdminBadge variant={statusVariant(p.status)}>
                          {p.status.replace(/_/g, ' ')}
                        </AdminBadge>
                        {p.verified && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600"
                            aria-label="Verified payment"
                          />
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-5 text-gray-600">
                      {formatDateTime(p.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={paymentsData.page}
          totalPages={paymentsData.totalPages}
          total={paymentsData.total}
          onPageChange={handlePageChange}
        />
      </div>
    );
  }

  /* ─── HOSTING SERVICES TAB ───────────────────────────────────────── */
  if (activeTab === 'services' && servicesData) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {servicesData.items.length === 0 ? (
          <EmptyTabState
            title="No hosting services found"
            subtitle="This customer does not have any provisioned hosting services yet."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-700 font-bold uppercase text-[11px]">
                  <th className="py-3 px-5">Domain / Account</th>
                  <th className="py-3 px-5">Package</th>
                  <th className="py-3 px-5">Server / Provider</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Activated</th>
                  <th className="py-3 px-5">Renewal Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {servicesData.items.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-5">
                      <div className="font-semibold text-gray-900">
                        {s.domain}
                      </div>
                      <div className="text-[10px] font-mono text-gray-400">
                        {s.accountUsername} · {s.id.slice(0, 8)}
                      </div>
                    </td>
                    <td className="py-3 px-5 text-gray-700">
                      <div>{s.packageName}</div>
                      <div className="text-[10px] text-gray-400">
                        {formatMoney(s.monthlyPrice)}/mo
                      </div>
                    </td>
                    <td className="py-3 px-5 text-gray-600">
                      {s.serverHostname ? (
                        <>
                          <div>{s.serverHostname}</div>
                          <div className="text-[10px] text-gray-400">
                            {s.providerType ?? '—'}
                          </div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-5">
                      <AdminBadge variant={statusVariant(s.status)}>
                        {s.status}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-5 text-gray-600">
                      {formatDate(s.activatedAt)}
                    </td>
                    <td className="py-3 px-5 text-gray-500">
                      {formatDate(s.renewalDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={servicesData.page}
          totalPages={servicesData.totalPages}
          total={servicesData.total}
          onPageChange={handlePageChange}
        />
      </div>
    );
  }

  /* ─── SUBSCRIPTIONS TAB (HANDLES SCHEMA GAP HONESTLY) ────────────── */
  if (activeTab === 'subscriptions' && subscriptionsData) {
    if (subscriptionsData.moduleAvailable === false) {
      return (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-200 flex items-center justify-center mx-auto mb-2.5 text-gray-500">
            <Info className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-semibold text-gray-900">
            Subscriptions Module Not Enabled Yet
          </h3>
          <p className="text-[11px] text-gray-500 mt-1 max-w-md mx-auto">
            {subscriptionsData.message ||
              'Recurring subscription records will appear here once the Subscriptions database module is activated.'}
          </p>
        </div>
      );
    }

    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {subscriptionsData.items.length === 0 ? (
          <EmptyTabState
            title="No active subscriptions"
            subtitle="This customer does not have any recurring subscriptions."
          />
        ) : null}
      </div>
    );
  }

  /* ─── SUPPORT TICKETS TAB ────────────────────────────────────────── */
  if (activeTab === 'tickets' && ticketsData) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {ticketsData.items.length === 0 ? (
          <EmptyTabState
            title="No support tickets"
            subtitle="This customer has not opened any support tickets."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50/90 border-b border-gray-200 text-gray-700 font-bold uppercase text-[11px]">
                  <th className="py-3 px-5">Ticket #</th>
                  <th className="py-3 px-5">Subject</th>
                  <th className="py-3 px-5">Department</th>
                  <th className="py-3 px-5">Priority</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ticketsData.items.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50/70">
                    <td className="py-3 px-5 font-mono font-semibold text-gray-900">
                      {t.ticketNumber}
                    </td>
                    <td className="py-3 px-5 font-medium text-gray-900">
                      {t.subject}
                    </td>
                    <td className="py-3 px-5 text-gray-500">
                      {t.department ?? '—'}
                    </td>
                    <td className="py-3 px-5">
                      <AdminBadge variant={statusVariant(t.priority)}>
                        {t.priority}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-5">
                      <AdminBadge variant={statusVariant(t.status)}>
                        {t.status.replace(/_/g, ' ')}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-5 text-gray-600">
                      {formatDateTime(t.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={ticketsData.page}
          totalPages={ticketsData.totalPages}
          total={ticketsData.total}
          onPageChange={handlePageChange}
        />
      </div>
    );
  }

  /* ─── INTERNAL NOTES TAB (ADMIN/STAFF ONLY) ──────────────────────── */
  if (activeTab === 'notes' && notesData) {
    const canAddNote = hasPermission('customers.notes');

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>
              <strong>Internal Staff Only:</strong> Notes added here are strictly
              private to authorized staff and are never visible in the Customer
              Portal.
            </span>
          </div>
          <AdminBadge variant="warning">Internal</AdminBadge>
        </div>

        {canAddNote && (
          <form
            onSubmit={handleAddNote}
            className="bg-white rounded-xl border border-gray-200 p-4 space-y-3"
          >
            <label
              htmlFor="internal-note-input"
              className="block text-[11px] font-semibold text-gray-700"
            >
              Add Internal Customer Note
            </label>
            <textarea
              id="internal-note-input"
              rows={3}
              maxLength={2000}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write an internal operational, billing, or support note..."
              className="w-full bg-gray-50/60 focus:bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] transition-all resize-none"
            />

            {noteError && (
              <p role="alert" className="text-xs text-rose-600">
                {noteError}
              </p>
            )}
            {noteSuccess && (
              <p className="text-xs text-emerald-700">{noteSuccess}</p>
            )}

            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400">
                {noteContent.trim().length}/2000 characters
              </span>
              <AdminButton
                variant="primary"
                size="sm"
                type="submit"
                icon={<Plus className="w-3.5 h-3.5" />}
                isLoading={isSavingNote}
                disabled={!noteContent.trim()}
              >
                Save Note
              </AdminButton>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {notesData.items.length === 0 ? (
            <EmptyTabState
              title="No internal notes yet"
              subtitle="Add an internal note above to share context with your team."
            />
          ) : (
            <div className="divide-y divide-gray-100">
              {notesData.items.map((note) => (
                <div key={note.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">
                        {note.author?.name || 'System Staff'}
                      </span>
                      {note.author?.role && (
                        <AdminBadge variant="neutral">
                          {note.author.role.replace(/_/g, ' ')}
                        </AdminBadge>
                      )}
                    </div>
                    <span className="text-gray-400">
                      {formatDateTime(note.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-amber-950 bg-amber-50/50 border border-amber-200/70 rounded-lg px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed">
                    {note.content}
                  </p>
                </div>
              ))}
            </div>
          )}
          <PaginationBar
            page={notesData.page}
            totalPages={notesData.totalPages}
            total={notesData.total}
            onPageChange={handlePageChange}
          />
        </div>
      </div>
    );
  }

  /* ─── ACCOUNT ACTIVITY TAB ───────────────────────────────────────── */
  if (activeTab === 'activity' && activityData) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {activityData.items.length === 0 ? (
          <EmptyTabState
            title="No account activity recorded"
            subtitle="Profile edits, security actions, and login events will appear here."
          />
        ) : (
          <div className="divide-y divide-gray-100">
            {activityData.items.map((ev) => (
              <div
                key={ev.id}
                className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2 hover:bg-gray-50/50"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-[#e8702a] shrink-0" />
                    <span className="text-xs font-semibold text-gray-900">
                      {ev.action.replace(/_/g, ' ')}
                    </span>
                    {ev.actorRole && (
                      <AdminBadge variant="neutral">
                        {ev.actorRole.replace(/_/g, ' ')}
                      </AdminBadge>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 pl-5">
                    Actor: <span className="font-mono">{ev.actorEmail || 'System'}</span>
                    {ev.metadata && Object.keys(ev.metadata).length > 0 && (
                      <div className="mt-1 text-[11px] text-gray-600 bg-gray-50 border border-gray-200/70 rounded px-2.5 py-1.5 font-mono break-all">
                        {Object.entries(ev.metadata)
                          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v ?? '—')}`)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-gray-400 shrink-0 pl-5 sm:pl-0">
                  <Clock className="w-3 h-3" />
                  <span>{formatDateTime(ev.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <PaginationBar
          page={activityData.page}
          totalPages={activityData.totalPages}
          total={activityData.total}
          onPageChange={handlePageChange}
        />
      </div>
    );
  }

  return null;
};

export const CustomerRelatedTabs: React.FC<CustomerRelatedTabsProps> = (
  props,
) => (
  <CustomerRelatedTabsContent
    key={`${props.customerId}-${props.activeTab}`}
    {...props}
  />
);