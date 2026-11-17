import React, { useState } from 'react';
import { ChevronDown, BarChart2, HardDrive, Activity, Layers } from 'lucide-react';
import { HostingPlan } from '@/types/hosting';
import { UsageProgress } from '@/components/ui/UsageProgress';

interface HostingUsageSectionProps {
  plan: HostingPlan;
  defaultExpanded?: boolean;
}

export const HostingUsageSection: React.FC<HostingUsageSectionProps> = ({
  plan,
  defaultExpanded = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const storageTotal = plan.storageTotalGb || 10;
  const storageUsed = plan.storageUsedGb || 0;
  const storagePercent = Math.min(100, Math.round((storageUsed / storageTotal) * 100));

  const bandwidthTotal = plan.bandwidthTotalGb || 100;
  const bandwidthUsed = plan.bandwidthUsedGb || 0;
  const bandwidthPercent = Math.min(100, Math.round((bandwidthUsed / bandwidthTotal) * 100));

  const inodesTotal = plan.inodesTotal || 250000;
  const inodesUsed = plan.inodesUsed || 0;
  const inodesPercent = Math.min(100, Math.round((inodesUsed / inodesTotal) * 100));

  const breakdown = plan.storageBreakdown || {
    webGb: Number((storageUsed * 0.7).toFixed(1)),
    dbGb: Number((storageUsed * 0.2).toFixed(1)),
    mailGb: Number((storageUsed * 0.1).toFixed(1)),
    backupGb: 0,
  };

  return (
    <div className="py-4 border-b border-gray-100">
      {/* Header with Chevron */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between py-1 text-left group focus:outline-none cursor-pointer"
        aria-expanded={isExpanded}
      >
        <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-700 group-hover:text-[#e8702a] transition-colors">
          <BarChart2 className="w-4 h-4 text-[#e8702a]" />
          <span>Hosting Usage</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Expandable Body */}
      {isExpanded && (
        <div className="mt-4 space-y-4 animate-in fade-in duration-200">
          {/* Storage Metric */}
          <div className="rounded-2xl bg-gray-50/90 border border-gray-200/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-gray-900 font-semibold">
                <HardDrive className="w-3.5 h-3.5 text-gray-400" />
                Disk Allocation
              </span>
              <span className="text-gray-500">
                <strong className="text-gray-900 font-bold">{storageUsed.toFixed(1)} GB</strong> /{' '}
                {storageTotal} GB ({storagePercent}%)
              </span>
            </div>
            <UsageProgress value={storageUsed} max={storageTotal} heightClass="h-1.5" />

            {/* Storage Breakdown */}
            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-gray-200/60 text-[11px]">
              <div>
                <p className="text-gray-400">Web Files</p>
                <p className="font-bold text-gray-900 mt-0.5">{breakdown.webGb} GB</p>
              </div>
              <div>
                <p className="text-gray-400">Databases</p>
                <p className="font-bold text-gray-900 mt-0.5">{breakdown.dbGb} GB</p>
              </div>
              <div>
                <p className="text-gray-400">Mail & Logs</p>
                <p className="font-bold text-gray-900 mt-0.5">{breakdown.mailGb} GB</p>
              </div>
            </div>
          </div>

          {/* Bandwidth & Inodes Row */}
          <div className="grid grid-cols-2 gap-3">
            {/* Bandwidth */}
            <div className="rounded-2xl bg-gray-50/90 border border-gray-200/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-gray-900 font-semibold text-[11px]">
                  <Activity className="w-3 h-3 text-[#e8702a]" />
                  Bandwidth
                </span>
                <span className="text-[10px] text-gray-500 font-medium">{bandwidthPercent}%</span>
              </div>
              <div className="text-xs font-bold text-gray-900">
                {bandwidthUsed} / {bandwidthTotal} GB
              </div>
              <UsageProgress
                value={bandwidthUsed}
                max={bandwidthTotal}
                heightClass="h-1"
              />
            </div>

            {/* Inodes */}
            <div className="rounded-2xl bg-gray-50/90 border border-gray-200/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-gray-900 font-semibold text-[11px]">
                  <Layers className="w-3 h-3 text-[#e8702a]" />
                  Inodes
                </span>
                <span className="text-[10px] text-gray-500 font-medium">{inodesPercent}%</span>
              </div>
              <div className="text-xs font-bold text-gray-900">
                {(inodesUsed / 1000).toFixed(1)}k / {(inodesTotal / 1000).toFixed(0)}k
              </div>
              <UsageProgress
                value={inodesUsed}
                max={inodesTotal}
                heightClass="h-1"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};