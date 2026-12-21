// apps/admin-portal/src/components/ui/AdminBadge.tsx
import React from 'react';

export type BadgeVariant =
  | 'positive'
  | 'negative'
  | 'warning'
  | 'neutral'
  | 'primary';

interface AdminBadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
  size?: 'sm' | 'md';
}

export const AdminBadge: React.FC<AdminBadgeProps> = ({
  children,
  variant = 'neutral',
  className = '',
  size = 'sm',
}) => {
  const getBadgeColor = (v: BadgeVariant) => {
    switch (v) {
      case 'positive':
        return 'bg-emerald-600 text-white';
      case 'negative':
        return 'bg-rose-600 text-white';
      case 'warning':
        return 'bg-amber-500 text-white';
      case 'primary':
        return 'bg-[#e8702a] text-white';
      case 'neutral':
      default:
        return 'bg-slate-600 text-white';
    }
  };

  const sizeClass = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  return (
    <span
      className={`inline-flex items-center font-bold tracking-wide uppercase rounded-md ${getBadgeColor(
        variant,
      )} ${sizeClass} ${className} select-none`}
    >
      <span className="truncate">{children}</span>
    </span>
  );
};