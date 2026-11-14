// apps/admin-portal/src/components/charts/PackageDistributionChart.tsx
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';

export interface PackageTierMetric {
  id: string;
  name: string;
  activeServicesCount: number;
  customerCount: number;
  sharePct: number;
  mrr: number;
  color: string;
}

export interface PackageDistributionSummary {
  tiers: PackageTierMetric[];
  totalActiveServices: number;
  totalMonthlyMrr: number;
}

interface PackageDistributionChartProps {
  data?: PackageDistributionSummary;
}

export const PackageDistributionChart: React.FC<PackageDistributionChartProps> = ({ data }) => {
  const router = useRouter();
  const [hoveredTierId, setHoveredTierId] = useState<string | null>(null);

  const defaultTiers: PackageTierMetric[] = [
    {
      id: 'tier-1',
      name: 'Web Hosting Starter',
      activeServicesCount: 1,
      customerCount: 1,
      sharePct: 38,
      mrr: 10.0,
      color: '#e8702a',
    },
    {
      id: 'tier-2',
      name: 'Web Hosting Essential',
      activeServicesCount: 1,
      customerCount: 1,
      sharePct: 38,
      mrr: 15.0,
      color: '#3b82f6',
    },
    {
      id: 'tier-3',
      name: 'Web Hosting Pro',
      activeServicesCount: 0,
      customerCount: 0,
      sharePct: 0,
      mrr: 0.0,
      color: '#10b981',
    },
    {
      id: 'tier-4',
      name: 'Cloud VPS Standard',
      activeServicesCount: 1,
      customerCount: 1,
      sharePct: 25,
      mrr: 24.0,
      color: '#8b5cf6',
    },
  ];

  const tiers = data?.tiers && data.tiers.length > 0 ? data.tiers : defaultTiers;
  const totalActive = data?.totalActiveServices ?? 4;
  const totalMrr = data?.totalMonthlyMrr ?? 44.0;

  const size = 152;
  const strokeWidth = 20;
  const radius = 54;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPct = 0;
  const slices = tiers.map((t) => {
    const pct = t.sharePct / 100;
    const sliceLength = pct * circumference;
    const offset = -accumulatedPct * circumference;
    accumulatedPct += pct;
    return {
      ...t,
      strokeDasharray: `${sliceLength} ${circumference - sliceLength}`,
      strokeDashoffset: offset,
    };
  });

  return (
    <div className="bg-white rounded-2xl border border-gray-200/90 p-5 sm:p-6 shadow-2xs flex flex-col justify-between transition-all">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight truncate">
            Hosting Package Distribution & MRR
          </h3>
          <p className="text-[11px] text-gray-400 truncate">
            Active accounts, revenue share & growth
          </p>
        </div>

        <button
          onClick={() => router.push('/packages')}
          className="text-xs font-semibold text-[#e8702a] hover:underline flex items-center gap-1 shrink-0 cursor-pointer pt-0.5"
        >
          <span>Packages</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {/* Centered Donut Graphic */}
      <div className="flex justify-center py-2">
        <div className="relative flex items-center justify-center">
          <svg
            width={size}
            height={size}
            className="transform -rotate-90 select-none overflow-visible"
          >
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />

            {slices.map((slice) => {
              const isHovered = hoveredTierId === slice.id;
              return (
                <circle
                  key={slice.id}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke={slice.color}
                  strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={slice.strokeDasharray}
                  strokeDashoffset={slice.strokeDashoffset}
                  className="transition-all duration-300 cursor-pointer"
                  onMouseEnter={() => setHoveredTierId(slice.id)}
                  onMouseLeave={() => setHoveredTierId(null)}
                  onClick={() => router.push('/packages')}
                />
              );
            })}
          </svg>

          {/* Center Text (Active Services Readout) */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2 select-none">
            <span className="text-3xl font-bold text-gray-900 font-mono leading-tight">
              {totalActive}
            </span>
            <span className="text-[10px] text-gray-500 font-medium">
              Services
            </span>
          </div>
        </div>
      </div>

      {/* Numerical Breakdown Rows */}
      <div className="space-y-2 pt-1 text-xs">
        {tiers.map((tier) => {
          const isHovered = hoveredTierId === tier.id;
          return (
            <div
              key={tier.id}
              onMouseEnter={() => setHoveredTierId(tier.id)}
              onMouseLeave={() => setHoveredTierId(null)}
              onClick={() => router.push('/packages')}
              className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center justify-between border ${
                isHovered
                  ? 'bg-[#fcf5f1]/60 border-[#e8702a]/30 shadow-2xs'
                  : 'border-gray-100/90 bg-[#fafafa]/60 hover:bg-white hover:border-gray-200'
              }`}
            >
              {/* Left Column: Indicator dot, plan name, account count */}
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: tier.color }}
                />
                <div className="min-w-0">
                  <span className="font-bold text-gray-900 text-xs block truncate">
                    {tier.name}
                  </span>
                  <div className="text-[11px] text-gray-500 font-medium font-mono flex items-center gap-4">
                    <span>
                      {tier.activeServicesCount} {tier.activeServicesCount === 1 ? 'account' : 'accounts'}
                    </span>
                    <span>
                      {tier.customerCount} {tier.customerCount === 1 ? 'client' : 'clients'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: MRR & share percentage */}
              <div className="text-right shrink-0">
                <div className="font-bold text-gray-900 font-mono text-sm">
                  LKR {tier.mrr.toFixed(2)}
                  <span className="text-[10px] font-normal text-gray-400 ml-0.5">/mo</span>
                </div>
                <div className="text-[11px] text-gray-500 font-medium font-mono">
                  {tier.sharePct}% share
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer: Total MRR Sum */}
      <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 font-medium">
        <span>
          Platform MRR: <strong className="text-gray-900 font-bold font-mono">LKR {totalMrr.toFixed(2)}</strong>
        </span>
        <span className="font-mono">{totalActive} active</span>
      </div>
    </div>
  );
};

export { PackageDistributionChart as PackageTierDistributionChart };