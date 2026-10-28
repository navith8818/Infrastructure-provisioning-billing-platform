'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { SocialAuthButton } from '@/components/auth/SocialAuthButton';
import { AuthDivider } from '@/components/auth/AuthDivider';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { FormInput } from '@/components/ui/FormInput';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';
import { Checkbox } from '@/components/ui/Checkbox';
import { Button } from '@/components/ui/Button';
import { calculatePasswordStrength } from '@/lib/auth-validation';
import { registerCustomer } from '@/lib/auth-api';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const strength = calculatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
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
        fullName,
        email,
        password,
      });

      const accessToken = result.data?.tokens?.accessToken || result.accessToken;
      const refreshToken = result.data?.tokens?.refreshToken || result.refreshToken;

      if (accessToken) {
        localStorage.setItem('accessToken', accessToken);
        if (refreshToken) {
          localStorage.setItem('refreshToken', refreshToken);
        }
      }

      setSuccessMessage('Account created successfully! Redirecting...');
      
      setTimeout(() => {
        router.push('/');
      }, 1000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Unable to register. Please try again.');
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
      subtitle="Start building, hosting, and deploying in seconds."
      footerLink={{
        text: 'Already a customer?',
        linkText: 'Log in here',
        href: '/login',
      }}
    >
      {/* Google Sign Up */}
      <SocialAuthButton 
        provider="Google"
        onClick={handleGoogleSignUp}
        isLoading={isLoading}
      />

      {/* Divider */}
      <AuthDivider text="Or continue with email" />

      {/* Feedback Messages */}
      {errorMessage && <AuthAlert type="error" message={errorMessage} />}
      {successMessage && <AuthAlert type="success" message={successMessage} />}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormInput
          label="Full name"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Alex Jayawardena"
          required
        />

        <FormInput
          label="Work or personal email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="alex@domain.com"
          required
        />

        <div>
          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min 8 characters"
            required
          />
          <PasswordStrengthMeter strength={strength} value={password} />
        </div>

        <PasswordInput
          label="Confirm password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter your password"
          required
        />

        <div className="pt-1">
          <Checkbox
            checked={agreeTerms}
            onChange={(e) => setAgreeTerms(e.target.checked)}
          >
            I agree to Server Salad's{' '}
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
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
