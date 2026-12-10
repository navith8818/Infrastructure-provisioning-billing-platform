'use client';

import React, { useState, InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  labelAction?: React.ReactNode;
  error?: string;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  label,
  labelAction,
  error,
  className = '',
  id,
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');

  return (
    <div>
      <label 
        htmlFor={inputId} 
        className="text-[11px] font-semibold text-white/60 block mb-1.5"
      >
        {label}
      </label>
      {labelAction}
      <div className="relative">
        <input
          id={inputId}
          type={showPassword ? 'text' : 'password'}
          className={`w-full bg-[#0b0b0e] border ${
            error ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/10 focus:border-[#e8702a]'
          } rounded-xl px-3.5 py-2.5 pr-10 text-xs text-white placeholder-white/20 focus:outline-none transition-colors ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors cursor-pointer"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
      {error && (
        <span className="text-[10px] text-rose-400 mt-1 block">
          {error}
        </span>
      )}
    </div>
  );
};
