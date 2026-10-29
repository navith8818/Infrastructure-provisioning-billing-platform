import React, { InputHTMLAttributes } from 'react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children: React.ReactNode;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <label className={`flex items-start gap-2.5 cursor-pointer select-none ${className}`}>
      <input
        type="checkbox"
        className="w-3.5 h-3.5 mt-0.5 rounded bg-[#0b0b0e] border-white/20 text-[#e8702a] focus:ring-[#e8702a] accent-[#e8702a] cursor-pointer"
        {...props}
      />
      <span className="text-[11px] text-white/50 leading-snug">
        {children}
      </span>
    </label>
  );
};
