import React from 'react';
import { Loader2 } from 'lucide-react';

interface SocialAuthButtonProps {
  provider?: 'Google';
  text?: string;
  onClick?: () => void;
  isLoading?: boolean;
  disabled?: boolean;
}

export const SocialAuthButton: React.FC<SocialAuthButtonProps> = ({
  provider = 'Google',
  text,
  onClick,
  isLoading = false,
  disabled = false,
}) => {
  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || isLoading}
        className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-[#16161c] border border-white/10 hover:border-white/20 text-white text-xs font-semibold transition-all hover:bg-[#1a1a22] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <Loader2 size={16} className="animate-spin text-white/60" />
        ) : provider === 'Google' ? (
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path fill="#EA4335" d="M12 5c1.54 0 2.93.53 4.02 1.57l3.01-3.01C17.21 1.83 14.79 1 12 1 7.42 1 3.52 3.58 1.62 7.34l3.65 2.84C6.15 7.27 8.84 5 12 5z"/>
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.88c2.17-2 3.7-4.95 3.7-8.7z"/>
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29L1.62 6.87C.59 8.93 0 11.23 0 13.68s.59 4.75 1.62 6.81l3.65-2.84z"/>
            <path fill="#34A853" d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.72-2.88c-1.07.72-2.45 1.16-4.21 1.16-3.16 0-5.85-2.27-6.73-5.18L1.62 16.03C3.52 19.79 7.42 22.37 12 22.37z"/>
          </svg>
        ) : null}
        <span>{text || `Continue with ${provider}`}</span>
      </button>
    </div>
  );
};
