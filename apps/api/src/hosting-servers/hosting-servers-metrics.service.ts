// apps/api/src/hosting-servers/hosting-servers-metrics.service.ts
import { Injectable, NotFoundException, BadGatewayException } from '@nestjs/common';
import {
  ConnectionStatus,
  HealthStatus,
  HypervisorType,
  ProviderType,
  ServerStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { ServerCryptoService } from './credentials/server-crypto.service.js';
import {
  HestiaProviderService,
  HestiaServiceState,
} from './providers/hestia/hestia-provider.service.js';
import { ProxmoxProviderService } from './providers/hypervisor/proxmox-provider.service.js';
import { VirtualizorProviderService } from './providers/hypervisor/virtualizor-provider.service.js';
import { RecordServerMetricDto } from './dto/record-server-metric.dto.js';
import { TtlCache } from './utils/ttl-cache.util.js';

export interface UnifiedServerMetricsDto {
  source: 'PROXMOX_VE' | 'VIRTUALIZOR' | 'HESTIACP';
  status: string;
  cpuCores?: number | null;
  cpuPercent: number | null;
  ramUsedMb: number | null;
  ramTotalMb: number | null;
  diskUsedGb: number | null;
  diskTotalGb: number | null;
  netInBytes: number | null;
  netOutBytes: number | null;
  uptimeSeconds: number | null;
  loadAverage?: string | null;
  services?: HestiaServiceState[];
  collectedAt: string;
}

@Injectable()
export class HostingServersMetricsService {
  private readonly liveMetricsCache = new TtlCache<UnifiedServerMetricsDto>(45_000);

  constructor(
    private prisma: PrismaService,
    private cryptoService: ServerCryptoService,
    private hestiaService: HestiaProviderService,
    private proxmoxService: ProxmoxProviderService,
    private virtualizorService: VirtualizorProviderService,
  ) {}

    /**
   * Persists a live telemetry snapshot to HostingServer and HostingServerMetric
   */
  private async persistSnapshot(
    serverId: string,
    metrics: UnifiedServerMetricsDto,
  ): Promise<void> {
    const usedMemoryGB =
      metrics.ramUsedMb !== null
        ? Math.round((metrics.ramUsedMb / 1024) * 100) / 100
        : null;
    const totalMemoryGB =
      metrics.ramTotalMb !== null && metrics.ramTotalMb > 0
        ? Math.round((metrics.ramTotalMb / 1024) * 100) / 100
        : null;
    const memoryUsagePercent =
      metrics.ramUsedMb !== null &&
      metrics.ramTotalMb !== null &&
      metrics.ramTotalMb > 0
        ? Math.round((metrics.ramUsedMb / metrics.ramTotalMb) * 1000) / 10
        : null;

    const usedDiskGB = metrics.diskUsedGb;
    const totalDiskGB =
      metrics.diskTotalGb !== null && metrics.diskTotalGb > 0
        ? metrics.diskTotalGb
        : null;
    const diskUsagePercent =
      usedDiskGB !== null && totalDiskGB !== null && totalDiskGB > 0
        ? Math.round((usedDiskGB / totalDiskGB) * 1000) / 10
        : null;

    const isCritical =
      (metrics.cpuPercent !== null && metrics.cpuPercent >= 90) ||
      (memoryUsagePercent !== null && memoryUsagePercent >= 90);
    const isWarning =
      (metrics.cpuPercent !== null && metrics.cpuPercent >= 75) ||
      (memoryUsagePercent !== null && memoryUsagePercent >= 75);

    const healthStatus = isCritical
      ? HealthStatus.CRITICAL
      : isWarning
        ? HealthStatus.WARNING
        : HealthStatus.HEALTHY;

    await this.prisma.$transaction([
      this.prisma.hostingServerMetric.create({
        data: {
          hostingServerId: serverId,
          cpuUsagePercent: metrics.cpuPercent,
          memoryUsagePercent,
          diskUsagePercent,
          usedMemoryGB,
          usedDiskGB,
          uptimeSeconds:
            metrics.uptimeSeconds !== null
              ? BigInt(Math.floor(metrics.uptimeSeconds))
              : null,
        },
      }),
      this.prisma.hostingServer.update({
        where: { id: serverId },
        data: {
          ...(metrics.cpuPercent !== null ? { cpuUsagePct: metrics.cpuPercent } : {}),
          ...(usedMemoryGB !== null ? { ramUsageGb: usedMemoryGB } : {}),
          ...(totalMemoryGB !== null ? { totalMemoryGB } : {}),
          ...(usedDiskGB !== null ? { storageUsageGb: usedDiskGB } : {}),
          ...(totalDiskGB !== null ? { totalDiskGB } : {}),
          ...('cpuCores' in metrics && typeof (metrics as any).cpuCores === 'number'
            ? { cpuCores: (metrics as any).cpuCores }
            : {}),
          connectionStatus: ConnectionStatus.CONNECTED,
          healthStatus,
          lastHealthCheckAt: new Date(),
        },
      }),
    ]);
  }

  /**
   * Refreshes all ACTIVE servers that have a hypervisor configured.
   * Safe for dashboard calls: respects the 45s TTL cache and never throws if a node is unreachable.
   */
  async syncAllTelemetryServers(): Promise<void> {
    const servers = await this.prisma.hostingServer.findMany({
      where: {
        status: ServerStatus.ACTIVE,
        hypervisorType: { not: HypervisorType.NONE },
      },
      select: { id: true },
    });

    await Promise.allSettled(
      servers.map((s) => this.getLiveNormalizedMetrics(s.id, false)),
    );
  }

  /**
   * GET /admin/servers/:id/metrics — Unified live performance metrics with 45s TTL cache
   */
  async getLiveNormalizedMetrics(
    serverId: string,
    forceRefresh = false,
  ): Promise<UnifiedServerMetricsDto> {
    const cacheKey = `srv-metrics:${serverId}`;
    if (!forceRefresh) {
      const cached = this.liveMetricsCache.get(cacheKey);
      if (cached) return cached;
    }

    const server = await this.prisma.hostingServer.findUnique({
      where: { id: serverId },
      include: { credential: true },
    });
    if (!server) throw new NotFoundException('Hosting server not found');

    const isHestia =
      server.providerType === ProviderType.HESTIACP ||
      server.providerType === ProviderType.HESTIA;

    const getHestiaServicesSafe = async (): Promise<HestiaServiceState[] | undefined> => {
      if (
        !isHestia ||
        !server.credential?.apiAccessKeyEncrypted ||
        !server.credential?.apiSecretEncrypted
      ) {
        return undefined;
      }
      return this.hestiaService.getSystemServices({
        hostname: server.hostname,
        apiPort: server.apiPort,
        accessKey: this.cryptoService.decrypt(server.credential.apiAccessKeyEncrypted),
        secretKey: this.cryptoService.decrypt(server.credential.apiSecretEncrypted),
        verifySsl: server.verifySsl,
      });
    };

    try {
      let unified: UnifiedServerMetricsDto;

      // Priority 1: Proxmox VE Hypervisor Telemetry
      if (
        server.hypervisorType === HypervisorType.PROXMOX_VE &&
        server.hypervisorConfig &&
        server.credential?.hypervisorAccessKeyEncrypted &&
        server.credential?.hypervisorSecretEncrypted
      ) {
        const cfg = server.hypervisorConfig as Record<string, any>;
        const [{ metrics }, services] = await Promise.all([
          this.proxmoxService.getMetrics({
            host: cfg.host,
            node: cfg.node,
            vmType: cfg.vmType ?? 'qemu',
            vmId: Number(cfg.vmId),
            tokenId: this.cryptoService.decrypt(
              server.credential.hypervisorAccessKeyEncrypted,
            ),
            tokenSecret: this.cryptoService.decrypt(
              server.credential.hypervisorSecretEncrypted,
            ),
            verifySsl: Boolean(cfg.verifySsl),
          }),
          getHestiaServicesSafe(),
        ]);

        unified = {
          source: 'PROXMOX_VE',
          ...metrics,
          services,
          collectedAt: new Date().toISOString(),
        };
      }
      // Priority 2: Virtualizor Hypervisor Telemetry
      else if (
        server.hypervisorType === HypervisorType.VIRTUALIZOR &&
        server.hypervisorConfig &&
        server.credential?.hypervisorAccessKeyEncrypted &&
        server.credential?.hypervisorSecretEncrypted
      ) {
        const cfg = server.hypervisorConfig as Record<string, any>;
        const [{ metrics }, services] = await Promise.all([
          this.virtualizorService.getMetrics({
            host: cfg.host,
            port: Number(cfg.port ?? 4085),
            apiMode: cfg.apiMode === 'ENDUSER' ? 'ENDUSER' : 'ADMIN',
            vpsId: Number(cfg.vpsId),
            apiKey: this.cryptoService.decrypt(
              server.credential.hypervisorAccessKeyEncrypted,
            ),
            apiPass: this.cryptoService.decrypt(
              server.credential.hypervisorSecretEncrypted,
            ),
            verifySsl: Boolean(cfg.verifySsl),
          }),
          getHestiaServicesSafe(),
        ]);

        unified = {
          source: 'VIRTUALIZOR',
          ...metrics,
          services,
          collectedAt: new Date().toISOString(),
        };
      }
      // Priority 3: Fallback to HestiaCP system info + services
      else if (
        isHestia &&
        server.credential?.apiAccessKeyEncrypted &&
        server.credential?.apiSecretEncrypted
      ) {
        const hestiaMetrics = await this.hestiaService.getSystemMetrics({
          hostname: server.hostname,
          apiPort: server.apiPort,
          accessKey: this.cryptoService.decrypt(server.credential.apiAccessKeyEncrypted),
          secretKey: this.cryptoService.decrypt(server.credential.apiSecretEncrypted),
          verifySsl: server.verifySsl,
        });

        unified = {
          source: 'HESTIACP',
          ...hestiaMetrics,
          collectedAt: new Date().toISOString(),
        };
      } else {
        throw new BadGatewayException(
          'No telemetry source credentials are configured for this server.',
        );
      }

      await this.persistSnapshot(server.id, unified);
      this.liveMetricsCache.set(cacheKey, unified);
      return unified;
    } catch (err) {
      if (err instanceof BadGatewayException || err instanceof NotFoundException) {
        throw err;
      }
      throw new BadGatewayException(
        err instanceof Error ? err.message : 'Failed to collect server telemetry',
      );
    }
  }

  // Keep your existing recordMetric(...) and getHistoricalMetrics(...) methods below unchanged
  async recordMetric(serverId: string, dto: RecordServerMetricDto) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id: serverId },
    });
    if (!server) throw new NotFoundException('Hosting server not found');

    const metric = await this.prisma.hostingServerMetric.create({
      data: {
        hostingServerId: serverId,
        cpuUsagePercent: dto.cpuUsagePercent ?? null,
        memoryUsagePercent: dto.memoryUsagePercent ?? null,
        diskUsagePercent: dto.diskUsagePercent ?? null,
        usedMemoryGB: dto.usedMemoryGB ?? null,
        usedDiskGB: dto.usedDiskGB ?? null,
        uptimeSeconds: dto.uptimeSeconds ? BigInt(Math.floor(dto.uptimeSeconds)) : null,
        activeHostingAccounts: dto.activeHostingAccounts ?? null,
        activeWebDomains: dto.activeWebDomains ?? null,
      },
    });

    await this.prisma.hostingServer.update({
      where: { id: serverId },
      data: {
        accountsCount: dto.activeHostingAccounts ?? server.accountsCount,
        cpuUsagePct: dto.cpuUsagePercent ?? server.cpuUsagePct,
        ramUsageGb: dto.usedMemoryGB ?? server.ramUsageGb,
        storageUsageGb: dto.usedDiskGB ?? server.storageUsageGb,
        lastHealthCheckAt: new Date(),
      },
    });

    return {
      success: true,
      data: {
        ...metric,
        uptimeSeconds: metric.uptimeSeconds ? Number(metric.uptimeSeconds) : null,
      },
    };
  }

  async getHistoricalMetrics(
    serverId: string,
    timeRange: '24h' | '7d' | '30d' | '90d' = '24h',
  ) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id: serverId },
    });
    if (!server) throw new NotFoundException('Hosting server not found');

    const now = Date.now();
    const ranges = {
      '24h': { durationMs: 24 * 3600_000, bucketMs: 3600_000 },
      '7d': { durationMs: 7 * 86400_000, bucketMs: 4 * 3600_000 },
      '30d': { durationMs: 30 * 86400_000, bucketMs: 86400_000 },
      '90d': { durationMs: 90 * 86400_000, bucketMs: 86400_000 },
    };
    const { durationMs, bucketMs } = ranges[timeRange];
    const startTime = new Date(now - durationMs);

    const rawMetrics = await this.prisma.hostingServerMetric.findMany({
      where: { hostingServerId: serverId, recordedAt: { gte: startTime } },
      orderBy: { recordedAt: 'asc' },
    });

    const bucketsCount = Math.ceil(durationMs / bucketMs);
    const series = [];

    for (let i = 0; i < bucketsCount; i++) {
      const bStart = new Date(startTime.getTime() + i * bucketMs);
      const bEnd = new Date(bStart.getTime() + bucketMs);
      const inBucket = rawMetrics.filter(
        (m) => m.recordedAt >= bStart && m.recordedAt < bEnd,
      );

      const avg = (getter: (m: any) => number | null) => {
        const vals = inBucket.map(getter).filter((v): v is number => v !== null);
        if (!vals.length) return null;
        return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
      };

      series.push({
        timestamp: bStart.toISOString(),
        label:
          timeRange === '24h'
            ? bStart.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
            : bStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        cpuUsagePercent: avg((m) => m.cpuUsagePercent),
        memoryUsagePercent: avg((m) => m.memoryUsagePercent),
        diskUsagePercent: avg((m) => m.diskUsagePercent),
        activeHostingAccounts: inBucket.length
          ? inBucket[inBucket.length - 1].activeHostingAccounts
          : null,
      });
    }

    return { serverId: server.id, serverName: server.name, timeRange, series };
  }
}