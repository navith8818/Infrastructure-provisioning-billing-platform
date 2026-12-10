// apps/api/src/hosting-servers/providers/hypervisor/proxmox-provider.service.ts
import { Injectable, Logger } from '@nestjs/common';
import {
  assertSafeBaseUrl,
  mapNetworkErrorMessage,
  scopedHttpRequest,
} from '../../utils/safe-http.util.js';

export interface HypervisorTestResult {
  connected: boolean;
  latencyMs: number;
  preview?: {
    status: string;
    cpuPercent: number | null;
    ramUsedMb: number | null;
    ramTotalMb: number | null;
  };
  message: string;
}

export interface NormalizedHypervisorMetrics {
  status: string;
  cpuCores: number | null;
  cpuPercent: number | null;
  ramUsedMb: number | null;
  ramTotalMb: number | null;
  diskUsedGb: number | null;
  diskTotalGb: number | null;
  netInBytes: number | null;
  netOutBytes: number | null;
  uptimeSeconds: number | null;
}

@Injectable()
export class ProxmoxProviderService {
  private readonly logger = new Logger(ProxmoxProviderService.name);

  private buildStatusUrl(
    host: string,
    node: string,
    vmType: 'qemu' | 'lxc',
    vmId: number,
  ): string {
    const baseUrl = assertSafeBaseUrl(host, 'Proxmox API URL');
    if (!/^[a-zA-Z0-9._-]{1,64}$/.test(node)) {
      throw new Error('Invalid Proxmox node name');
    }
    return `${baseUrl}/api2/json/nodes/${encodeURIComponent(node)}/${vmType}/${vmId}/status/current`;
  }

  async getMetrics(params: {
    host: string;
    node: string;
    vmType: 'qemu' | 'lxc';
    vmId: number;
    tokenId: string;
    tokenSecret: string;
    verifySsl: boolean;
  }): Promise<{ metrics: NormalizedHypervisorMetrics; latencyMs: number }> {
    const url = this.buildStatusUrl(
      params.host,
      params.node,
      params.vmType,
      params.vmId,
    );

    const res = await scopedHttpRequest({
      url,
      method: 'GET',
      headers: {
        Authorization: `PVEAPIToken=${params.tokenId}=${params.tokenSecret}`,
        Accept: 'application/json',
      },
      verifySsl: params.verifySsl,
    });

    if (res.statusCode === 401 || res.statusCode === 403) {
      throw new Error(
        'Proxmox authentication failed. Verify API Token ID, Secret, and PVEAuditor permission.',
      );
    }
    if (res.statusCode === 404 || res.statusCode === 500) {
      throw new Error(
        `Proxmox guest ${params.vmType}/${params.vmId} on node "${params.node}" was not found.`,
      );
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`Proxmox API returned HTTP ${res.statusCode}.`);
    }

    const parsed = JSON.parse(res.body);
    const d = parsed?.data;
    if (!d || typeof d !== 'object') {
      throw new Error('Unexpected Proxmox API response structure.');
    }

    const cpuPercent =
      typeof d.cpu === 'number' ? Math.round(d.cpu * 1000) / 10 : null;
    const ramUsedMb =
      typeof d.mem === 'number' ? Math.round(d.mem / (1024 * 1024)) : null;
    const ramTotalMb =
      typeof d.maxmem === 'number' ? Math.round(d.maxmem / (1024 * 1024)) : null;
    const diskUsedGb =
      typeof d.disk === 'number'
        ? Math.round((d.disk / 1024 ** 3) * 100) / 100
        : null;
    const diskTotalGb =
      typeof d.maxdisk === 'number'
        ? Math.round((d.maxdisk / 1024 ** 3) * 100) / 100
        : null;

    return {
      latencyMs: res.latencyMs,
      metrics: {
        status: String(d.status || 'unknown'),
        cpuPercent,
        ramUsedMb,
        ramTotalMb,
        diskUsedGb,
        diskTotalGb,
        cpuCores: typeof d.cpus === 'number' ? d.cpus : null,
        netInBytes: typeof d.netin === 'number' ? d.netin : null,
        netOutBytes: typeof d.netout === 'number' ? d.netout : null,
        uptimeSeconds: typeof d.uptime === 'number' ? d.uptime : null,
      },
    };
  }

  async testConnection(params: {
    host: string;
    node: string;
    vmType: 'qemu' | 'lxc';
    vmId: number;
    tokenId: string;
    tokenSecret: string;
    verifySsl: boolean;
  }): Promise<HypervisorTestResult> {
    if (!params.host || !params.node || !params.vmId || !params.tokenId || !params.tokenSecret) {
      return {
        connected: false,
        latencyMs: 0,
        message: 'All Proxmox VE fields (API URL, Node, VM ID, Token ID, Secret) are required.',
      };
    }

    try {
      const { metrics, latencyMs } = await this.getMetrics(params);
      const ramSummary =
        metrics.ramUsedMb !== null && metrics.ramTotalMb !== null
          ? `${(metrics.ramUsedMb / 1024).toFixed(1)}/${(metrics.ramTotalMb / 1024).toFixed(1)} GB RAM`
          : 'RAM n/a';

      return {
        connected: true,
        latencyMs,
        preview: {
          status: metrics.status,
          cpuPercent: metrics.cpuPercent,
          ramUsedMb: metrics.ramUsedMb,
          ramTotalMb: metrics.ramTotalMb,
        },
        message: `Connected — VM ${metrics.status} (${metrics.cpuPercent ?? 0}% CPU, ${ramSummary})`,
      };
    } catch (err) {
      this.logger.warn(`Proxmox connection test failed for node ${params.node}/${params.vmId}`);
      const msg =
        err instanceof Error && err.message.startsWith('Proxmox')
          ? err.message
          : mapNetworkErrorMessage(err, 'Proxmox VE API');
      return { connected: false, latencyMs: 0, message: msg };
    }
  }
}