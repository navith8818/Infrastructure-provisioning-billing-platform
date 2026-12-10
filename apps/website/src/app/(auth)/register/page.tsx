'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthDivider } from '@/components/auth/AuthDivider';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { FormInput } from '@/components/ui/FormInput';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { Checkbox } from '@/components/ui/Checkbox';
import { Button } from '@/components/ui/Button';
import { calculatePasswordStrength, validatePassword } from '@/lib/auth-validation';
import {
  sendRegistrationOtp,
  verifyRegistrationOtp,
  registerCustomer,
  getCurrentUser,
} from '@/lib/auth-api';
import { useAuth } from '@/context/AuthContext';
import { Loader2 } from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { loginWithGoogle } from '@/lib/auth-api'; // merge into existing auth-api import

type RegistrationStage = 'email' | 'otp' | 'details';

export default function RegisterPage() {
  const router = useRouter();
  const { setAccessToken, setUser, accessToken, isLoading: authLoading } = useAuth();

  // Read session flag synchronously on first render
  const [hasSession] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.cookie.includes('ss_auth=1');
    }
    return false;
  });

  // ROUTE GUARD: If user is ALREADY logged in, redirect away from /register
  useEffect(() => {
    if (!authLoading && accessToken) {
      router.replace('/');
    }
  }, [authLoading, accessToken, router]);

  // Multi-stage registration state
  const [stage, setStage] = useState<RegistrationStage>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [verificationProofToken, setVerificationProofToken] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Stage 3 fields
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const strength = calculatePasswordStrength(password);

  // 60-second resend countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // If a session exists, NEVER show the form — redirect immediately
  if (accessToken || hasSession) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-24 text-center">
        <Loader2 size={24} className="animate-spin text-[#e8702a] mb-3" />
        <span className="text-xs text-white/40">Redirecting to dashboard...</span>
      </div>
    );
  }

    const STAFF_ROLES = ['ADMIN', 'OPERATIONAL_STAFF', 'SUPPORT_AGENT', 'BILLING_STAFF'];

  const handleGoogleToken = async (idToken: string) => {
    setErrorMessage('');
    setSuccessMessage('');
    setIsLoading(true);

    try {
      const result = await loginWithGoogle(idToken);
      let redirectUrl = '/';

      if (result.accessToken) {
        setAccessToken(result.accessToken);
        const profile = await getCurrentUser(result.accessToken);
        if (profile) {
          setUser(profile);
          const displayName = `${profile.firstName} ${profile.lastName}`.trim();
          localStorage.setItem('ss_user_name', displayName);

          if (STAFF_ROLES.includes(profile.role)) {
            redirectUrl =
              process.env.NEXT_PUBLIC_ADMIN_PORTAL_URL || 'http://localhost:3001';
          }
        }
      }

      setSuccessMessage('Signed in with Google! Redirecting...');
      setTimeout(() => {
        if (redirectUrl.startsWith('http')) {
          window.location.href = redirectUrl;
        } else {
          router.push(redirectUrl);
        }
      }, 400);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in failed. Please try again.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  // ─── STAGE 1: SEND 6-DIGIT OTP ─────────────────────────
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
      const res = await sendRegistrationOtp(normalizedEmail);
      setEmail(normalizedEmail);
      setOtp('');
      setResendCooldown(res.cooldownSeconds || 60);
      setStage('otp');
      setSuccessMessage('We sent a 6-digit verification code to your email.');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to send verification code.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  // ─── RESEND OTP (STAGE 2) ──────────────────────────────
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsResending(true);

    try {
      const res = await sendRegistrationOtp(email);
      setOtp('');
      setResendCooldown(res.cooldownSeconds || 60);
      setSuccessMessage('A new 6-digit verification code has been sent.');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to resend verification code.';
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
      const res = await verifyRegistrationOtp(email, otp.trim());
      if (!res.verified || !res.verificationProofToken) {
        throw new Error('Verification failed. Please try again.');
      }

      setVerificationProofToken(res.verificationProofToken);
      setOtp('');
      setStage('details');
      setSuccessMessage('Email verified! Complete your account details below.');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Invalid or expired verification code.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  // ─── RESET TO STAGE 1 (CHANGE EMAIL) ───────────────────
  const handleChangeEmail = () => {
    setStage('email');
    setOtp('');
    setVerificationProofToken('');
    setResendCooldown(0);
    setErrorMessage('');
    setSuccessMessage('');
  };

  // ─── STAGE 3: COMPLETE REGISTRATION ────────────────────
  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!verificationProofToken) {
      setErrorMessage('Your email verification expired. Please verify your email again.');
      setStage('email');
      return;
    }

    if (!fullName.trim() || !password.trim()) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (fullName.trim().length < 2) {
      setErrorMessage('Full name must be at least 2 characters long.');
      return;
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.isValid) {
      setErrorMessage(
        passwordCheck.error || 'Password does not meet complexity requirements.',
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (!agreeTerms) {
      setErrorMessage('Please accept the terms and conditions to proceed.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await registerCustomer({
        fullName: fullName.trim(),
        email,
        password,
        verificationProofToken,
      });

      if (result.accessToken) {
        setAccessToken(result.accessToken);
        const profile = await getCurrentUser(result.accessToken);
        if (profile) {
          setUser(profile);
          const displayName = `${profile.firstName} ${profile.lastName}`.trim();
          localStorage.setItem('ss_user_name', displayName);
        }
      }

      setSuccessMessage('Account created successfully! Redirecting...');
      setTimeout(() => {
        router.push('/');
      }, 600);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to register. Please try again.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      router.push('/');
    }, 800);
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle={
        stage === 'email'
          ? 'Verify your email to start building and deploying in seconds.'
          : stage === 'otp'
            ? `Enter the 6-digit code we sent to ${email}.`
            : 'Finish setting up your Server Salad account.'
      }
      footerLink={{
        text: 'Already a customer?',
        linkText: 'Log in here',
        href: '/login',
      }}
    >
      {stage === 'email' && (
        <>
      <GoogleSignInButton
        onSuccessToken={handleGoogleToken}
        onErrorMessage={(msg) => setErrorMessage(msg)}
        isLoading={isLoading}
        text="continue_with"
      />
          <AuthDivider text="Or continue with email" />
        </>
      )}

      {/* Feedback Messages */}
      {errorMessage && <AuthAlert type="error" message={errorMessage} />}
      {successMessage && <AuthAlert type="success" message={successMessage} />}

      {/* ─── STAGE 1: EMAIL ENTRY ─── */}
      {stage === 'email' && (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <FormInput
            label="Work or personal email"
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
            loadingText="Sending verification code..."
            className="mt-2"
          >
            Send Verification Code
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
            label="6-digit verification code"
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
            Verify Email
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

      {/* ─── STAGE 3: ACCOUNT DETAILS ─── */}
      {stage === 'details' && (
        <form onSubmit={handleCompleteRegistration} className="space-y-4">
          {/* Verified Email Display */}
          <div>
            <label className="text-[11px] font-semibold text-white/60 block mb-1.5">
              Email
            </label>
            <div className="w-full bg-[#0b0b0e] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs text-white/90 truncate">{email}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 px-2 py-0.5 rounded-full">
                  Verified
                </span>
                <button
                  type="button"
                  onClick={handleChangeEmail}
                  disabled={isLoading}
                  className="text-[11px] text-white/40 hover:text-white transition-colors cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>
          </div>

          <FormInput
            label="Full name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter your name"
            autoComplete="name"
            required
          />

          <div>
            <PasswordInput
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              aria-describedby="password-rules"
              autoComplete="new-password"
              required
            />
            <PasswordStrengthMeter strength={strength} value={password} />
          </div>

          <PasswordInput
            label="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            required
          />

          <div className="pt-1">
            <Checkbox
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
            >
              I agree to Server Salad&apos;s{' '}
              <Link href="/terms" className="text-white/80 hover:text-[#e8702a] underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="text-white/80 hover:text-[#e8702a] underline">
                Privacy Policy
              </Link>
              .
            </Checkbox>
          </div>

          <Button
            type="submit"
            isLoading={isLoading}
            loadingText="Creating your account..."
            className="mt-2"
          >
            Create Account
          </Button>
        </form>
      )}
    </AuthCard>
  );
}