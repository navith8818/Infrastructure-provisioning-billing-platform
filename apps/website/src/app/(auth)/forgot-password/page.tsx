'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { FormInput } from '@/components/ui/FormInput';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { Button } from '@/components/ui/Button';
import { calculatePasswordStrength, validatePassword } from '@/lib/auth-validation';
import {
  sendPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPassword,
} from '@/lib/auth-api';
import { ArrowLeft } from 'lucide-react';

type ResetStage = 'email' | 'otp' | 'password';

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [stage, setStage] = useState<ResetStage>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetProofToken, setResetProofToken] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Stage 3 fields
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const strength = calculatePasswordStrength(newPassword);

  // 60-second resend countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // ─── STAGE 1: SEND RESET CODE ──────────────────────────
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await sendPasswordResetOtp(normalizedEmail);
      setEmail(normalizedEmail);
      setOtp('');
      setResendCooldown(res.cooldownSeconds || 60);
      setStage('otp');
      setSuccessMessage(res.message);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to send reset code.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  // ─── RESEND RESET CODE (STAGE 2) ───────────────────────
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsResending(true);

    try {
      const res = await sendPasswordResetOtp(email);
      setOtp('');
      setResendCooldown(res.cooldownSeconds || 60);
      setSuccessMessage(res.message);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to resend reset code.';
      setErrorMessage(message);
    } finally {
      setIsResending(false);
    }
  };

  // ─── STAGE 2: VERIFY 6-DIGIT OTP ───────────────────────
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMessage('Please enter the 6-digit code sent to your email.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await verifyPasswordResetOtp(email, otp.trim());
      if (!res.verified || !res.resetProofToken) {
        throw new Error('Verification failed. Please try again.');
      }

      setResetProofToken(res.resetProofToken);
      setOtp('');
      setStage('password');
      setSuccessMessage('Code verified! Choose a new password below.');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Invalid or expired reset code.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  // ─── RESET TO STAGE 1 (CHANGE EMAIL) ───────────────────
  const handleChangeEmail = () => {
    setStage('email');
    setOtp('');
    setResetProofToken('');
    setResendCooldown(0);
    setErrorMessage('');
    setSuccessMessage('');
  };

  // ─── STAGE 3: RESET PASSWORD ───────────────────────────
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!resetProofToken) {
      setErrorMessage('Your reset session expired. Please request a new code.');
      setStage('email');
      return;
    }

    const passwordCheck = validatePassword(newPassword);
    if (!passwordCheck.isValid) {
      setErrorMessage(
        passwordCheck.error || 'Password does not meet complexity requirements.',
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword({
        email,
        resetProofToken,
        newPassword,
      });

      setSuccessMessage('Password reset successfully! Redirecting to login...');
      setTimeout(() => {
        router.push('/login?reset=success');
      }, 600);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to reset password. Please try again.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthCard
      title="Reset your password"
      subtitle={
        stage === 'email'
          ? 'Enter your email address and we will send you a 6-digit reset code.'
          : stage === 'otp'
            ? `Enter the 6-digit code sent to ${email}.`
            : 'Choose a strong new password for your account.'
      }
    >
      {/* Feedback Messages */}
      {errorMessage && <AuthAlert type="error" message={errorMessage} />}
      {successMessage && <AuthAlert type="success" message={successMessage} />}

      {/* ─── STAGE 1: EMAIL ENTRY ─── */}
      {stage === 'email' && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <FormInput
            label="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            autoComplete="email"
            required
          />

          <Button
            type="submit"
            isLoading={isLoading}
            loadingText="Sending reset code..."
            className="mt-2"
          >
            Send Reset Code
          </Button>
        </form>
      )}

      {/* ─── STAGE 2: 6-DIGIT OTP VERIFICATION ─── */}
      {stage === 'otp' && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="flex items-center justify-between bg-[#0b0b0e] border border-white/10 rounded-xl px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs text-white/80 truncate">{email}</span>
            </div>
            <button
              type="button"
              onClick={handleChangeEmail}
              disabled={isLoading}
              className="text-[11px] font-medium text-[#e8702a] hover:text-[#ff8f4d] transition-colors shrink-0 ml-3 cursor-pointer"
            >
              Change email
            </button>
          </div>

          <FormInput
            label="6-digit reset code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            className="text-center tracking-[0.45em] text-base font-bold"
            required
          />

          <Button
            type="submit"
            isLoading={isLoading}
            loadingText="Verifying code..."
            disabled={otp.length !== 6}
          >
            Verify Code
          </Button>

          <div className="flex items-center justify-between pt-1 text-[11px] text-white/50">
            <span>Didn&apos;t receive the code?</span>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || isResending}
              className="font-semibold text-[#e8702a] hover:text-[#ff8f4d] disabled:text-white/30 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isResending
                ? 'Resending...'
                : resendCooldown > 0
                  ? `Resend Code (${resendCooldown}s)`
                  : 'Resend Code'}
            </button>
          </div>
        </form>
      )}

      {/* ─── STAGE 3: NEW PASSWORD ─── */}
      {stage === 'password' && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          {/* Verified Email Display */}
          <div>
            <label className="text-[11px] font-semibold text-white/60 block mb-1.5">
              Account email
            </label>
            <div className="w-full bg-[#0b0b0e] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs text-white/90 truncate">{email}</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 px-2 py-0.5 rounded-full shrink-0">
                Verified
              </span>
            </div>
          </div>

          <div>
            <PasswordInput
              label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••••••"
              aria-describedby="password-rules"
              autoComplete="new-password"
              required
            />
            <PasswordStrengthMeter strength={strength} value={newPassword} />
          </div>

          <PasswordInput
            label="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            required
          />

          <Button
            type="submit"
            isLoading={isLoading}
            loadingText="Resetting password..."
            className="mt-2"
          >
            Reset Password
          </Button>
        </form>
      )}

      {/* Back to Login link */}
      <div className="mt-6 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors"
        >
          <ArrowLeft size={13} />
          Back to sign in
        </Link>
      </div>
    </AuthCard>
  );
}