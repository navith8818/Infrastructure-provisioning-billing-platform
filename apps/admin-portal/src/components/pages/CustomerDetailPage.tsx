// apps/admin-portal/src/components/pages/CustomerDetailPage.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  Unlock,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import { AdminTabs, type TabItem } from '@/components/ui/AdminTabs';
import { EditCustomerModal } from '@/components/customers/EditCustomerModal';
import {
  ReactivateCustomerModal,
  ResetPasswordConfirmModal,
  SuspendCustomerModal,
} from '@/components/customers/CustomerActionModals';
import {
  CustomerRelatedTabs,
  type CustomerRelatedTabId,
} from '@/components/customers/CustomerRelatedTabs';
import {
  fetchCustomerDetail,
  type CustomerAccountStatus,
  type CustomerDetail,
} from '@/lib/customers-api';

interface CustomerDetailPageProps {
  customerId: string;
}

type DetailTabId = 'overview' | CustomerRelatedTabId;

function formatStatusText(status: CustomerAccountStatus): string {
  return status
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function getStatusTextColor(status: CustomerAccountStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'text-emerald-700';
    case 'SUSPENDED':
      return 'text-rose-700';
    case 'PENDING_VERIFICATION':
      return 'text-amber-700';
    default:
      return 'text-gray-700';
  }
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

function formatAddress(parts: Array<string | null | undefined>): string {
  const cleaned = parts.map((p) => p?.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned.join(', ') : '—';
}

function getInitials(firstName: string, lastName: string, email: string): string {
  const a = firstName.trim().charAt(0);
  const b = lastName.trim().charAt(0);
  if (a || b) return `${a}${b}`.toUpperCase();
  return email.trim().charAt(0).toUpperCase() || 'C';
}

const InfoRow: React.FC<{ label: string; value: React.ReactNode }> = ({
  label,
  value,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 py-2.5 border-b border-gray-100 last:border-b-0 text-sm">
    <span className="text-gray-500 font-medium">{label}</span>
    <span className="text-gray-900 font-semibold sm:text-right break-words">
      {value || '—'}
    </span>
  </div>
);

export const CustomerDetailPage: React.FC<CustomerDetailPageProps> = ({
  customerId,
}) => {
  const { hasPermission } = useAdminAuth();

  const canRead = hasPermission('customers.read');
  const canUpdate = hasPermission('customers.update');
  const canSuspend = hasPermission('customers.suspend');
  const canNotes = hasPermission('customers.notes');

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [isLoading, setIsLoading] = useState(canRead);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [activeTab, setActiveTab] = useState<DetailTabId>('overview');

  // Copy Customer ID state
  const [copiedId, setCopiedId] = useState(false);

  // Feedback banner
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modals
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSuspendOpen, setIsSuspendOpen] = useState(false);
  const [isReactivateOpen, setIsReactivateOpen] = useState(false);
  const [isResetPwdOpen, setIsResetPwdOpen] = useState(false);

  useEffect(() => {
    if (!canRead) return;
    let isMounted = true;

    (async () => {
      try {
        const data = await fetchCustomerDetail(customerId);
        if (isMounted) {
          setCustomer(data);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load customer profile.',
          );
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [canRead, customerId, reloadTick]);

  const triggerReload = () => {
    setIsLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  };

  const handleCopyId = async () => {
    if (!customer) return;
    try {
      await navigator.clipboard.writeText(customer.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const tabs: TabItem[] = useMemo(() => {
    const m = customer?.metrics;
    const list: TabItem[] = [{ id: 'overview', label: 'Overview' }];

    if (hasPermission('orders.read')) {
      list.push({ id: 'orders', label: 'Orders', count: m?.totalOrders });
    }
    if (hasPermission('invoices.read')) {
      list.push({ id: 'invoices', label: 'Invoices', count: m?.totalInvoices });
    }
    if (hasPermission('payments.read')) {
      list.push({ id: 'payments', label: 'Payments' });
    }
    if (hasPermission('services.read')) {
      list.push({
        id: 'services',
        label: 'Hosting Services',
        count: m?.totalServices,
      });
    }
    if (hasPermission('subscriptions.read')) {
      list.push({ id: 'subscriptions', label: 'Subscriptions' });
    }
    if (hasPermission('tickets.read')) {
      list.push({
        id: 'tickets',
        label: 'Support Tickets',
        count: m?.totalTickets,
      });
    }
    if (canNotes) {
      list.push({
        id: 'notes',
        label: 'Internal Notes',
        count: m?.notesCount,
      });
    }
    list.push({ id: 'activity', label: 'Account Activity' });

    return list;
  }, [customer?.metrics, hasPermission, canNotes]);

  if (!canRead) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center max-w-lg mx-auto mt-10">
        <AlertCircle className="w-9 h-9 text-rose-500 mx-auto mb-3" />
        <h2 className="text-base font-bold text-gray-900">Access Restricted</h2>
        <p className="text-sm text-gray-500 mt-1">
          You do not have permission to inspect customer records.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-5 w-40 bg-gray-200 rounded" />
        <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-3">
          <div className="h-7 w-64 bg-gray-200 rounded" />
          <div className="h-4 w-96 bg-gray-100 rounded" />
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-6 h-64" />
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="space-y-4">
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Customer Directory</span>
        </Link>

        <div
          role="alert"
          className="bg-white rounded-2xl border border-rose-200 p-6 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error || 'Customer not found.'}</span>
          </div>
          <AdminButton variant="secondary" size="md" onClick={triggerReload}>
            Retry
          </AdminButton>
        </div>
      </div>
    );
  }

  const isSuspended =
    customer.registration.status === 'SUSPENDED' ||
    customer.registration.isSuspended;

  return (
    <div className="space-y-6">
      {/* Breadcrumb Back Navigation */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 font-medium text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Customer Directory</span>
        </Link>
        <span>/</span>
        <span className="text-[#e8702a] font-semibold truncate">
          {customer.fullName || customer.email}
        </span>
      </div>

      {/* Action Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Summary Header Card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#fcf5f1] border border-[#e8702a]/25 text-[#e8702a] font-bold text-base flex items-center justify-center shrink-0">
              {getInitials(
                customer.firstName,
                customer.lastName,
                customer.email,
              )}
            </div>

            <div className="space-y-2 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
                {customer.fullName || 'Unnamed Customer'}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <span className="font-medium text-gray-900">
                    {customer.email}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyId}
                  title="Copy full Customer ID"
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-gray-600 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg px-2.5 py-1 transition-colors cursor-pointer"
                >
                  <span>ID: {customer.id}</span>
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-gray-400" />
                  )}
                </button>

                <span className="text-xs text-gray-500">
                  Member since {formatDateTime(customer.registration.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Top-Right Primary Profile Edit Button */}
          {canUpdate && (
            <div className="flex items-center gap-2.5 shrink-0">
              <AdminButton
                variant="secondary"
                size="lg"
                icon={<Edit3 className="w-4 h-4" />}
                onClick={() => setIsEditOpen(true)}
              >
                Edit Details
              </AdminButton>
            </div>
          )}
        </div>

        {/* Active Suspension Notice */}
        {isSuspended && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3.5 text-sm text-rose-900">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">
                Customer Portal Login Suspended
              </div>
              <div className="text-xs text-rose-800">
                Reason:{' '}
                <strong>
                  {customer.registration.suspendedReason || 'No reason recorded'}
                </strong>
                {customer.registration.suspendedAt && (
                  <>
                    {' '}
                    · Suspended on{' '}
                    {formatDateTime(customer.registration.suspendedAt)}
                  </>
                )}
                {customer.registration.suspendedBy && (
                  <> by {customer.registration.suspendedBy.name}</>
                )}
              </div>
              <div className="text-xs text-rose-700">
                Note: Active hosting services remain completely unaffected by
                login suspension.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Structured Tab Navigation */}
      <AdminTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as DetailTabId)}
        className="text-sm"
      />

      {/* Tab Content */}
      {activeTab === 'overview' ? (
        <div className="space-y-6">
          {/* Summary Metrics Strip (Clean without corner icons) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <AdminMetricCard
              label="Active Services"
              value={`${customer.metrics.activeServices} / ${customer.metrics.totalServices}`}
              subtext="Operational hosting services"
            />
            <AdminMetricCard
              label="Total Orders"
              value={customer.metrics.totalOrders}
              subtext="Historical customer orders"
            />
            <AdminMetricCard
              label="Total Invoices"
              value={customer.metrics.totalInvoices}
              subtext="Issued billing statements"
            />
            <AdminMetricCard
              label="Open Tickets"
              value={customer.metrics.openTickets}
              subtext={`${customer.metrics.totalTickets} total support tickets`}
            />
          </div>

          {/* Structured Overview Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                <UserIcon className="w-4 h-4 text-[#e8702a]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Registration &amp; Verification
                </h2>
              </div>
              <div>
                <InfoRow
                  label="Customer ID"
                  value={
                    <span className="font-mono text-xs">
                      {customer.registration.customerId}
                    </span>
                  }
                />
                <InfoRow
                  label="Account Status"
                  value={
                    <span
                      className={`font-semibold ${getStatusTextColor(customer.registration.status)}`}
                    >
                      {formatStatusText(customer.registration.status)}
                    </span>
                  }
                />
                <InfoRow
                  label="Registered At"
                  value={formatDateTime(customer.registration.createdAt)}
                />
                <InfoRow
                  label="Last Login"
                  value={formatDateTime(customer.registration.lastLoginAt)}
                />
                <InfoRow
                  label="Email Verification"
                  value={
                    customer.emailVerification.verified ? (
                      <span className="text-emerald-700 font-semibold">
                        Verified ({formatDateTime(customer.emailVerification.verifiedAt)})
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold">
                        Not Verified
                      </span>
                    )
                  }
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                <Mail className="w-4 h-4 text-[#e8702a]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Contact Information
                </h2>
              </div>
              <div>
                <InfoRow label="Full Name" value={customer.fullName} />
                <InfoRow label="Email Address" value={customer.contact.email} />
                <InfoRow label="Phone Number" value={customer.contact.phone} />
                <InfoRow
                  label="Street Address"
                  value={formatAddress([
                    customer.contact.addressLine1,
                    customer.contact.addressLine2,
                  ])}
                />
                <InfoRow
                  label="City / State / Postal"
                  value={formatAddress([
                    customer.contact.city,
                    customer.contact.state,
                    customer.contact.postalCode,
                  ])}
                />
                <InfoRow label="Country" value={customer.contact.country} />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-3 lg:col-span-2">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                <Building2 className="w-4 h-4 text-[#e8702a]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Billing Details
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
                <div>
                  <InfoRow
                    label="Company Name"
                    value={customer.billing.companyName}
                  />
                  <InfoRow
                    label="Billing Contact"
                    value={customer.billing.billingName}
                  />
                  <InfoRow
                    label="Tax / VAT ID"
                    value={customer.billing.taxId}
                  />
                  <InfoRow
                    label="Billing Currency"
                    value={customer.billing.currency}
                  />
                </div>
                <div>
                  <InfoRow
                    label="Billing Street"
                    value={formatAddress([
                      customer.billing.billingAddressLine1,
                      customer.billing.billingAddressLine2,
                    ])}
                  />
                  <InfoRow
                    label="Billing City / State / Postal"
                    value={formatAddress([
                      customer.billing.billingCity,
                      customer.billing.billingState,
                      customer.billing.billingPostalCode,
                    ])}
                  />
                  <InfoRow
                    label="Billing Country"
                    value={customer.billing.billingCountry}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <CustomerRelatedTabs
          customerId={customer.id}
          activeTab={activeTab}
          onNoteAdded={() => setReloadTick((t) => t + 1)}
        />
      )}

      {/* Bottom Section: Account Security & Access Controls */}
      {(canUpdate || canSuspend) && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
              Account Security &amp; Access Controls
            </h2>
            <p className="text-sm text-gray-500">
              Manage customer login access or trigger a secure password-reset
              email. Suspending login never interrupts active hosting services.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canUpdate && (
              <AdminButton
                variant="secondary"
                size="lg"
                icon={<KeyRound className="w-4 h-4" />}
                onClick={() => setIsResetPwdOpen(true)}
              >
                Send Password Reset
              </AdminButton>
            )}

            {canSuspend &&
              (isSuspended ? (
                <AdminButton
                  variant="primary"
                  size="lg"
                  icon={<Unlock className="w-4 h-4" />}
                  onClick={() => setIsReactivateOpen(true)}
                >
                  Reactivate Account
                </AdminButton>
              ) : (
                <AdminButton
                  variant="danger"
                  size="lg"
                  icon={<Lock className="w-4 h-4" />}
                  onClick={() => setIsSuspendOpen(true)}
                >
                  Suspend Login
                </AdminButton>
              ))}
          </div>
        </div>
      )}

      {/* Action Modals */}
      {canUpdate && (
        <>
          <EditCustomerModal
            isOpen={isEditOpen}
            onClose={() => setIsEditOpen(false)}
            customer={customer}
            onSaved={(updated) => {
              setCustomer(updated);
              setBanner({
                type: 'success',
                message: 'Customer contact and billing details were updated.',
              });
            }}
          />

          <ResetPasswordConfirmModal
            isOpen={isResetPwdOpen}
            onClose={() => setIsResetPwdOpen(false)}
            customerId={customer.id}
            customerName={customer.fullName || customer.email}
            customerEmail={customer.email}
            onSent={(sentAt) => {
              setBanner({
                type: 'success',
                message: `Password reset email sent to ${customer.email} at ${formatDateTime(sentAt)}.`,
              });
            }}
          />
        </>
      )}

      {canSuspend && (
        <>
          <SuspendCustomerModal
            isOpen={isSuspendOpen}
            onClose={() => setIsSuspendOpen(false)}
            customerId={customer.id}
            customerName={customer.fullName || customer.email}
            customerEmail={customer.email}
            onSuspended={(msg) => {
              setBanner({ type: 'success', message: msg });
              triggerReload();
            }}
          />

          <ReactivateCustomerModal
            isOpen={isReactivateOpen}
            onClose={() => setIsReactivateOpen(false)}
            customerId={customer.id}
            customerName={customer.fullName || customer.email}
            customerEmail={customer.email}
            onReactivated={(msg) => {
              setBanner({ type: 'success', message: msg });
              triggerReload();
            }}
          />
        </>
      )}
    </div>
  );
};