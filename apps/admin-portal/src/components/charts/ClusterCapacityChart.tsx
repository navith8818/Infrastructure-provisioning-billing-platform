// apps/admin-portal/src/components/charts/ClusterCapacityChart.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Filter,
  Cpu,
  Layers,
  HardDrive,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export interface NodeCapacityMetric {
  id: string;
  name: string;
  hostname: string;
  provider: string;
  location: string;
  status: "ONLINE" | "MAINTENANCE" | "DEGRADED" | "OFFLINE";
  allocationEnabled: boolean;
  accountsCount: number;
  accountsLimit: number;
  accountsAvailable: number;
  utilizationPct: number;
  cpuLoadPct: number;
  cpuCores: number;
  ramUsageGb: number;
  ramTotalGb: number;
  ramUsagePct: number;
  storageUsageGb: number;
  storageTotalGb: number;
  storageUsagePct: number;
}

export interface ClusterCapacitySummary {
  nodes: NodeCapacityMetric[];
  totalNodes: number;
  onlineNodes: number;
  maintenanceNodes: number;
  totalCapacityAccounts: number;
  totalAllocatedAccounts: number;
  overallUtilizationPct: number;
}

interface ClusterCapacityChartProps {
  data?: ClusterCapacitySummary;
  onToggleAllocation?: (serverId: string) => Promise<void>;
}

export const ClusterCapacityChart: React.FC<ClusterCapacityChartProps> = ({
  data,
  onToggleAllocation,
}) => {
  const router = useRouter();
  const [sortBy, setSortBy] = useState<
    "UTILIZATION" | "PROVIDER" | "LOCATION" | "NAME"
  >("UTILIZATION");
  const [filterProvider, setFilterProvider] = useState<string>("ALL");
  const [filterLocation, setFilterLocation] = useState<string>("ALL");
  const [confirmToggleNode, setConfirmToggleNode] =
    useState<NodeCapacityMetric | null>(null);
  const [isUpdatingAllocation, setIsUpdatingAllocation] = useState<
    string | null
  >(null);
  const [expandedNodeId, setExpandedNodeId] = useState<string | null>("node-1");
  const [showAllNodes, setShowAllNodes] = useState(false);

  const defaultNodes: NodeCapacityMetric[] = [
    {
      id: "node-1",
      name: "London UK-03",
      hostname: "node-uk-3.serversalad.com",
      provider: "WHM_CPANEL",
      location: "London",
      status: "ONLINE",
      allocationEnabled: false,
      accountsCount: 238,
      accountsLimit: 250,
      accountsAvailable: 12,
      utilizationPct: 95,
      cpuLoadPct: 84,
      cpuCores: 16,
      ramUsageGb: 55,
      ramTotalGb: 64,
      ramUsagePct: 86,
      storageUsageGb: 880,
      storageTotalGb: 1000,
      storageUsagePct: 88,
    },
    {
      id: "node-2",
      name: "London UK-01",
      hostname: "node-uk-1.serversalad.com",
      provider: "WHM_CPANEL",
      location: "London",
      status: "ONLINE",
      allocationEnabled: false,
      accountsCount: 192,
      accountsLimit: 250,
      accountsAvailable: 58,
      utilizationPct: 77,
      cpuLoadPct: 42,
      cpuCores: 16,
      ramUsageGb: 32,
      ramTotalGb: 64,
      ramUsagePct: 50,
      storageUsageGb: 460,
      storageTotalGb: 1000,
      storageUsagePct: 46,
    },
    {
      id: "node-3",
      name: "Frankfurt KVM-01",
      hostname: "kvm-de-1.serversalad.com",
      provider: "PROXMOX_KVM",
      location: "Frankfurt",
      status: "ONLINE",
      allocationEnabled: true,
      accountsCount: 36,
      accountsLimit: 60,
      accountsAvailable: 24,
      utilizationPct: 60,
      cpuLoadPct: 35,
      cpuCores: 24,
      ramUsageGb: 48,
      ramTotalGb: 128,
      ramUsagePct: 38,
      storageUsageGb: 600,
      storageTotalGb: 2000,
      storageUsagePct: 30,
    },
    {
      id: "node-4",
      name: "Virginia US-01",
      hostname: "node-us-1.serversalad.com",
      provider: "WHM_CPANEL",
      location: "Virginia",
      status: "ONLINE",
      allocationEnabled: true,
      accountsCount: 96,
      accountsLimit: 200,
      accountsAvailable: 104,
      utilizationPct: 48,
      cpuLoadPct: 28,
      cpuCores: 16,
      ramUsageGb: 24,
      ramTotalGb: 64,
      ramUsagePct: 38,
      storageUsageGb: 350,
      storageTotalGb: 1000,
      storageUsagePct: 35,
    },
    {
      id: "node-5",
      name: "Virginia US-02 (Maint)",
      hostname: "node-us-2.serversalad.com",
      provider: "WHM_CPANEL",
      location: "Virginia",
      status: "MAINTENANCE",
      allocationEnabled: false,
      accountsCount: 0,
      accountsLimit: 150,
      accountsAvailable: 150,
      utilizationPct: 0,
      cpuLoadPct: 5,
      cpuCores: 16,
      ramUsageGb: 8,
      ramTotalGb: 64,
      ramUsagePct: 12,
      storageUsageGb: 50,
      storageTotalGb: 1000,
      storageUsagePct: 5,
    },
  ];

  const rawNodes =
    data?.nodes && data.nodes.length > 0 ? data.nodes : defaultNodes;

  let filtered = rawNodes.filter((n) => {
    if (filterProvider !== "ALL" && n.provider !== filterProvider) return false;
    if (
      filterLocation !== "ALL" &&
      !n.location.toLowerCase().includes(filterLocation.toLowerCase())
    )
      return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (sortBy === "UTILIZATION") return b.utilizationPct - a.utilizationPct;
    if (sortBy === "PROVIDER") return a.provider.localeCompare(b.provider);
    if (sortBy === "LOCATION") return a.location.localeCompare(b.location);
    return a.name.localeCompare(b.name);
  });

  const toggleNodeExpand = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNodeId((prev) => (prev === nodeId ? null : nodeId));
  };

  const handleToggle = (node: NodeCapacityMetric, e: React.MouseEvent) => {
    e.stopPropagation();
    if (node.allocationEnabled) {
      setConfirmToggleNode(node);
      return;
    }
    executeToggle(node.id, true);
  };

  const executeToggle = async (nodeId: string, newState: boolean) => {
    setIsUpdatingAllocation(nodeId);
    try {
      if (onToggleAllocation) {
        await onToggleAllocation(nodeId);
      }
    } finally {
      setIsUpdatingAllocation(null);
      setConfirmToggleNode(null);
    }
  };

  const getCpuColor = (pct: number) => {
    if (pct >= 85) return "bg-rose-500";
    if (pct >= 65) return "bg-amber-500";
    return "bg-emerald-500";
  };

  const getRamColor = (pct: number) => {
    if (pct >= 85) return "bg-rose-500";
    if (pct >= 70) return "bg-amber-500";
    return "bg-emerald-500";
  };

  const getDiskColor = (pct: number) => {
    if (pct >= 85) return "bg-rose-500";
    if (pct >= 70) return "bg-amber-500";
    return "bg-emerald-500";
  };

  const getAccountsBarColor = (
    utilPct: number,
    available: number,
    status: string,
  ) => {
    if (available === 0) return "bg-rose-500";
    if (status === "MAINTENANCE") return "bg-gray-400";
    if (utilPct >= 85) return "bg-[#e8702a]";
    return "bg-emerald-500";
  };

  const renderNodeCard = (node: NodeCapacityMetric) => {
    const accountsBarColor = getAccountsBarColor(
      node.utilizationPct,
      node.accountsAvailable,
      node.status,
    );
    const cpuColor = getCpuColor(node.cpuLoadPct);
    const ramColor = getRamColor(node.ramUsagePct);
    const diskColor = getDiskColor(node.storageUsagePct);
    const isExpanded = expandedNodeId === node.id;

    return (
      <div
        key={node.id}
        onClick={(e) => toggleNodeExpand(node.id, e)}
        className="p-4 rounded-xl border border-gray-200/80 bg-white hover:border-[#e8702a]/40 hover:shadow-xs transition-all cursor-pointer space-y-3 group"
      >
        {/* Row Header: Node Name, Status & Allocation Toggle Switch */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-6 sm:gap-8 flex-wrap">
            <span className="font-bold text-gray-900 text-base group-hover:text-[#e8702a] transition-colors min-w-[140px]">
              {node.name}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-gray-900 min-w-[70px]">
              {node.status}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-gray-900 select-none">
                {node.allocationEnabled ? "Allocating" : "Paused"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={node.allocationEnabled}
                onClick={(e) => handleToggle(node, e)}
                disabled={isUpdatingAllocation === node.id}
                title={
                  node.allocationEnabled
                    ? "Disable automated customer account allocation on this node"
                    : "Enable automated account allocation"
                }
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                  node.allocationEnabled ? "bg-emerald-600" : "bg-gray-300"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition-transform duration-200 ease-in-out ${
                    node.allocationEnabled ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Progress Bar & Single Clean Density Metrics */}
        <div className="space-y-2">
          <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${accountsBarColor}`}
              style={{ width: `${Math.min(100, node.utilizationPct)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs flex-wrap gap-2">
            <div className="flex items-center gap-6 sm:gap-8 text-xs text-gray-800 font-medium flex-wrap">
              <span>
                Density:{" "}
                <strong className="text-gray-900 font-mono font-bold text-xs">
                  {node.utilizationPct}%
                </strong>
              </span>
              <span>
                Accounts:{" "}
                <strong className="text-gray-900 font-mono font-bold text-xs">
                  {node.accountsCount}/{node.accountsLimit}
                </strong>
              </span>
              {node.accountsAvailable > 0 ? (
                <span className="text-gray-900 font-bold font-mono">
                  +{node.accountsAvailable} free slots
                </span>
              ) : (
                <span className="text-gray-900 font-bold font-mono">
                  Full capacity
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => toggleNodeExpand(node.id, e)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-gray-600 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 border border-gray-200/70 transition-all cursor-pointer"
            >
              <Cpu size={12} className="text-[#e8702a]" />
              <span>
                {isExpanded
                  ? "Hide Hardware"
                  : "Inspect Hardware (CPU, RAM, SSD)"}
              </span>
              <ChevronDown
                size={12}
                className={`transition-transform duration-300 text-gray-500 ${isExpanded ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Smooth Expandable CSS Grid Animation Container */}
        <div
          className={`grid transition-all duration-300 ease-in-out ${
            isExpanded
              ? "grid-rows-[1fr] opacity-100 mt-3 pt-3 border-t border-gray-100/90"
              : "grid-rows-[0fr] opacity-0 pointer-events-none"
          }`}
        >
          <div className="overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
              {/* 1. CPU Load */}
              <div className="bg-[#fafafa]/80 p-2.5 rounded-xl border border-gray-100 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Cpu size={13} className="text-gray-500" />
                    <span className="font-semibold text-gray-700 text-[11px]">
                      CPU Load
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold text-gray-900 text-sm font-mono">
                      {node.cpuLoadPct}%
                    </span>
                    <span className="text-[10px] text-gray-400 ml-1">
                      ({node.cpuCores}c)
                    </span>
                  </div>
                </div>
                <div className="w-full bg-gray-200/60 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${cpuColor}`}
                    style={{ width: `${Math.min(100, node.cpuLoadPct)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] text-gray-400 pt-0.5">
                  <span>Active Cores: {node.cpuCores}</span>
                  <span
                    className={
                      node.cpuLoadPct >= 80
                        ? "text-rose-600 font-semibold"
                        : "text-emerald-700"
                    }
                  >
                    {node.cpuLoadPct >= 80 ? "Heavy Load" : "Normal"}
                  </span>
                </div>
              </div>

              {/* 2. RAM Usage */}
              <div className="bg-[#fafafa]/80 p-2.5 rounded-xl border border-gray-100 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Layers size={13} className="text-gray-500" />
                    <span className="font-semibold text-gray-700 text-[11px]">
                      RAM Usage
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold text-gray-900 text-sm font-mono">
                      {node.ramUsagePct}%
                    </span>
                    <span className="text-[10px] text-gray-400 ml-1">
                      ({node.ramUsageGb}/{node.ramTotalGb}GB)
                    </span>
                  </div>
                </div>
                <div className="w-full bg-gray-200/60 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${ramColor}`}
                    style={{ width: `${Math.min(100, node.ramUsagePct)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] text-gray-400 pt-0.5">
                  <span>Available:</span>
                  <span className="font-semibold text-gray-700 font-mono">
                    {node.ramTotalGb - node.ramUsageGb} GB free
                  </span>
                </div>
              </div>

              {/* 3. NVMe SSD */}
              <div className="bg-[#fafafa]/80 p-2.5 rounded-xl border border-gray-100 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <HardDrive size={13} className="text-gray-500" />
                    <span className="font-semibold text-gray-700 text-[11px]">
                      NVMe SSD
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="font-bold text-gray-900 text-sm font-mono">
                      {node.storageUsagePct}%
                    </span>
                    <span className="text-[10px] text-gray-400 ml-1">
                      ({(node.storageUsageGb / 1000).toFixed(1)}/
                      {(node.storageTotalGb / 1000).toFixed(1)}TB)
                    </span>
                  </div>
                </div>
                <div className="w-full bg-gray-200/60 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${diskColor}`}
                    style={{ width: `${Math.min(100, node.storageUsagePct)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] text-gray-400 pt-0.5">
                  <span>Available:</span>
                  <span className="font-semibold text-gray-700 font-mono">
                    {(
                      (node.storageTotalGb - node.storageUsageGb) /
                      1000
                    ).toFixed(1)}{" "}
                    TB free
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/90 p-5 sm:p-6 shadow-2xs space-y-5">
      {/* Header and Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight">
            Cluster Node Capacity & Allocation Density
          </h3>
        </div>

        <div className="flex items-center flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-1 bg-gray-50 border border-gray-200/70 rounded-lg px-2.5 py-1 text-gray-600">
            <ArrowUpDown size={12} className="text-gray-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-xs font-semibold text-gray-700 outline-none cursor-pointer"
            >
              <option value="UTILIZATION">Sort: Utilization</option>
              <option value="NAME">Sort: Name</option>
              <option value="PROVIDER">Sort: Provider</option>
              <option value="LOCATION">Sort: Location</option>
            </select>
          </div>

          <div className="flex items-center gap-1 bg-gray-50 border border-gray-200/70 rounded-lg px-2.5 py-1 text-gray-600">
            <Filter size={12} className="text-gray-400" />
            <select
              value={filterProvider}
              onChange={(e) => setFilterProvider(e.target.value)}
              className="bg-transparent text-xs font-semibold text-gray-700 outline-none cursor-pointer"
            >
              <option value="ALL">All Providers</option>
              <option value="HESTIA">HestiaCP</option>
              <option value="WHM">WHM / cPanel</option>
              <option value="PROXMOX">Proxmox KVM</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div className="flex items-center gap-1 bg-gray-50 border border-gray-200/70 rounded-lg px-2.5 py-1 text-gray-600">
            <select
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              className="bg-transparent text-xs font-semibold text-gray-700 outline-none cursor-pointer"
            >
              <option value="ALL">All Regions</option>
              <option value="London">London (UK)</option>
              <option value="Frankfurt">Frankfurt (DE)</option>
              <option value="Virginia">Virginia (US)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Node Rows List */}
      <div className="space-y-3.5">
        {filtered.slice(0, 3).map((node) => renderNodeCard(node))}

        {showAllNodes && filtered.slice(3).map((node) => renderNodeCard(node))}

        {filtered.length > 3 && (
          <div className="pt-1 flex justify-start">
            <button
              type="button"
              onClick={() => setShowAllNodes((prev) => !prev)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 hover:text-gray-900 border border-gray-200/80 transition-all cursor-pointer shadow-2xs"
            >
              <span>
                {showAllNodes
                  ? "Show Less Nodes"
                  : `Show More Nodes (${filtered.length - 3} more)`}
              </span>
              {showAllNodes ? (
                <ChevronUp size={14} className="text-gray-500" />
              ) : (
                <ChevronDown size={14} className="text-gray-500" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {confirmToggleNode && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5 border border-gray-200 space-y-3">
            <h4 className="text-sm font-bold text-gray-900">
              Disable Allocation on {confirmToggleNode.name}?
            </h4>
            <p className="text-xs text-gray-600">
              Pausing allocation will stop new automated orders from placing
              accounts on <strong>{confirmToggleNode.hostname}</strong>.
              Existing hosted accounts will not be affected.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmToggleNode(null)}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => executeToggle(confirmToggleNode.id, false)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                Confirm Pause
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { ClusterCapacityChart as ClusterNodeCapacityChart };
