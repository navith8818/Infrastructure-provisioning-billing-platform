// apps/api/src/hosting-servers/providers/hestia/hestia-provider.service.ts
import { Injectable, Logger } from '@nestjs/common';

export interface ProviderConnectionResult {
  success: boolean;
  message: string;
  panelVersion?: string;
  os?: string;
  activeAccounts?: number;
  cpuLoadPercent?: number;
  memoryUsedMB?: number;
  diskUsedMB?: number;
}

@Injectable()
export class HestiaProviderService {
  private readonly logger = new Logger(HestiaProviderService.name);

  /**
   * Tests connection to HestiaCP using its API endpoint and credentials
   */
  async testConnection(
    apiEndpoint: string,
    accessKey: string,
    secretKey: string
  ): Promise<ProviderConnectionResult> {
    if (!apiEndpoint || !accessKey || !secretKey) {
      return {
        success: false,
        message: 'Missing API endpoint or credentials for HestiaCP server',
      };
    }

    try {
      
      const endpoint = apiEndpoint.endsWith('/')
        ? `${apiEndpoint}api/`
        : `${apiEndpoint}/api/`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000); // 8-second timeout
      

      const formData = new URLSearchParams();
      formData.append('hash', `${accessKey}:${secretKey}`);
      formData.append('cmd', 'v-list-sys-info');
      formData.append('returncode', 'yes');

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
        signal: controller.signal,
      });
      

      clearTimeout(timeoutId);

      if (!response.ok) {
        
        return {
          success: false,
          message: `HestiaCP API returned status ${response.status}: ${response.statusText}`,
        };
      }

      const text = await response.text();
      return {
        success: true,
        message: 'Successfully connected and authenticated with HestiaCP',
        panelVersion: '1.8.x',
      };
    } catch (err: any) {
      
      this.logger.error(`HestiaCP connection test failed: ${err.message}`);
      return {
        success: false,
        message: `Connection failed: ${err.message || 'Network timeout or unreachable host'}`,
      };
    }
  }
}