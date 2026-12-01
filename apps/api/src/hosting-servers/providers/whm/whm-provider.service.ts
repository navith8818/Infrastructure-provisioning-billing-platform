// apps/api/src/hosting-servers/providers/whm/whm-provider.service.ts
import { Injectable, Logger } from '@nestjs/common';
import {
  assertSafeHost,
  mapNetworkErrorMessage,
  scopedHttpRequest,
} from '../../utils/safe-http.util.js';
import type { PanelConnectionTestResult } from '../hestia/hestia-provider.service.js';

@Injectable()
export class WhmProviderService {
  private readonly logger = new Logger(WhmProviderService.name);

  async testConnection(params: {
    hostname: string;
    apiPort: number;
    username: string;
    apiToken: string;
    verifySsl: boolean;
  }): Promise<PanelConnectionTestResult> {
    if (!params.username || !params.apiToken) {
      return {
        connected: false,
        latencyMs: 0,
        message: 'WHM Username and API Token are required.',
      };
    }

    try {
      const safeHost = assertSafeHost(params.hostname, 'WHM hostname');
      const url = `https://${safeHost}:${params.apiPort}/json-api/listpkgs?api.version=1`;

      const res = await scopedHttpRequest({
        url,
        method: 'GET',
        headers: {
          Authorization: `whm ${params.username}:${params.apiToken}`,
          Accept: 'application/json',
        },
        verifySsl: params.verifySsl,
      });

      if (res.statusCode === 401 || res.statusCode === 403) {
        return {
          connected: false,
          latencyMs: res.latencyMs,
          message: 'WHM authentication failed. Check username and API token privileges.',
        };
      }

      if (res.statusCode < 200 || res.statusCode >= 300) {
        return {
          connected: false,
          latencyMs: res.latencyMs,
          message: `WHM API returned HTTP ${res.statusCode}.`,
        };
      }

      const parsed = JSON.parse(res.body);
      const packages: string[] = Array.isArray(parsed?.data?.pkg)
        ? parsed.data.pkg.map((p: any) => String(p.name)).filter(Boolean)
        : [];

      return {
        connected: true,
        latencyMs: res.latencyMs,
        packages,
        message: `Connected to WHM/cPanel (${res.latencyMs}ms)${
          packages.length ? ` — ${packages.length} package(s) discovered` : ''
        }.`,
      };
    } catch (err) {
      this.logger.warn(
        `WHM connection test failed for host ${params.hostname}:${params.apiPort}`,
      );
      return {
        connected: false,
        latencyMs: 0,
        message: mapNetworkErrorMessage(err, `WHM (${params.hostname}:${params.apiPort})`),
      };
    }
  }
}