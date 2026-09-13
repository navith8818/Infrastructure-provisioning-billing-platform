"use client";

import React, { useState } from "react";
import { FormField } from "./FormField";
import { PasswordInput } from "./PasswordInput";
import { FormError } from "./FormError";
import { MailIcon, SpinnerIcon, ArrowRightIcon } from "./icons";
import { authService } from "./auth.service";
import { AuthResponse } from "./auth.types";

interface LoginFormProps {
  registerHref?: string;
  forgotPasswordHref?: string;
  onSuccess?: (res: AuthResponse) => void;
  className?: string;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  registerHref = "/register",
  forgotPasswordHref = "/forgot-password",
  onSuccess,
  className = "",
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // Field validation states
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Interaction tracking
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);

  // Submission state
  const [isLoading, setIsLoading] = useState(false);

  const validateEmail = (value: string): string | undefined => {
    if (!value.trim()) {
      return "Email address is required.";
    }
    // Standard RFC-compliant email regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value.trim())) {
      return "Please enter a valid email address.";
    }
    return undefined;
  };

  const validatePassword = (value: string): string | undefined => {
    if (!value) {
      return "Password is required.";
    }
    return undefined;
  };

  const handleEmailBlur = () => {
    setEmailTouched(true);
    setEmailError(validateEmail(email));
  };

  const handlePasswordBlur = () => {
    setPasswordTouched(true);
    setPasswordError(validatePassword(password));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isLoading) return;

    // Validate all fields
    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password);

    setEmailTouched(true);
    setPasswordTouched(true);
    setEmailError(emailErr);
    setPasswordError(passwordErr);

    if (emailErr || passwordErr) {
      return;
    }

    setIsLoading(true);
    setGeneralError(null);

    try {
      const response = await authService.login({
        email,
        password,
        rememberMe,
      });

      if (onSuccess) {
        onSuccess(response);
      } else {
        // Default navigation to customer dashboard
        window.location.href = "/dashboard";
      }
    } catch (err: any) {
      setGeneralError(err?.message || "Invalid email or password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`w-full max-w-sm mx-auto ${className}`}>
      {/* Header section */}
      <div className="mb-8 text-left">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#323D41]">
          Welcome back
        </h2>
        <p className="mt-2 text-sm text-gray-500 leading-relaxed">
          Sign in to access your hosting services and account.
        </p>
      </div>

      {/* Inline Animated Error Area */}
      <FormError
        message={generalError}
        onDismiss={() => setGeneralError(null)}
      />

      {/* Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Email Field */}
        <FormField
          id="login-email"
          label="Email address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailTouched) setEmailError(validateEmail(e.target.value));
            if (generalError) setGeneralError(null);
          }}
          onBlur={handleEmailBlur}
          error={emailTouched ? emailError : undefined}
          icon={<MailIcon size={18} />}
          disabled={isLoading}
        />

        {/* Password Field */}
        <PasswordInput
          id="login-password"
          label="Password"
          placeholder="••••••••••••"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (passwordTouched) setPasswordError(validatePassword(e.target.value));
            if (generalError) setGeneralError(null);
          }}
          onBlur={handlePasswordBlur}
          error={passwordTouched ? passwordError : undefined}
          disabled={isLoading}
        />

        {/* Options Row: Remember me & Forgot password */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2.5 text-xs text-[#323D41] cursor-pointer select-none group">
            <input
              type="checkbox"
              name="rememberMe"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={isLoading}
              className="w-4 h-4 rounded border-gray-300 text-[#F57E20] focus:ring-[#F57E20] focus:ring-offset-0 transition cursor-pointer"
            />
            <span className="group-hover:text-black transition-colors font-medium">
              Remember me
            </span>
          </label>

          <a
            href={forgotPasswordHref}
            className="text-xs font-medium text-[#323D41] hover:text-[#F57E20] transition-colors focus:outline-none focus:ring-1 focus:ring-[#F57E20] rounded"
          >
            Forgot password?
          </a>
        </div>

        {/* Primary Action Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="
            w-full h-11 mt-2 px-4 rounded-lg font-medium text-sm text-white
            bg-[#F57E20] hover:bg-[#E06C12] active:scale-[0.985] active:brightness-95
            shadow-xs hover:shadow-sm
            transition-all duration-150 ease-out
            focus:outline-none focus:ring-2 focus:ring-[#F57E20]/50 focus:ring-offset-2
            disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none
            flex items-center justify-center gap-2
          "
        >
          {isLoading ? (
            <>
              <SpinnerIcon size={16} />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign in</span>
              <ArrowRightIcon size={16} />
            </>
          )}
        </button>
      </form>

      {/* Switch to Register */}
      <div className="mt-8 pt-6 border-t border-gray-100 text-center text-xs text-gray-500">
        <span>Don&apos;t have an account? </span>
        <a
          href={registerHref}
          className="font-semibold text-[#323D41] hover:text-[#F57E20] transition-colors underline-offset-4 hover:underline focus:outline-none focus:ring-1 focus:ring-[#F57E20] rounded"
        >
          Create an account
        </a>
      </div>
    </div>
  );
};
