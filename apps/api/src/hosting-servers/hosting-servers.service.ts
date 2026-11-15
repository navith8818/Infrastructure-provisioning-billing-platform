// apps/api/src/hosting-servers/hosting-servers.service.ts
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ServerCryptoService } from './credentials/server-crypto.service.js';
import { HestiaProviderService } from './providers/hestia/hestia-provider.service.js';
import { CreateHostingServerDto } from './dto/create-hosting-server.dto.js';
import { UpdateHostingServerDto } from './dto/update-hosting-server.dto.js';
import { ServerStatus, ConnectionStatus, HealthStatus } from '@prisma/client';

@Injectable()
export class HostingServersService {
  constructor(
    private prisma: PrismaService,
    private cryptoService: ServerCryptoService,
    private hestiaService: HestiaProviderService,
  ) {}

  /**
   * Sanitizes server representation so that credentials are NEVER leaked
   */
  private sanitizeServer(server: any) {
    const { credential, ...safeServer } = server;
    return {
      ...safeServer,
      hasCredentialsConfigured: !!credential,
    };
  }

  async getAllServers() {
    const servers = await this.prisma.hostingServer.findMany({
      include: {
        credential: { select: { id: true } },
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
        credential: { select: { id: true } },
        metrics: {
          take: 5,
          orderBy: { recordedAt: 'desc' },
        },
        syncLogs: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!server) throw new NotFoundException('Hosting server not found');
    return this.sanitizeServer(server);
  }

  async createServer(dto: CreateHostingServerDto) {
    const existing = await this.prisma.hostingServer.findUnique({
      where: { hostname: dto.hostname },
    });
    if (existing) {
      throw new ConflictException(`Server with hostname ${dto.hostname} already exists`);
    }

    const { apiAccessKey, apiSecret, ...serverData } = dto;

    const server = await this.prisma.hostingServer.create({
      data: {
        ...serverData,
        status: ServerStatus.ACTIVE,
        connectionStatus: ConnectionStatus.UNKNOWN,
        healthStatus: HealthStatus.UNKNOWN,
        allocationEnabled: false,
      },
    });

    // Encrypt credentials if provided
    if (apiAccessKey && apiSecret) {
      await this.prisma.hostingServerCredential.create({
        data: {
          hostingServerId: server.id,
          apiAccessKeyEncrypted: this.cryptoService.encrypt(apiAccessKey),
          apiSecretEncrypted: this.cryptoService.encrypt(apiSecret),
        },
      });
    }

    return this.getServerById(server.id);
  }

  async updateServer(id: string, dto: UpdateHostingServerDto) {
    const server = await this.prisma.hostingServer.findUnique({ where: { id } });
    if (!server) throw new NotFoundException('Hosting server not found');

    const { apiAccessKey, apiSecret, ...serverData } = dto;

    const updated = await this.prisma.hostingServer.update({
      where: { id },
      data: serverData,
    });

    if (apiAccessKey && apiSecret) {
      await this.prisma.hostingServerCredential.upsert({
        where: { hostingServerId: id },
        create: {
          hostingServerId: id,
          apiAccessKeyEncrypted: this.cryptoService.encrypt(apiAccessKey),
          apiSecretEncrypted: this.cryptoService.encrypt(apiSecret),
        },
        update: {
          apiAccessKeyEncrypted: this.cryptoService.encrypt(apiAccessKey),
          apiSecretEncrypted: this.cryptoService.encrypt(apiSecret),
        },
      });
    }

    return this.getServerById(updated.id);
  }

  async toggleAllocation(id: string, explicitState?: boolean) {
    const server = await this.prisma.hostingServer.findUnique({ where: { id } });
    if (!server) throw new NotFoundException('Hosting server not found');

    const newState = explicitState !== undefined ? explicitState : !server.allocationEnabled;

    if (newState && (server.status === ServerStatus.DISABLED || server.status === ServerStatus.OFFLINE)) {
      throw new BadRequestException('Cannot enable allocation on a disabled or offline server');
    }

    const updated = await this.prisma.hostingServer.update({
      where: { id },
      data: { allocationEnabled: newState },
    });

    return {
      success: true,
      message: `Allocation ${newState ? 'enabled' : 'disabled'} for ${server.hostname}`,
      allocationEnabled: updated.allocationEnabled,
    };
  }

  async testConnection(id: string) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id },
      include: { credential: true },
    });
    if (!server) throw new NotFoundException('Hosting server not found');

    if (!server.credential) {
      throw new BadRequestException('No credentials configured for this server');
    }

    const startedAt = new Date();
    const accessKey = this.cryptoService.decrypt(server.credential.apiAccessKeyEncrypted);
    const secretKey = this.cryptoService.decrypt(server.credential.apiSecretEncrypted);

    let result = { success: false, message: 'Provider test not executed' };

    if (server.providerType === 'HESTIA') {
      result = await this.hestiaService.testConnection(
        server.apiEndpoint || server.panelUrl || '',
        accessKey,
        secretKey
      );
    } else {
      result = { success: true, message: `Mock connection test for ${server.providerType}` };
    }

    const completedAt = new Date();

    // Log the sync attempt
    await this.prisma.hostingServerSyncLog.create({
      data: {
        hostingServerId: server.id,
        operation: 'CONNECTION_TEST',
        status: result.success ? 'SUCCESS' : 'FAILED',
        message: result.message,
        startedAt,
        completedAt,
      },
    });

    // Update server status
    await this.prisma.hostingServer.update({
      where: { id: server.id },
      data: {
        connectionStatus: result.success ? ConnectionStatus.CONNECTED : ConnectionStatus.FAILED,
        healthStatus: result.success ? HealthStatus.HEALTHY : HealthStatus.CRITICAL,
        lastConnectionTestAt: completedAt,
      },
    });

    return {
      success: result.success,
      message: result.message,
      testedAt: completedAt,
    };
  }
}