"use client";

import React, { useState } from "react";
import { FormField } from "./FormField";
import { LockIcon, EyeIcon, EyeOffIcon } from "./icons";

interface PasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ id, label, error, hint, disabled, ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false);

    const toggleShowPassword = () => {
      if (disabled) return;
      setShowPassword((prev) => !prev);
    };

    return (
      <FormField
        ref={ref}
        id={id}
        label={label}
        type={showPassword ? "text" : "password"}
        icon={<LockIcon size={18} />}
        error={error}
        hint={hint}
        disabled={disabled}
        rightElement={
          <button
            type="button"
            onClick={toggleShowPassword}
            disabled={disabled}
            aria-label={showPassword ? "Hide password" : "Show password as plain text"}
            className="p-1 rounded text-gray-400 hover:text-[#323D41] focus:outline-none focus:ring-2 focus:ring-[#F57E20]/30 transition-colors"
          >
            {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
          </button>
        }
        {...props}
      />
    );
  }
);

PasswordInput.displayName = "PasswordInput";
