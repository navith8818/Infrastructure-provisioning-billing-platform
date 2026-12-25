// apps/customer-portal/src/components/profile/SecuritySettingsSection.tsx
'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { useAccount } from '@/context/AccountContext';
import { useToast } from '@/components/ui/Toast';
import {
  PUBLIC_WEB_URL,
  clearClientAuthAndRedirectToLogin,
} from '@/lib/api';
import { changeCustomerPassword } from '@/lib/profile-api';

const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Not recorded yet';
  return date.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const SecuritySettingsSection: React.FC = () => {
  const { customerProfile } = useAccount();
  const { toast } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const account = customerProfile?.account;
  const hasPassword = account?.hasPassword ?? true;
  const emailVerified = account?.emailVerified ?? false;
  const isGoogleLinked = account?.isGoogleLinked ?? false;

  const hasMinLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasDigit = /\d/.test(newPassword);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      setPasswordError('New password must be between 8 and 128 characters.');
      return;
    }

    if (!PASSWORD_POLICY_REGEX.test(newPassword)) {
      setPasswordError(
        'Password must contain at least one uppercase letter, one lowercase letter, and one number.',
      );
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError(
        'New password must be different from your current password.',
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const result = await changeCustomerPassword({
        currentPassword,
        newPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      toast(
        'Password Updated',
        result.message ||
          'Password changed. Redirecting to sign in with your new credentials...',
        'success',
      );

      if (result.requiresReLogin) {
        setTimeout(() => {
          clearClientAuthAndRedirectToLogin();
        }, 1500);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to update password. Please verify your current password.';
      setPasswordError(message);
      toast('Password Change Failed', message, 'error');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Left Card: Email Verification & Sign-In Security Overview */}
      <div className="rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-5">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div>
              <h3 className="text-sm font-bold text-gray-900 tracking-tight">
                Email Verification &amp; Sign-In Status
              </h3>
              <p className="text-xs text-gray-500">
                Live authentication security state powered by shared identity services
              </p>
            </div>

            <span
              className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider self-start sm:self-center shrink-0 border ${
                emailVerified
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                  : 'bg-amber-50 text-amber-700 border-amber-200/80'
              }`}
            >
              {emailVerified ? 'Verified' : 'Unverified'}
            </span>
          </div>

          <div className="pt-4 space-y-3.5">
            {/* Email Verification Row */}
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-gray-50/80 border border-gray-200/70">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  emailVerified
                    ? 'bg-emerald-50 border-emerald-200/60 text-emerald-600'
                    : 'bg-amber-50 border-amber-200/60 text-amber-600'
                }`}
              >
                <MailCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-gray-900">
                  Primary Email Verification
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                  {emailVerified
                    ? `Verified on ${formatDateTime(account?.emailVerifiedAt)}. Protected against direct profile tampering.`
                    : 'Your email address has not been verified yet.'}
                </p>
              </div>
            </div>

            {/* Auth Methods Row */}
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-gray-50/80 border border-gray-200/70">
              <div className="w-9 h-9 rounded-xl bg-[#fcf5f1] border border-[#e8702a]/20 flex items-center justify-center text-[#e8702a] shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-gray-900">
                  Active Sign-In Methods
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      hasPassword
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                        : 'bg-gray-100 text-gray-500 border-gray-200'
                    }`}
                  >
                    <KeyRound className="w-3 h-3" />
                    {hasPassword ? 'Password Configured' : 'No Local Password'}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      isGoogleLinked
                        ? 'bg-blue-50 text-blue-700 border-blue-200/80'
                        : 'bg-gray-100 text-gray-500 border-gray-200'
                    }`}
                  >
                    {isGoogleLinked ? 'Google Linked' : 'Google Not Linked'}
                  </span>
                </div>
              </div>
            </div>

            {/* Last Login Row */}
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-gray-50/80 border border-gray-200/70 text-xs">
              <div className="flex items-center gap-2 text-gray-600 font-medium">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
                <span>Last Recorded Sign-In</span>
              </div>
              <span className="font-semibold text-gray-900 text-[11px]">
                {formatDateTime(account?.lastLoginAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
          <span className="text-[11px] text-gray-400">
            Forgot your current password?
          </span>
          <a
            href={`${PUBLIC_WEB_URL}/forgot-password`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gray-50 hover:bg-[#fcf5f1] text-gray-700 hover:text-[#e8702a] border border-gray-200 transition-colors"
          >
            <span>Email OTP Reset</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Right Card: Change Password Workflow */}
      <div className="rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
        <div>
          <div className="pb-4 border-b border-gray-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900 tracking-tight">
                Change Account Password
              </h3>
              <p className="text-xs text-gray-500">
                Updating your password signs out all active sessions for security
              </p>
            </div>

            {hasPassword && (
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-gray-800 px-2.5 py-1 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Show</span>
                  </>
                )}
              </button>
            )}
          </div>

          {!hasPassword ? (
            <div className="pt-5 space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>No Local Password Set Yet</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-800">
                  This account currently signs in via Google OAuth or was
                  provisioned without a local password. To set a password
                  securely, complete email verification through the Forgot
                  Password OTP workflow.
                </p>
              </div>

              <a
                href={`${PUBLIC_WEB_URL}/forgot-password`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-gray-900 hover:bg-black text-white shadow-2xs transition-all"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Set Password via Email OTP</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="pt-4 space-y-3.5">
              {passwordError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="current-password"
                    className="block text-xs font-semibold text-gray-700 mb-1"
                  >
                    Current Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="current-password"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      required
                      maxLength={128}
                      className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-mono transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="new-password"
                      className="block text-xs font-semibold text-gray-700 mb-1"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="new-password"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 characters"
                        required
                        minLength={8}
                        maxLength={128}
                        className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-mono transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-password"
                      className="block text-xs font-semibold text-gray-700 mb-1"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="confirm-password"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat new password"
                        required
                        maxLength={128}
                        className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:outline-none focus:border-[#e8702a] text-gray-900 font-mono transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Password Policy Checklist */}
                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                  <span
                    className={`flex items-center gap-1.5 ${hasMinLen ? 'text-emerald-600 font-medium' : 'text-gray-400'}`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    At least 8 characters
                  </span>
                  <span
                    className={`flex items-center gap-1.5 ${hasUpper ? 'text-emerald-600 font-medium' : 'text-gray-400'}`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    One uppercase letter
                  </span>
                  <span
                    className={`flex items-center gap-1.5 ${hasLower ? 'text-emerald-600 font-medium' : 'text-gray-400'}`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    One lowercase letter
                  </span>
                  <span
                    className={`flex items-center gap-1.5 ${hasDigit ? 'text-emerald-600 font-medium' : 'text-gray-400'}`}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    One number (0–9)
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-gray-900 hover:bg-black text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Update Password</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};