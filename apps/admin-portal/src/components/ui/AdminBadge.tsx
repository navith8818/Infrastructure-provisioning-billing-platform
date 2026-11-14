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
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'negative':
        return 'text-rose-700 bg-rose-50 border-rose-200';
      case 'warning':
        return 'text-amber-700 bg-amber-50 border-amber-200';
      case 'primary':
        return 'text-[#e8702a] bg-orange-50 border-orange-200';
      case 'neutral':
      default:
        return 'text-gray-700 bg-gray-50 border-gray-200';
    }
  };

  const sizeClass = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  return (
    <span
      className={`inline-flex items-center font-bold tracking-wide uppercase rounded-md border ${getBadgeColor(
        variant,
      )} ${sizeClass} ${className} select-none`}
    >
      <span className="truncate">{children}</span>
    </span>
  );
};