// apps/admin-portal/src/components/ui/AdminMetricCard.tsx
import React from 'react';

export interface AdminMetricCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  badge?: {
    text: string;
    variant?: 'positive' | 'negative' | 'neutral' | 'warning' | 'primary';
  };
  onClick?: () => void;
  icon?: React.ReactNode;
  valueClassName?: string;
}

export const AdminMetricCard: React.FC<AdminMetricCardProps> = ({
  label,
  value,
  subtext,
  badge,
  onClick,
  icon,
  valueClassName,
}) => {
  const getBadgeColor = (variant?: string) => {
    switch (variant) {
      case 'positive':
        return 'text-emerald-600';
      case 'negative':
        return 'text-rose-600';
      case 'warning':
        return 'text-amber-600';
      case 'primary':
        return 'text-[#e8702a]';
      case 'neutral':
      default:
        return 'text-gray-500';
    }
  };

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl sm:rounded-2xl border border-gray-200/80 p-4 sm:p-5 transition-all relative overflow-hidden flex flex-col justify-between ${
        onClick
          ? 'cursor-pointer hover:border-gray-300 hover:shadow-2xs'
          : ''
      }`}
    >
      {/* Top Header: Uppercase Label and Colored Status Text */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider truncate">
          {label}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {badge && (
            <span className={`text-xs font-semibold tracking-tight ${getBadgeColor(badge.variant)}`}>
              {badge.text}
            </span>
          )}
          {icon && <span className="text-gray-400">{icon}</span>}
        </div>
      </div>

      {/* Main Metric Value: High Contrast & Bold */}
      <div className="flex items-baseline justify-between gap-2">
        <div
          className={`text-2xl lg:text-3xl font-extrabold tracking-tight font-sans ${
            valueClassName || 'text-gray-900'
          }`}
        >
          {value}
        </div>
      </div>

      {/* Optional Subtext */}
      {subtext && (
        <p className="text-xs font-medium text-gray-400 mt-2 truncate">
          {subtext}
        </p>
      )}
    </div>
  );
};