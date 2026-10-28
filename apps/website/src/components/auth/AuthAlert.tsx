import React from 'react';
import { Check, AlertCircle } from 'lucide-react';

interface AuthAlertProps {
  type: 'error' | 'success';
  message: string;
}

export const AuthAlert: React.FC<AuthAlertProps> = ({ type, message }) => {
  if (!message) return null;

  if (type === 'error') {
    return (
      <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
        <AlertCircle size={14} className="shrink-0" />
        <span>{message}</span>
      </div>
    );
  }

  return (
    <div className="mb-5 p-3 rounded-xl bg-[#e8702a]/10 border border-[#e8702a]/30 text-[#e8702a] text-xs flex items-center gap-2">
      <Check size={14} className="shrink-0" />
      <span>{message}</span>
    </div>
  );
};
