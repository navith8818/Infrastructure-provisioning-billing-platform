// apps/api/src/hosting-servers/utils/safe-http.util.ts
import { BadRequestException } from '@nestjs/common';
import * as http from 'node:http';
import * as https from 'node:https';
import * as net from 'node:net';

export const EXTERNAL_API_TIMEOUT_MS = 8000;

export interface ScopedHttpRequestOptions {
  url: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  verifySsl: boolean;
  timeoutMs?: number;
}

export interface ScopedHttpResponse {
  statusCode: number;
  body: string;
  latencyMs: number;
}

const BLOCKED_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.goog',
  '100.100.100.200',
  'fd00:ec2::254',
]);

/**
 * Validates hostname/IP format and blocks dangerous metadata targets & URL injection.
 */
export function assertSafeHost(rawHost: string, label = 'Hostname'): string {
  const host = rawHost.trim().replace(/^\[|\]$/g, '');
  if (!host || host.length > 253) {
    throw new BadRequestException(`${label} is invalid`);
  }
  if (/[\s/@?#\\]/.test(host)) {
    throw new BadRequestException(
      `${label} must be a bare hostname or IP without scheme, path, or credentials`,
    );
  }

  const lower = host.toLowerCase();
  if (BLOCKED_HOSTS.has(lower)) {
    throw new BadRequestException(`${label} points to a restricted address`);
  }

  const isProd = process.env.NODE_ENV === 'production';
  if (
    isProd &&
    (lower === 'localhost' || lower.startsWith('127.') || lower === '::1')
  ) {
    throw new BadRequestException(
      `${label} cannot target loopback addresses in production`,
    );
  }

  const isIp = net.isIP(host) !== 0;
  const isHostname =
    /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(
      host,
    );

  if (!isIp && !isHostname) {
    throw new BadRequestException(`${label} must be a valid FQDN or IP address`);
  }

  return host;
}

/**
 * Normalizes and validates a base URL (e.g. Proxmox API URL: https://192.168.1.10:8006).
 */
export function assertSafeBaseUrl(rawUrl: string, label = 'API URL'): string {
  let parsed: URL;
  try {
    const withScheme = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    parsed = new URL(withScheme);
  } catch {
    throw new BadRequestException(`${label} must be a valid HTTP(S) URL`);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException(`${label} must use http or https protocol`);
  }
  if (parsed.username || parsed.password) {
    throw new BadRequestException(`${label} must not embed credentials`);
  }

  assertSafeHost(parsed.hostname, label);

  if (parsed.port) {
    const portNum = Number(parsed.port);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      throw new BadRequestException(`${label} contains an invalid port`);
    }
  }

  return `${parsed.protocol}//${parsed.host}`;
}

/**
 * Executes an HTTP(S) request using a scoped per-call Agent so verifySsl never leaks globally.
 */
export async function scopedHttpRequest(
  opts: ScopedHttpRequestOptions,
): Promise<ScopedHttpResponse> {
  const parsed = new URL(opts.url);
  assertSafeHost(parsed.hostname, 'Target host');

  const timeoutMs = opts.timeoutMs ?? EXTERNAL_API_TIMEOUT_MS;
  const startedAt = Date.now();

  return new Promise<ScopedHttpResponse>((resolve, reject) => {
    const isHttps = parsed.protocol === 'https:';
    const agent = isHttps
      ? new https.Agent({
          rejectUnauthorized: opts.verifySsl,
          keepAlive: false,
        })
      : undefined;

    const transport = isHttps ? https : http;
    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: opts.method,
        headers: {
          ...opts.headers,
          ...(opts.body
            ? { 'Content-Length': Buffer.byteLength(opts.body).toString() }
            : {}),
        },
        agent,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2MB cap to prevent memory exhaustion

        res.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            req.destroy(new Error('RESPONSE_TOO_LARGE'));
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString('utf8'),
            latencyMs: Date.now() - startedAt,
          });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error('ETIMEDOUT'));
    });

    req.on('error', (err: NodeJS.ErrnoException) => {
      // Never propagate URL/query string into the error object
      const safeErr = new Error(err.code || err.message || 'NETWORK_ERROR');
      (safeErr as NodeJS.ErrnoException).code = err.code;
      reject(safeErr);
    });

    if (opts.body) {
      req.write(opts.body);
    }
    req.end();
  });
}

/**
 * Maps raw socket/TLS errors to clean, administrator-friendly diagnostic messages.
 */
export function mapNetworkErrorMessage(err: unknown, targetLabel: string): string {
  const code = (err as NodeJS.ErrnoException)?.code || (err as Error)?.message || '';
  if (code.includes('ECONNREFUSED')) {
    return `Connection refused by ${targetLabel}. Verify the host, port, and firewall rules.`;
  }
  if (code.includes('ETIMEDOUT') || code.includes('ABORT')) {
    return `Connection to ${targetLabel} timed out after 8 seconds. Check firewall or network routing.`;
  }
  if (code.includes('ENOTFOUND') || code.includes('EAI_AGAIN')) {
    return `Unable to resolve hostname for ${targetLabel}. Check DNS or use an IP address.`;
  }
  if (
    code.includes('DEPTH_ZERO_SELF_SIGNED_CERT') ||
    code.includes('SELF_SIGNED_CERT') ||
    code.includes('CERT_HAS_EXPIRED') ||
    code.includes('UNABLE_TO_VERIFY_LEAF_SIGNATURE') ||
    code.includes('ERR_TLS_CERT_ALTNAME_INVALID')
  ) {
    return `TLS certificate verification failed for ${targetLabel}. Install a valid certificate or disable Verify SSL for self-signed certs.`;
  }
  return `Unable to reach ${targetLabel}. Verify network connectivity and credentials.`;
}