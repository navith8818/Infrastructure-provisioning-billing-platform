// apps/api/src/hosting-servers/providers/hypervisor/virtualizor-provider.service.ts
import { Injectable, Logger } from '@nestjs/common';
import {
  assertSafeHost,
  mapNetworkErrorMessage,
  scopedHttpRequest,
} from '../../utils/safe-http.util.js';
import type {
  HypervisorTestResult,
  NormalizedHypervisorMetrics,
} from './proxmox-provider.service.js';

@Injectable()
export class VirtualizorProviderService {
  private readonly logger = new Logger(VirtualizorProviderService.name);

  private buildRequestUrl(params: {
    host: string;
    port: number;
    apiMode: 'ADMIN' | 'ENDUSER';
    vpsId: number;
    apiKey: string;
    apiPass: string;
  }): string {
    const safeHost = assertSafeHost(params.host, 'Virtualizor host');
    const query = new URLSearchParams();

    if (params.apiMode === 'ADMIN') {
      query.set('act', 'vps_stats');
      query.set('vpsid', String(params.vpsId));
      query.set('live', '1');
      query.set('adminapikey', params.apiKey);
      query.set('adminapipass', params.apiPass);
      query.set('api', 'json');
    } else {
      query.set('act', 'monitor');
      query.set('svs', String(params.vpsId));
      query.set('apikey', params.apiKey);
      query.set('apipass', params.apiPass);
      query.set('api', 'json');
    }

    return `https://${safeHost}:${params.port}/index.php?${query.toString()}`;
  }

  async getMetrics(params: {
    host: string;
    port: number;
    apiMode: 'ADMIN' | 'ENDUSER';
    vpsId: number;
    apiKey: string;
    apiPass: string;
    verifySsl: boolean;
  }): Promise<{ metrics: NormalizedHypervisorMetrics; latencyMs: number }> {
    const url = this.buildRequestUrl(params);

    const res = await scopedHttpRequest({
      url,
      method: 'GET',
      headers: { Accept: 'application/json' },
      verifySsl: params.verifySsl,
    });

    if (res.statusCode === 401 || res.statusCode === 403) {
      throw new Error('Virtualizor authentication failed. Check API Key and API Password.');
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(`Virtualizor API returned HTTP ${res.statusCode}.`);
    }

    let parsed: any;
    try {
      parsed = JSON.parse(res.body);
    } catch {
      throw new Error('Virtualizor returned non-JSON response. Verify API mode and port.');
    }

    if (parsed?.error && Object.keys(parsed.error).length > 0) {
      throw new Error('Virtualizor rejected the request. Check VPS ID and API credentials.');
    }

    // Virtualizor returns slightly different payload nesting between ADMIN vps_stats and ENDUSER monitor
    const cpuObj = parsed?.cpu ?? parsed?.info?.cpu ?? {};
    const ramObj = parsed?.ram ?? parsed?.info?.ram ?? {};
    const diskObj = parsed?.disk ?? parsed?.info?.disk ?? {};
    const bwObj = parsed?.bandwidth ?? parsed?.info?.bandwidth ?? {};

    const toNum = (v: unknown): number | null => {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };

    const cpuPercent = toNum(cpuObj?.percent ?? parsed?.cpu_percent);
    const ramUsedMb = toNum(ramObj?.used ?? parsed?.used_ram);
    const ramTotalMb = toNum(ramObj?.limit ?? parsed?.ram_limit);
    const diskUsedGb = toNum(diskObj?.used ?? parsed?.used_disk);
    const diskTotalGb = toNum(diskObj?.limit ?? parsed?.disk_limit);

    // Virtualizor bandwidth is typically reported in GB or MB depending on version; convert if present
    const bwIn = toNum(bwObj?.in ?? parsed?.net_in);
    const bwOut = toNum(bwObj?.out ?? parsed?.net_out);

    const rawStatus = parsed?.status ?? parsed?.info?.status;
    const status =
      rawStatus === 1 || String(rawStatus).toLowerCase() === 'online' || String(rawStatus).toLowerCase() === 'running'
        ? 'running'
        : rawStatus === 0 || String(rawStatus).toLowerCase() === 'offline'
          ? 'stopped'
          : 'unknown';

    const rawCores = toNum(cpuObj?.cores ?? parsed?.cores ?? parsed?.info?.cores);

    return {
      latencyMs: res.latencyMs,
      metrics: {
        status,
        cpuPercent,
        ramUsedMb,
        ramTotalMb,
        diskUsedGb,
        diskTotalGb,
        cpuCores: rawCores !== null && rawCores > 0 ? Math.round(rawCores) : null,
        netInBytes: bwIn !== null ? Math.round(bwIn * 1024 * 1024) : null,
        netOutBytes: bwOut !== null ? Math.round(bwOut * 1024 * 1024) : null,
        uptimeSeconds: toNum(parsed?.uptime ?? parsed?.info?.uptime),
      },
    };
  }

  async testConnection(params: {
    host: string;
    port: number;
    apiMode: 'ADMIN' | 'ENDUSER';
    vpsId: number;
    apiKey: string;
    apiPass: string;
    verifySsl: boolean;
  }): Promise<HypervisorTestResult> {
    if (!params.host || !params.vpsId || !params.apiKey || !params.apiPass) {
      return {
        connected: false,
        latencyMs: 0,
        message: 'All Virtualizor fields (Host, Port, VPS ID, API Key, Password) are required.',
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
      // NEVER log the URL (contains Virtualizor API query credentials)
      this.logger.warn(
        `Virtualizor (${params.apiMode}) connection test failed for VPS #${params.vpsId}`,
      );
      const msg =
        err instanceof Error && err.message.startsWith('Virtualizor')
          ? err.message
          : mapNetworkErrorMessage(err, `Virtualizor (${params.host}:${params.port})`);
      return { connected: false, latencyMs: 0, message: msg };
    }
  }
}