// apps/admin-portal/src/components/customers/CustomerActionModals.tsx
'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Lock,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminButton } from '@/components/ui/AdminButton';
import {
  reactivateCustomerAccount,
  suspendCustomerLogin,
  triggerCustomerPasswordReset,
} from '@/lib/customers-api';

/* ─── 1. SUSPEND CUSTOMER LOGIN MODAL ────────────────────────────── */

interface SuspendCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  customerName: string;
  customerEmail: string;
  onSuspended: (message: string) => void;
}

const SuspendCustomerModalContent: React.FC<
  Omit<SuspendCustomerModalProps, 'isOpen'>
> = ({ onClose, customerId, customerName, customerEmail, onSuspended }) => {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setError('Please enter a clear suspension reason (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await suspendCustomerLogin(customerId, trimmed);
      onSuspended(res.message);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to suspend customer login.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen
      onClose={isSubmitting ? () => {} : onClose}
      title="Suspend Customer Login Access"
      subtitle={`${customerName} (${customerEmail})`}
      maxWidth="md"
      footer={
        <>
          <AdminButton
            variant="secondary"
            size="md"
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </AdminButton>
          <AdminButton
            variant="danger"
            size="md"
            type="submit"
            form="suspend-customer-form"
            icon={<Lock className="w-3.5 h-3.5" />}
            isLoading={isSubmitting}
          >
            Suspend Login
          </AdminButton>
        </>
      }
    >
      <form id="suspend-customer-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Important:</strong> This only suspends customer portal login
            access. Active hosting services will continue running unaffected.
          </p>
        </div>

        <p className="text-xs text-gray-600">
          All active sessions and refresh tokens for this customer will be revoked
          immediately.
        </p>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="suspend-reason"
            className="block text-[11px] font-semibold text-gray-700 mb-1"
          >
            Suspension Reason (Required for Audit Log) *
          </label>
          <textarea
            id="suspend-reason"
            rows={3}
            required
            minLength={5}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe why login access is being suspended..."
            className="w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] transition-all resize-none"
          />
          <div className="text-[10px] text-gray-400 mt-1 text-right">
            {reason.trim().length}/500
          </div>
        </div>
      </form>
    </AdminModal>
  );
};

export const SuspendCustomerModal: React.FC<SuspendCustomerModalProps> = ({
  isOpen,
  ...rest
}) => {
  if (!isOpen) return null;
  return <SuspendCustomerModalContent {...rest} />;
};

/* ─── 2. REACTIVATE CUSTOMER MODAL ───────────────────────────────── */

interface ReactivateCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  customerName: string;
  customerEmail: string;
  onReactivated: (message: string) => void;
}

const ReactivateCustomerModalContent: React.FC<
  Omit<ReactivateCustomerModalProps, 'isOpen'>
> = ({ onClose, customerId, customerName, customerEmail, onReactivated }) => {
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await reactivateCustomerAccount(
        customerId,
        note.trim() || undefined,
      );
      onReactivated(res.message);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to reactivate customer account.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen
      onClose={isSubmitting ? () => {} : onClose}
      title="Reactivate Customer Account"
      subtitle={`${customerName} (${customerEmail})`}
      maxWidth="md"
      footer={
        <>
          <AdminButton
            variant="secondary"
            size="md"
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </AdminButton>
          <AdminButton
            variant="primary"
            size="md"
            type="submit"
            form="reactivate-customer-form"
            icon={<Unlock className="w-3.5 h-3.5" />}
            isLoading={isSubmitting}
          >
            Reactivate Account
          </AdminButton>
        </>
      }
    >
      <form
        id="reactivate-customer-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <p className="text-xs text-gray-600 leading-relaxed">
          Restoring this account will allow the customer to sign in to the
          Customer Portal again. Previous suspension history remains preserved in
          the Audit Log.
        </p>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="reactivate-note"
            className="block text-[11px] font-semibold text-gray-700 mb-1"
          >
            Reactivation Note (Optional)
          </label>
          <textarea
            id="reactivate-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional context for the audit log..."
            className="w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] transition-all resize-none"
          />
        </div>
      </form>
    </AdminModal>
  );
};

export const ReactivateCustomerModal: React.FC<ReactivateCustomerModalProps> = ({
  isOpen,
  ...rest
}) => {
  if (!isOpen) return null;
  return <ReactivateCustomerModalContent {...rest} />;
};

/* ─── 3. SEND PASSWORD RESET CONFIRMATION MODAL ──────────────────── */

interface ResetPasswordConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  customerName: string;
  customerEmail: string;
  onSent: (sentAt: string) => void;
}

const ResetPasswordConfirmModalContent: React.FC<
  Omit<ResetPasswordConfirmModalProps, 'isOpen'>
> = ({ onClose, customerId, customerName, customerEmail, onSent }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await triggerCustomerPasswordReset(customerId);
      onSent(res.sentAt);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to send password reset email.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen
      onClose={isSubmitting ? () => {} : onClose}
      title="Send Password Reset Email"
      subtitle="Trigger the secure customer password-reset workflow"
      maxWidth="md"
      footer={
        <>
          <AdminButton
            variant="secondary"
            size="md"
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </AdminButton>
          <AdminButton
            variant="primary"
            size="md"
            type="button"
            icon={<KeyRound className="w-3.5 h-3.5" />}
            isLoading={isSubmitting}
            onClick={handleConfirm}
          >
            Send Reset Email
          </AdminButton>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-xs text-gray-600 leading-relaxed">
          A 6-digit password reset code will be sent directly to{' '}
          <strong className="text-gray-900">{customerName}</strong>&apos;s
          registered email address:
        </p>

        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 font-mono text-xs font-semibold text-gray-900">
          {customerEmail}
        </div>

        <p className="text-[11px] text-gray-500">
          For security, no reset code or temporary password is shown to staff.
          This action is rate-limited and recorded in the Audit Log.
        </p>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </AdminModal>
  );
};

export const ResetPasswordConfirmModal: React.FC<
  ResetPasswordConfirmModalProps
> = ({ isOpen, ...rest }) => {
  if (!isOpen) return null;
  return <ResetPasswordConfirmModalContent {...rest} />;
};