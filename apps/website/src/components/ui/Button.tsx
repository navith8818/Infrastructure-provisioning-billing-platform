import React, { ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  loadingText?: string;
  variant?: 'primary' | 'secondary' | 'outline';
}

export const Button: React.FC<ButtonProps> = ({
  children,
  isLoading = false,
  loadingText,
  variant = 'primary',
  disabled,
  className = '',
  ...props
}) => {
    const baseClasses = "w-full py-3 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100";
    const variantClasses = {
    primary: "bg-[#e8702a] hover:bg-[#d2611f] text-white hover:scale-[1.01]",
    secondary: "bg-[#16161c] hover:bg-[#1a1a22] text-white border border-white/10 hover:border-white/20",
    outline: "bg-transparent text-white border border-white/20 hover:border-white/40"
  };

    return(
        <button
            disabled = {disabled || isLoading}
            className={`${baseClasses} ${variantClasses[variant]} ${className}`}
            {...props}>
                {isLoading ? (
                    <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{loadingText || 'Please wait...'}</span>
                    </>
                ) : (
                    children
                )}
            </button>
    );
}