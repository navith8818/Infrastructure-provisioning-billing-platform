// apps/admin-portal/src/components/ui/AdminConfirmDialog.tsx
'use client';

import React, { useState } from 'react';
import { AdminModal } from './AdminModal';
import { AdminButton } from './AdminButton';
import { AlertTriangle, AlertCircle } from 'lucide-react';

interface AdminConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  /** When set, the user must type this exact string to unlock the confirm button */
  requireConfirmText?: string;
  /** Optional error message shown inside the dialog if the action fails */
  errorMessage?: string;
  /** Optional custom note shown on destructive confirmation dialogs */
  destructiveNote?: string;
}

export const AdminConfirmDialog: React.FC<AdminConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDestructive = false,
  isLoading = false,
  requireConfirmText,
  errorMessage,
  destructiveNote,
}) => {
  const [typedText, setTypedText] = useState('');

  const isConfirmUnlocked =
    !requireConfirmText || typedText.trim() === requireConfirmText;

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="md"
      footer={
        <>
          {/* Neutral white/gray Cancel button — never red */}
          <AdminButton
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </AdminButton>

          <AdminButton
            type="button"
            variant={isDestructive ? 'danger' : 'primary'}
            size="md"
            onClick={onConfirm}
            isLoading={isLoading}
            disabled={!isConfirmUnlocked || isLoading}
          >
            {confirmLabel}
          </AdminButton>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${
              isDestructive
                ? 'bg-rose-50 text-rose-600 border border-rose-200'
                : 'bg-amber-50 text-amber-600 border border-amber-200'
            }`}
          >
            {isDestructive ? (
              <AlertCircle className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs text-gray-600 leading-relaxed">{description}</p>
            {isDestructive && (
              <p className="text-[11px] font-medium text-gray-500">
                {destructiveNote ??
                  'This permanently deletes stored encrypted API credentials and telemetry history for this node.'}
              </p>
            )}
          </div>
        </div>

        {requireConfirmText && (
          <div className="pt-2 border-t border-gray-100 space-y-1.5">
            <label className="block text-xs text-gray-600">
              Type{' '}
              <span className="font-mono font-semibold text-gray-900 bg-gray-100 px-1.5 py-0.5 rounded select-all">
                {requireConfirmText}
              </span>{' '}
              to confirm removal:
            </label>
            <input
              type="text"
              autoComplete="off"
              placeholder={requireConfirmText}
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a]"
            />
          </div>
        )}

        {errorMessage && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    </AdminModal>
  );
};