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
import { AdminBadge, type BadgeVariant } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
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

function getStatusVariant(status: CustomerAccountStatus): BadgeVariant {
  switch (status) {
    case 'ACTIVE':
      return 'positive';
    case 'SUSPENDED':
      return 'negative';
    case 'PENDING_VERIFICATION':
      return 'warning';
    default:
      return 'neutral';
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

const InfoRow: React.FC<{ label: string; value: React.ReactNode }> = ({
  label,
  value,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2 border-b border-gray-100 last:border-b-0 text-xs">
    <span className="text-gray-500 font-medium">{label}</span>
    <span className="text-gray-900 font-medium sm:text-right break-words">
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
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h2 className="text-sm font-semibold text-gray-900">Access Restricted</h2>
        <p className="text-xs text-gray-500 mt-1">
          You do not have permission to inspect customer records.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-5 w-32 bg-gray-200 rounded" />
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
          <div className="h-6 w-56 bg-gray-200 rounded" />
          <div className="h-4 w-80 bg-gray-100 rounded" />
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6 h-64" />
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="space-y-4">
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Customers</span>
        </Link>

        <div
          role="alert"
          className="bg-white rounded-xl border border-rose-200 p-6 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2.5 text-xs text-rose-800">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{error || 'Customer not found.'}</span>
          </div>
          <AdminButton variant="secondary" size="sm" onClick={triggerReload}>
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
    <div className="space-y-5">
      {/* Back Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Customers</span>
        </Link>
      </div>

      {/* Action Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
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
      <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
                {customer.fullName || 'Unnamed Customer'}
              </h1>
              <AdminBadge
                variant={getStatusVariant(customer.registration.status)}
                size="md"
              >
                {customer.registration.status.replace(/_/g, ' ')}
              </AdminBadge>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-gray-400" />
                <span className="font-medium text-gray-800">
                  {customer.email}
                </span>
                {customer.emailVerification.verified ? (
                  <AdminBadge variant="positive">Verified</AdminBadge>
                ) : (
                  <AdminBadge variant="warning">Unverified</AdminBadge>
                )}
              </div>

              <button
                type="button"
                onClick={handleCopyId}
                title="Copy full Customer ID"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-gray-500 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-md px-2 py-0.5 transition-colors cursor-pointer"
              >
                <span>ID: {customer.id}</span>
                {copiedId ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 text-gray-400" />
                )}
              </button>

              <span className="text-[11px] text-gray-500">
                Registered {formatDateTime(customer.registration.createdAt)}
              </span>
            </div>
          </div>

          {/* Permission-Gated Action Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canUpdate && (
              <AdminButton
                variant="secondary"
                size="md"
                icon={<Edit3 className="w-3.5 h-3.5" />}
                onClick={() => setIsEditOpen(true)}
              >
                Edit Details
              </AdminButton>
            )}

            {canUpdate && (
              <AdminButton
                variant="secondary"
                size="md"
                icon={<KeyRound className="w-3.5 h-3.5" />}
                onClick={() => setIsResetPwdOpen(true)}
              >
                Send Password Reset
              </AdminButton>
            )}

            {canSuspend &&
              (isSuspended ? (
                <AdminButton
                  variant="primary"
                  size="md"
                  icon={<Unlock className="w-3.5 h-3.5" />}
                  onClick={() => setIsReactivateOpen(true)}
                >
                  Reactivate Account
                </AdminButton>
              ) : (
                <AdminButton
                  variant="danger"
                  size="md"
                  icon={<Lock className="w-3.5 h-3.5" />}
                  onClick={() => setIsSuspendOpen(true)}
                >
                  Suspend Login
                </AdminButton>
              ))}
          </div>
        </div>

        {/* Active Suspension Notice */}
        {isSuspended && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs text-rose-900">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold">
                Customer Portal Login Suspended
              </div>
              <div className="text-[11px] text-rose-800">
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
              <div className="text-[11px] text-rose-700">
                Note: Hosting services remain unaffected by login suspension.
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
      />

      {/* Tab Content */}
      {activeTab === 'overview' ? (
        <div className="space-y-5">
          {/* Summary Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="text-[11px] font-semibold text-gray-500">
                Active Services
              </div>
              <div className="text-xl font-bold text-gray-900 font-mono mt-1">
                {customer.metrics.activeServices}
                <span className="text-xs font-normal text-gray-400 ml-1">
                  / {customer.metrics.totalServices}
                </span>
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="text-[11px] font-semibold text-gray-500">
                Total Orders
              </div>
              <div className="text-xl font-bold text-gray-900 font-mono mt-1">
                {customer.metrics.totalOrders}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="text-[11px] font-semibold text-gray-500">
                Total Invoices
              </div>
              <div className="text-xl font-bold text-gray-900 font-mono mt-1">
                {customer.metrics.totalInvoices}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="text-[11px] font-semibold text-gray-500">
                Open Tickets
              </div>
              <div className="text-xl font-bold text-gray-900 font-mono mt-1">
                {customer.metrics.openTickets}
              </div>
            </div>
          </div>

          {/* Structured Overview Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
                <UserIcon className="w-4 h-4 text-[#e8702a]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Registration &amp; Verification
                </h2>
              </div>
              <div>
                <InfoRow
                  label="Customer ID"
                  value={
                    <span className="font-mono text-[11px]">
                      {customer.registration.customerId}
                    </span>
                  }
                />
                <InfoRow
                  label="Account Status"
                  value={
                    <AdminBadge
                      variant={getStatusVariant(customer.registration.status)}
                    >
                      {customer.registration.status.replace(/_/g, ' ')}
                    </AdminBadge>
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

            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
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

            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3 lg:col-span-2">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-2.5">
                <Building2 className="w-4 h-4 text-[#e8702a]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Billing Details
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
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