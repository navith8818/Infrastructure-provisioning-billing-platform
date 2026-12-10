'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthDivider } from '@/components/auth/AuthDivider';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { FormInput } from '@/components/ui/FormInput';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Checkbox } from '@/components/ui/Checkbox';
import { Button } from '@/components/ui/Button';
import { loginCustomer, getCurrentUser } from '@/lib/auth-api';
import { useAuth } from '@/context/AuthContext';
import { Loader2 } from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { loginWithGoogle } from '@/lib/auth-api'; // merge into existing auth-api import

export default function LoginPage() {
  const router = useRouter();
  const { setAccessToken, setUser, accessToken } = useAuth();

  // Read session flag synchronously on first render
  const [hasSession] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.cookie.includes('ss_auth=1');
    }
    return false;
  });

  // Client-side redirect fallback
  useEffect(() => {
    if (accessToken || hasSession) {
      router.replace('/');
    }
  }, [accessToken, hasSession, router]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('reset') === 'success') {
        setSuccessMessage('Password reset successfully. Sign in with your new password.');
      }
    }
  }, []);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    setIsLoading(true);

    try {
      const result = await loginCustomer({ email, password });

      if (result.accessToken) {
        setAccessToken(result.accessToken);
        // Fetch user profile immediately so Name is cached before landing on '/'
        const profile = await getCurrentUser(result.accessToken);
        if (profile) {
          setUser(profile);
          const fullName = `${profile.firstName} ${profile.lastName}`.trim();
          localStorage.setItem('ss_user_name', fullName);
      }
    }

      setSuccessMessage('Successfully signed in. Welcome back!');

      setTimeout(() => {
        router.push('/');
      }, 400);
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      router.push('/');
    }, 800);
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to manage your servers, domains, and cloud services."
      footerLink={{
        text: "Don't have an account?",
        linkText: 'Sign up here',
        href: '/register',
      }}
    >
      {/* Google Login */}
      <GoogleSignInButton
        onSuccessToken={handleGoogleToken}
        onErrorMessage={(msg) => setErrorMessage(msg)}
        isLoading={isLoading}
        text="continue_with"
      />

      {/* Divider */}
      <AuthDivider text="Or continue with email" />

      {/* Feedback Messages */}
      {errorMessage && <AuthAlert type="error" message={errorMessage} />}
      {successMessage && <AuthAlert type="success" message={successMessage} />}

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormInput
          label="Email address"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@domain.com"
          required
        />

        <div>
          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            required
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <Checkbox
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          >
            Remember Me
          </Checkbox>

          <Link
            href="/forgot-password"
            className="text-[11px] text-[#e8702a] hover:text-[#ff8f4d] font-medium transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          isLoading={isLoading}
          loadingText="Signing in..."
          className="mt-2"
        >
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
