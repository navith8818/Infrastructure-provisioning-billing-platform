// apps/admin-portal/src/components/pages/ServersPage.tsx
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { AdminTable, Column } from "@/components/ui/AdminTable";
import { AdminBadge } from "@/components/ui/AdminBadge";
import { AdminButton } from "@/components/ui/AdminButton";
import { AdminDrawer } from "@/components/ui/AdminDrawer";
import { AdminConfirmDialog } from "@/components/ui/AdminConfirmDialog";
import { AdminTabs } from "@/components/ui/AdminTabs";
import { AdminMetricCard } from "@/components/ui/AdminMetricCard";
import { ServerFormDrawer } from "@/components/servers/ServerFormDrawer";
import type {
  HostingServerItem,
  ServerGroupOption,
  UnifiedServerMetrics,
} from "@/types/servers";
import {
  Plus,
  RefreshCw,
  Wifi,
  ShieldCheck,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Pencil,
  X,
  Trash2,
} from "lucide-react";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  description?: string;
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export const ServersPage: React.FC = () => {
  const router = useRouter();
  const { hasRole, hasPermission } = useAdminAuth();

  // Strictly match backend RBAC guards in HostingServersController
  const canManageServers = hasRole("ADMIN") && hasPermission("servers.manage");
  const canDeleteServers = hasRole("ADMIN") && hasPermission("servers.delete");
  const canToggleAllocation = hasPermission("server_groups.manage");
  const canReadGroups = hasPermission("server_groups.read");

  const [servers, setServers] = useState<HostingServerItem[]>([]);
  const [serverGroups, setServerGroups] = useState<ServerGroupOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form Modal State (Create & Edit)
  const [formDrawerOpen, setFormDrawerOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingServer, setEditingServer] = useState<HostingServerItem | null>(
    null,
  );

  // Inspector Drawer & Live Telemetry State
  const [selectedServer, setSelectedServer] =
    useState<HostingServerItem | null>(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState<
    "overview" | "metrics" | "logs"
  >("overview");
  const [liveMetrics, setLiveMetrics] = useState<UnifiedServerMetrics | null>(
    null,
  );
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  const [metricsError, setMetricsError] = useState("");

  // Row Actions & Filters
  const [testingServerId, setTestingServerId] = useState<string | null>(null);
  const [confirmToggleNode, setConfirmToggleNode] =
    useState<HostingServerItem | null>(null);
  const [serverToRemove, setServerToRemove] =
    useState<HostingServerItem | null>(null);
  const [isRemovingServer, setIsRemovingServer] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [providerFilter, setProviderFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (type: ToastMessage["type"], title: string, description?: string) => {
      const id = Math.random().toString(36).slice(2, 9);
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    [],
  );

  const fetchServers = useCallback(async () => {
    try {
      setIsLoading(true);
      const [srvList, groups] = await Promise.all([
        apiFetch<HostingServerItem[]>("/admin/servers"),
        canReadGroups
          ? apiFetch<ServerGroupOption[]>("/admin/servers/groups").catch(
              () => [],
            )
          : Promise.resolve([]),
      ]);
      setServers(srvList || []);
      setServerGroups(groups || []);
    } catch (err: unknown) {
      addToast(
        "error",
        "Load Error",
        getErrorMessage(err, "Failed to load servers"),
      );
    } finally {
      setIsLoading(false);
    }
  }, [addToast, canReadGroups]);

  useEffect(() => {
    const onStatusChanged = () => {
      void fetchServers();
    };
    window.addEventListener("serversalad:server-status-changed", onStatusChanged);
    return () => {
      window.removeEventListener(
        "serversalad:server-status-changed",
        onStatusChanged,
      );
    };
  }, [fetchServers]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [srvList, groups] = await Promise.all([
          apiFetch<HostingServerItem[]>("/admin/servers"),
          canReadGroups
            ? apiFetch<ServerGroupOption[]>("/admin/servers/groups").catch(
                () => [],
              )
            : Promise.resolve([]),
        ]);
        if (!active) return;
        setServers(srvList || []);
        setServerGroups(groups || []);
      } catch (err: unknown) {
        if (active)
          addToast(
            "error",
            "Load Error",
            getErrorMessage(err, "Failed to load servers"),
          );
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [addToast, canReadGroups]);

  const handleOpenCreate = () => {
    setFormMode("create");
    setEditingServer(null);
    setFormDrawerOpen(true);
  };

  const handleOpenEdit = (srv: HostingServerItem) => {
    setFormMode("edit");
    setEditingServer(srv);
    setFormDrawerOpen(true);
  };

  const handleTestConnection = async (serverId: string) => {
    setTestingServerId(serverId);
    try {
      const res = await apiFetch<{
        connected?: boolean;
        success?: boolean;
        message: string;
      }>(`/admin/servers/${serverId}/test-connection`, { method: "POST" });
      const ok = res.connected ?? res.success;
      addToast(
        ok ? "success" : "error",
        ok ? "Connection Verified" : "Connection Failed",
        res.message,
      );
      await fetchServers();
    } catch (err: unknown) {
      addToast(
        "error",
        "Connection Test Failed",
        getErrorMessage(err, "Unable to test server connection."),
      );
    } finally {
      setTestingServerId(null);
    }
  };

  const executeToggleAllocation = async (server: HostingServerItem) => {
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(
        `/admin/servers/${server.id}/allocation`,
        {
          method: "PATCH",
          body: JSON.stringify({
            allocationEnabled: !server.allocationEnabled,
          }),
        },
      );
      addToast("info", "Allocation Updated", res.message);
      setConfirmToggleNode(null);
      await fetchServers();
    } catch (err: unknown) {
      addToast(
        "error",
        "Allocation Update Failed",
        getErrorMessage(err, "Unable to update server allocation."),
      );
    }
  };

  const executeRemoveServer = async () => {
    if (!serverToRemove || isRemovingServer) return;
    setIsRemovingServer(true);
    setRemoveError("");
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(
        `/admin/servers/${serverToRemove.id}`,
        { method: "DELETE" },
      );
      addToast("success", "Server Removed", res.message);
      if (selectedServer?.id === serverToRemove.id) {
        setSelectedServer(null);
      }
      setServerToRemove(null);
      await fetchServers();
    } catch (err: unknown) {
      setRemoveError(getErrorMessage(err, "Unable to remove server."));
    } finally {
      setIsRemovingServer(false);
    }
  };

  const loadLiveMetrics = async (serverId: string, refresh = false) => {
    setIsLoadingMetrics(true);
    setMetricsError("");
    try {
      const data = await apiFetch<UnifiedServerMetrics>(
        `/admin/servers/${serverId}/metrics${refresh ? "?refresh=true" : ""}`,
      );
      setLiveMetrics(data);
    } catch (err: unknown) {
      const msg = getErrorMessage(
        err,
        "Unable to collect live server telemetry.",
      );
      setLiveMetrics(null);
      setMetricsError(msg);
      addToast("error", "Telemetry Error", msg);
    } finally {
      setIsLoadingMetrics(false);
    }
  };

  const openServerInspector = async (srv: HostingServerItem) => {
    setSelectedServer(srv);
    setActiveDrawerTab("overview");
    setLiveMetrics(null);
    setMetricsError("");
    try {
      const full = await apiFetch<HostingServerItem>(
        `/admin/servers/${srv.id}`,
      );
      setSelectedServer(full);
    } catch {
      // Keep summary row on transient error
    }
  };

  const kpis = useMemo(() => {
    const total = servers.length;
    const online = servers.filter(
      (s) => s.status === "ACTIVE" && s.connectionStatus === "CONNECTED",
    ).length;
    const attention = servers.filter(
      (s) =>
        s.status === "MAINTENANCE" ||
        s.connectionStatus === "FAILED" ||
        s.healthStatus === "CRITICAL",
    ).length;
    const totalAllocated = servers.reduce(
      (acc, s) =>
        acc + (s.metrics?.[0]?.activeHostingAccounts ?? s.accountsCount ?? 0),
      0,
    );
    const totalLimit = servers.reduce(
      (acc, s) =>
        acc + (s.maxAccounts ?? s.maxHostingAccounts ?? s.accountsLimit ?? 100),
      0,
    );
    const densityPct =
      totalLimit > 0 ? Math.round((totalAllocated / totalLimit) * 100) : 0;
    return { total, online, attention, totalAllocated, totalLimit, densityPct };
  }, [servers]);

  const filteredServers = useMemo(() => {
    return servers.filter((srv) => {
      if (providerFilter !== "ALL") {
        const isHestia =
          srv.providerType === "HESTIACP" || srv.providerType === "HESTIA";
        const isWhm =
          srv.providerType === "WHM_CPANEL" ||
          srv.providerType === "WHM" ||
          srv.providerType === "CPANEL";
        if (providerFilter === "HESTIACP" && !isHestia) return false;
        if (providerFilter === "WHM_CPANEL" && !isWhm) return false;
      }
      if (statusFilter !== "ALL" && srv.status !== statusFilter) return false;
      return true;
    });
  }, [servers, providerFilter, statusFilter]);

  const columns: Column<HostingServerItem>[] = [
    {
      key: "name",
      header: "Server Node",
      sortable: true,
      render: (srv) => {
        const isWhm =
          srv.providerType === "WHM_CPANEL" || srv.providerType === "WHM";
        return (
          <div className="space-y-1">
            <div className="font-semibold text-gray-900 flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm">{srv.name}</span>
              <AdminBadge variant={isWhm ? "warning" : "primary"} size="sm">
                {isWhm ? "WHM / cPanel" : "HestiaCP"}
              </AdminBadge>
              {srv.hypervisorType && srv.hypervisorType !== "NONE" && (
                <AdminBadge variant="neutral" size="sm">
                  {srv.hypervisorType === "PROXMOX_VE"
                    ? "Proxmox VE"
                    : "Virtualizor"}
                </AdminBadge>
              )}
            </div>
            <div className="text-[11px] text-gray-400 font-mono flex items-center gap-1.5 flex-wrap">
              <span>
                {srv.hostname}:{srv.apiPort}
              </span>
              {srv.publicIp && srv.publicIp !== srv.hostname && (
                <>
                  <span>&bull;</span>
                  <span>{srv.publicIp}</span>
                </>
              )}
              {srv.panelUrl && (
                <a
                  href={srv.panelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#e8702a] hover:underline inline-flex items-center"
                  title="Open Control Panel"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink size={10} />
                </a>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (srv) => {
        const statusVariant =
          srv.status === "ACTIVE"
            ? "positive"
            : srv.status === "MAINTENANCE"
              ? "warning"
              : srv.status === "OFFLINE"
                ? "negative"
                : "neutral";

        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <AdminBadge variant={statusVariant} size="sm">
                {srv.status}
              </AdminBadge>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-gray-500 uppercase">
                <span
                  className={`w-2 h-2 rounded-full ${
                    srv.connectionStatus === "CONNECTED"
                      ? "bg-emerald-500"
                      : srv.connectionStatus === "FAILED"
                        ? "bg-rose-500"
                        : "bg-gray-300"
                  }`}
                />
                {srv.connectionStatus}
              </span>
            </div>
            <div className="text-[10px] text-gray-400 flex items-center gap-1">
              <Clock size={10} />
              <span>
                {srv.lastConnectionTestAt
                  ? `Tested ${new Date(
                      srv.lastConnectionTestAt,
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : "Untested"}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: "capacity",
      header: "Account Quota",
      sortable: true,
      render: (srv) => {
        const accounts =
          srv.metrics?.[0]?.activeHostingAccounts ?? srv.accountsCount ?? 0;
        const max =
          srv.maxAccounts ?? srv.maxHostingAccounts ?? srv.accountsLimit ?? 100;
        const pct =
          max > 0 ? Math.min(100, Math.round((accounts / max) * 100)) : 0;

        return (
          <div className="space-y-1 w-32">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="font-semibold text-gray-900">
                {accounts}/{max}
              </span>
              <span className="text-gray-400">{pct}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  pct > 90
                    ? "bg-rose-500"
                    : pct > 75
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "allocation",
      header: "Allocation",
      className: "text-center",
      render: (srv) => (
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            disabled={!canToggleAllocation}
            onClick={() =>
              srv.allocationEnabled
                ? setConfirmToggleNode(srv)
                : executeToggleAllocation(srv)
            }
            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
              canToggleAllocation
                ? "cursor-pointer"
                : "opacity-50 cursor-not-allowed"
            } ${srv.allocationEnabled ? "bg-emerald-500" : "bg-gray-300"}`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                srv.allocationEnabled ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
          <span className="text-[10px] text-gray-500">
            {srv.allocationEnabled ? "Active" : "Paused"}
          </span>
        </div>
      ),
    },
    {
      key: "credentials",
      header: "Credentials",
      render: (srv) => (
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md text-white ${
            srv.hasCredentialsConfigured ? "bg-emerald-600" : "bg-amber-500"
          }`}
        >
          <ShieldCheck size={11} />
          {srv.hasCredentialsConfigured ? "Encrypted" : "Missing"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (srv) => (
        <div className="flex items-center justify-end gap-1.5">
          {canManageServers && (
            <>
              <AdminButton
                variant="secondary"
                size="sm"
                icon={<Wifi size={12} />}
                isLoading={testingServerId === srv.id}
                onClick={() => handleTestConnection(srv.id)}
              >
                Test
              </AdminButton>
              <AdminButton
                variant="ghost"
                size="sm"
                icon={<Pencil size={12} />}
                onClick={() => handleOpenEdit(srv)}
              >
                Edit
              </AdminButton>
            </>
          )}
          {canDeleteServers && (
            <AdminButton
              variant="ghost"
              size="sm"
              icon={<Trash2 size={12} />}
              className="text-gray-400 hover:text-rose-600 hover:bg-rose-50"
              title="Remove server"
              onClick={() => {
                setRemoveError("");
                setServerToRemove(srv);
              }}
            >
              Remove
            </AdminButton>
          )}
          <AdminButton
            variant="ghost"
            size="sm"
            onClick={() => openServerInspector(srv)}
          >
            Inspect
          </AdminButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <button
              onClick={() => router.push("/")}
              className="hover:text-gray-900 flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={13} /> Dashboard
            </button>
            <span>/</span>
            <span className="text-[#e8702a] font-semibold">Servers</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
            Hosting Servers
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Manage HestiaCP & WHM/cPanel nodes with optional Proxmox VE or
            Virtualizor telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <AdminButton
            variant="secondary"
            size="sm"
            icon={
              <RefreshCw
                size={13}
                className={isLoading ? "animate-spin" : ""}
              />
            }
            onClick={fetchServers}
            disabled={isLoading}
          >
            Refresh
          </AdminButton>
          {canManageServers && (
            <AdminButton
              variant="primary"
              size="sm"
              icon={<Plus size={14} />}
              onClick={handleOpenCreate}
            >
              Add Server
            </AdminButton>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Registered Nodes"
          value={kpis.total}
          badge={{
            text: `${kpis.online} Connected`,
            variant: kpis.online === kpis.total ? "positive" : "warning",
          }}
        />
        <AdminMetricCard
          label="Healthy Nodes"
          value={`${kpis.online}/${kpis.total}`}
          badge={{
            text: `${kpis.total > 0 ? Math.round((kpis.online / kpis.total) * 100) : 100}% Online`,
            variant: "positive",
          }}
        />
        <AdminMetricCard
          label="Attention Needed"
          value={kpis.attention}
          badge={{
            text: kpis.attention > 0 ? "Inspect" : "All Clear",
            variant: kpis.attention > 0 ? "negative" : "positive",
          }}
        />
        <AdminMetricCard
          label="Account Capacity"
          value={`${kpis.totalAllocated} / ${kpis.totalLimit}`}
          badge={{
            text: `${kpis.densityPct}% Used`,
            variant: kpis.densityPct > 80 ? "warning" : "neutral",
          }}
        />
      </div>

      {/* Server Table */}
      <AdminTable
        data={filteredServers}
        columns={columns}
        keyExtractor={(s) => s.id}
        isLoading={isLoading}
        searchPlaceholder="Search by name, hostname, IP, or location..."
        searchFilter={(s, q) =>
          s.name.toLowerCase().includes(q) ||
          s.hostname.toLowerCase().includes(q) ||
          (s.publicIp || "").includes(q) ||
          (s.location || "").toLowerCase().includes(q)
        }
        secondaryFilters={
          <div className="flex items-center gap-2">
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-[#e8702a]"
            >
              <option value="ALL">All Panels</option>
              <option value="HESTIACP">HestiaCP</option>
              <option value="WHM_CPANEL">WHM / cPanel</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-[#e8702a]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="DISABLED">Disabled</option>
              <option value="OFFLINE">Offline</option>
            </select>
          </div>
        }
      />

      {/* Minimalist 6-Field Add / Edit Server Modal */}
      <ServerFormDrawer
        key={`${formMode}-${editingServer?.id ?? "new"}-${formDrawerOpen ? "open" : "closed"}`}
        isOpen={formDrawerOpen}
        mode={formMode}
        initialServer={editingServer}
        serverGroups={serverGroups}
        onClose={() => setFormDrawerOpen(false)}
        onSaved={(saved) => {
          addToast(
            "success",
            formMode === "edit" ? "Server Updated" : "Server Registered",
            `${saved.name} (${saved.hostname}) saved successfully.`,
          );
          fetchServers();
        }}
      />

      {/* Server Inspector Drawer (Overview + Live Normalized Telemetry + Sync Logs) */}
      <AdminDrawer
        isOpen={!!selectedServer}
        onClose={() => setSelectedServer(null)}
        title={selectedServer?.name || "Server Details"}
        subtitle={
          selectedServer
            ? `${selectedServer.hostname}:${selectedServer.apiPort}`
            : undefined
        }
        width="xl"
      >
        {selectedServer && (
          <div className="space-y-5">
            <AdminTabs
              tabs={[
                { id: "overview", label: "Overview" },
                { id: "metrics", label: "Live Telemetry" },
                {
                  id: "logs",
                  label: "Sync Logs",
                  count: selectedServer.syncLogs?.length || 0,
                },
              ]}
              activeTab={activeDrawerTab}
              onChange={(tab) => {
                const next = tab as "overview" | "metrics" | "logs";
                setActiveDrawerTab(next);
                if (next === "metrics" && !liveMetrics && !isLoadingMetrics) {
                  loadLiveMetrics(selectedServer.id);
                }
              }}
            />

            {activeDrawerTab === "overview" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                  <div>
                    <span className="text-[10px] uppercase text-gray-400 font-semibold block">
                      Control Panel
                    </span>
                    <span className="font-semibold text-gray-900">
                      {selectedServer.providerType} (Port{" "}
                      {selectedServer.apiPort})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-gray-400 font-semibold block">
                      Telemetry Source
                    </span>
                    <span className="font-semibold text-gray-900">
                      {selectedServer.hypervisorType === "NONE"
                        ? "Control Panel Fallback"
                        : selectedServer.hypervisorType}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-gray-400 font-semibold block">
                      Location
                    </span>
                    <span className="text-gray-800">
                      {selectedServer.location || "Not set"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-gray-400 font-semibold block">
                      Default Package
                    </span>
                    <span className="font-mono text-gray-800">
                      {selectedServer.defaultPackage || "default"}
                    </span>
                  </div>
                </div>

                {canManageServers && (
                  <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                    <AdminButton
                      variant="secondary"
                      size="sm"
                      icon={<Wifi size={13} />}
                      isLoading={testingServerId === selectedServer.id}
                      onClick={() => handleTestConnection(selectedServer.id)}
                    >
                      Test Connection
                    </AdminButton>
                    <AdminButton
                      variant="outline"
                      size="sm"
                      icon={<Pencil size={13} />}
                      onClick={() => {
                        setSelectedServer(null);
                        handleOpenEdit(selectedServer);
                      }}
                    >
                      Edit Configuration
                    </AdminButton>
                  </div>
                )}
              </div>
            )}

            {activeDrawerTab === "metrics" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">
                    {liveMetrics
                      ? `Source: ${liveMetrics.source} • Status: ${liveMetrics.status}`
                      : "Live hypervisor or control panel metrics"}
                  </span>
                  <AdminButton
                    variant="secondary"
                    size="sm"
                    icon={
                      <RefreshCw
                        size={12}
                        className={isLoadingMetrics ? "animate-spin" : ""}
                      />
                    }
                    onClick={() => loadLiveMetrics(selectedServer.id, true)}
                    disabled={isLoadingMetrics}
                  >
                    Refresh Live
                  </AdminButton>
                </div>

                {metricsError && (
                  <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-700">
                    {metricsError}
                  </div>
                )}

                {liveMetrics && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg border border-gray-200">
                        <span className="text-[10px] uppercase text-gray-400 block">
                          CPU
                        </span>
                        <span className="text-sm font-semibold font-mono text-gray-900">
                          {liveMetrics.cpuPercent !== null
                            ? `${liveMetrics.cpuPercent}%`
                            : liveMetrics.loadAverage
                              ? `Load ${liveMetrics.loadAverage}`
                              : "N/A"}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg border border-gray-200">
                        <span className="text-[10px] uppercase text-gray-400 block">
                          RAM
                        </span>
                        <span className="text-sm font-semibold font-mono text-gray-900">
                          {liveMetrics.ramUsedMb !== null &&
                          liveMetrics.ramTotalMb !== null
                            ? `${(liveMetrics.ramUsedMb / 1024).toFixed(2)} / ${(liveMetrics.ramTotalMb / 1024).toFixed(2)} GB`
                            : "N/A"}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg border border-gray-200">
                        <span className="text-[10px] uppercase text-gray-400 block">
                          Disk
                        </span>
                        <span className="text-sm font-semibold font-mono text-gray-900">
                          {liveMetrics.diskUsedGb !== null &&
                          liveMetrics.diskTotalGb !== null
                            ? `${liveMetrics.diskUsedGb} / ${liveMetrics.diskTotalGb} GB`
                            : "N/A"}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg border border-gray-200">
                        <span className="text-[10px] uppercase text-gray-400 block">
                          Uptime
                        </span>
                        <span className="text-sm font-semibold font-mono text-gray-900">
                          {liveMetrics.uptimeSeconds !== null
                            ? `${Math.floor(liveMetrics.uptimeSeconds / 3600)}h`
                            : "N/A"}
                        </span>
                      </div>
                    </div>

                    {liveMetrics.services &&
                      liveMetrics.services.length > 0 && (
                        <div className="pt-2">
                          <h5 className="text-[11px] font-semibold uppercase text-gray-400 mb-2">
                            HestiaCP Services
                          </h5>
                          <div className="flex flex-wrap gap-1.5">
                            {liveMetrics.services.map((svc) => (
                              <AdminBadge
                                key={svc.name}
                                variant={
                                  svc.state === "running"
                                    ? "positive"
                                    : "negative"
                                }
                                size="sm"
                              >
                                {svc.name}: {svc.state}
                              </AdminBadge>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}

            {activeDrawerTab === "logs" && (
              <div className="space-y-2">
                {!selectedServer.syncLogs?.length ? (
                  <div className="p-8 text-center text-gray-400">
                    No sync logs recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                    {selectedServer.syncLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 bg-white text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-gray-900">
                            {log.operation}
                          </span>
                          <AdminBadge
                            variant={
                              log.status === "SUCCESS" ? "positive" : "negative"
                            }
                            size="sm"
                          >
                            {log.status}
                          </AdminBadge>
                        </div>
                        {log.message && (
                          <p className="text-[11px] text-gray-600">
                            {log.message}
                          </p>
                        )}
                        <div className="text-[10px] text-gray-400">
                          {new Date(log.startedAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </AdminDrawer>

      {/* Pause Allocation Confirmation */}
      <AdminConfirmDialog
        isOpen={!!confirmToggleNode}
        onClose={() => setConfirmToggleNode(null)}
        onConfirm={() =>
          confirmToggleNode && executeToggleAllocation(confirmToggleNode)
        }
        title="Pause Server Allocation?"
        description={`New customer accounts will not be provisioned onto ${confirmToggleNode?.name} while paused. Existing accounts remain unaffected.`}
        confirmLabel="Pause Allocation"
      />

      {/* Strict Remove Server Confirmation Popup */}
      <AdminConfirmDialog
        key={serverToRemove?.id ?? "remove-closed"}
        isOpen={!!serverToRemove}
        onClose={() => {
          if (!isRemovingServer) {
            setServerToRemove(null);
            setRemoveError("");
          }
        }}
        onConfirm={executeRemoveServer}
        title="Remove Hosting Server"
        description={`Are you sure you want to remove "${serverToRemove?.name}" (${serverToRemove?.hostname}) from Server Salad? Removal is automatically blocked if active customer accounts exist on this node.`}
        requireConfirmText={serverToRemove?.name}
        confirmLabel="Remove Server"
        cancelLabel="Cancel"
        isDestructive={true}
        isLoading={isRemovingServer}
        errorMessage={removeError}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed top-5 right-5 z-[200] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto border rounded-xl p-3 shadow-lg flex items-start gap-2.5 bg-white ${
                t.type === "success"
                  ? "border-emerald-200"
                  : t.type === "error"
                    ? "border-rose-200"
                    : "border-gray-200"
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {t.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-semibold text-gray-900">
                  {t.title}
                </h4>
                {t.description && (
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                onClick={() =>
                  setToasts((prev) => prev.filter((x) => x.id !== t.id))
                }
                className="text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};