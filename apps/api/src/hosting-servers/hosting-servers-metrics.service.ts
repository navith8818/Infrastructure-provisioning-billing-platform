// apps/api/src/hosting-servers/hosting-servers-metrics.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RecordServerMetricDto } from './dto/record-server-metric.dto.js';

@Injectable()
export class HostingServersMetricsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Records a snapshot metric for a server without fabricating missing values
   */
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

    // Update current snapshot on server for instant lookups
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

  /**
   * Retrieves historical metrics aggregated into consistent time intervals
   */
  async getHistoricalMetrics(
    serverId: string,
    timeRange: '24h' | '7d' | '30d' | '90d' = '24h'
  ) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id: serverId },
    });
    if (!server) throw new NotFoundException('Hosting server not found');

    const now = Date.now();
    let durationMs: number;
    let bucketMs: number;

    switch (timeRange) {
      case '24h':
        durationMs = 24 * 60 * 60 * 1000;
        bucketMs = 60 * 60 * 1000; // 1 hour per bucket (24 buckets)
        break;
      case '7d':
        durationMs = 7 * 24 * 60 * 60 * 1000;
        bucketMs = 4 * 60 * 60 * 1000; // 4 hours per bucket (42 buckets)
        break;
      case '30d':
        durationMs = 30 * 24 * 60 * 60 * 1000;
        bucketMs = 24 * 60 * 60 * 1000; // 1 day per bucket (30 buckets)
        break;
      case '90d':
        durationMs = 90 * 24 * 60 * 60 * 1000;
        bucketMs = 24 * 60 * 60 * 1000; // 1 day per bucket (90 buckets)
        break;
    }

    const startTime = new Date(now - durationMs);

    const rawMetrics = await this.prisma.hostingServerMetric.findMany({
      where: {
        hostingServerId: serverId,
        recordedAt: { gte: startTime },
      },
      orderBy: { recordedAt: 'asc' },
    });

    // Time-bucket aggregation
    const bucketsCount = Math.ceil(durationMs / bucketMs);
    const series = [];

    for (let i = 0; i < bucketsCount; i++) {
      const bStart = new Date(startTime.getTime() + i * bucketMs);
      const bEnd = new Date(bStart.getTime() + bucketMs);

      const inBucket = rawMetrics.filter(
        (m) => m.recordedAt >= bStart && m.recordedAt < bEnd
      );

      if (inBucket.length === 0) {
        series.push({
          timestamp: bStart.toISOString(),
          label:
            timeRange === '24h'
              ? bStart.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
              : bStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          cpuUsagePercent: null,
          memoryUsagePercent: null,
          diskUsagePercent: null,
          usedMemoryGB: null,
          usedDiskGB: null,
          activeHostingAccounts: null,
        });
      } else {
        const avgCpu =
          inBucket.filter((m) => m.cpuUsagePercent !== null).length > 0
            ? Math.round(
                (inBucket.reduce((s, m) => s + (m.cpuUsagePercent || 0), 0) /
                  inBucket.filter((m) => m.cpuUsagePercent !== null).length) *
                  10
              ) / 10
            : null;

        const avgRam =
          inBucket.filter((m) => m.memoryUsagePercent !== null).length > 0
            ? Math.round(
                (inBucket.reduce((s, m) => s + (m.memoryUsagePercent || 0), 0) /
                  inBucket.filter((m) => m.memoryUsagePercent !== null).length) *
                  10
              ) / 10
            : null;

        const avgDisk =
          inBucket.filter((m) => m.diskUsagePercent !== null).length > 0
            ? Math.round(
                (inBucket.reduce((s, m) => s + (m.diskUsagePercent || 0), 0) /
                  inBucket.filter((m) => m.diskUsagePercent !== null).length) *
                  10
              ) / 10
            : null;

        const lastAccountCount = inBucket[inBucket.length - 1].activeHostingAccounts;

        series.push({
          timestamp: bStart.toISOString(),
          label:
            timeRange === '24h'
              ? bStart.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
              : bStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          cpuUsagePercent: avgCpu,
          memoryUsagePercent: avgRam,
          diskUsagePercent: avgDisk,
          activeHostingAccounts: lastAccountCount,
        });
      }
    }

    return {
      serverId: server.id,
      serverName: server.name,
      timeRange,
      series,
    };
  }
}