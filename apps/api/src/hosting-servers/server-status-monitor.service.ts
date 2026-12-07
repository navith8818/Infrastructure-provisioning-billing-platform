// apps/api/src/hosting-servers/server-status-monitor.service.ts
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import {
  ConnectionStatus,
  HealthStatus,
  HypervisorType,
  ProviderType,
  ServerStatus,
} from '@prisma/client';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { ServerCryptoService } from './credentials/server-crypto.service.js';
import { HestiaProviderService } from './providers/hestia/hestia-provider.service.js';
import { WhmProviderService } from './providers/whm/whm-provider.service.js';
import { HostingServersMetricsService } from './hosting-servers-metrics.service.js';

export interface ServerStatusChangeEvent {
  id: string;
  serverId: string;
  serverName: string;
  hostname: string;
  previousStatus: ServerStatus;
  newStatus: ServerStatus;
  reason: string;
  source: 'MONITOR' | 'MANUAL';
  changedAt: string;
}

@Injectable()
export class ServerStatusMonitorService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ServerStatusMonitorService.name);

  private readonly POLL_INTERVAL_MS = 60_000; // Check servers every 60s
  private readonly INITIAL_DELAY_MS = 10_000; // Wait 10s after boot
  private readonly FAILURES_BEFORE_OFFLINE = 2; // Anti-flapping threshold
  private readonly MAX_EVENTS = 50;

  private initialTimer: NodeJS.Timeout | null = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private isPolling = false;

  // Consecutive failure counter per serverId (anti-flapping)
  private readonly failureCounts = new Map<string, number>();
  // Bounded ring buffer of recent status transitions
  private readonly events: ServerStatusChangeEvent[] = [];

  constructor(
    private prisma: PrismaService,
    private cryptoService: ServerCryptoService,
    private hestiaService: HestiaProviderService,
    private whmService: WhmProviderService,
    private metricsService: HostingServersMetricsService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;

    this.initialTimer = setTimeout(() => {
      void this.runHealthCycle();
      this.pollTimer = setInterval(() => {
        void this.runHealthCycle();
      }, this.POLL_INTERVAL_MS);
    }, this.INITIAL_DELAY_MS);
  }

  onModuleDestroy() {
    if (this.initialTimer) clearTimeout(this.initialTimer);
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  /**
   * Records a status change event so all open admin tabs display the top popup
   */
  emitStatusChange(params: {
    serverId: string;
    serverName: string;
    hostname: string;
    previousStatus: ServerStatus;
    newStatus: ServerStatus;
    reason: string;
    source: 'MONITOR' | 'MANUAL';
  }): ServerStatusChangeEvent {
    const event: ServerStatusChangeEvent = {
      id: crypto.randomUUID(),
      ...params,
      changedAt: new Date().toISOString(),
    };

    this.events.push(event);
    if (this.events.length > this.MAX_EVENTS) {
      this.events.shift();
    }

    this.logger.log(
      `Server "${event.serverName}" status changed: ${event.previousStatus} -> ${event.newStatus} (${event.source})`,
    );

    return event;
  }

  /**
   * Returns status change events strictly newer than `sinceIso`
   */
  getEventsSince(sinceIso?: string): {
    serverTime: string;
    events: ServerStatusChangeEvent[];
  } {
    const serverTime = new Date().toISOString();
    if (!sinceIso) {
      return { serverTime, events: [] };
    }

    const sinceMs = Date.parse(sinceIso);
    if (Number.isNaN(sinceMs)) {
      return { serverTime, events: [] };
    }

    const matched = this.events.filter(
      (evt) => Date.parse(evt.changedAt) > sinceMs,
    );
    return { serverTime, events: matched };
  }

  /**
   * Runs one full non-overlapping health & telemetry cycle across all monitored servers
   */
  async runHealthCycle(): Promise<void> {
    if (this.isPolling) return;
    this.isPolling = true;

    try {
      // Only monitor ACTIVE or OFFLINE servers; never touch MAINTENANCE or DISABLED
      const servers = await this.prisma.hostingServer.findMany({
        where: {
          status: { in: [ServerStatus.ACTIVE, ServerStatus.OFFLINE] },
          credential: {
            isNot: null,
          },
        },
        include: { credential: true },
      });

      await Promise.allSettled(
        servers.map((server) => this.checkSingleServer(server)),
      );
    } catch (err) {
      this.logger.error(
        `Server health cycle error: ${err instanceof Error ? err.message : 'Unknown error'}`,
      );
    } finally {
      this.isPolling = false;
    }
  }

  private async checkSingleServer(server: any): Promise<void> {
    if (
      !server.credential?.apiAccessKeyEncrypted ||
      !server.credential?.apiSecretEncrypted
    ) {
      return;
    }

    const startedAt = new Date();
    const accessKey = this.cryptoService.decrypt(
      server.credential.apiAccessKeyEncrypted,
    );
    const secret = this.cryptoService.decrypt(
      server.credential.apiSecretEncrypted,
    );

    const isWhm =
      server.providerType === ProviderType.WHM ||
      server.providerType === ProviderType.CPANEL ||
      server.providerType === ProviderType.WHM_CPANEL;

    const result = isWhm
      ? await this.whmService.testConnection({
          hostname: server.hostname,
          apiPort: server.apiPort,
          username: accessKey,
          apiToken: secret,
          verifySsl: server.verifySsl,
        })
      : await this.hestiaService.testConnection({
          hostname: server.hostname,
          apiPort: server.apiPort,
          accessKey,
          secretKey: secret,
          verifySsl: server.verifySsl,
        });

    const completedAt = new Date();
    let nextStatus: ServerStatus = server.status;

    if (result.connected) {
      this.failureCounts.set(server.id, 0);
      if (server.status === ServerStatus.OFFLINE) {
        nextStatus = ServerStatus.ACTIVE;
      }
    } else {
      const fails = (this.failureCounts.get(server.id) ?? 0) + 1;
      this.failureCounts.set(server.id, fails);
      if (
        fails >= this.FAILURES_BEFORE_OFFLINE &&
        server.status === ServerStatus.ACTIVE
      ) {
        nextStatus = ServerStatus.OFFLINE;
      }
    }

    const statusChanged = nextStatus !== server.status;

    await this.prisma.hostingServer.update({
      where: { id: server.id },
      data: {
        status: nextStatus,
        connectionStatus: result.connected
          ? ConnectionStatus.CONNECTED
          : ConnectionStatus.FAILED,
        healthStatus: result.connected
          ? HealthStatus.HEALTHY
          : HealthStatus.CRITICAL,
        lastConnectionTestAt: completedAt,
        lastHealthCheckAt: completedAt,
      },
    });

    // Write SyncLog only when status changes (avoids bloating the DB every minute)
    if (statusChanged) {
      await this.prisma.hostingServerSyncLog.create({
        data: {
          hostingServerId: server.id,
          operation: 'AUTO_HEALTH_CHECK',
          status: result.connected ? 'SUCCESS' : 'FAILED',
          message: result.message,
          startedAt,
          completedAt,
        },
      });

      this.emitStatusChange({
        serverId: server.id,
        serverName: server.name,
        hostname: server.hostname,
        previousStatus: server.status,
        newStatus: nextStatus,
        reason: result.connected
          ? `Server is back online (${result.latencyMs}ms)`
          : result.message,
        source: 'MONITOR',
      });
    }

    // If reachable and Proxmox/Virtualizor is attached, also refresh live CPU/RAM/Disk snapshot
    if (result.connected && server.hypervisorType !== HypervisorType.NONE) {
      await this.metricsService
        .getLiveNormalizedMetrics(server.id, true)
        .catch(() => {});
    }
  }
}