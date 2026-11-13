// apps/admin-portal/src/components/charts/ProvisioningThroughputChart.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import { AdminModal } from '../ui/AdminModal';
import { AdminButton } from '../ui/AdminButton';

export interface ProvisioningDayPoint {
  date: string;
  label: string;
  succeeded: number;
  queued: number;
  retrying: number;
  failed: number;
  total: number;
  medianDurationSec?: number;
}

export interface ProvisioningThroughputSummary {
  points: ProvisioningDayPoint[];
  totalJobs: number;
  succeededJobs: number;
  successRatePct: number;
  medianDurationSec?: number;
}

interface ProvisioningThroughputChartProps {
  data?: ProvisioningThroughputSummary;
  failingJob?: any;
  onRetryJob?: (jobId: string) => Promise<void>;
}

export const ProvisioningThroughputChart: React.FC<ProvisioningThroughputChartProps> = ({
  data,
  failingJob,
  onRetryJob,
}) => {
  const router = useRouter();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedFailedJob, setSelectedFailedJob] = useState<any | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  const [visibleSeries, setVisibleSeries] = useState({
    succeeded: true,
    queuedRetrying: true,
    failed: true,
  });

  const toggleSeries = (key: 'succeeded' | 'queuedRetrying' | 'failed') => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const chartWrapperRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(500);

  useEffect(() => {
    if (!chartWrapperRef.current) return;
    const updateWidth = () => {
      if (chartWrapperRef.current) setChartWidth(chartWrapperRef.current.clientWidth);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(chartWrapperRef.current);
    return () => ro.disconnect();
  }, []);

  const defaultPoints: ProvisioningDayPoint[] = [
    { date: '2026-10-18', label: 'Oct 18', succeeded: 16, queued: 1, retrying: 0, failed: 0, total: 17, medianDurationSec: 32 },
    { date: '2026-10-19', label: 'Oct 19', succeeded: 22, queued: 1, retrying: 0, failed: 0, total: 23, medianDurationSec: 34 },
    { date: '2026-10-20', label: 'Oct 20', succeeded: 14, queued: 2, retrying: 0, failed: 0, total: 16, medianDurationSec: 31 },
    { date: '2026-10-21', label: 'Oct 21', succeeded: 19, queued: 0, retrying: 0, failed: 0, total: 19, medianDurationSec: 29 },
    { date: '2026-10-22', label: 'Oct 22', succeeded: 12, queued: 1, retrying: 0, failed: 0, total: 13, medianDurationSec: 36 },
    { date: '2026-10-23', label: 'Oct 23', succeeded: 25, queued: 2, retrying: 1, failed: 2, total: 30, medianDurationSec: 42 },
    { date: '2026-10-24', label: 'Oct 24', succeeded: 18, queued: 1, retrying: 0, failed: 0, total: 19, medianDurationSec: 33 },
    { date: '2026-10-25', label: 'Oct 25', succeeded: 15, queued: 2, retrying: 0, failed: 0, total: 17, medianDurationSec: 35 },
    { date: '2026-10-26', label: 'Oct 26', succeeded: 14, queued: 1, retrying: 0, failed: 0, total: 15, medianDurationSec: 30 },
    { date: '2026-10-27', label: 'Oct 27', succeeded: 11, queued: 2, retrying: 0, failed: 1, total: 14, medianDurationSec: 38 },
    { date: '2026-10-28', label: 'Oct 28', succeeded: 20, queued: 0, retrying: 0, failed: 0, total: 20, medianDurationSec: 28 },
    { date: '2026-10-29', label: 'Oct 29', succeeded: 17, queued: 2, retrying: 0, failed: 0, total: 19, medianDurationSec: 34 },
    { date: '2026-10-30', label: 'Oct 30', succeeded: 23, queued: 1, retrying: 1, failed: 1, total: 26, medianDurationSec: 33.5 },
  ];

  const points = data?.points && data.points.length > 0 ? data.points : defaultPoints;
  const successRatePct = data?.successRatePct ?? 89;
  const succeededJobs = data?.succeededJobs ?? 226;
  const totalJobs = data?.totalJobs ?? 254;
  const medianSpeed = data?.medianDurationSec ?? 33.5;

  const width = Math.max(chartWidth, 360);
  const height = 210;
  const padding = { top: 15, right: 15, bottom: 25, left: 35 };
  const plotW = Math.max(10, width - padding.left - padding.right);
  const plotH = Math.max(10, height - padding.top - padding.bottom);

  const maxJobs = Math.max(...points.map((p) => p.total), 20) * 1.15;

  const handleRetry = async (jobId: string) => {
    if (!onRetryJob) return;
    setIsRetrying(true);
    try {
      await onRetryJob(jobId);
      setSelectedFailedJob(null);
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/90 p-5 sm:p-6 shadow-2xs h-full flex flex-col justify-between relative transition-all overflow-hidden">
      {/* Header Row */}
      <div className="pb-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight truncate">
            Automated Provisioning Throughput
          </h3>
        </div>

        {/* Legend with interactive click */}
        <div className="flex items-center gap-3 text-xs shrink-0">
          <button
            onClick={() => toggleSeries('succeeded')}
            className={`flex items-center gap-1.5 transition-opacity cursor-pointer ${
              visibleSeries.succeeded ? 'opacity-100 font-semibold' : 'opacity-35 line-through'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
            <span className="text-gray-700">Success</span>
          </button>

          <button
            onClick={() => toggleSeries('queuedRetrying')}
            className={`flex items-center gap-1.5 transition-opacity cursor-pointer ${
              visibleSeries.queuedRetrying ? 'opacity-100 font-semibold' : 'opacity-35 line-through'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
            <span className="text-gray-700">Queue/Retry</span>
          </button>

          <button
            onClick={() => toggleSeries('failed')}
            className={`flex items-center gap-1.5 transition-opacity cursor-pointer ${
              visibleSeries.failed ? 'opacity-100 font-semibold' : 'opacity-35 line-through'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
            <span className="text-gray-700">Failed</span>
          </button>
        </div>
      </div>

      {/* Numerical Summary Headline */}
      <div className="pt-4 pb-2 flex items-baseline justify-between text-xs">
        <div className="flex items-baseline gap-3">
          <span className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 font-sans">
            {successRatePct}%
          </span>
          <span className="text-emerald-800 font-bold text-xs bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200/70">
            {succeededJobs} / {totalJobs} Succeeded
          </span>
        </div>

        <div className="flex items-center gap-1 text-gray-500 font-mono text-[11px]">
          <Clock size={12} className="text-gray-400" />
          <span>
            Median Speed: <strong className="text-gray-900 font-bold font-mono">{medianSpeed}s</strong>
          </span>
        </div>
      </div>

      {/* Stacked Column Chart Viewport */}
      <div ref={chartWrapperRef} className="relative w-full mt-2 flex-1 flex flex-col justify-end">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-48 sm:h-52 select-none overflow-hidden"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {/* Horizontal Grid lines */}
          {[0, 0.5, 1].map((pct, idx) => {
            const y = padding.top + plotH * pct;
            const val = Math.round(maxJobs * (1 - pct));
            return (
              <g key={idx}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={padding.left - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-gray-400 text-[10px] font-mono"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Stacked Columns */}
          {points.map((p, idx) => {
            const colWidth = Math.max(10, Math.min(22, (plotW / points.length) * 0.65));
            const x = padding.left + (idx / Math.max(1, points.length - 1)) * (plotW - colWidth);

            const succCount = visibleSeries.succeeded ? p.succeeded : 0;
            const queueCount = visibleSeries.queuedRetrying ? p.queued + p.retrying : 0;
            const failCount = visibleSeries.failed ? p.failed : 0;

            const succH = (succCount / maxJobs) * plotH;
            const queueH = (queueCount / maxJobs) * plotH;
            const failH = (failCount / maxJobs) * plotH;

            const baseBottom = padding.top + plotH;
            const succY = baseBottom - succH;
            const queueY = succY - queueH;
            const failY = queueY - failH;

            return (
              <g
                key={idx}
                className="cursor-pointer transition-all duration-150"
                onMouseEnter={() => setHoveredIndex(idx)}
                onClick={() => {
                  if (p.failed > 0 && failingJob) setSelectedFailedJob(failingJob);
                  else router.push('/provisioning');
                }}
              >
                {succH > 0 && (
                  <rect
                    x={x}
                    y={succY}
                    width={colWidth}
                    height={succH}
                    fill="#10b981"
                    rx="2"
                  />
                )}
                {queueH > 0 && (
                  <rect
                    x={x}
                    y={queueY}
                    width={colWidth}
                    height={queueH}
                    fill="#f59e0b"
                    rx="2"
                  />
                )}
                {failH > 0 && (
                  <rect
                    x={x}
                    y={failY}
                    width={colWidth}
                    height={failH}
                    fill="#f43f5e"
                    rx="2"
                    className="animate-pulse"
                  />
                )}

                {(idx % 2 === 0 || idx === points.length - 1) && (
                  <text
                    x={x + colWidth / 2}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-gray-400 text-[9px] font-sans font-medium"
                  >
                    {p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Failed Job Inspection Modal */}
      {selectedFailedJob && (
        <AdminModal
          isOpen={!!selectedFailedJob}
          onClose={() => setSelectedFailedJob(null)}
          title={`Job Failure: ${selectedFailedJob.jobCode}`}
          subtitle={`Domain: ${selectedFailedJob.serviceDomain}`}
          footer={
            <>
              <AdminButton
                variant="secondary"
                size="sm"
                onClick={() => setSelectedFailedJob(null)}
              >
                Close
              </AdminButton>
              <AdminButton
                variant="danger"
                size="sm"
                icon={<RefreshCw size={13} />}
                isLoading={isRetrying}
                onClick={() => handleRetry(selectedFailedJob.id)}
              >
                Retry Job Now
              </AdminButton>
            </>
          }
        >
          <div className="space-y-3">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Reason for Failure</p>
                <p className="mt-0.5 text-[11px] font-mono leading-relaxed">
                  {selectedFailedJob.errorMessage}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-gray-50 rounded-lg">
                <span className="text-[10px] uppercase font-semibold text-gray-400">
                  Attempts
                </span>
                <p className="font-bold text-gray-900 mt-0.5">
                  {selectedFailedJob.attemptsCount}
                </p>
              </div>
              <div className="p-2.5 bg-gray-50 rounded-lg">
                <span className="text-[10px] uppercase font-semibold text-gray-400">
                  Target Domain
                </span>
                <p className="font-bold text-gray-900 font-mono mt-0.5 truncate">
                  {selectedFailedJob.serviceDomain}
                </p>
              </div>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
};