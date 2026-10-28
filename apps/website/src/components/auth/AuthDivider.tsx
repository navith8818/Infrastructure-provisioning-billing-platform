import React from 'react';

interface AuthDividerProps {
  text?: string;
}

export const AuthDivider: React.FC<AuthDividerProps> = ({ 
  text = 'Or continue with email' 
}) => {
  return (
    <div className="relative flex items-center justify-center mb-6">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-white/5" />
      </div>
      <span className="relative bg-[#111115] px-3 text-[11px] font-medium text-white/40 uppercase tracking-wider">
        {text}
      </span>
    </div>
  );
};
