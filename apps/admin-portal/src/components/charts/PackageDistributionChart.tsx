// apps/admin-portal/src/components/charts/PackageDistributionChart.tsx
"use client";

import React, { useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  type ActiveElement,
  type ChartData,
  type ChartEvent,
  type ChartOptions,
} from "chart.js";
import { Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip);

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

export const PackageDistributionChart: React.FC<
  PackageDistributionChartProps
> = ({ data }) => {
  const router = useRouter();
  const [hoveredTierId, setHoveredTierId] = useState<string | null>(null);
  const chartRef = useRef<ChartJS<"doughnut"> | null>(null);

  const tiers = useMemo(() => data?.tiers || [], [data?.tiers]);
  const totalActive = data?.totalActiveServices ?? 0;
  const totalMrr = data?.totalMonthlyMrr ?? 0.0;
  const hasData = tiers.some((t) => t.sharePct > 0);

  const chartData = useMemo<ChartData<"doughnut">>(() => {
    if (!hasData) {
      return {
        labels: ["No active services"],
        datasets: [
          {
            data: [100],
            backgroundColor: ["#f1f5f9"],
            borderWidth: 0,
            hoverOffset: 0,
          },
        ],
      };
    }

    return {
      labels: tiers.map((t) => t.name),
      datasets: [
        {
          data: tiers.map((t) => t.sharePct),
          backgroundColor: tiers.map((t) => t.color),
          borderWidth: 0,
          hoverOffset: 5,
        },
      ],
    };
  }, [tiers, hasData]);

  const chartOptions = useMemo<ChartOptions<"doughnut">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "72%",
      animation: { duration: 300 },
      onHover: (_event: ChartEvent, elements: ActiveElement[]) => {
        if (!hasData || elements.length === 0) {
          setHoveredTierId(null);
          return;
        }
        const idx = elements[0].index;
        setHoveredTierId(tiers[idx]?.id ?? null);
      },
      onClick: () => {
        if (hasData) router.push("/packages");
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: hasData,
          backgroundColor: "rgba(17, 24, 39, 0.95)",
          titleColor: "#f3f4f6",
          bodyColor: "#d1d5db",
          borderColor: "rgba(55, 65, 81, 0.6)",
          borderWidth: 1,
          padding: 9,
          cornerRadius: 10,
          titleFont: { size: 11, weight: "bold" },
          bodyFont: { size: 11 },
          callbacks: {
            label: (item) => {
              const tier = tiers[item.dataIndex];
              if (!tier) return "";
              return [
                ` ${tier.activeServicesCount} ${tier.activeServicesCount === 1 ? "account" : "accounts"} (${tier.sharePct}%)`,
                ` MRR: LKR ${tier.mrr.toFixed(2)}/mo`,
              ];
            },
          },
        },
      },
    }),
    [tiers, hasData, router],
  );

  const handleRowEnter = (tierId: string, index: number) => {
    setHoveredTierId(tierId);
    if (hasData && chartRef.current) {
      chartRef.current.setActiveElements([{ datasetIndex: 0, index }]);
      chartRef.current.update("none");
    }
  };

  const handleRowLeave = () => {
    setHoveredTierId(null);
    if (chartRef.current) {
      chartRef.current.setActiveElements([]);
      chartRef.current.update("none");
    }
  };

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
          type="button"
          onClick={() => router.push("/packages")}
          className="text-xs font-semibold text-[#e8702a] hover:underline flex items-center gap-1 shrink-0 cursor-pointer pt-0.5"
        >
          <span>Packages</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {/* Centered Chart.js Donut Graphic */}
      <div className="flex justify-center py-2">
        <div className="relative w-[152px] h-[152px] flex items-center justify-center cursor-pointer">
          <Doughnut ref={chartRef} data={chartData} options={chartOptions} />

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
        {tiers.map((tier, idx) => {
          const isHovered = hoveredTierId === tier.id;
          return (
            <div
              key={tier.id}
              onMouseEnter={() => handleRowEnter(tier.id, idx)}
              onMouseLeave={handleRowLeave}
              onClick={() => router.push("/packages")}
              className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center justify-between border ${
                isHovered
                  ? "bg-[#fcf5f1]/60 border-[#e8702a]/30 shadow-2xs"
                  : "border-gray-100/90 bg-[#fafafa]/60 hover:bg-white hover:border-gray-200"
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
                      {tier.activeServicesCount}{" "}
                      {tier.activeServicesCount === 1 ? "account" : "accounts"}
                    </span>
                    <span>
                      {tier.customerCount}{" "}
                      {tier.customerCount === 1 ? "client" : "clients"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: MRR & share percentage */}
              <div className="text-right shrink-0">
                <div className="font-bold text-gray-900 font-mono text-sm">
                  LKR {tier.mrr.toFixed(2)}
                  <span className="text-[10px] font-normal text-gray-400 ml-0.5">
                    /mo
                  </span>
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
          Platform MRR:{" "}
          <strong className="text-gray-900 font-bold font-mono">
            LKR {totalMrr.toFixed(2)}
          </strong>
        </span>
        <span className="font-mono">{totalActive} active</span>
      </div>
    </div>
  );
};

export { PackageDistributionChart as PackageTierDistributionChart };