// apps/api/src/hosting-servers/providers/hestia/hestia-provider.service.ts
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import {
  assertSafeHost,
  mapNetworkErrorMessage,
  scopedHttpRequest,
} from '../../utils/safe-http.util.js';

export interface PanelConnectionTestResult {
  connected: boolean;
  latencyMs: number;
  packages?: string[];
  message: string;
}

export interface HestiaServiceState {
  name: string;
  state: 'running' | 'stopped' | 'unknown';
  cpu?: number;
  memoryMb?: number;
}

export interface HestiaSystemMetrics {
  status: string;
  cpuPercent: number | null;
  ramUsedMb: number | null;
  ramTotalMb: number | null;
  diskUsedGb: number | null;
  diskTotalGb: number | null;
  netInBytes: number | null;
  netOutBytes: number | null;
  uptimeSeconds: number | null;
  loadAverage: string | null;
  services: HestiaServiceState[];
}

export interface CustomerStorageUsage {
  diskUsedMb: number;
  diskQuotaMb: number | null; // null represents unlimited
  webMb: number;
  dbMb: number;
  mailMb: number;
  bandwidthUsedMb: number;
  bandwidthQuotaMb: number | null;
  lastSyncedAt: string;
}

@Injectable()
export class HestiaProviderService {
  private readonly logger = new Logger(HestiaProviderService.name);

  private buildApiUrl(hostname: string, apiPort = 8083): string {
    const safeHost = assertSafeHost(hostname, 'HestiaCP hostname');
    return `https://${safeHost}:${apiPort}/api/`;
  }

  private async callCommand(
    hostname: string,
    apiPort: number,
    accessKey: string,
    secretKey: string,
    verifySsl: boolean,
    cmd: string,
    args: string[] = [],
  ) {
    const url = this.buildApiUrl(hostname, apiPort);
    const params = new URLSearchParams();
    params.append('hash', `${accessKey}:${secretKey}`);
    params.append('cmd', cmd);
    args.forEach((arg, idx) => params.append(`arg${idx + 1}`, arg));

    return scopedHttpRequest({
      url,
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
      verifySsl,
    });
  }

  private mapHestiaError(statusCode: number, rawBody: string): string {
    const body = rawBody.trim().toLowerCase();
    if (body.includes('ip is not allowed') || body.includes('not allowed')) {
      return 'API server IP is not whitelisted in HestiaCP (check /usr/local/hestia/conf/hestia.conf API_ALLOWED_IP).';
    }
    if (
      statusCode === 401 ||
      statusCode === 403 ||
      body.includes('invalid') ||
      body.includes('access denied') ||
      body.includes('authentication') ||
      body.includes('incorrect')
    ) {
      return 'Invalid HestiaCP Access Key or Secret Key, or missing required API permissions.';
    }
    if (body === 'error: api disabled' || body.includes('api disabled')) {
      return 'HestiaCP API is disabled on the remote server.';
    }
    return `HestiaCP API returned HTTP ${statusCode || 'error'}. Verify endpoint and key permissions.`;
  }

  async testConnection(params: {
    hostname: string;
    apiPort: number;
    accessKey: string;
    secretKey: string;
    verifySsl: boolean;
  }): Promise<PanelConnectionTestResult> {
    if (!params.accessKey || !params.secretKey) {
      return {
        connected: false,
        latencyMs: 0,
        message: 'HestiaCP Access Key and Secret Key are required.',
      };
    }

    try {
      const res = await this.callCommand(
        params.hostname,
        params.apiPort,
        params.accessKey,
        params.secretKey,
        params.verifySsl,
        'v-list-user-packages',
        ['json'],
      );

      if (res.statusCode < 200 || res.statusCode >= 300) {
        return {
          connected: false,
          latencyMs: res.latencyMs,
          message: this.mapHestiaError(res.statusCode, res.body),
        };
      }

      const trimmed = res.body.trim();
      if (trimmed.toLowerCase().startsWith('error:')) {
        return {
          connected: false,
          latencyMs: res.latencyMs,
          message: this.mapHestiaError(res.statusCode, trimmed),
        };
      }

      let packages: string[] = [];
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          packages = Object.keys(parsed);
        }
      } catch {
        return {
          connected: false,
          latencyMs: res.latencyMs,
          message: this.mapHestiaError(res.statusCode, trimmed),
        };
      }

      return {
        connected: true,
        latencyMs: res.latencyMs,
        packages,
        message: `Connected to HestiaCP (${res.latencyMs}ms)${
          packages.length ? ` — ${packages.length} package(s) discovered` : ''
        }.`,
      };
    } catch (err) {
      this.logger.warn(
        `HestiaCP connection test failed for host ${params.hostname}:${params.apiPort}`,
      );
      return {
        connected: false,
        latencyMs: 0,
        message: mapNetworkErrorMessage(err, `HestiaCP (${params.hostname}:${params.apiPort})`),
      };
    }
  }

  async getSystemServices(params: {
    hostname: string;
    apiPort: number;
    accessKey: string;
    secretKey: string;
    verifySsl: boolean;
  }): Promise<HestiaServiceState[]> {
    try {
      const res = await this.callCommand(
        params.hostname,
        params.apiPort,
        params.accessKey,
        params.secretKey,
        params.verifySsl,
        'v-list-sys-services',
        ['json'],
      );
      if (res.statusCode < 200 || res.statusCode >= 300) return [];
      const parsed = JSON.parse(res.body);
      if (!parsed || typeof parsed !== 'object') return [];

      return Object.entries(parsed).map(([name, info]: [string, any]) => ({
        name,
        state:
          String(info?.STATE || '').toLowerCase() === 'running'
            ? 'running'
            : String(info?.STATE || '').toLowerCase() === 'stopped'
              ? 'stopped'
              : 'unknown',
        cpu: info?.CPU !== undefined ? Number(info.CPU) : undefined,
        memoryMb: info?.MEM !== undefined ? Number(info.MEM) : undefined,
      }));
    } catch {
      return [];
    }
  }

  async getSystemMetrics(params: {
    hostname: string;
    apiPort: number;
    accessKey: string;
    secretKey: string;
    verifySsl: boolean;
  }): Promise<HestiaSystemMetrics> {
    const [sysRes, services] = await Promise.all([
      this.callCommand(
        params.hostname,
        params.apiPort,
        params.accessKey,
        params.secretKey,
        params.verifySsl,
        'v-list-sys-info',
        ['json'],
      ),
      this.getSystemServices(params),
    ]);

    if (sysRes.statusCode < 200 || sysRes.statusCode >= 300) {
      throw new Error(this.mapHestiaError(sysRes.statusCode, sysRes.body));
    }

    const parsed = JSON.parse(sysRes.body);
    const info = parsed?.sysinfo ?? parsed;

    // HestiaCP v-list-sys-info returns LOADAVERAGE ("0.12/0.15/0.10") and UPTIME (minutes)
    const loadAverage = info?.LOADAVERAGE ? String(info.LOADAVERAGE) : null;
    const uptimeMinutes = Number(info?.UPTIME);
    const uptimeSeconds = Number.isFinite(uptimeMinutes)
      ? Math.round(uptimeMinutes * 60)
      : null;

    // Never fabricate CPU/RAM/Disk if HestiaCP does not return them
    return {
      status: 'running',
      cpuPercent: null,
      ramUsedMb: null,
      ramTotalMb: null,
      diskUsedGb: null,
      diskTotalGb: null,
      netInBytes: null,
      netOutBytes: null,
      uptimeSeconds,
      loadAverage,
      services,
    };
  }

  async getCustomerUserUsage(params: {
    hostname: string;
    apiPort: number;
    accessKey: string;
    secretKey: string;
    verifySsl: boolean;
    hestiaUsername: string;
  }): Promise<CustomerStorageUsage> {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(params.hestiaUsername)) {
      throw new BadRequestException('Invalid hosting account username');
    }

    const res = await this.callCommand(
      params.hostname,
      params.apiPort,
      params.accessKey,
      params.secretKey,
      params.verifySsl,
      'v-list-user',
      [params.hestiaUsername, 'json'],
    );

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new Error(this.mapHestiaError(res.statusCode, res.body));
    }

    const parsed = JSON.parse(res.body);
    const userObj = parsed?.[params.hestiaUsername];
    if (!userObj || typeof userObj !== 'object') {
      throw new Error('Hosting account usage record not found on HestiaCP server');
    }

    const parseQuota = (val: unknown): number | null => {
      if (val === undefined || val === null) return null;
      const str = String(val).trim().toLowerCase();
      if (str === 'unlimited' || str === '') return null;
      const num = Number(str);
      return Number.isFinite(num) ? num : null;
    };

    const parseNum = (val: unknown): number => {
      const num = Number(val);
      return Number.isFinite(num) ? num : 0;
    };

    return {
      diskUsedMb: parseNum(userObj.U_DISK),
      diskQuotaMb: parseQuota(userObj.DISK_QUOTA),
      webMb: parseNum(userObj.U_DISK_WEB),
      dbMb: parseNum(userObj.U_DISK_DB),
      mailMb: parseNum(userObj.U_DISK_MAIL),
      bandwidthUsedMb: parseNum(userObj.U_BANDWIDTH),
      bandwidthQuotaMb: parseQuota(userObj.BANDWIDTH),
      lastSyncedAt: new Date().toISOString(),
    };
  }
}