// apps/admin-portal/src/components/charts/ProvisioningThroughputChart.tsx
"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Clock, RefreshCw, AlertTriangle } from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  type ActiveElement,
  type ChartData,
  type ChartEvent,
  type ChartOptions,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { AdminModal } from "../ui/AdminModal";
import { AdminButton } from "../ui/AdminButton";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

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

export interface FailingJobInfo {
  id: string;
  jobCode: string;
  serviceDomain: string;
  errorMessage?: string | null;
  attemptsCount: number;
}

interface ProvisioningThroughputChartProps {
  data?: ProvisioningThroughputSummary;
  failingJob?: FailingJobInfo | null;
  onRetryJob?: (jobId: string) => Promise<void>;
}

export const ProvisioningThroughputChart: React.FC<
  ProvisioningThroughputChartProps
> = ({ data, failingJob, onRetryJob }) => {
  const router = useRouter();
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "ytd">("7d");
  const [selectedFailedJob, setSelectedFailedJob] =
    useState<FailingJobInfo | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  const [visibleSeries, setVisibleSeries] = useState({
    succeeded: true,
    queuedRetrying: true,
    failed: true,
  });

  const toggleSeries = (key: "succeeded" | "queuedRetrying" | "failed") => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Dynamically group and calculate metrics for 7D (Days), 30D (Weeks), and YTD (Months)
  const summary = useMemo(() => {
    if (data?.ranges && data.ranges[timeRange]) {
      return data.ranges[timeRange];
    }

    const rawPoints = data?.points || [];
    const now = new Date();

    if (timeRange === "7d") {
      const daysCount = 7;
      const dayPoints: ProvisioningDayPoint[] = [];

      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - i,
        );
        const dateStr = d.toISOString().split("T")[0];
        const label = d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });

        const match = rawPoints.find((p) => p.date === dateStr);
        if (match) {
          dayPoints.push({ ...match, label });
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
      const weeksCount = 5;
      const weekPoints: ProvisioningDayPoint[] = [];

      for (let w = weeksCount - 1; w >= 0; w--) {
        const wEnd = new Date(now.getTime() - w * 7 * 86400000);
        const wStart = new Date(wEnd.getTime() - 7 * 86400000);

        const matching = rawPoints.filter((p) => {
          const pDate = new Date(p.date);
          return pDate >= wStart && pDate <= wEnd;
        });

        const succeeded = matching.reduce(
          (sum, p) => sum + (p.succeeded || 0),
          0,
        );
        const queued = matching.reduce((sum, p) => sum + (p.queued || 0), 0);
        const retrying = matching.reduce(
          (sum, p) => sum + (p.retrying || 0),
          0,
        );
        const failed = matching.reduce((sum, p) => sum + (p.failed || 0), 0);
        const total = succeeded + queued + retrying + failed;

        const weekLabel = `W${Math.ceil(wEnd.getDate() / 7)} ${wEnd.toLocaleDateString(
          "en-US",
          { month: "short" },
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
      const currentMonth = now.getMonth();
      const monthPoints: ProvisioningDayPoint[] = [];

      for (let m = 0; m <= currentMonth; m++) {
        const mStart = new Date(now.getFullYear(), m, 1);
        const mEnd = new Date(now.getFullYear(), m + 1, 1);

        const matching = rawPoints.filter((p) => {
          const pDate = new Date(p.date);
          return pDate >= mStart && pDate < mEnd;
        });

        const succeeded = matching.reduce(
          (sum, p) => sum + (p.succeeded || 0),
          0,
        );
        const queued = matching.reduce((sum, p) => sum + (p.queued || 0), 0);
        const retrying = matching.reduce(
          (sum, p) => sum + (p.retrying || 0),
          0,
        );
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
      const succeededJobs = monthPoints.reduce(
        (sum, p) => sum + p.succeeded,
        0,
      );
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

  const chartData = useMemo<ChartData<"bar">>(
    () => ({
      labels: points.map((p) => p.label),
      datasets: [
        {
          label: "Succeeded",
          data: points.map((p) => (visibleSeries.succeeded ? p.succeeded : 0)),
          backgroundColor: "#10b981",
          borderRadius: 3,
          maxBarThickness: 32,
          stack: "jobs",
        },
        {
          label: "Queue / Retry",
          data: points.map((p) =>
            visibleSeries.queuedRetrying ? p.queued + p.retrying : 0,
          ),
          backgroundColor: "#f59e0b",
          borderRadius: 3,
          maxBarThickness: 32,
          stack: "jobs",
        },
        {
          label: "Failed",
          data: points.map((p) => (visibleSeries.failed ? p.failed : 0)),
          backgroundColor: "#f43f5e",
          borderRadius: 3,
          maxBarThickness: 32,
          stack: "jobs",
        },
      ],
    }),
    [points, visibleSeries],
  );

  const chartOptions = useMemo<ChartOptions<"bar">>(() => {
    const suggestedMax = Math.max(...points.map((p) => p.total), 5) * 1.25;

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      interaction: {
        mode: "index",
        intersect: false,
      },
      onClick: (_event: ChartEvent, elements: ActiveElement[]) => {
        const idx = elements[0]?.index;
        const pt = idx !== undefined ? points[idx] : undefined;
        if (pt && pt.failed > 0 && failingJob) {
          setSelectedFailedJob(failingJob);
        } else {
          router.push("/provisioning");
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: true,
          backgroundColor: "rgba(17, 24, 39, 0.95)",
          titleColor: "#e5e7eb",
          bodyColor: "#d1d5db",
          borderColor: "rgba(55, 65, 81, 0.6)",
          borderWidth: 1,
          padding: 10,
          cornerRadius: 10,
          titleFont: { size: 11, weight: "bold" },
          bodyFont: { size: 11 },
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex ?? 0;
              const pt = points[idx];
              return pt ? `${pt.label}  —  ${pt.total} Total` : "";
            },
            label: (item) => {
              const pt = points[item.dataIndex];
              if (!pt) return "";
              if (item.datasetIndex === 0) return ` Succeeded: ${pt.succeeded}`;
              if (item.datasetIndex === 1) {
                return ` Queue / Retry: ${pt.queued + pt.retrying}`;
              }
              return ` Failed: ${pt.failed}`;
            },
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: "#9ca3af",
            font: { size: 10, weight: 500 },
            maxRotation: 0,
          },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          suggestedMax,
          border: { display: false, dash: [3, 3] },
          grid: {
            color: "#f1f5f9",
            tickLength: 0,
          },
          ticks: {
            maxTicksLimit: 4,
            precision: 0,
            color: "#9ca3af",
            padding: 6,
            font: {
              size: 10,
              family: "ui-monospace, SFMono-Regular, Menlo, monospace",
            },
          },
        },
      },
    };
  }, [points, failingJob, router]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200/90 p-5 sm:p-6 shadow-2xs h-full flex flex-col justify-between relative transition-all overflow-hidden">
      {/* Top Header Row with Title, Legend & Time Range Switcher */}
      <div className="pb-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight truncate">
              Automated Provisioning Throughput
            </h3>
            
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
              type="button"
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
              type="button"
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
              type="button"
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
                type="button"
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
          <span className="text-white font-bold text-xs bg-emerald-600 px-2.5 py-1 rounded-md">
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

      {/* Chart.js Stacked Column Canvas Viewport */}
      <div className="relative w-full h-48 sm:h-52 mt-2 cursor-pointer">
        <Bar data={chartData} options={chartOptions} />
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