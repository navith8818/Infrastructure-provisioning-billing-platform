// apps/api/src/hosting-servers/customer-service-usage.service.ts
import {
  Injectable,
  NotFoundException,
  BadGatewayException,
} from '@nestjs/common';
import { ProviderType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { ServerCryptoService } from './credentials/server-crypto.service.js';
import {
  HestiaProviderService,
  CustomerStorageUsage,
} from './providers/hestia/hestia-provider.service.js';
import { TtlCache } from './utils/ttl-cache.util.js';

@Injectable()
export class CustomerServiceUsageService {
  private readonly usageCache = new TtlCache<CustomerStorageUsage>(45_000);

  constructor(
    private prisma: PrismaService,
    private cryptoService: ServerCryptoService,
    private hestiaService: HestiaProviderService,
  ) {}

  async getServiceUsageForCustomer(
    customerId: string,
    serviceId: string,
  ): Promise<CustomerStorageUsage> {
    // Strict ownership query (prevents IDOR & avoids leaking existence of other users' services)
    const service = await this.prisma.hostingService.findFirst({
      where: {
        id: serviceId,
        userId: customerId,
      },
      include: {
        server: {
          include: { credential: true },
        },
      },
    });

    if (!service) {
      throw new NotFoundException('Hosting service not found');
    }

    if (!service.server || !service.server.credential?.apiAccessKeyEncrypted || !service.server.credential?.apiSecretEncrypted) {
      throw new BadGatewayException(
        'Hosting server telemetry is not yet configured for this service.',
      );
    }

    const cacheKey = `cust-usage:${customerId}:${service.id}`;
    const cached = this.usageCache.get(cacheKey);
    if (cached) return cached;

    const isHestia =
      service.server.providerType === ProviderType.HESTIACP ||
      service.server.providerType === ProviderType.HESTIA;

    if (!isHestia) {
      throw new BadGatewayException(
        'Usage reporting for this control panel provider is not yet enabled.',
      );
    }

    try {
      const usage = await this.hestiaService.getCustomerUserUsage({
        hostname: service.server.hostname,
        apiPort: service.server.apiPort,
        accessKey: this.cryptoService.decrypt(
          service.server.credential.apiAccessKeyEncrypted,
        ),
        secretKey: this.cryptoService.decrypt(
          service.server.credential.apiSecretEncrypted,
        ),
        verifySsl: service.server.verifySsl,
        hestiaUsername: service.accountUsername,
      });

      this.usageCache.set(cacheKey, usage);
      return usage;
    } catch (err) {
      throw new BadGatewayException(
        err instanceof Error ? err.message : 'Unable to retrieve storage usage',
      );
    }
  }
}