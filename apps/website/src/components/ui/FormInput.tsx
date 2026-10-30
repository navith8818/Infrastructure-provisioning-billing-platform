import React, { InputHTMLAttributes } from 'react';

interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const FormInput: React.FC<FormInputProps> = ({
  label,
  error,
  className = '',
  id,
  ...props
}) => {
    const inputId = id || label.toLowerCase().replace(/\s+/g, '-');

    return(
        <div>
            <label htmlFor={inputId}
            className="text-[11px] font-semibold text-white/60 block mb-1.5">
                {label}
            </label>
            <input
        id={inputId}
        className={`w-full bg-[#0b0b0e] border ${
          error ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/10 focus:border-[#e8702a]'
        } rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none transition-colors ${className}`}
        {...props}
      />
      {error && (
        <span className="text-[10px] text-rose-400 mt-1 block">
          {error}
        </span>
      )}
        </div>
    );
}