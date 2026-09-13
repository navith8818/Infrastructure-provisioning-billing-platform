"use client";

import React, { useState, useMemo } from "react";
import { FormField } from "./FormField";
import { PasswordInput } from "./PasswordInput";
import { PasswordStrengthMeter } from "./PasswordStrengthMeter";
import { PasswordRequirements, PasswordRuleState } from "./PasswordRequirements";
import { FormError } from "./FormError";
import { MailIcon, UserIcon, SpinnerIcon, ArrowRightIcon, CheckCircle2Icon } from "./icons";
import { authService } from "./auth.service";
import { AuthResponse } from "./auth.types";

interface RegisterFormProps {
  loginHref?: string;
  termsHref?: string;
  privacyHref?: string;
  onSuccess?: (res: AuthResponse) => void;
  className?: string;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({
  loginHref = "/login",
  termsHref = "/terms",
  privacyHref = "/privacy",
  onSuccess,
  className = "",
}) => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Field validation states
  const [fullNameError, setFullNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | undefined>();
  const [termsError, setTermsError] = useState<string | undefined>();
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Interaction tracking (validate on blur/interaction)
  const [fullNameTouched, setFullNameTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);
  const [termsTouched, setTermsTouched] = useState(false);

  // Submission & Success state
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Password rules validation logic
  const passwordRules: PasswordRuleState[] = useMemo(() => {
    return [
      {
        id: "length",
        label: "At least 8 characters",
        isMet: password.length >= 8,
      },
      {
        id: "uppercase",
        label: "Uppercase letter",
        isMet: /[A-Z]/.test(password),
      },
      {
        id: "lowercase",
        label: "Lowercase letter",
        isMet: /[a-z]/.test(password),
      },
      {
        id: "number",
        label: "Number",
        isMet: /[0-9]/.test(password),
      },
      {
        id: "special",
        label: "Special character",
        isMet: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
      },
    ];
  }, [password]);

  // Calculate password strength score (0 to 4)
  const passwordStrengthScore = useMemo(() => {
    if (!password) return 0;
    const metCount = passwordRules.filter((r) => r.isMet).length;
    if (metCount <= 1) return 1;
    if (metCount === 2 || metCount === 3) return 2;
    if (metCount === 4) return 3;
    if (metCount === 5) return 4;
    return 0;
  }, [password, passwordRules]);

  const validateFullName = (val: string) => {
    if (!val.trim()) return "Full name is required.";
    if (val.trim().length < 2) return "Please enter your full name.";
    return undefined;
  };

  const validateEmail = (val: string) => {
    if (!val.trim()) return "Email address is required.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(val.trim())) return "Please enter a valid email address.";
    return undefined;
  };

  const validatePassword = (val: string) => {
    if (!val) return "Password is required.";
    const unmet = passwordRules.filter((r) => !r.isMet);
    if (unmet.length > 0) {
      return "Password does not meet all security requirements.";
    }
    return undefined;
  };

  const validateConfirmPassword = (val: string) => {
    if (!val) return "Please confirm your password.";
    if (val !== password) return "Passwords do not match.";
    return undefined;
  };

  const validateTerms = (accepted: boolean) => {
    if (!accepted) return "You must accept the Terms and Privacy Policy to continue.";
    return undefined;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isLoading || isSuccess) return;

    // Validate all fields
    const nameErr = validateFullName(fullName);
    const emailErr = validateEmail(email);
    const passErr = validatePassword(password);
    const confirmErr = validateConfirmPassword(confirmPassword);
    const termsErr = validateTerms(termsAccepted);

    setFullNameTouched(true);
    setEmailTouched(true);
    setPasswordTouched(true);
    setConfirmPasswordTouched(true);
    setTermsTouched(true);

    setFullNameError(nameErr);
    setEmailError(emailErr);
    setPasswordError(passErr);
    setConfirmPasswordError(confirmErr);
    setTermsError(termsErr);

    if (nameErr || emailErr || passErr || confirmErr || termsErr) {
      return;
    }

    setIsLoading(true);
    setGeneralError(null);

    try {
      const response = await authService.register({
        fullName,
        email,
        password,
        confirmPassword,
        termsAccepted,
      });

      setIsSuccess(true);

      // Brief, tasteful success moment before redirect
      setTimeout(() => {
        if (onSuccess) {
          onSuccess(response);
        } else {
          // Redirect to login or customer dashboard
          window.location.href = `${loginHref}?registered=true`;
        }
      }, 1600);
    } catch (err: any) {
      setGeneralError(err?.message || "Unable to create account. Please check your information.");
    } finally {
      setIsLoading(false);
    }
  };

  // If successfully registered, display calm success confirmation moment
  if (isSuccess) {
    return (
      <div className={`w-full max-w-sm mx-auto text-center py-8 ${className}`}>
        <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-6 transition-transform duration-300 scale-105">
          <CheckCircle2Icon size={32} />
        </div>
        <h2 className="text-2xl font-bold text-[#323D41] tracking-tight">
          Account created!
        </h2>
        <p className="mt-3 text-sm text-gray-500 leading-relaxed max-w-xs mx-auto">
          Your cloud infrastructure account has been provisioned. Redirecting to your dashboard...
        </p>
        <div className="mt-8 flex justify-center">
          <SpinnerIcon size={20} className="text-[#F57E20]" />
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full max-w-sm mx-auto ${className}`}>
      {/* Header section */}
      <div className="mb-6 text-left">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#323D41]">
          Create your account
        </h2>
        <p className="mt-2 text-sm text-gray-500 leading-relaxed">
          Create an account to manage your hosting services, billing, and support.
        </p>
      </div>

      {/* Inline Animated Error Banner */}
      <FormError
        message={generalError}
        onDismiss={() => setGeneralError(null)}
      />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Full Name */}
        <FormField
          id="register-fullname"
          label="Full name"
          placeholder="John Doe"
          autoComplete="name"
          required
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (fullNameTouched) setFullNameError(validateFullName(e.target.value));
            if (generalError) setGeneralError(null);
          }}
          onBlur={() => {
            setFullNameTouched(true);
            setFullNameError(validateFullName(fullName));
          }}
          error={fullNameTouched ? fullNameError : undefined}
          icon={<UserIcon size={18} />}
          disabled={isLoading}
        />

        {/* Email Address */}
        <FormField
          id="register-email"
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
          onBlur={() => {
            setEmailTouched(true);
            setEmailError(validateEmail(email));
          }}
          error={emailTouched ? emailError : undefined}
          icon={<MailIcon size={18} />}
          disabled={isLoading}
        />

        {/* Password */}
        <div className="space-y-1.5">
          <PasswordInput
            id="register-password"
            label="Password"
            placeholder="Create a strong password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (passwordTouched) setPasswordError(validatePassword(e.target.value));
              if (confirmPasswordTouched && confirmPassword) {
                setConfirmPasswordError(e.target.value !== confirmPassword ? "Passwords do not match." : undefined);
              }
              if (generalError) setGeneralError(null);
            }}
            onBlur={() => {
              setPasswordTouched(true);
              setPasswordError(validatePassword(password));
            }}
            error={passwordTouched ? passwordError : undefined}
            disabled={isLoading}
          />

          {/* Slim segmented password-strength indicator */}
          {password && <PasswordStrengthMeter score={passwordStrengthScore} />}

          {/* Dynamic Requirements Checklist */}
          {(password || passwordTouched) && (
            <PasswordRequirements rules={passwordRules} className="mt-2" />
          )}
        </div>

        {/* Confirm Password */}
        <PasswordInput
          id="register-confirm-password"
          label="Confirm password"
          placeholder="Re-enter password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (confirmPasswordTouched) {
              setConfirmPasswordError(e.target.value !== password ? "Passwords do not match." : undefined);
            }
            if (generalError) setGeneralError(null);
          }}
          onBlur={() => {
            setConfirmPasswordTouched(true);
            setConfirmPasswordError(validateConfirmPassword(confirmPassword));
          }}
          error={confirmPasswordTouched ? confirmPasswordError : undefined}
          disabled={isLoading}
        />

        {/* Terms and Conditions Checkbox */}
        <div className="pt-2">
          <div className="flex items-start gap-2.5">
            <input
              type="checkbox"
              id="register-terms"
              required
              checked={termsAccepted}
              onChange={(e) => {
                setTermsAccepted(e.target.checked);
                if (termsTouched) setTermsError(validateTerms(e.target.checked));
                if (generalError) setGeneralError(null);
              }}
              onBlur={() => {
                setTermsTouched(true);
                setTermsError(validateTerms(termsAccepted));
              }}
              disabled={isLoading}
              className="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#F57E20] focus:ring-[#F57E20] focus:ring-offset-0 transition cursor-pointer"
            />
            <label
              htmlFor="register-terms"
              className="text-xs text-gray-600 select-none cursor-pointer leading-relaxed"
            >
              I agree to the{" "}
              <a
                href={termsHref}
                target="_blank"
                rel="noreferrer"
                className="text-[#F57E20] hover:underline font-medium focus:outline-none focus:ring-1 focus:ring-[#F57E20] rounded"
              >
                Terms of Service
              </a>{" "}
              and{" "}
              <a
                href={privacyHref}
                target="_blank"
                rel="noreferrer"
                className="text-[#F57E20] hover:underline font-medium focus:outline-none focus:ring-1 focus:ring-[#F57E20] rounded"
              >
                Privacy Policy
              </a>
              .
            </label>
          </div>

          {/* Terms Error */}
          {termsTouched && termsError && (
            <p className="mt-1 text-xs font-medium text-red-600 flex items-center gap-1.5" role="alert">
              <span className="w-1 h-1 rounded-full bg-red-600 inline-block" />
              {termsError}
            </p>
          )}
        </div>

        {/* Primary Action Button */}
        <button
          type="submit"
          disabled={isLoading || (!termsAccepted && termsTouched)}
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
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <span>Create account</span>
              <ArrowRightIcon size={16} />
            </>
          )}
        </button>
      </form>

      {/* Switch to Login */}
      <div className="mt-8 pt-6 border-t border-gray-100 text-center text-xs text-gray-500">
        <span>Already have an account? </span>
        <a
          href={loginHref}
          className="font-semibold text-[#323D41] hover:text-[#F57E20] transition-colors underline-offset-4 hover:underline focus:outline-none focus:ring-1 focus:ring-[#F57E20] rounded"
        >
          Sign in
        </a>
      </div>
    </div>
  );
};
