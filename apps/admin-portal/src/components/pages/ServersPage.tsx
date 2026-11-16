// apps/admin-portal/src/components/pages/ServersPage.tsx
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { AdminTable, Column } from '@/components/ui/AdminTable';
import { AdminBadge } from '@/components/ui/AdminBadge';
import { AdminButton } from '@/components/ui/AdminButton';
import { AdminModal } from '@/components/ui/AdminModal';
import { AdminDrawer } from '@/components/ui/AdminDrawer';
import { AdminConfirmDialog } from '@/components/ui/AdminConfirmDialog';
import { AdminTabs } from '@/components/ui/AdminTabs';
import { AdminMetricCard } from '@/components/ui/AdminMetricCard';
import {
  Server,
  Plus,
  RefreshCw,
  Wifi,
  Activity,
  Cpu,
  Layers,
  HardDrive,
  ShieldCheck,
  ExternalLink,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ArrowLeft,
  X,
  Play,
  Pause,
} from 'lucide-react';

export type ProviderType = 'HESTIA' | 'WHM' | 'CPANEL' | 'PROXMOX' | 'OTHER';
export type ServerType = 'SHARED_HOSTING' | 'VPS' | 'DEDICATED' | 'CLOUD';
export type ServerStatus = 'ACTIVE' | 'MAINTENANCE' | 'DISABLED' | 'OFFLINE';
export type ConnectionStatus = 'CONNECTED' | 'FAILED' | 'UNKNOWN';
export type HealthStatus = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN';

export interface HostingServerMetric {
  id: string;
  cpuUsagePercent: number | null;
  memoryUsagePercent: number | null;
  diskUsagePercent: number | null;
  usedMemoryGB: number | null;
  usedDiskGB: number | null;
  uptimeSeconds: number | string | null;
  activeHostingAccounts: number | null;
  activeWebDomains: number | null;
  recordedAt: string;
}

export interface HostingServerSyncLog {
  id: string;
  operation: string;
  status: 'SUCCESS' | 'FAILED' | string;
  message: string | null;
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
}

export interface HostingServerItem {
  id: string;
  name: string;
  hostname: string;
  ipAddress: string;
  description: string | null;
  location: string | null;
  operatingSystem: string | null;
  providerType: ProviderType;
  serverType: ServerType;
  panelUrl: string | null;
  apiEndpoint: string | null;
  panelVersion: string | null;
  cpuCores: number | null;
  totalMemoryGB: number | null;
  totalDiskGB: number | null;
  bandwidthLimitGB: number | null;
  maxHostingAccounts: number | null;
  status: ServerStatus;
  connectionStatus: ConnectionStatus;
  healthStatus: HealthStatus;
  allocationEnabled: boolean;
  lastConnectionTestAt: string | null;
  lastHealthCheckAt: string | null;
  decommissionedAt: string | null;
  accountsCount: number;
  accountsLimit: number;
  cpuUsagePct: number;
  ramUsageGb: number;
  storageUsageGb: number;
  hasCredentialsConfigured: boolean;
  metrics?: HostingServerMetric[];
  syncLogs?: HostingServerSyncLog[];
  createdAt: string;
  updatedAt: string;
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export const ServersPage: React.FC = () => {
  const router = useRouter();

  const [servers, setServers] = useState<HostingServerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Modals & Drawers
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedServer, setSelectedServer] = useState<HostingServerItem | null>(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState<'overview' | 'metrics' | 'logs'>('overview');
  const [testingServerId, setTestingServerId] = useState<string | null>(null);
  const [confirmToggleNode, setConfirmToggleNode] = useState<HostingServerItem | null>(null);
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);

  // Filters
  const [providerFilter, setProviderFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Add Server Form State with HestiaCP defaults
  const [formName, setFormName] = useState('');
  const [formHostname, setFormHostname] = useState('');
  const [formIp, setFormIp] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formLocation, setFormLocation] = useState('Frankfurt, Germany');
  const [formOs, setFormOs] = useState('Debian 12 Bookworm');
  const [formProvider, setFormProvider] = useState<ProviderType>('HESTIA');
  const [formType, setFormType] = useState<ServerType>('SHARED_HOSTING');
  const [formPanelUrl, setFormPanelUrl] = useState('');
  const [formApiEndpoint, setFormApiEndpoint] = useState('');
  const [formCpuCores, setFormCpuCores] = useState(16);
  const [formTotalMemoryGB, setFormTotalMemoryGB] = useState(64);
  const [formTotalDiskGB, setFormTotalDiskGB] = useState(1000);
  const [formBandwidthLimitGB, setFormBandwidthLimitGB] = useState(10000);
  const [formMaxAccounts, setFormMaxAccounts] = useState(250);
  const [formApiAccessKey, setFormApiAccessKey] = useState('');
  const [formApiSecret, setFormApiSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  const addToast = (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, type, title, description }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Load servers from real backend API
  const fetchServers = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');
      const data = await apiFetch<HostingServerItem[]>('/admin/hosting-servers');
      setServers(data || []);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch registered servers');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServers();
  }, [fetchServers]);

  // Synchronize HestiaCP / WHM default ports and URLs as hostname changes
  const handleHostnameChange = (newHostname: string) => {
    setFormHostname(newHostname);
    if (!formName) {
      setFormName(newHostname.split('.')[0]?.toUpperCase() + ' Node' || newHostname);
    }
    if (formProvider === 'HESTIA') {
      setFormPanelUrl(`https://${newHostname}:8083`);
      setFormApiEndpoint(`https://${newHostname}:8083/api/`);
    } else if (formProvider === 'WHM') {
      setFormPanelUrl(`https://${newHostname}:2087`);
      setFormApiEndpoint(`https://${newHostname}:2087/json-api/`);
    } else if (formProvider === 'PROXMOX') {
      setFormPanelUrl(`https://${newHostname}:8006`);
      setFormApiEndpoint(`https://${newHostname}:8006/api2/json`);
    }
  };

  const handleProviderChange = (newProvider: ProviderType) => {
    setFormProvider(newProvider);
    if (newProvider === 'HESTIA') {
      setFormType('SHARED_HOSTING');
      setFormOs('Debian 12 Bookworm');
      if (formHostname) {
        setFormPanelUrl(`https://${formHostname}:8083`);
        setFormApiEndpoint(`https://${formHostname}:8083/api/`);
      }
    } else if (newProvider === 'WHM') {
      setFormType('SHARED_HOSTING');
      setFormOs('AlmaLinux 9');
      if (formHostname) {
        setFormPanelUrl(`https://${formHostname}:2087`);
        setFormApiEndpoint(`https://${formHostname}:2087/json-api/`);
      }
    } else if (newProvider === 'PROXMOX') {
      setFormType('VPS');
      setFormOs('Proxmox VE 8');
      if (formHostname) {
        setFormPanelUrl(`https://${formHostname}:8006`);
        setFormApiEndpoint(`https://${formHostname}:8006/api2/json`);
      }
    }
  };

  // Live Test Connection Handshake
  const handleTestConnection = async (serverId: string) => {
    setTestingServerId(serverId);
    try {
      const res = await apiFetch<{ success: boolean; message: string; testedAt: string }>(
        `/admin/hosting-servers/${serverId}/test-connection`,
        { method: 'POST' }
      );

      if (res.success) {
        addToast('success', 'Handshake Verified', res.message);
      } else {
        addToast('error', 'Connection Failed', res.message);
      }
      // Refresh list to update status dot
      await fetchServers();
    } catch (err: any) {
      addToast('error', 'Handshake Error', err.message || 'Server did not respond to handshake');
    } finally {
      setTestingServerId(null);
    }
  };

  // Toggle Server Account Allocation
  const executeToggleAllocation = async (server: HostingServerItem) => {
    try {
      const newState = !server.allocationEnabled;
      const res = await apiFetch<{ success: boolean; message: string }>(
        `/admin/hosting-servers/${server.id}/allocation`,
        {
          method: 'PATCH',
          body: JSON.stringify({ allocationEnabled: newState }),
        }
      );

      addToast('info', 'Allocation Updated', res.message);
      setConfirmToggleNode(null);
      await fetchServers();
    } catch (err: any) {
      addToast('error', 'Allocation Error', err.message);
    }
  };

  // Handle Add Server submit
  const handleCreateServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formHostname || !formIp) {
      addToast('warning', 'Missing Fields', 'Hostname and IP address are required.');
      return;
    }

    try {
      setIsSubmittingAdd(true);
      const payload = {
        name: formName || formHostname,
        hostname: formHostname.trim(),
        ipAddress: formIp.trim(),
        description: formDescription || undefined,
        location: formLocation || undefined,
        operatingSystem: formOs || undefined,
        providerType: formProvider,
        serverType: formType,
        panelUrl: formPanelUrl || undefined,
        apiEndpoint: formApiEndpoint || undefined,
        cpuCores: Number(formCpuCores) || 8,
        totalMemoryGB: Number(formTotalMemoryGB) || 32,
        totalDiskGB: Number(formTotalDiskGB) || 1000,
        bandwidthLimitGB: Number(formBandwidthLimitGB) || 10000,
        maxHostingAccounts: Number(formMaxAccounts) || 250,
        apiAccessKey: formApiAccessKey.trim() || undefined,
        apiSecret: formApiSecret.trim() || undefined,
      };

      await apiFetch<HostingServerItem>('/admin/hosting-servers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      addToast('success', 'Server Registered', `${payload.name} has been successfully added to cluster.`);
      setIsAddModalOpen(false);

      // Reset form
      setFormName('');
      setFormHostname('');
      setFormIp('');
      setFormApiAccessKey('');
      setFormApiSecret('');

      await fetchServers();
    } catch (err: any) {
      addToast('error', 'Registration Failed', err.message || 'Unable to register server');
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  // Load single server with sync logs and metrics when drawer opens
  const openServerDrawer = async (srv: HostingServerItem) => {
    setSelectedServer(srv);
    try {
      const full = await apiFetch<HostingServerItem>(`/admin/hosting-servers/${srv.id}`);
      setSelectedServer(full);
    } catch (err) {
      // Keep srv if fetch fails
    }
  };

  // Aggregated Cluster Metrics for KPI cards
  const kpis = useMemo(() => {
    const total = servers.length;
    const online = servers.filter(s => s.status === 'ACTIVE' && s.connectionStatus === 'CONNECTED').length;
    const attention = servers.filter(s => s.status === 'MAINTENANCE' || s.connectionStatus === 'FAILED' || s.healthStatus === 'CRITICAL').length;
    const totalAllocated = servers.reduce((acc, s) => acc + (s.metrics?.[0]?.activeHostingAccounts ?? s.accountsCount ?? 0), 0);
    const totalLimit = servers.reduce((acc, s) => acc + (s.maxHostingAccounts ?? s.accountsLimit ?? 250), 0);
    const densityPct = totalLimit > 0 ? Math.round((totalAllocated / totalLimit) * 100) : 0;

    return { total, online, attention, totalAllocated, totalLimit, densityPct };
  }, [servers]);

  // Filtered dataset
  const filteredServers = useMemo(() => {
    return servers.filter(srv => {
      if (providerFilter !== 'ALL' && srv.providerType !== providerFilter) return false;
      if (statusFilter !== 'ALL' && srv.status !== statusFilter) return false;
      return true;
    });
  }, [servers, providerFilter, statusFilter]);

  // Table Columns
  const columns: Column<HostingServerItem>[] = [
    {
      key: 'name',
      header: 'Server Node',
      sortable: true,
      render: srv => {
        let providerBadgeVariant: 'primary' | 'positive' | 'warning' | 'neutral' = 'neutral';
        if (srv.providerType === 'HESTIA') providerBadgeVariant = 'primary';
        else if (srv.providerType === 'WHM') providerBadgeVariant = 'warning';
        else if (srv.providerType === 'PROXMOX') providerBadgeVariant = 'positive';

        return (
          <div className="space-y-1">
            <div className="font-semibold text-gray-900 flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm">{srv.name}</span>
              <AdminBadge variant={providerBadgeVariant} size="sm">
                {srv.providerType}
              </AdminBadge>
              <span className="text-[10px] text-gray-500 bg-gray-100 px-1 rounded font-mono">
                {srv.serverType}
              </span>
            </div>
            <div className="text-[11px] text-gray-400 font-mono flex items-center gap-2 flex-wrap">
              <span>{srv.hostname}</span>
              <span>&bull;</span>
              <span>{srv.ipAddress}</span>
              {srv.panelUrl && (
                <a
                  href={srv.panelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#e8702a] hover:underline inline-flex items-center gap-0.5 ml-1"
                  title="Open Control Panel"
                  onClick={e => e.stopPropagation()}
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
      key: 'status',
      header: 'Operational Status',
      sortable: true,
      render: srv => {
        let statusVariant: 'positive' | 'warning' | 'negative' | 'neutral' = 'neutral';
        if (srv.status === 'ACTIVE') statusVariant = 'positive';
        else if (srv.status === 'MAINTENANCE') statusVariant = 'warning';
        else if (srv.status === 'OFFLINE') statusVariant = 'negative';

        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <AdminBadge variant={statusVariant} size="sm">
                {srv.status}
              </AdminBadge>

              {/* Connection Status Indicator */}
              <div
                className="flex items-center gap-1 text-[11px]"
                title={`Provider Connection: ${srv.connectionStatus}`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    srv.connectionStatus === 'CONNECTED'
                      ? 'bg-emerald-500 ring-2 ring-emerald-100'
                      : srv.connectionStatus === 'FAILED'
                      ? 'bg-rose-500 ring-2 ring-rose-100'
                      : 'bg-gray-300'
                  }`}
                />
                <span className="text-gray-500 text-[10px] uppercase font-mono">
                  {srv.connectionStatus}
                </span>
              </div>
            </div>

            <div className="text-[10px] text-gray-400 flex items-center gap-1">
              <Clock size={10} />
              <span>
                {srv.lastConnectionTestAt
                  ? `Tested: ${new Date(srv.lastConnectionTestAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Untested'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'hardware',
      header: 'CPU / RAM Telemetry',
      render: srv => {
        const latestMetric = srv.metrics?.[0];
        const cpuPct = Math.round(latestMetric?.cpuUsagePercent ?? srv.cpuUsagePct ?? 0);
        const ramUsed = latestMetric?.usedMemoryGB ?? srv.ramUsageGb ?? 0;
        const ramTotal = srv.totalMemoryGB ?? 64;
        const ramPct = Math.min(100, Math.round((ramUsed / ramTotal) * 100));

        return (
          <div className="space-y-1.5 w-36">
            <div className="flex items-center justify-between text-[11px] text-gray-500 font-mono">
              <span>CPU: {cpuPct}%</span>
              <span>RAM: {ramUsed}G/{ramTotal}G</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden flex">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  cpuPct > 80 ? 'bg-rose-500' : cpuPct > 50 ? 'bg-amber-500' : 'bg-[#e8702a]'
                }`}
                style={{ width: `${Math.min(100, cpuPct)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'capacity',
      header: 'Account Quota',
      sortable: true,
      render: srv => {
        const accounts = srv.metrics?.[0]?.activeHostingAccounts ?? srv.accountsCount ?? 0;
        const maxAccounts = srv.maxHostingAccounts ?? srv.accountsLimit ?? 250;
        const pct = Math.min(100, Math.round((accounts / maxAccounts) * 100));
        const freeSlots = Math.max(0, maxAccounts - accounts);

        return (
          <div className="space-y-1 w-36">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="font-semibold text-gray-900">{accounts}/{maxAccounts}</span>
              <span className="text-gray-400">({pct}%)</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  pct > 90 ? 'bg-rose-500' : pct > 75 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="text-[10px] text-gray-400">
              {freeSlots} free slots
            </div>
          </div>
        );
      },
    },
    {
      key: 'allocation',
      header: 'Allocation',
      className: 'text-center',
      render: srv => (
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (srv.allocationEnabled) {
                setConfirmToggleNode(srv);
              } else {
                executeToggleAllocation(srv);
              }
            }}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              srv.allocationEnabled ? 'bg-emerald-500' : 'bg-gray-300'
            }`}
            title={srv.allocationEnabled ? 'Allocations Active (Click to Pause)' : 'Paused (Click to Enable)'}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                srv.allocationEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <span
            className={`text-[10px] font-medium ${
              srv.allocationEnabled ? 'text-emerald-700' : 'text-gray-400'
            }`}
          >
            {srv.allocationEnabled ? 'Accepting' : 'Paused'}
          </span>
        </div>
      ),
    },
    {
      key: 'credentials',
      header: 'Security',
      render: srv => (
        <div>
          {srv.hasCredentialsConfigured ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              <ShieldCheck size={12} /> Encrypted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              <AlertCircle size={12} /> No Keys
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: srv => (
        <div className="flex items-center justify-end gap-1.5">
          <AdminButton
            variant="secondary"
            size="sm"
            icon={<Wifi size={12} />}
            isLoading={testingServerId === srv.id}
            onClick={() => handleTestConnection(srv.id)}
            title="Perform live provider API handshake"
          >
            Test
          </AdminButton>
          <AdminButton
            variant="ghost"
            size="sm"
            onClick={() => openServerDrawer(srv)}
          >
            Inspect
          </AdminButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <button
              onClick={() => router.push('/')}
              className="hover:text-gray-900 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <ArrowLeft size={13} /> Dashboard
            </button>
            <span>/</span>
            <span className="text-gray-900 font-medium">Infrastructure</span>
            <span>/</span>
            <span className="text-[#e8702a] font-semibold">Servers</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 font-sans">
            Server Infrastructure & Nodes
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Register and monitor HestiaCP nodes, WHM/cPanel instances, KVM hypervisors, and automated provisioning capacity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <AdminButton
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />}
            onClick={fetchServers}
            disabled={isLoading}
          >
            Refresh
          </AdminButton>
          <AdminButton
            variant="primary"
            size="sm"
            icon={<Plus size={14} />}
            onClick={() => setIsAddModalOpen(true)}
          >
            Add Server
          </AdminButton>
        </div>
      </div>

      {/* 2. Infrastructure KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminMetricCard
          label="Registered Nodes"
          value={kpis.total}
          badge={{
            text: `${kpis.online} Online`,
            variant: kpis.online === kpis.total ? 'positive' : 'warning',
          }}
        />
        <AdminMetricCard
          label="Online & Connected"
          value={`${kpis.online}/${kpis.total}`}
          badge={{
            text: `${kpis.total > 0 ? Math.round((kpis.online / kpis.total) * 100) : 100}% Health`,
            variant: 'positive',
          }}
        />
        <AdminMetricCard
          label="Attention Required"
          value={kpis.attention}
          badge={{
            text: kpis.attention > 0 ? 'Action Needed' : 'All Clear',
            variant: kpis.attention > 0 ? 'negative' : 'positive',
          }}
        />
        <AdminMetricCard
          label="Cluster Account Density"
          value={`${kpis.totalAllocated} / ${kpis.totalLimit}`}
          badge={{
            text: `${kpis.densityPct}% Capacity`,
            variant: kpis.densityPct > 80 ? 'warning' : 'neutral',
          }}
        />
      </div>

      {/* 3. Server Table with Provider & Status Filter Controls */}
      <AdminTable
        data={filteredServers}
        columns={columns}
        keyExtractor={s => s.id}
        isLoading={isLoading}
        searchPlaceholder="Filter by node name, hostname, IP, location..."
        searchFilter={(s, q) =>
          s.name.toLowerCase().includes(q) ||
          s.hostname.toLowerCase().includes(q) ||
          s.ipAddress.includes(q) ||
          (s.location || '').toLowerCase().includes(q)
        }
        secondaryFilters={
          <div className="flex items-center gap-2">
            <select
              value={providerFilter}
              onChange={e => setProviderFilter(e.target.value)}
              className="bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-[#e8702a]"
            >
              <option value="ALL">All Providers</option>
              <option value="HESTIA">HestiaCP</option>
              <option value="WHM">cPanel / WHM</option>
              <option value="PROXMOX">Proxmox KVM</option>
              <option value="OTHER">Other</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-[#e8702a]"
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

      {/* 4. Add Server Modal (Specifically Crafted for HestiaCP & Multi-provider) */}
      <AdminModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Register Hosting Infrastructure Node"
        subtitle="Connect a HestiaCP or WHM node for automated provisioning and billing orchestration."
        maxWidth="lg"
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton
              variant="primary"
              onClick={handleCreateServer}
              isLoading={isSubmittingAdd}
            >
              Register Server
            </AdminButton>
          </>
        }
      >
        <form onSubmit={handleCreateServer} className="space-y-4">
          {/* Provider Preset Banner */}
          {formProvider === 'HESTIA' && (
            <div className="p-3 bg-orange-50/80 border border-orange-200 rounded-xl text-xs text-orange-900 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-[#e8702a]">
                <ShieldCheck size={14} /> HestiaCP Shared Hosting Integration
              </div>
              <p className="text-[11px] text-orange-800 leading-relaxed">
                HestiaCP operates its administrative API over HTTPS on port <strong>8083</strong>. Generate an API Access Key and Secret Key inside HestiaCP at <em>Users &gt; Admin &gt; Access Keys</em> with web and mail provisioning privileges.
              </p>
            </div>
          )}

          {/* Identification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Hosting Provider *
              </label>
              <select
                value={formProvider}
                onChange={e => handleProviderChange(e.target.value as ProviderType)}
                className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 focus:outline-none focus:border-[#e8702a]"
              >
                <option value="HESTIA">HestiaCP (Shared Hosting)</option>
                <option value="WHM">cPanel & WHM</option>
                <option value="PROXMOX">Proxmox VE (KVM Hypervisor)</option>
                <option value="OTHER">Custom Dedicated / VPS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Infrastructure Type *
              </label>
              <select
                value={formType}
                onChange={e => setFormType(e.target.value as ServerType)}
                className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 focus:outline-none focus:border-[#e8702a]"
              >
                <option value="SHARED_HOSTING">Shared Web Hosting</option>
                <option value="VPS">VPS / Cloud Instance</option>
                <option value="DEDICATED">Bare-Metal Dedicated</option>
                <option value="CLOUD">Managed Cloud Node</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Server Display Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Frankfurt Hestia-01"
                value={formName}
                onChange={e => setFormName(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 focus:outline-none focus:border-[#e8702a]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Fully Qualified Hostname (FQDN) *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. node1.serversalad.com"
                value={formHostname}
                onChange={e => handleHostnameChange(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 focus:outline-none focus:border-[#e8702a]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Public IP Address *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 198.51.100.42"
                value={formIp}
                onChange={e => setFormIp(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 focus:outline-none focus:border-[#e8702a]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Datacenter Location
              </label>
              <input
                type="text"
                placeholder="e.g. Frankfurt, DE (Hetzner FSN1)"
                value={formLocation}
                onChange={e => setFormLocation(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 focus:outline-none focus:border-[#e8702a]"
              />
            </div>
          </div>

          {/* Provider Panel & Endpoints */}
          <div className="pt-3 border-t border-gray-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              API Connection & Control Panel Endpoints
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                  Control Panel URL
                </label>
                <input
                  type="url"
                  placeholder="https://node1.serversalad.com:8083"
                  value={formPanelUrl}
                  onChange={e => setFormPanelUrl(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                  API Endpoint URL
                </label>
                <input
                  type="url"
                  placeholder="https://node1.serversalad.com:8083/api/"
                  value={formApiEndpoint}
                  onChange={e => setFormApiEndpoint(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Encrypted Credentials Section */}
          <div className="pt-3 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Encrypted Provider Credentials
              </h4>
              <span className="text-[10px] text-emerald-700 font-medium flex items-center gap-1">
                <ShieldCheck size={12} /> AES-256-GCM Encrypted at Rest
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                  API Access Key (or Username)
                </label>
                <input
                  type="text"
                  placeholder="e.g. admin or Hestia access key"
                  value={formApiAccessKey}
                  onChange={e => setFormApiAccessKey(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1 flex items-center justify-between">
                  <span>API Secret Key (or Password)</span>
                  <button
                    type="button"
                    onClick={() => setShowSecret(!showSecret)}
                    className="text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    {showSecret ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                </label>
                <input
                  type={showSecret ? 'text' : 'password'}
                  placeholder="••••••••••••••••"
                  value={formApiSecret}
                  onChange={e => setFormApiSecret(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs text-gray-800 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Hardware Capacity & Limits */}
          <div className="pt-3 border-t border-gray-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Configured Hardware Capacity & Account Quota
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-gray-600 mb-1">CPU Cores</label>
                <input
                  type="number"
                  min="1"
                  value={formCpuCores}
                  onChange={e => setFormCpuCores(Number(e.target.value))}
                  className="w-full bg-white border border-gray-200 rounded-lg p-1.5 text-xs text-gray-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-600 mb-1">RAM (GB)</label>
                <input
                  type="number"
                  min="1"
                  value={formTotalMemoryGB}
                  onChange={e => setFormTotalMemoryGB(Number(e.target.value))}
                  className="w-full bg-white border border-gray-200 rounded-lg p-1.5 text-xs text-gray-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-600 mb-1">Storage (GB NVMe)</label>
                <input
                  type="number"
                  min="1"
                  value={formTotalDiskGB}
                  onChange={e => setFormTotalDiskGB(Number(e.target.value))}
                  className="w-full bg-white border border-gray-200 rounded-lg p-1.5 text-xs text-gray-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-600 mb-1">Max Accounts Quota</label>
                <input
                  type="number"
                  min="1"
                  value={formMaxAccounts}
                  onChange={e => setFormMaxAccounts(Number(e.target.value))}
                  className="w-full bg-white border border-gray-200 rounded-lg p-1.5 text-xs text-gray-800 font-semibold"
                />
              </div>
            </div>
          </div>
        </form>
      </AdminModal>

      {/* 5. Server Details Slide-Over Drawer */}
      <AdminDrawer
        isOpen={!!selectedServer}
        onClose={() => setSelectedServer(null)}
        title={selectedServer?.name || 'Server Node Inspector'}
        subtitle={`${selectedServer?.hostname} • ${selectedServer?.ipAddress}`}
        width="xl"
      >
        {selectedServer && (
          <div className="space-y-5">
            <AdminTabs
              tabs={[
                { id: 'overview', label: 'Overview' },
                { id: 'metrics', label: 'Hardware & Telemetry' },
                { id: 'logs', label: 'Sync & Audit Logs', count: selectedServer.syncLogs?.length || 0 },
              ]}
              activeTab={activeDrawerTab}
              onChange={(tab: any) => setActiveDrawerTab(tab)}
            />

            {/* Drawer Tab 1: Overview */}
            {activeDrawerTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Status</span>
                    <span className="font-semibold text-gray-900">{selectedServer.status}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Provider / Type</span>
                    <span className="font-semibold text-gray-900">{selectedServer.providerType} ({selectedServer.serverType})</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Datacenter / Location</span>
                    <span className="text-gray-800">{selectedServer.location || 'Unspecified'}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Operating System</span>
                    <span className="text-gray-800">{selectedServer.operatingSystem || 'Linux'}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Allocation State</span>
                    <span className={selectedServer.allocationEnabled ? 'text-emerald-700 font-medium' : 'text-gray-500 font-medium'}>
                      {selectedServer.allocationEnabled ? 'Active (Accepting New Accounts)' : 'Paused (Locked)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Credentials</span>
                    <span className={selectedServer.hasCredentialsConfigured ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                      {selectedServer.hasCredentialsConfigured ? 'Encrypted API Keys Stored' : 'Not Configured'}
                    </span>
                  </div>
                </div>

                {/* API & Panel Endpoints */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-800 text-xs">Provider Endpoints</h4>
                  <div className="bg-white border border-gray-200 rounded-lg p-3 space-y-1.5 font-mono text-[11px] text-gray-600">
                    <div>Panel URL: {selectedServer.panelUrl || 'Not set'}</div>
                    <div>API Endpoint: {selectedServer.apiEndpoint || 'Not set'}</div>
                  </div>
                </div>

                {/* Drawer Actions */}
                <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
                  <AdminButton
                    variant="secondary"
                    size="sm"
                    icon={<Wifi size={13} />}
                    isLoading={testingServerId === selectedServer.id}
                    onClick={() => handleTestConnection(selectedServer.id)}
                  >
                    Test Connection Handshake
                  </AdminButton>
                </div>
              </div>
            )}

            {/* Drawer Tab 2: Hardware & Telemetry */}
            {activeDrawerTab === 'metrics' && (
              <div className="space-y-4">
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-gray-700">CPU Usage ({selectedServer.cpuCores ?? 8} Cores)</span>
                      <span className="font-mono text-gray-900">{selectedServer.metrics?.[0]?.cpuUsagePercent ?? selectedServer.cpuUsagePct}%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-full bg-[#e8702a] rounded-full"
                        style={{ width: `${Math.min(100, selectedServer.metrics?.[0]?.cpuUsagePercent ?? selectedServer.cpuUsagePct ?? 0)}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-gray-700">RAM Usage</span>
                      <span className="font-mono text-gray-900">
                        {selectedServer.metrics?.[0]?.usedMemoryGB ?? selectedServer.ramUsageGb ?? 0} GB / {selectedServer.totalMemoryGB ?? 64} GB
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{
                          width: `${Math.min(100, (((selectedServer.metrics?.[0]?.usedMemoryGB ?? selectedServer.ramUsageGb ?? 0) / (selectedServer.totalMemoryGB ?? 64)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-gray-700">NVMe Storage Usage</span>
                      <span className="font-mono text-gray-900">
                        {selectedServer.metrics?.[0]?.usedDiskGB ?? selectedServer.storageUsageGb ?? 0} GB / {selectedServer.totalDiskGB ?? 1000} GB
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{
                          width: `${Math.min(100, (((selectedServer.metrics?.[0]?.usedDiskGB ?? selectedServer.storageUsageGb ?? 0) / (selectedServer.totalDiskGB ?? 1000)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Drawer Tab 3: Sync & Audit Logs */}
            {activeDrawerTab === 'logs' && (
              <div className="space-y-2">
                {(!selectedServer.syncLogs || selectedServer.syncLogs.length === 0) ? (
                  <div className="p-8 text-center text-gray-400">
                    No sync or health-check operations recorded for this server yet. Run a connection test to generate an entry.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                    {selectedServer.syncLogs.map(log => (
                      <div key={log.id} className="p-3 bg-white text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-gray-900">{log.operation}</span>
                          <AdminBadge variant={log.status === 'SUCCESS' ? 'positive' : 'negative'} size="sm">
                            {log.status}
                          </AdminBadge>
                        </div>
                        {log.message && (
                          <p className="text-[11px] text-gray-600 font-mono">{log.message}</p>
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

      {/* 6. Pause Allocation Confirmation Dialog */}
      <AdminConfirmDialog
        isOpen={!!confirmToggleNode}
        onClose={() => setConfirmToggleNode(null)}
        onConfirm={() => confirmToggleNode && executeToggleAllocation(confirmToggleNode)}
        title="Pause Node Allocation?"
        description={`Pausing allocation on ${confirmToggleNode?.name} will prevent any new customer hosting accounts or orders from being provisioned to this server. Existing accounts will continue running normally.`}
        confirmLabel="Pause Allocations"
        isDestructive={false}
      />

      {/* 7. Real-Time Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-5 right-5 z-[200] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`pointer-events-auto border rounded-xl p-3 shadow-lg flex items-start gap-2.5 bg-white ${
                t.type === 'success'
                  ? 'border-emerald-200'
                  : t.type === 'error'
                  ? 'border-rose-200'
                  : t.type === 'warning'
                  ? 'border-amber-200'
                  : 'border-blue-200'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600" />}
                {t.type === 'warning' && <AlertCircle className="w-4 h-4 text-amber-600" />}
                {t.type === 'info' && <Wifi className="w-4 h-4 text-blue-600" />}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-semibold text-gray-900">{t.title}</h4>
                {t.description && <p className="text-[11px] text-gray-500 mt-0.5">{t.description}</p>}
              </div>
              <button
                onClick={() => removeToast(t.id)}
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