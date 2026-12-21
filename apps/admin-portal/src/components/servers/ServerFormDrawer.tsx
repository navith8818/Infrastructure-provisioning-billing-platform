// apps/admin-portal/src/components/servers/ServerFormDrawer.tsx
"use client";

import React, { useState } from "react";
import { AdminModal } from "@/components/ui/AdminModal";
import { AdminButton } from "@/components/ui/AdminButton";
import { apiFetch } from "@/lib/api";
import type {
  HostingServerItem,
  HypervisorType,
  ProxmoxGuestType,
  VirtualizorApiMode,
  ServerGroupOption,
  PanelConnectionTestResponse,
  HypervisorTestResponse,
} from "@/types/servers";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Wifi,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface ServerFormDrawerProps {
  isOpen: boolean;
  mode: "create" | "edit";
  initialServer?: HostingServerItem | null;
  serverGroups: ServerGroupOption[];
  onClose: () => void;
  onSaved: (server: HostingServerItem) => void;
}

const DEFAULT_VERIFY_SSL = process.env.NODE_ENV === "production";

const inputClass =
  "w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#e8702a] focus:border-[#e8702a] transition-colors";
const labelClass = "block text-xs font-medium text-gray-700 mb-1";

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export const ServerFormDrawer: React.FC<ServerFormDrawerProps> = ({
  isOpen,
  mode,
  initialServer,
  serverGroups,
  onClose,
  onSaved,
}) => {
  const isEdit = mode === "edit" && Boolean(initialServer);

  const initialNormalizedProvider: "HESTIACP" | "WHM_CPANEL" =
    initialServer?.providerType === "WHM_CPANEL" ||
    initialServer?.providerType === "WHM" ||
    initialServer?.providerType === "CPANEL"
      ? "WHM_CPANEL"
      : "HESTIACP";

  const initialHvType: HypervisorType = isEdit
    ? initialServer?.hypervisorType || "NONE"
    : "NONE";
  const initialHvCfg = (isEdit ? initialServer?.hypervisorConfig : null) || {};

  // Section A: Essential Server Details (4 inputs — hydrated cleanly from initialServer in Edit Mode)
  const [name, setName] = useState(isEdit ? initialServer?.name || "" : "");
  const [providerType, setProviderType] = useState<"HESTIACP" | "WHM_CPANEL">(
    isEdit ? initialNormalizedProvider : "HESTIACP",
  );
  const [hostname, setHostname] = useState(
    isEdit ? initialServer?.hostname || "" : "",
  );
  const [apiPort, setApiPort] = useState<number>(
    isEdit
      ? initialServer?.apiPort ||
          (initialNormalizedProvider === "WHM_CPANEL" ? 2087 : 8083)
      : 8083,
  );

  // Section B: Control Panel Credentials (2 dynamic inputs — NEVER prefill raw secrets)
  const [accessKey, setAccessKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [username, setUsername] = useState(
    isEdit &&
      initialNormalizedProvider === "WHM_CPANEL" &&
      initialServer?.panelKeyPrefix
      ? initialServer.panelKeyPrefix
      : "root",
  );
  const [apiToken, setApiToken] = useState("");
  const [showPanelSecret, setShowPanelSecret] = useState(false);

  // Section C: Collapsible Hypervisor Telemetry (non-secret metadata only)
  const [isHypervisorOpen, setIsHypervisorOpen] = useState(
    initialHvType !== "NONE",
  );
  const [hypervisorType, setHypervisorType] =
    useState<HypervisorType>(initialHvType);
  // Proxmox VE
  const [pveHost, setPveHost] = useState(
    initialHvType === "PROXMOX_VE" ? initialHvCfg.host || "" : "",
  );
  const [pveNode, setPveNode] = useState(
    initialHvType === "PROXMOX_VE" ? initialHvCfg.node || "" : "",
  );
  const [pveVmId, setPveVmId] = useState(
    initialHvType === "PROXMOX_VE" && initialHvCfg.vmId
      ? String(initialHvCfg.vmId)
      : "",
  );
  const [pveVmType, setPveVmType] = useState<ProxmoxGuestType>(
    initialHvCfg.vmType || "qemu",
  );
  const [pveTokenId, setPveTokenId] = useState("");
  const [pveTokenSecret, setPveTokenSecret] = useState("");
  // Virtualizor
  const [virtApiMode, setVirtApiMode] = useState<VirtualizorApiMode>(
    initialHvCfg.apiMode || "ADMIN",
  );
  const [virtHost, setVirtHost] = useState(
    initialHvType === "VIRTUALIZOR" ? initialHvCfg.host || "" : "",
  );
  const [virtPort, setVirtPort] = useState<number>(
    initialHvType === "VIRTUALIZOR"
      ? initialHvCfg.port || (initialHvCfg.apiMode === "ENDUSER" ? 4083 : 4085)
      : 4085,
  );
  const [virtVpsId, setVirtVpsId] = useState(
    initialHvType === "VIRTUALIZOR" && initialHvCfg.vpsId
      ? String(initialHvCfg.vpsId)
      : "",
  );
  const [virtApiKey, setVirtApiKey] = useState("");
  const [virtApiPass, setVirtApiPass] = useState("");
  // Shared Hypervisor controls
  const [hvVerifySsl, setHvVerifySsl] = useState<boolean>(
    initialHvCfg.verifySsl ?? DEFAULT_VERIFY_SSL,
  );
  const [showHvSecret, setShowHvSecret] = useState(false);

  // Section D: Collapsible Advanced & Allocation Settings
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [serverGroupId, setServerGroupId] = useState(
    isEdit ? initialServer?.serverGroupId || "" : "",
  );
  const [location, setLocation] = useState(
    isEdit ? initialServer?.location || "" : "",
  );
  const [maxAccounts, setMaxAccounts] = useState<number>(
    isEdit
      ? (initialServer?.maxAccounts ?? initialServer?.maxHostingAccounts ?? 100)
      : 100,
  );
  const [publicIp, setPublicIp] = useState(
    isEdit ? initialServer?.publicIp || "" : "",
  );
  const [ns1, setNs1] = useState(
    isEdit
      ? initialServer?.ns1 ||
          initialServer?.nameservers?.[0] ||
          "ns1.serversalad.com"
      : "ns1.serversalad.com",
  );
  const [ns2, setNs2] = useState(
    isEdit
      ? initialServer?.ns2 ||
          initialServer?.nameservers?.[1] ||
          "ns2.serversalad.com"
      : "ns2.serversalad.com",
  );
  const [defaultPackage, setDefaultPackage] = useState(
    isEdit ? initialServer?.defaultPackage || "default" : "default",
  );
  const [panelVerifySsl, setPanelVerifySsl] = useState<boolean>(
    isEdit
      ? (initialServer?.verifySsl ?? DEFAULT_VERIFY_SSL)
      : DEFAULT_VERIFY_SSL,
  );
  const [allocationEnabled, setAllocationEnabled] = useState<boolean>(
    isEdit ? (initialServer?.allocationEnabled ?? true) : true,
  );

  // Interactive test & submission state
  const [discoveredPackages, setDiscoveredPackages] = useState<string[]>([]);
  const [panelTestState, setPanelTestState] =
    useState<PanelConnectionTestResponse | null>(null);
  const [isTestingPanel, setIsTestingPanel] = useState(false);
  const [hvTestState, setHvTestState] = useState<HypervisorTestResponse | null>(
    null,
  );
  const [isTestingHv, setIsTestingHv] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");

  const handleProviderChange = (next: "HESTIACP" | "WHM_CPANEL") => {
    setProviderType(next);
    setApiPort(next === "WHM_CPANEL" ? 2087 : 8083);
    setPanelTestState(null);
    setFieldErrors({});
  };

  const handleVirtModeChange = (nextMode: VirtualizorApiMode) => {
    setVirtApiMode(nextMode);
    setVirtPort(nextMode === "ENDUSER" ? 4083 : 4085);
    setHvTestState(null);
  };

  const needsPanelCreds =
    !isEdit ||
    initialNormalizedProvider !== providerType ||
    !initialServer?.hasPanelCredentials;

  const needsHvCreds =
    !isEdit ||
    initialServer?.hypervisorType !== hypervisorType ||
    !initialServer?.hasHypervisorCredentials;

  const buildHypervisorPayload = () => {
    if (hypervisorType === "PROXMOX_VE") {
      return {
        host: pveHost.trim(),
        node: pveNode.trim(),
        vmId: pveVmId ? Number(pveVmId) : undefined,
        vmType: pveVmType,
        ...(pveTokenId.trim() ? { tokenId: pveTokenId.trim() } : {}),
        ...(pveTokenSecret.trim()
          ? { tokenSecret: pveTokenSecret.trim() }
          : {}),
        verifySsl: hvVerifySsl,
      };
    }
    if (hypervisorType === "VIRTUALIZOR") {
      return {
        apiMode: virtApiMode,
        host: virtHost.trim(),
        port: Number(virtPort) || (virtApiMode === "ENDUSER" ? 4083 : 4085),
        vpsId: virtVpsId ? Number(virtVpsId) : undefined,
        ...(virtApiKey.trim() ? { apiKey: virtApiKey.trim() } : {}),
        ...(virtApiPass.trim() ? { apiPass: virtApiPass.trim() } : {}),
        verifySsl: hvVerifySsl,
      };
    }
    return undefined;
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = "Server name is required.";
    if (!hostname.trim()) errors.hostname = "Hostname or IP is required.";
    if (!apiPort || apiPort < 1 || apiPort > 65535) {
      errors.apiPort = "Port must be between 1 and 65535.";
    }

    if (providerType === "HESTIACP") {
      if (needsPanelCreds && !accessKey.trim())
        errors.accessKey = "Access key is required.";
      if (needsPanelCreds && !secretKey.trim())
        errors.secretKey = "Secret key is required.";
    } else {
      if (needsPanelCreds && !username.trim())
        errors.username = "WHM username is required.";
      if (needsPanelCreds && !apiToken.trim())
        errors.apiToken = "API token is required.";
    }

    if (hypervisorType === "PROXMOX_VE") {
      if (!pveHost.trim()) errors.pveHost = "Proxmox API URL is required.";
      if (!pveNode.trim()) errors.pveNode = "Node name is required.";
      if (!pveVmId || Number(pveVmId) < 1)
        errors.pveVmId = "Valid VM / CT ID is required.";
      if (needsHvCreds && !pveTokenId.trim())
        errors.pveTokenId = "API Token ID is required.";
      if (needsHvCreds && !pveTokenSecret.trim()) {
        errors.pveTokenSecret = "API Token Secret is required.";
      }
    } else if (hypervisorType === "VIRTUALIZOR") {
      if (!virtHost.trim()) errors.virtHost = "Virtualizor host is required.";
      if (!virtVpsId || Number(virtVpsId) < 1)
        errors.virtVpsId = "Valid VPS ID is required.";
      if (needsHvCreds && !virtApiKey.trim())
        errors.virtApiKey = "API Key is required.";
      if (needsHvCreds && !virtApiPass.trim())
        errors.virtApiPass = "API Password is required.";
    }

    setFieldErrors(errors);
    if (
      Object.keys(errors).some(
        (k) => k.startsWith("pve") || k.startsWith("virt"),
      )
    ) {
      setIsHypervisorOpen(true);
    }
    return Object.keys(errors).length === 0;
  };

  const handleTestPanelConnection = async () => {
    if (!hostname.trim()) {
      setFieldErrors((prev) => ({
        ...prev,
        hostname: "Enter hostname or IP first.",
      }));
      return;
    }
    setIsTestingPanel(true);
    setPanelTestState(null);
    try {
      const payload = {
        ...(isEdit && initialServer ? { serverId: initialServer.id } : {}),
        providerType,
        hostname: hostname.trim(),
        apiPort: Number(apiPort),
        verifySsl: panelVerifySsl,
        ...(providerType === "HESTIACP"
          ? {
              ...(accessKey.trim() ? { accessKey: accessKey.trim() } : {}),
              ...(secretKey.trim() ? { secretKey: secretKey.trim() } : {}),
            }
          : {
              ...(username.trim() ? { username: username.trim() } : {}),
              ...(apiToken.trim() ? { apiToken: apiToken.trim() } : {}),
            }),
      };

      const res = await apiFetch<PanelConnectionTestResponse>(
        "/admin/servers/test-connection",
        { method: "POST", body: JSON.stringify(payload) },
      );

      setPanelTestState(res);
      if (res.connected && res.packages?.length) {
        setDiscoveredPackages(res.packages);
      }
    } catch (err: unknown) {
      setPanelTestState({
        connected: false,
        latencyMs: 0,
        message: getErrorMessage(err, "Connection test failed."),
      });
    } finally {
      setIsTestingPanel(false);
    }
  };

  const handleTestHypervisor = async () => {
    const hvPayload = buildHypervisorPayload();
    if (!hvPayload) return;

    setIsTestingHv(true);
    setHvTestState(null);
    try {
      const res = await apiFetch<HypervisorTestResponse>(
        "/admin/servers/test-hypervisor",
        {
          method: "POST",
          body: JSON.stringify({
            ...(isEdit && initialServer ? { serverId: initialServer.id } : {}),
            hypervisorType,
            hypervisor: hvPayload,
          }),
        },
      );
      setHvTestState(res);
    } catch (err: unknown) {
      setHvTestState({
        connected: false,
        latencyMs: 0,
        message: getErrorMessage(err, "Hypervisor test failed."),
      });
    } finally {
      setIsTestingHv(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isSubmitting || !validateForm()) return;

    setIsSubmitting(true);
    setSubmitError("");

    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        providerType,
        hostname: hostname.trim(),
        apiPort: Number(apiPort),
        hypervisorType,
      };

      // Section B credentials
      if (providerType === "HESTIACP") {
        if (accessKey.trim()) payload.accessKey = accessKey.trim();
        if (secretKey.trim()) payload.secretKey = secretKey.trim();
      } else {
        if (username.trim()) payload.username = username.trim();
        if (apiToken.trim()) payload.apiToken = apiToken.trim();
      }

      // Section C hypervisor (only send when selected)
      if (hypervisorType !== "NONE") {
        payload.hypervisor = buildHypervisorPayload();
      }

      // Section D advanced fields
      if (isEdit) {
        payload.serverGroupId = serverGroupId || null;
      } else if (serverGroupId) {
        payload.serverGroupId = serverGroupId;
      }
      if (location.trim()) payload.location = location.trim();
      if (maxAccounts) payload.maxAccounts = Number(maxAccounts);
      if (publicIp.trim()) payload.publicIp = publicIp.trim();
      if (ns1.trim()) payload.ns1 = ns1.trim();
      if (ns2.trim()) payload.ns2 = ns2.trim();
      if (defaultPackage.trim()) payload.defaultPackage = defaultPackage.trim();
      payload.verifySsl = panelVerifySsl;
      payload.allocationEnabled = allocationEnabled;

      const saved = await apiFetch<HostingServerItem>(
        isEdit && initialServer
          ? `/admin/servers/${initialServer.id}`
          : "/admin/servers",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );

      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setSubmitError(
        getErrorMessage(err, "Unable to save server configuration."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit ${initialServer?.name}` : "Add Hosting Server"}
      subtitle={
        isEdit
          ? "Update control panel, hypervisor telemetry, or allocation settings."
          : "Enter the 6 core connection details. Advanced & hypervisor options are optional."
      }
      maxWidth="xl"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <AdminButton
            type="button"
            variant="secondary"
            size="md"
            icon={<Wifi size={13} />}
            isLoading={isTestingPanel}
            disabled={isSubmitting}
            onClick={handleTestPanelConnection}
          >
            Test Connection
          </AdminButton>

          <div className="flex items-center gap-2">
            <AdminButton
              type="button"
              variant="ghost"
              size="md"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </AdminButton>
            <AdminButton
              type="button"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              onClick={() => handleSubmit()}
            >
              {isEdit ? "Save Changes" : "Add Server"}
            </AdminButton>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Global Submit Error */}
        {submitError && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Inline Control Panel Connection Test Feedback */}
        {panelTestState && (
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
              panelTestState.connected
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {panelTestState.connected ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            )}
            <span>{panelTestState.message}</span>
          </div>
        )}

        {/* ─── SECTION A: Essential Server Details (4 Inputs) ─── */}
        <section className="space-y-3.5">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Server Details
          </h4>

          <div>
            <label className={labelClass} htmlFor="srv-name">
              Server Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="srv-name"
              type="text"
              placeholder="EU-Shared-01"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
            {fieldErrors.name && (
              <p className="text-[11px] text-rose-600 mt-1">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass} htmlFor="srv-provider">
              Control Panel <span className="text-rose-500">*</span>
            </label>
            <select
              id="srv-provider"
              value={providerType}
              onChange={(e) =>
                handleProviderChange(
                  e.target.value as "HESTIACP" | "WHM_CPANEL",
                )
              }
              className={inputClass}
            >
              <option value="HESTIACP">HestiaCP</option>
              <option value="WHM_CPANEL">WHM / cPanel</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <label className={labelClass} htmlFor="srv-hostname">
                Hostname or IP <span className="text-rose-500">*</span>
              </label>
              <input
                id="srv-hostname"
                type="text"
                placeholder="panel.serversalad.com or 192.168.1.50"
                value={hostname}
                onChange={(e) => setHostname(e.target.value)}
                className={`${inputClass} font-mono`}
              />
              {fieldErrors.hostname && (
                <p className="text-[11px] text-rose-600 mt-1">
                  {fieldErrors.hostname}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass} htmlFor="srv-port">
                API Port <span className="text-rose-500">*</span>
              </label>
              <input
                id="srv-port"
                type="number"
                min={1}
                max={65535}
                value={apiPort}
                onChange={(e) => setApiPort(Number(e.target.value))}
                className={`${inputClass} font-mono`}
              />
              {fieldErrors.apiPort && (
                <p className="text-[11px] text-rose-600 mt-1">
                  {fieldErrors.apiPort}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ─── SECTION B: Control Panel Credentials (2 Dynamic Inputs) ─── */}
        <section className="space-y-3.5 pt-4 border-t border-gray-100">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              {providerType === "HESTIACP"
                ? "HestiaCP API Credentials"
                : "WHM / cPanel API Credentials"}
            </h4>
            <span className="text-[10px] text-gray-400">
              AES-256-GCM encrypted
            </span>
          </div>

          {providerType === "HESTIACP" ? (
            <>
              <div>
                <label className={labelClass} htmlFor="hestia-access-key">
                  Access Key{" "}
                  {!isEdit && <span className="text-rose-500">*</span>}
                </label>
                <input
                  id="hestia-access-key"
                  type="text"
                  autoComplete="off"
                  placeholder={
                    isEdit && initialServer?.panelKeyPrefix
                      ? `${initialServer.panelKeyPrefix} (Leave blank to keep existing)`
                      : "HestiaCP API access key"
                  }
                  value={accessKey}
                  onChange={(e) => setAccessKey(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
                {fieldErrors.accessKey && (
                  <p className="text-[11px] text-rose-600 mt-1">
                    {fieldErrors.accessKey}
                  </p>
                )}
              </div>

              <div>
                <label
                  className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1"
                  htmlFor="hestia-secret-key"
                >
                  <span>
                    Secret Key{" "}
                    {!isEdit && <span className="text-rose-500">*</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPanelSecret((s) => !s)}
                    className="text-gray-400 hover:text-gray-700 cursor-pointer"
                    aria-label={
                      showPanelSecret ? "Hide secret key" : "Show secret key"
                    }
                  >
                    {showPanelSecret ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </label>
                <input
                  id="hestia-secret-key"
                  type={showPanelSecret ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder={
                    isEdit
                      ? "•••••••• (Leave blank to keep existing)"
                      : "HestiaCP API secret key"
                  }
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
                {fieldErrors.secretKey && (
                  <p className="text-[11px] text-rose-600 mt-1">
                    {fieldErrors.secretKey}
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={labelClass} htmlFor="whm-username">
                  WHM Username{" "}
                  {!isEdit && <span className="text-rose-500">*</span>}
                </label>
                <input
                  id="whm-username"
                  type="text"
                  autoComplete="off"
                  placeholder="root"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
                {fieldErrors.username && (
                  <p className="text-[11px] text-rose-600 mt-1">
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              <div>
                <label
                  className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1"
                  htmlFor="whm-api-token"
                >
                  <span>
                    API Token{" "}
                    {!isEdit && <span className="text-rose-500">*</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPanelSecret((s) => !s)}
                    className="text-gray-400 hover:text-gray-700 cursor-pointer"
                    aria-label={
                      showPanelSecret ? "Hide API token" : "Show API token"
                    }
                  >
                    {showPanelSecret ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </label>
                <input
                  id="whm-api-token"
                  type={showPanelSecret ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder={
                    isEdit
                      ? "•••••••• (Leave blank to keep existing)"
                      : "WHM API Token"
                  }
                  value={apiToken}
                  onChange={(e) => setApiToken(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
                {fieldErrors.apiToken && (
                  <p className="text-[11px] text-rose-600 mt-1">
                    {fieldErrors.apiToken}
                  </p>
                )}
              </div>
            </>
          )}
        </section>

        {/* ─── SECTION C: Collapsible Hypervisor Telemetry (Optional) ─── */}
        <section className="pt-4 border-t border-gray-200/80">
          <button
            type="button"
            onClick={() => setIsHypervisorOpen((o) => !o)}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div>
              <span className="text-xs font-semibold text-gray-800 group-hover:text-gray-950">
                Hypervisor Telemetry (Optional)
              </span>
              <span className="block text-[11px] text-gray-400">
                {hypervisorType === "NONE"
                  ? "Using control panel metrics by default"
                  : `Linked: ${hypervisorType === "PROXMOX_VE" ? "Proxmox VE" : "Virtualizor"}`}
              </span>
            </div>
            {isHypervisorOpen ? (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-400" />
            )}
          </button>

          {isHypervisorOpen && (
            <div className="mt-4 space-y-3.5">
              <div>
                <label className={labelClass} htmlFor="hv-type">
                  Hypervisor
                </label>
                <select
                  id="hv-type"
                  value={hypervisorType}
                  onChange={(e) => {
                    setHypervisorType(e.target.value as HypervisorType);
                    setHvTestState(null);
                  }}
                  className={inputClass}
                >
                  <option value="NONE">None (Use Control Panel Metrics)</option>
                  <option value="PROXMOX_VE">Proxmox VE</option>
                  <option value="VIRTUALIZOR">Virtualizor</option>
                </select>
              </div>

              {hypervisorType === "PROXMOX_VE" && (
                <>
                  <div>
                    <label className={labelClass} htmlFor="pve-host">
                      Proxmox API URL <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="pve-host"
                      type="url"
                      placeholder="https://192.168.1.10:8006"
                      value={pveHost}
                      onChange={(e) => setPveHost(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                    {fieldErrors.pveHost && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {fieldErrors.pveHost}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelClass} htmlFor="pve-node">
                        Node Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="pve-node"
                        type="text"
                        placeholder="pve"
                        value={pveNode}
                        onChange={(e) => setPveNode(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                      {fieldErrors.pveNode && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          {fieldErrors.pveNode}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={labelClass} htmlFor="pve-vmid">
                        VM / CT ID <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="pve-vmid"
                        type="number"
                        min={1}
                        placeholder="102"
                        value={pveVmId}
                        onChange={(e) => setPveVmId(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                      {fieldErrors.pveVmId && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          {fieldErrors.pveVmId}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={labelClass} htmlFor="pve-vmtype">
                        Guest Type
                      </label>
                      <select
                        id="pve-vmtype"
                        value={pveVmType}
                        onChange={(e) =>
                          setPveVmType(e.target.value as ProxmoxGuestType)
                        }
                        className={inputClass}
                      >
                        <option value="qemu">qemu (VM)</option>
                        <option value="lxc">lxc (CT)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="pve-token-id">
                      API Token ID{" "}
                      {!isEdit && <span className="text-rose-500">*</span>}
                    </label>
                    <input
                      id="pve-token-id"
                      type="text"
                      autoComplete="off"
                      placeholder={
                        isEdit && initialServer?.hypervisorKeyPrefix
                          ? `${initialServer.hypervisorKeyPrefix} (Leave blank to keep existing)`
                          : "monitor@pve!serversalad"
                      }
                      value={pveTokenId}
                      onChange={(e) => setPveTokenId(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                    <p className="text-[11px] text-gray-400 mt-1">
                      Recommended: assign read-only{" "}
                      <code className="font-mono">PVEAuditor</code> role.
                    </p>
                    {fieldErrors.pveTokenId && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {fieldErrors.pveTokenId}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1"
                      htmlFor="pve-token-secret"
                    >
                      <span>
                        API Token Secret{" "}
                        {!isEdit && <span className="text-rose-500">*</span>}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowHvSecret((s) => !s)}
                        className="text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        {showHvSecret ? (
                          <EyeOff size={13} />
                        ) : (
                          <Eye size={13} />
                        )}
                      </button>
                    </label>
                    <input
                      id="pve-token-secret"
                      type={showHvSecret ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder={
                        isEdit
                          ? "•••••••• (Leave blank to keep existing)"
                          : "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      }
                      value={pveTokenSecret}
                      onChange={(e) => setPveTokenSecret(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                    {fieldErrors.pveTokenSecret && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {fieldErrors.pveTokenSecret}
                      </p>
                    )}
                  </div>
                </>
              )}

              {hypervisorType === "VIRTUALIZOR" && (
                <>
                  <div>
                    <label className={labelClass}>API Mode</label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => handleVirtModeChange("ADMIN")}
                        className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          virtApiMode === "ADMIN"
                            ? "bg-white text-gray-900 shadow-2xs"
                            : "text-gray-500 hover:text-gray-800"
                        }`}
                      >
                        Admin API (Port 4085)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVirtModeChange("ENDUSER")}
                        className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          virtApiMode === "ENDUSER"
                            ? "bg-white text-gray-900 shadow-2xs"
                            : "text-gray-500 hover:text-gray-800"
                        }`}
                      >
                        Enduser API (Port 4083)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-3">
                      <label className={labelClass} htmlFor="virt-host">
                        Virtualizor Host{" "}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="virt-host"
                        type="text"
                        placeholder="vm-panel.provider.com"
                        value={virtHost}
                        onChange={(e) => setVirtHost(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                      {fieldErrors.virtHost && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          {fieldErrors.virtHost}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={labelClass} htmlFor="virt-port">
                        Port
                      </label>
                      <input
                        id="virt-port"
                        type="number"
                        min={1}
                        max={65535}
                        value={virtPort}
                        onChange={(e) => setVirtPort(Number(e.target.value))}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="virt-vpsid">
                      VPS ID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="virt-vpsid"
                      type="number"
                      min={1}
                      placeholder="1042"
                      value={virtVpsId}
                      onChange={(e) => setVirtVpsId(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                    {fieldErrors.virtVpsId && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {fieldErrors.virtVpsId}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={labelClass} htmlFor="virt-apikey">
                      API Key{" "}
                      {!isEdit && <span className="text-rose-500">*</span>}
                    </label>
                    <input
                      id="virt-apikey"
                      type="text"
                      autoComplete="off"
                      placeholder={
                        isEdit && initialServer?.hypervisorKeyPrefix
                          ? `${initialServer.hypervisorKeyPrefix} (Leave blank to keep existing)`
                          : "Virtualizor API Key"
                      }
                      value={virtApiKey}
                      onChange={(e) => setVirtApiKey(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                    {fieldErrors.virtApiKey && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {fieldErrors.virtApiKey}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1"
                      htmlFor="virt-apipass"
                    >
                      <span>
                        API Password{" "}
                        {!isEdit && <span className="text-rose-500">*</span>}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowHvSecret((s) => !s)}
                        className="text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        {showHvSecret ? (
                          <EyeOff size={13} />
                        ) : (
                          <Eye size={13} />
                        )}
                      </button>
                    </label>
                    <input
                      id="virt-apipass"
                      type={showHvSecret ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder={
                        isEdit
                          ? "•••••••• (Leave blank to keep existing)"
                          : "Virtualizor API Password"
                      }
                      value={virtApiPass}
                      onChange={(e) => setVirtApiPass(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                    {fieldErrors.virtApiPass && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {fieldErrors.virtApiPass}
                      </p>
                    )}
                  </div>
                </>
              )}

              {hypervisorType !== "NONE" && (
                <>
                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <span className="text-xs text-gray-700">
                      Verify Hypervisor SSL
                    </span>
                    <input
                      type="checkbox"
                      checked={hvVerifySsl}
                      onChange={(e) => setHvVerifySsl(e.target.checked)}
                      className="h-4 w-4 accent-[#e8702a] rounded border-gray-300"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <AdminButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={<Wifi size={12} />}
                      isLoading={isTestingHv}
                      onClick={handleTestHypervisor}
                    >
                      Test Hypervisor
                    </AdminButton>

                    {hvTestState && (
                      <span
                        className={`text-[11px] font-medium ${
                          hvTestState.connected
                            ? "text-emerald-700"
                            : "text-rose-600"
                        }`}
                      >
                        {hvTestState.message}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* ─── SECTION D: Collapsible Advanced & Allocation Settings ─── */}
        <section className="pt-4 border-t border-gray-200/80">
          <button
            type="button"
            onClick={() => setIsAdvancedOpen((o) => !o)}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div>
              <span className="text-xs font-semibold text-gray-800 group-hover:text-gray-950">
                Advanced & Allocation Settings
              </span>
              <span className="block text-[11px] text-gray-400">
                Safe defaults applied automatically if untouched
              </span>
            </div>
            {isAdvancedOpen ? (
              <ChevronDown className="w-4 h-4 text-gray-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-400" />
            )}
          </button>

          {isAdvancedOpen && (
            <div className="mt-4 space-y-3.5">
              {serverGroups.length > 0 && (
                <div>
                  <label className={labelClass} htmlFor="srv-group">
                    Server Group
                  </label>
                  <select
                    id="srv-group"
                    value={serverGroupId}
                    onChange={(e) => setServerGroupId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">None</option>
                    {serverGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                        {g.region ? ` (${g.region})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="srv-location">
                    Location / Region
                  </label>
                  <input
                    id="srv-location"
                    type="text"
                    placeholder="Frankfurt, EU"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="srv-max-accounts">
                    Max Account Capacity
                  </label>
                  <input
                    id="srv-max-accounts"
                    type="number"
                    min={1}
                    max={10000}
                    value={maxAccounts}
                    onChange={(e) => setMaxAccounts(Number(e.target.value))}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="srv-public-ip">
                  Public Shared IPv4
                </label>
                <input
                  id="srv-public-ip"
                  type="text"
                  placeholder="Optional (for NAT / Proxmox setups)"
                  value={publicIp}
                  onChange={(e) => setPublicIp(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="srv-ns1">
                    Nameserver 1
                  </label>
                  <input
                    id="srv-ns1"
                    type="text"
                    value={ns1}
                    onChange={(e) => setNs1(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="srv-ns2">
                    Nameserver 2
                  </label>
                  <input
                    id="srv-ns2"
                    type="text"
                    value={ns2}
                    onChange={(e) => setNs2(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="srv-default-pkg">
                  Default Package Name
                </label>
                <input
                  id="srv-default-pkg"
                  type="text"
                  placeholder="default"
                  value={defaultPackage}
                  onChange={(e) => setDefaultPackage(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
                {discoveredPackages.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {discoveredPackages.map((pkg) => (
                      <button
                        key={pkg}
                        type="button"
                        onClick={() => setDefaultPackage(pkg)}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                          defaultPackage === pkg
                            ? "bg-orange-50 border-[#e8702a] text-[#e8702a]"
                            : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                        }`}
                      >
                        {pkg}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between py-1 cursor-pointer">
                  <span className="text-xs text-gray-700">
                    Verify Panel SSL
                  </span>
                  <input
                    type="checkbox"
                    checked={panelVerifySsl}
                    onChange={(e) => setPanelVerifySsl(e.target.checked)}
                    className="h-4 w-4 accent-[#e8702a] rounded border-gray-300"
                  />
                </label>

                <label className="flex items-center justify-between py-1 cursor-pointer">
                  <span className="text-xs text-gray-700">
                    Enable Auto-Allocation
                  </span>
                  <input
                    type="checkbox"
                    checked={allocationEnabled}
                    onChange={(e) => setAllocationEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#e8702a] rounded border-gray-300"
                  />
                </label>
              </div>
            </div>
          )}
        </section>
      </form>
    </AdminModal>
  );
};
