// apps/api/src/hosting-servers/hosting-servers.service.ts
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import {
  ServerStatus,
  ConnectionStatus,
  HealthStatus,
  ProviderType,
  ServerType,
  HypervisorType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { ServerCryptoService } from './credentials/server-crypto.service.js';
import { HestiaProviderService } from './providers/hestia/hestia-provider.service.js';
import { WhmProviderService } from './providers/whm/whm-provider.service.js';
import { ProxmoxProviderService } from './providers/hypervisor/proxmox-provider.service.js';
import { VirtualizorProviderService } from './providers/hypervisor/virtualizor-provider.service.js';
import { isServerCompatibleWithGroup } from '../server-groups/server-groups.utils.js';
import {
  CreateServerDto,
  UpdateServerDto,
  TestPanelConnectionDto,
  TestHypervisorConnectionDto,
  HypervisorInputDto,
} from './dto/server-form.dto.js';
import { assertSafeBaseUrl, assertSafeHost } from './utils/safe-http.util.js';

export interface AdminActor {
  sub: string;
  email?: string;
  role?: string;
}

@Injectable()
export class HostingServersService {
  constructor(
    private prisma: PrismaService,
    private cryptoService: ServerCryptoService,
    private hestiaService: HestiaProviderService,
    private whmService: WhmProviderService,
    private proxmoxService: ProxmoxProviderService,
    private virtualizorService: VirtualizorProviderService,
  ) {}

  private defaultVerifySsl(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  private normalizeProvider(provider: ProviderType): 'HESTIACP' | 'WHM_CPANEL' {
    if (
      provider === ProviderType.WHM ||
      provider === ProviderType.CPANEL ||
      provider === ProviderType.WHM_CPANEL
    ) {
      return 'WHM_CPANEL';
    }
    return 'HESTIACP';
  }

  private defaultApiPort(provider: ProviderType): number {
    return this.normalizeProvider(provider) === 'WHM_CPANEL' ? 2087 : 8083;
  }

  private buildHypervisorMetadata(
    hypervisorType: HypervisorType,
    input?: HypervisorInputDto,
  ): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
    if (hypervisorType === HypervisorType.NONE || !input) {
      return Prisma.JsonNull;
    }

    if (hypervisorType === HypervisorType.PROXMOX_VE) {
      if (!input.host || !input.node || !input.vmId) {
        throw new BadRequestException(
          'Proxmox VE requires API URL, Node Name, and VM / CT ID.',
        );
      }
      return {
        host: assertSafeBaseUrl(input.host, 'Proxmox API URL'),
        node: input.node.trim(),
        vmId: input.vmId,
        vmType: input.vmType ?? 'qemu',
        verifySsl: input.verifySsl ?? this.defaultVerifySsl(),
      };
    }

    if (hypervisorType === HypervisorType.VIRTUALIZOR) {
      if (!input.host || !input.vpsId) {
        throw new BadRequestException('Virtualizor requires Host and VPS ID.');
      }
      const apiMode = input.apiMode ?? 'ADMIN';
      return {
        apiMode,
        host: assertSafeHost(input.host, 'Virtualizor host'),
        port: input.port ?? (apiMode === 'ENDUSER' ? 4083 : 4085),
        vpsId: input.vpsId,
        verifySsl: input.verifySsl ?? this.defaultVerifySsl(),
      };
    }

    return Prisma.JsonNull;
  }

  /**
   * Sanitizes server representation so raw secrets NEVER leave the backend.
   */
  private sanitizeServer(server: any) {
    const { credential, metrics, ...safeServer } = server;
    const ns = Array.isArray(safeServer.nameservers)
      ? safeServer.nameservers
      : [];

    return {
      ...safeServer,
      ...(Array.isArray(metrics)
        ? {
            metrics: metrics.map((m: any) => ({
              ...m,
              uptimeSeconds:
                m.uptimeSeconds !== null && m.uptimeSeconds !== undefined
                  ? Number(m.uptimeSeconds)
                  : null,
            })),
          }
        : {}),
      maxAccounts:
        safeServer.maxHostingAccounts ?? safeServer.accountsLimit ?? 100,
      ns1: ns[0] ?? 'ns1.serversalad.com',
      ns2: ns[1] ?? 'ns2.serversalad.com',
      hasCredentialsConfigured: Boolean(credential?.apiSecretEncrypted),
      hasPanelCredentials: Boolean(credential?.apiSecretEncrypted),
      hasHypervisorCredentials: Boolean(credential?.hypervisorSecretEncrypted),
      panelKeyPrefix: credential?.panelKeyPrefix ?? null,
      hypervisorKeyPrefix: credential?.hypervisorKeyPrefix ?? null,
    };
  }

  private async recordAuditLog(
    actor: AdminActor,
    action: string,
    entityId: string,
    metadata: Record<string, unknown>,
  ) {
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.sub,
        actorEmail: actor.email ?? null,
        actorRole: actor.role ?? null,
        action,
        entityType: 'HostingServer',
        entityId,
        metadata: metadata as Prisma.InputJsonValue,
      },
    });
  }

  async getServerGroups() {
    return this.prisma.serverGroup.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        region: true,
        description: true,
        providerType: true,
      },
    });
  }

  private async assertGroupCompatible(
    serverGroupId: string,
    serverProvider: ProviderType,
  ) {
    const group = await this.prisma.serverGroup.findUnique({
      where: { id: serverGroupId },
      select: { id: true, name: true, providerType: true },
    });
    if (!group) {
      throw new BadRequestException('Selected server group does not exist.');
    }
    if (!isServerCompatibleWithGroup(group.providerType, serverProvider)) {
      throw new BadRequestException(
        `Server provider (${serverProvider}) is incompatible with server group "${group.name}" (${group.providerType}).`,
      );
    }
  }

  async getAllServers() {
    const servers = await this.prisma.hostingServer.findMany({
      include: {
        serverGroup: { select: { id: true, name: true, region: true } },
        credential: {
          select: {
            id: true,
            apiSecretEncrypted: true,
            hypervisorSecretEncrypted: true,
            panelKeyPrefix: true,
            hypervisorKeyPrefix: true,
          },
        },
        metrics: {
          take: 1,
          orderBy: { recordedAt: 'desc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    return servers.map((s) => this.sanitizeServer(s));
  }

  async getServerById(id: string) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id },
      include: {
        serverGroup: { select: { id: true, name: true, region: true } },
        credential: {
          select: {
            id: true,
            apiSecretEncrypted: true,
            hypervisorSecretEncrypted: true,
            panelKeyPrefix: true,
            hypervisorKeyPrefix: true,
          },
        },
        metrics: {
          take: 5,
          orderBy: { recordedAt: 'desc' },
        },
        syncLogs: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!server) throw new NotFoundException('Hosting server not found');
    return this.sanitizeServer(server);
  }

  async createServer(dto: CreateServerDto, actor: AdminActor) {
    const safeHost = assertSafeHost(dto.hostname, 'Hostname or IP');
    const existing = await this.prisma.hostingServer.findUnique({
      where: { hostname: safeHost },
    });
    if (existing) {
      throw new ConflictException(
        `Server with hostname ${safeHost} already exists`,
      );
    }

    const normalizedProvider = this.normalizeProvider(dto.providerType);
    const apiPort = dto.apiPort ?? this.defaultApiPort(dto.providerType);

    // Validate required Section B credentials on create
    const panelAccessKey =
      normalizedProvider === 'HESTIACP'
        ? dto.accessKey?.trim()
        : dto.username?.trim();
    const panelSecret =
      normalizedProvider === 'HESTIACP'
        ? dto.secretKey?.trim()
        : dto.apiToken?.trim();

    if (!panelAccessKey || !panelSecret) {
      throw new BadRequestException(
        normalizedProvider === 'HESTIACP'
          ? 'HestiaCP Access Key and Secret Key are required.'
          : 'WHM Username and API Token are required.',
      );
    }

    // Validate optional Section C hypervisor credentials if enabled
    const hypervisorType = dto.hypervisorType ?? HypervisorType.NONE;
    const hypervisorMeta = this.buildHypervisorMetadata(
      hypervisorType,
      dto.hypervisor,
    );
    let hvAccessKey: string | null = null;
    let hvSecret: string | null = null;

    if (hypervisorType === HypervisorType.PROXMOX_VE) {
      hvAccessKey = dto.hypervisor?.tokenId?.trim() || null;
      hvSecret = dto.hypervisor?.tokenSecret?.trim() || null;
      if (!hvAccessKey || !hvSecret) {
        throw new BadRequestException(
          'Proxmox API Token ID and API Token Secret are required when Proxmox VE is selected.',
        );
      }
    } else if (hypervisorType === HypervisorType.VIRTUALIZOR) {
      hvAccessKey = dto.hypervisor?.apiKey?.trim() || null;
      hvSecret = dto.hypervisor?.apiPass?.trim() || null;
      if (!hvAccessKey || !hvSecret) {
        throw new BadRequestException(
          'Virtualizor API Key and API Password are required when Virtualizor is selected.',
        );
      }
    }

    const maxAccounts = dto.maxAccounts ?? 100;
    const verifySsl = dto.verifySsl ?? this.defaultVerifySsl();
    const allocationEnabled = dto.allocationEnabled ?? true;
    const nameservers = [
      dto.ns1?.trim() || 'ns1.serversalad.com',
      dto.ns2?.trim() || 'ns2.serversalad.com',
    ];
    const panelUrl = `https://${safeHost}:${apiPort}`;
    const apiEndpoint =
      normalizedProvider === 'HESTIACP'
        ? `${panelUrl}/api/`
        : `${panelUrl}/json-api/`;

    const canonicalProvider =
      normalizedProvider === 'HESTIACP'
        ? ProviderType.HESTIACP
        : ProviderType.WHM_CPANEL;

    if (dto.serverGroupId) {
      await this.assertGroupCompatible(dto.serverGroupId, canonicalProvider);
    }

    const server = await this.prisma.$transaction(async (tx) => {
      const created = await tx.hostingServer.create({
        data: {
          name: dto.name.trim(),
          hostname: safeHost,
          ipAddress: dto.publicIp?.trim() || safeHost,
          publicIp: dto.publicIp?.trim() || null,
          apiPort,
          verifySsl,
          nameservers,
          defaultPackage: dto.defaultPackage?.trim() || 'default',
          location: dto.location?.trim() || null,
          providerType: canonicalProvider,
          serverType: ServerType.SHARED_HOSTING, // Auto-derived for HESTIACP & WHM_CPANEL
          panelUrl,
          apiEndpoint,
          hypervisorType,
          hypervisorConfig: hypervisorMeta,
          serverGroupId: dto.serverGroupId || null,
          maxHostingAccounts: maxAccounts,
          accountsLimit: maxAccounts,
          status: ServerStatus.ACTIVE,
          connectionStatus: ConnectionStatus.UNKNOWN,
          healthStatus: HealthStatus.UNKNOWN,
          allocationEnabled,
          credential: {
            create: {
              apiAccessKeyEncrypted: this.cryptoService.encrypt(panelAccessKey),
              apiSecretEncrypted: this.cryptoService.encrypt(panelSecret),
              panelKeyPrefix:
                normalizedProvider === 'WHM_CPANEL'
                  ? panelAccessKey
                  : this.cryptoService.maskIdentifier(panelAccessKey),
              hypervisorAccessKeyEncrypted: hvAccessKey
                ? this.cryptoService.encrypt(hvAccessKey)
                : null,
              hypervisorSecretEncrypted: hvSecret
                ? this.cryptoService.encrypt(hvSecret)
                : null,
              hypervisorKeyPrefix:
                this.cryptoService.maskIdentifier(hvAccessKey),
            },
          },
        },
      });

      if (dto.serverGroupId) {
        await tx.serverGroupMembership.upsert({
          where: {
            serverGroupId_serverId: {
              serverGroupId: dto.serverGroupId,
              serverId: created.id,
            },
          },
          update: {},
          create: {
            serverGroupId: dto.serverGroupId,
            serverId: created.id,
            priority: 1,
            isAllocationEnabled: true,
          },
        });
      }

      return created;
    });

    await this.recordAuditLog(actor, 'SERVER_CREATED', server.id, {
      name: server.name,
      hostname: server.hostname,
      providerType: server.providerType,
      apiPort: server.apiPort,
      hypervisorType: server.hypervisorType,
      allocationEnabled: server.allocationEnabled,
      serverGroupId: dto.serverGroupId || null,
      maxAccounts,
    });

    return this.getServerById(server.id);
  }

  async updateServer(id: string, dto: UpdateServerDto, actor: AdminActor) {
    const existing = await this.prisma.hostingServer.findUnique({
      where: { id },
      include: { credential: true },
    });
    if (!existing) throw new NotFoundException('Hosting server not found');

    const safeHost = dto.hostname
      ? assertSafeHost(dto.hostname, 'Hostname or IP')
      : existing.hostname;

    if (safeHost !== existing.hostname) {
      const clash = await this.prisma.hostingServer.findUnique({
        where: { hostname: safeHost },
      });
      if (clash) {
        throw new ConflictException(
          `Server with hostname ${safeHost} already exists`,
        );
      }
    }

    const effectiveProvider = dto.providerType ?? existing.providerType;
    const normalizedProvider = this.normalizeProvider(effectiveProvider);
    const apiPort =
      dto.apiPort ?? existing.apiPort ?? this.defaultApiPort(effectiveProvider);
    const hypervisorType = dto.hypervisorType ?? existing.hypervisorType;

    const hypervisorMeta =
      dto.hypervisorType !== undefined || dto.hypervisor !== undefined
        ? this.buildHypervisorMetadata(
            hypervisorType,
            dto.hypervisor ??
              (existing.hypervisorConfig as HypervisorInputDto | undefined),
          )
        : undefined;

    // Validate all credential requirements BEFORE performing any database mutation
    const panelAccessKey =
      normalizedProvider === 'HESTIACP'
        ? dto.accessKey?.trim()
        : dto.username?.trim();
    const panelSecret =
      normalizedProvider === 'HESTIACP'
        ? dto.secretKey?.trim()
        : dto.apiToken?.trim();

    const hvAccessKey =
      hypervisorType === HypervisorType.PROXMOX_VE
        ? dto.hypervisor?.tokenId?.trim()
        : hypervisorType === HypervisorType.VIRTUALIZOR
          ? dto.hypervisor?.apiKey?.trim()
          : undefined;
    const hvSecret =
      hypervisorType === HypervisorType.PROXMOX_VE
        ? dto.hypervisor?.tokenSecret?.trim()
        : hypervisorType === HypervisorType.VIRTUALIZOR
          ? dto.hypervisor?.apiPass?.trim()
          : undefined;

    const panelProviderChanged =
      this.normalizeProvider(existing.providerType) !== normalizedProvider;
    if (panelProviderChanged && (!panelAccessKey || !panelSecret)) {
      throw new BadRequestException(
        'New control panel credentials are required when changing the control panel provider.',
      );
    }

    const needsNewHvCreds =
      hypervisorType !== HypervisorType.NONE &&
      (existing.hypervisorType !== hypervisorType ||
        !existing.credential?.hypervisorSecretEncrypted);
    if (needsNewHvCreds && (!hvAccessKey || !hvSecret)) {
      throw new BadRequestException(
        'Hypervisor credentials are required when enabling or switching hypervisor telemetry.',
      );
    }

    // Edit Mode Secret Preservation: only overwrite an encrypted secret if a new non-empty value was provided
    const credUpdates: Prisma.HostingServerCredentialUncheckedUpdateInput = {};
    if (panelAccessKey) {
      credUpdates.apiAccessKeyEncrypted =
        this.cryptoService.encrypt(panelAccessKey);
      credUpdates.panelKeyPrefix =
        normalizedProvider === 'WHM_CPANEL'
          ? panelAccessKey
          : this.cryptoService.maskIdentifier(panelAccessKey);
    }
    if (panelSecret) {
      credUpdates.apiSecretEncrypted = this.cryptoService.encrypt(panelSecret);
    }

    if (
      hypervisorType === HypervisorType.NONE &&
      dto.hypervisorType === HypervisorType.NONE
    ) {
      credUpdates.hypervisorAccessKeyEncrypted = null;
      credUpdates.hypervisorSecretEncrypted = null;
      credUpdates.hypervisorKeyPrefix = null;
    } else {
      if (hvAccessKey) {
        credUpdates.hypervisorAccessKeyEncrypted =
          this.cryptoService.encrypt(hvAccessKey);
        credUpdates.hypervisorKeyPrefix =
          this.cryptoService.maskIdentifier(hvAccessKey);
      }
      if (hvSecret) {
        credUpdates.hypervisorSecretEncrypted =
          this.cryptoService.encrypt(hvSecret);
      }
    }

    const existingNs = Array.isArray(existing.nameservers)
      ? existing.nameservers
      : [];
    const nameservers =
      dto.ns1 !== undefined || dto.ns2 !== undefined
        ? [
            dto.ns1?.trim() || existingNs[0] || 'ns1.serversalad.com',
            dto.ns2?.trim() || existingNs[1] || 'ns2.serversalad.com',
          ]
        : undefined;

    const panelUrl = `https://${safeHost}:${apiPort}`;
    const apiEndpoint =
      normalizedProvider === 'HESTIACP'
        ? `${panelUrl}/api/`
        : `${panelUrl}/json-api/`;

    const nextServerGroupId =
      dto.serverGroupId !== undefined
        ? dto.serverGroupId || null
        : existing.serverGroupId;

    if (dto.serverGroupId !== undefined && nextServerGroupId) {
      await this.assertGroupCompatible(nextServerGroupId, effectiveProvider);
    }

    // Atomic transaction: server config + group membership + encrypted credentials + audit log
    await this.prisma.$transaction(async (tx) => {
      await tx.hostingServer.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          hostname: safeHost,
          apiPort,
          panelUrl,
          apiEndpoint,
          ...(dto.publicIp !== undefined
            ? {
                publicIp: dto.publicIp || null,
                ipAddress: dto.publicIp || safeHost,
              }
            : {}),
          ...(dto.providerType !== undefined
            ? {
                providerType:
                  normalizedProvider === 'HESTIACP'
                    ? ProviderType.HESTIACP
                    : ProviderType.WHM_CPANEL,
                serverType: ServerType.SHARED_HOSTING,
              }
            : {}),
          ...(dto.location !== undefined
            ? { location: dto.location || null }
            : {}),
          ...(dto.maxAccounts !== undefined
            ? {
                maxHostingAccounts: dto.maxAccounts,
                accountsLimit: dto.maxAccounts,
              }
            : {}),
          ...(dto.defaultPackage !== undefined
            ? { defaultPackage: dto.defaultPackage || 'default' }
            : {}),
          ...(dto.verifySsl !== undefined ? { verifySsl: dto.verifySsl } : {}),
          ...(dto.allocationEnabled !== undefined
            ? { allocationEnabled: dto.allocationEnabled }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.serverGroupId !== undefined
            ? { serverGroupId: nextServerGroupId }
            : {}),
          ...(nameservers ? { nameservers } : {}),
          ...(dto.hypervisorType !== undefined ? { hypervisorType } : {}),
          ...(hypervisorMeta !== undefined
            ? { hypervisorConfig: hypervisorMeta }
            : {}),
        },
      });

      // Keep ServerGroupMembership in sync when Server Group is changed from Edit Server
      if (dto.serverGroupId !== undefined) {
        if (
          existing.serverGroupId &&
          existing.serverGroupId !== nextServerGroupId
        ) {
          await tx.serverGroupMembership.deleteMany({
            where: {
              serverGroupId: existing.serverGroupId,
              serverId: id,
            },
          });
        }
        if (nextServerGroupId) {
          await tx.serverGroupMembership.upsert({
            where: {
              serverGroupId_serverId: {
                serverGroupId: nextServerGroupId,
                serverId: id,
              },
            },
            update: {},
            create: {
              serverGroupId: nextServerGroupId,
              serverId: id,
              priority: 1,
              isAllocationEnabled: true,
            },
          });
        }
      }

      if (Object.keys(credUpdates).length > 0) {
        await tx.hostingServerCredential.upsert({
          where: { hostingServerId: id },
          create: {
            hostingServerId: id,
            apiAccessKeyEncrypted:
              (credUpdates.apiAccessKeyEncrypted as string) ?? null,
            apiSecretEncrypted:
              (credUpdates.apiSecretEncrypted as string) ?? null,
            panelKeyPrefix: (credUpdates.panelKeyPrefix as string) ?? null,
            hypervisorAccessKeyEncrypted:
              (credUpdates.hypervisorAccessKeyEncrypted as string) ?? null,
            hypervisorSecretEncrypted:
              (credUpdates.hypervisorSecretEncrypted as string) ?? null,
            hypervisorKeyPrefix:
              (credUpdates.hypervisorKeyPrefix as string) ?? null,
          },
          update: credUpdates,
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.sub,
          actorEmail: actor.email ?? null,
          actorRole: actor.role ?? null,
          action: 'SERVER_UPDATED',
          entityType: 'HostingServer',
          entityId: id,
          metadata: {
            hostname: safeHost,
            apiPort,
            providerType: effectiveProvider,
            hypervisorType,
            panelSecretRotated: Boolean(panelSecret),
            hypervisorSecretRotated: Boolean(hvSecret),
          },
        },
      });
    });

    return this.getServerById(id);
  }

  async toggleAllocation(
    id: string,
    actor: AdminActor,
    explicitState?: boolean,
  ) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id },
    });
    if (!server) throw new NotFoundException('Hosting server not found');

    const newState =
      explicitState !== undefined ? explicitState : !server.allocationEnabled;

    if (
      newState &&
      (server.status === ServerStatus.DISABLED ||
        server.status === ServerStatus.OFFLINE)
    ) {
      throw new BadRequestException(
        'Cannot enable allocation on a disabled or offline server',
      );
    }

    const updated = await this.prisma.hostingServer.update({
      where: { id },
      data: { allocationEnabled: newState },
    });

    await this.recordAuditLog(actor, 'SERVER_ALLOCATION_TOGGLED', id, {
      hostname: server.hostname,
      allocationEnabled: newState,
    });

    return {
      success: true,
      message: `Allocation ${newState ? 'enabled' : 'paused'} for ${server.name}`,
      allocationEnabled: updated.allocationEnabled,
    };
  }

  async removeServer(id: string, actor: AdminActor) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        hostname: true,
        providerType: true,
        hypervisorType: true,
      },
    });
    if (!server) {
      throw new NotFoundException('Hosting server not found');
    }

    // Strict safety guard: block removal if non-terminated hosting services are still allocated
    const activeServicesCount = await this.prisma.hostingService.count({
      where: {
        serverId: id,
        status: { in: ['PENDING', 'ACTIVE', 'SUSPENDED'] },
      },
    });

    if (activeServicesCount > 0) {
      throw new ConflictException(
        `Cannot remove "${server.name}" while ${activeServicesCount} active or suspended hosting account(s) are still allocated. Migrate or terminate them first.`,
      );
    }

    // Atomic cleanup of restricted child tables + permanent AuditLog record (zero secrets)
    await this.prisma.$transaction([
      this.prisma.hostingServerCredential.deleteMany({
        where: { hostingServerId: id },
      }),
      this.prisma.hostingServerMetric.deleteMany({
        where: { hostingServerId: id },
      }),
      this.prisma.hostingServerSyncLog.deleteMany({
        where: { hostingServerId: id },
      }),
      this.prisma.hostingServer.delete({
        where: { id },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: actor.sub,
          actorEmail: actor.email ?? null,
          actorRole: actor.role ?? null,
          action: 'SERVER_REMOVED',
          entityType: 'HostingServer',
          entityId: server.id,
          metadata: {
            name: server.name,
            hostname: server.hostname,
            providerType: server.providerType,
            hypervisorType: server.hypervisorType,
          },
        },
      }),
    ]);

    return {
      success: true,
      message: `Server "${server.name}" has been permanently removed.`,
    };
  }

  /**
   * POST /admin/servers/test-connection — Tests unsaved form values (or Edit Mode fallback to stored secret)
   */
  async testPanelConnectionPayload(dto: TestPanelConnectionDto) {
    const normalized = this.normalizeProvider(dto.providerType);
    const apiPort = dto.apiPort ?? this.defaultApiPort(dto.providerType);
    const verifySsl = dto.verifySsl ?? this.defaultVerifySsl();

    let accessKey =
      normalized === 'HESTIACP' ? dto.accessKey?.trim() : dto.username?.trim();
    let secret =
      normalized === 'HESTIACP' ? dto.secretKey?.trim() : dto.apiToken?.trim();

    if (dto.serverId && (!accessKey || !secret)) {
      const savedServer = await this.prisma.hostingServer.findUnique({
        where: { id: dto.serverId },
        include: { credential: true },
      });
      const requestedHost = assertSafeHost(dto.hostname, 'Hostname or IP');
      if (!savedServer || savedServer.hostname !== requestedHost) {
        throw new BadRequestException(
          'Enter credentials explicitly when testing a different hostname.',
        );
      }
      if (savedServer.credential?.apiAccessKeyEncrypted && !accessKey) {
        accessKey = this.cryptoService.decrypt(
          savedServer.credential.apiAccessKeyEncrypted,
        );
      }
      if (savedServer.credential?.apiSecretEncrypted && !secret) {
        secret = this.cryptoService.decrypt(
          savedServer.credential.apiSecretEncrypted,
        );
      }
    }

    if (normalized === 'WHM_CPANEL') {
      return this.whmService.testConnection({
        hostname: dto.hostname,
        apiPort,
        username: accessKey || '',
        apiToken: secret || '',
        verifySsl,
      });
    }

    return this.hestiaService.testConnection({
      hostname: dto.hostname,
      apiPort,
      accessKey: accessKey || '',
      secretKey: secret || '',
      verifySsl,
    });
  }

  /**
   * POST /admin/servers/:id/test-connection — Tests an existing registered server & updates sync logs
   */
  async testSavedServerConnection(id: string) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id },
      include: { credential: true },
    });
    if (!server) throw new NotFoundException('Hosting server not found');
    if (
      !server.credential?.apiAccessKeyEncrypted ||
      !server.credential?.apiSecretEncrypted
    ) {
      throw new BadRequestException(
        'No control panel credentials configured for this server',
      );
    }

    const startedAt = new Date();
    const accessKey = this.cryptoService.decrypt(
      server.credential.apiAccessKeyEncrypted,
    );
    const secret = this.cryptoService.decrypt(
      server.credential.apiSecretEncrypted,
    );
    const normalized = this.normalizeProvider(server.providerType);

    const result =
      normalized === 'WHM_CPANEL'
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

    await this.prisma.$transaction([
      this.prisma.hostingServerSyncLog.create({
        data: {
          hostingServerId: server.id,
          operation: 'CONNECTION_TEST',
          status: result.connected ? 'SUCCESS' : 'FAILED',
          message: result.message,
          startedAt,
          completedAt,
        },
      }),
      this.prisma.hostingServer.update({
        where: { id: server.id },
        data: {
          connectionStatus: result.connected
            ? ConnectionStatus.CONNECTED
            : ConnectionStatus.FAILED,
          healthStatus: result.connected
            ? HealthStatus.HEALTHY
            : HealthStatus.CRITICAL,
          lastConnectionTestAt: completedAt,
        },
      }),
    ]);

    return {
      ...result,
      success: result.connected,
      testedAt: completedAt,
    };
  }

  /**
   * POST /admin/servers/test-hypervisor — Tests Proxmox VE or Virtualizor credentials live
   */
  async testHypervisorPayload(dto: TestHypervisorConnectionDto) {
    if (dto.hypervisorType === HypervisorType.NONE) {
      return {
        connected: false,
        latencyMs: 0,
        message:
          'Select Proxmox VE or Virtualizor to test hypervisor telemetry.',
      };
    }

    const hv = dto.hypervisor;
    const verifySsl = hv.verifySsl ?? this.defaultVerifySsl();

    let accessKey =
      dto.hypervisorType === HypervisorType.PROXMOX_VE
        ? hv.tokenId?.trim()
        : hv.apiKey?.trim();
    let secret =
      dto.hypervisorType === HypervisorType.PROXMOX_VE
        ? hv.tokenSecret?.trim()
        : hv.apiPass?.trim();

    if (dto.serverId && (!accessKey || !secret)) {
      const savedServer = await this.prisma.hostingServer.findUnique({
        where: { id: dto.serverId },
        include: { credential: true },
      });
      const savedCfg =
        (savedServer?.hypervisorConfig as Record<string, any> | null) ?? {};
      const requestedHost =
        dto.hypervisorType === HypervisorType.PROXMOX_VE
          ? assertSafeBaseUrl(hv.host || '', 'Proxmox API URL')
          : assertSafeHost(hv.host || '', 'Virtualizor host');

      if (
        !savedServer ||
        savedServer.hypervisorType !== dto.hypervisorType ||
        savedCfg.host !== requestedHost
      ) {
        throw new BadRequestException(
          'Enter hypervisor credentials explicitly when testing a different host or hypervisor type.',
        );
      }
      if (savedServer.credential?.hypervisorAccessKeyEncrypted && !accessKey) {
        accessKey = this.cryptoService.decrypt(
          savedServer.credential.hypervisorAccessKeyEncrypted,
        );
      }
      if (savedServer.credential?.hypervisorSecretEncrypted && !secret) {
        secret = this.cryptoService.decrypt(
          savedServer.credential.hypervisorSecretEncrypted,
        );
      }
    }

    if (dto.hypervisorType === HypervisorType.PROXMOX_VE) {
      return this.proxmoxService.testConnection({
        host: hv.host || '',
        node: hv.node || '',
        vmType: hv.vmType ?? 'qemu',
        vmId: hv.vmId ?? 0,
        tokenId: accessKey || '',
        tokenSecret: secret || '',
        verifySsl,
      });
    }

    const apiMode = hv.apiMode ?? 'ADMIN';
    return this.virtualizorService.testConnection({
      host: hv.host || '',
      port: hv.port ?? (apiMode === 'ENDUSER' ? 4083 : 4085),
      apiMode,
      vpsId: hv.vpsId ?? 0,
      apiKey: accessKey || '',
      apiPass: secret || '',
      verifySsl,
    });
  }
}
