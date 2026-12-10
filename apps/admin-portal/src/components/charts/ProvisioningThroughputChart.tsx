// apps/admin-portal/src/components/charts/ProvisioningThroughputChart.tsx
"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Clock, RefreshCw, AlertTriangle } from "lucide-react";
import { AdminModal } from "../ui/AdminModal";
import { AdminButton } from "../ui/AdminButton";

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
  subtitle?: string;
  ranges?: Record<"7d" | "30d" | "ytd", ProvisioningThroughputSummary>;
}

interface ProvisioningThroughputChartProps {
  data?: ProvisioningThroughputSummary;
  failingJob?: any;
  onRetryJob?: (jobId: string) => Promise<void>;
}

export const ProvisioningThroughputChart: React.FC<
  ProvisioningThroughputChartProps
> = ({ data, failingJob, onRetryJob }) => {
  const router = useRouter();
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "ytd">("7d");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedFailedJob, setSelectedFailedJob] = useState<any | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  const [visibleSeries, setVisibleSeries] = useState({
    succeeded: true,
    queuedRetrying: true,
    failed: true,
  });

  const toggleSeries = (key: "succeeded" | "queuedRetrying" | "failed") => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const chartWrapperRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(500);

  useEffect(() => {
    if (!chartWrapperRef.current) return;
    const updateWidth = () => {
      if (chartWrapperRef.current)
        setChartWidth(chartWrapperRef.current.clientWidth);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(chartWrapperRef.current);
    return () => ro.disconnect();
  }, []);

  // Dynamically group and calculate metrics for 7D (Days), 30D (Weeks), and YTD (Months)
  const summary = useMemo(() => {
    // 1. If backend supplies pre-aggregated ranges directly, use them
    if (data?.ranges && data.ranges[timeRange]) {
      return data.ranges[timeRange];
    }

    const rawPoints = data?.points || [];
    const now = new Date();

    if (timeRange === "7d") {
      // Days view: past 7 days
      const daysCount = 7;
      const dayPoints: ProvisioningDayPoint[] = [];

      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const dateStr = d.toISOString().split("T")[0];
        const label = d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });

        const match = rawPoints.find((p) => p.date === dateStr);
        if (match) {
          dayPoints.push({
            ...match,
            label,
          });
        } else {
          dayPoints.push({
            date: dateStr,
            label,
            succeeded: 0,
            queued: 0,
            retrying: 0,
            failed: 0,
            total: 0,
          });
        }
      }

      const totalJobs = dayPoints.reduce((sum, p) => sum + p.total, 0);
      const succeededJobs = dayPoints.reduce((sum, p) => sum + p.succeeded, 0);
      const successRatePct =
        totalJobs > 0 ? Math.round((succeededJobs / totalJobs) * 100) : 100;

      return {
        points: dayPoints,
        totalJobs,
        succeededJobs,
        successRatePct,
        medianDurationSec: data?.medianDurationSec ?? 33.5,
        subtitle: "Past 7 days daily provisioning intake and execution",
      };
    }

    if (timeRange === "30d") {
      // Weeks view: past 30 days grouped into 5 weekly intervals
      const weeksCount = 5;
      const weekPoints: ProvisioningDayPoint[] = [];

      for (let w = weeksCount - 1; w >= 0; w--) {
        const wEnd = new Date(now.getTime() - w * 7 * 86400000);
        const wStart = new Date(wEnd.getTime() - 7 * 86400000);

        const matching = rawPoints.filter((p) => {
          const pDate = new Date(p.date);
          return pDate >= wStart && pDate <= wEnd;
        });

        const succeeded = matching.reduce((sum, p) => sum + (p.succeeded || 0), 0);
        const queued = matching.reduce((sum, p) => sum + (p.queued || 0), 0);
        const retrying = matching.reduce((sum, p) => sum + (p.retrying || 0), 0);
        const failed = matching.reduce((sum, p) => sum + (p.failed || 0), 0);
        const total = succeeded + queued + retrying + failed;

        const weekLabel = `W${Math.ceil(wEnd.getDate() / 7)} ${wEnd.toLocaleDateString(
          "en-US",
          { month: "short" }
        )}`;

        weekPoints.push({
          date: wEnd.toISOString().split("T")[0],
          label: weekLabel,
          succeeded,
          queued,
          retrying,
          failed,
          total,
        });
      }

      const totalJobs = weekPoints.reduce((sum, p) => sum + p.total, 0);
      const succeededJobs = weekPoints.reduce((sum, p) => sum + p.succeeded, 0);
      const successRatePct =
        totalJobs > 0 ? Math.round((succeededJobs / totalJobs) * 100) : 100;

      return {
        points: weekPoints,
        totalJobs,
        succeededJobs,
        successRatePct,
        medianDurationSec: data?.medianDurationSec ?? 33.5,
        subtitle: "Past 30 days weekly provisioning intake and execution",
      };
    }

    if (timeRange === "ytd") {
      // Months view: calendar months from January to current month
      const currentMonth = now.getMonth();
      const monthPoints: ProvisioningDayPoint[] = [];

      for (let m = 0; m <= currentMonth; m++) {
        const mStart = new Date(now.getFullYear(), m, 1);
        const mEnd = new Date(now.getFullYear(), m + 1, 1);

        const matching = rawPoints.filter((p) => {
          const pDate = new Date(p.date);
          return pDate >= mStart && pDate < mEnd;
        });

        const succeeded = matching.reduce((sum, p) => sum + (p.succeeded || 0), 0);
        const queued = matching.reduce((sum, p) => sum + (p.queued || 0), 0);
        const retrying = matching.reduce((sum, p) => sum + (p.retrying || 0), 0);
        const failed = matching.reduce((sum, p) => sum + (p.failed || 0), 0);
        const total = succeeded + queued + retrying + failed;

        monthPoints.push({
          date: mStart.toISOString().split("T")[0],
          label: mStart.toLocaleDateString("en-US", { month: "short" }),
          succeeded,
          queued,
          retrying,
          failed,
          total,
        });
      }

      const totalJobs = monthPoints.reduce((sum, p) => sum + p.total, 0);
      const succeededJobs = monthPoints.reduce((sum, p) => sum + p.succeeded, 0);
      const successRatePct =
        totalJobs > 0 ? Math.round((succeededJobs / totalJobs) * 100) : 100;

      return {
        points: monthPoints,
        totalJobs,
        succeededJobs,
        successRatePct,
        medianDurationSec: data?.medianDurationSec ?? 33.5,
        subtitle: "Year-to-date monthly provisioning intake and execution",
      };
    }

    return {
      points: rawPoints,
      totalJobs: data?.totalJobs ?? 0,
      succeededJobs: data?.succeededJobs ?? 0,
      successRatePct: data?.successRatePct ?? 100,
      medianDurationSec: data?.medianDurationSec ?? 33.5,
      subtitle: "Automated server setup and WHM account creation",
    };
  }, [timeRange, data]);

  const points = summary.points;
  const successRatePct = summary.successRatePct;
  const succeededJobs = summary.succeededJobs;
  const totalJobs = summary.totalJobs;
  const medianSpeed = summary.medianDurationSec;
  const failedJobsCount = points.reduce((sum, p) => sum + p.failed, 0);

  const width = Math.max(chartWidth, 360);
  const height = 210;
  const padding = { top: 15, right: 15, bottom: 25, left: 35 };
  const plotW = Math.max(10, width - padding.left - padding.right);
  const plotH = Math.max(10, height - padding.top - padding.bottom);

  const maxJobs = Math.max(...points.map((p) => p.total), 5) * 1.25;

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

  const activeIndex = hoveredIndex;
  const activeItem = activeIndex !== null ? points[activeIndex] : null;

  return (
    <div className="bg-white rounded-2xl border border-gray-200/90 p-5 sm:p-6 shadow-2xs h-full flex flex-col justify-between relative transition-all overflow-hidden">
      {/* Top Header Row with Title, Legend & Time Range Switcher */}
      <div className="pb-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight truncate">
              Automated Provisioning Throughput
            </h3>
            <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">
              {successRatePct}% SLA
            </span>
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5 truncate">
            {summary.subtitle}
          </p>
        </div>

        {/* Legend & 7D/30D/YTD Controls */}
        <div className="flex items-center flex-wrap gap-2.5 shrink-0">
          {/* Series Visibility Legend */}
          <div className="flex items-center gap-2.5 text-[11px]">
            <button
              onClick={() => toggleSeries("succeeded")}
              className={`flex items-center gap-1 transition-opacity cursor-pointer ${
                visibleSeries.succeeded
                  ? "opacity-100 font-semibold"
                  : "opacity-35 line-through"
              }`}
            >
              <span className="w-2 h-2 rounded-xs bg-emerald-500" />
              <span className="text-gray-700">Success</span>
            </button>

            <button
              onClick={() => toggleSeries("queuedRetrying")}
              className={`flex items-center gap-1 transition-opacity cursor-pointer ${
                visibleSeries.queuedRetrying
                  ? "opacity-100 font-semibold"
                  : "opacity-35 line-through"
              }`}
            >
              <span className="w-2 h-2 rounded-xs bg-amber-400" />
              <span className="text-gray-700">Queue</span>
            </button>

            <button
              onClick={() => toggleSeries("failed")}
              className={`flex items-center gap-1 transition-opacity cursor-pointer ${
                visibleSeries.failed
                  ? "opacity-100 font-semibold"
                  : "opacity-35 line-through"
              }`}
            >
              <span className="w-2 h-2 rounded-xs bg-rose-500" />
              <span className="text-gray-700">Failed</span>
            </button>
          </div>

          {/* Time Range Selector: 7D / 30D / YTD */}
          <div className="flex items-center bg-gray-100/80 p-0.5 rounded-lg border border-gray-200/60 text-[11px] font-semibold">
            {(["7d", "30d", "ytd"] as const).map((tr) => (
              <button
                key={tr}
                onClick={() => setTimeRange(tr)}
                className={`px-2.5 py-1 rounded-md uppercase transition-all cursor-pointer ${
                  timeRange === tr
                    ? "bg-[#e8702a] text-white shadow-2xs font-bold"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {tr}
              </button>
            ))}
          </div>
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
            Median Speed:{" "}
            <strong className="text-gray-900 font-bold font-mono">
              {medianSpeed}s
            </strong>
          </span>
        </div>
      </div>

      {/* Stacked Column Chart Viewport */}
      <div
        ref={chartWrapperRef}
        className="relative w-full mt-2 flex-1 flex flex-col justify-end"
      >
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

          {/* Stacked Columns with dynamic column width based on interval */}
          {points.map((p, idx) => {
            const colWidth = Math.max(
              12,
              Math.min(32, (plotW / points.length) * 0.55)
            );
            const x =
              padding.left +
              (idx / Math.max(1, points.length - 1)) * (plotW - colWidth);

            const succCount = visibleSeries.succeeded ? p.succeeded : 0;
            const queueCount = visibleSeries.queuedRetrying
              ? p.queued + p.retrying
              : 0;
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
                  if (p.failed > 0 && failingJob)
                    setSelectedFailedJob(failingJob);
                  else router.push("/provisioning");
                }}
              >
                {/* Succeeded Segment */}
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
                {/* Queued / Retrying Segment */}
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
                {/* Failed Segment */}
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

                {/* X-Axis Labels: Days for 7D, Weeks for 30D, Months for YTD */}
                <text
                  x={x + colWidth / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-gray-400 text-[10px] font-sans font-medium"
                >
                  {p.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Dynamic Hover Tooltip Box */}
        {activeItem && hoveredIndex !== null && (
          <div
            className="absolute top-2 pointer-events-none transition-all duration-150 z-20"
            style={{
              left: `${Math.min(
                Math.max(
                  ((padding.left +
                    (hoveredIndex / Math.max(1, points.length - 1)) *
                      (plotW - 20)) /
                    width) *
                    100,
                  15
                ),
                85
              )}%`,
              transform: "translateX(-50%)",
            }}
          >
            <div className="bg-gray-900/95 text-white p-2.5 rounded-xl shadow-xl text-xs space-y-1 backdrop-blur-xs border border-gray-700/60 min-w-[170px]">
              <div className="flex items-center justify-between border-b border-gray-700/80 pb-1">
                <span className="font-semibold text-gray-200 text-[11px]">
                  {activeItem.label}
                </span>
                <span className="text-[10px] text-emerald-400 font-mono font-bold">
                  {activeItem.total} Total
                </span>
              </div>
              <div className="space-y-0.5 text-[11px] text-gray-300">
                <div className="flex justify-between">
                  <span className="text-gray-400">Succeeded:</span>
                  <span className="font-medium text-emerald-300">
                    {activeItem.succeeded}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Queue / Retry:</span>
                  <span className="font-medium text-amber-300">
                    {activeItem.queued + activeItem.retrying}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Failed:</span>
                  <span className="font-medium text-rose-400 font-bold">
                    {activeItem.failed}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Balanced 3-Column Summary Footer */}
      <div className="pt-4 border-t border-gray-100 grid grid-cols-3 gap-2 text-center">
        <div className="p-2 rounded-lg bg-gray-50/70 border border-gray-100/80">
          <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
            {timeRange.toUpperCase()} Jobs
          </span>
          <span className="text-xs sm:text-sm font-bold text-gray-900 font-mono mt-0.5 block">
            {totalJobs}
          </span>
        </div>

        <div className="p-2 rounded-lg bg-gray-50/70 border border-gray-100/80">
          <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
            Success Rate
          </span>
          <span className="text-xs sm:text-sm font-bold text-emerald-600 font-mono mt-0.5 block">
            {successRatePct}%
          </span>
        </div>

        <div className="p-2 rounded-lg bg-gray-50/70 border border-gray-100/80">
          <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">
            Failures
          </span>
          <span
            className={`text-xs sm:text-sm font-bold font-mono mt-0.5 block ${
              failedJobsCount > 0 ? "text-rose-600" : "text-gray-900"
            }`}
          >
            {failedJobsCount}
          </span>
        </div>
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