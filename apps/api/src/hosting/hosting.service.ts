// apps/api/src/hosting/hosting.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CustomerHostingService {
  constructor(private prisma: PrismaService) {}

  async getHostingOverview(customerId: string) {
    const service = await this.prisma.hostingService.findFirst({
      where: { userId: customerId },
      include: {
        plan: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!service) {
      throw new NotFoundException('No active hosting service found for this customer');
    }

    const server = await this.prisma.hostingServer.findFirst({
      where: { hostname: 'cp1.serversalad.com' },
    });

    const serverIp = server?.ipAddress || '198.51.100.42';
    const serverHost = server?.hostname || 'cp1.serversalad.com';
    const storageUsedGb = server ? Number(server.storageUsageGb) : 8.4;
    const storageTotalGb = service.plan?.diskLimitMb ? Math.round(service.plan.diskLimitMb / 1024) : 25.0;
    const bandwidthTotalGb = service.plan?.bwLimitMb ? Math.round(service.plan.bwLimitMb / 1024) : 500.0;
    const renewalPrice = service.plan?.monthlyPrice ? Number(service.plan.monthlyPrice) : 9.99;

    return {
      success: true,
      data: {
        plan: {
          id: service.id,
          name: service.plan?.name || 'WEB HOSTING ESSENTIAL',
          tier: 'Essential SSD NVMe',
          status: service.status,
          primaryDomain: service.domain,
          serverHost,
          serverIp,
          controlPanelPort: 8083,
          hestiaUsername: service.cpanelUsername || 'usr_salad_84',
          renewalDate: '2026-11-15T00:00:00.000Z',
          renewalPrice,
          billingCycle: 'monthly',
          autoRenew: true,
          storageUsedGb,
          storageTotalGb,
          bandwidthUsedGb: 42.6,
          bandwidthTotalGb,
          domainCount: 2,
          domainLimit: 5,
          websiteCount: 2,
          inodesUsed: 68420,
          inodesTotal: 250000,
          phpVersion: '8.3',
          availablePhpVersions: ['8.1', '8.2', '8.3', '8.4'],
          webServer: 'Nginx + PHP-FPM',
          sslActive: true,
          dnsNameservers: ['ns1.serversalad.com', 'ns2.serversalad.com'],
        },
        websites: [
          {
            id: 'web_01',
            domain: service.domain,
            status: service.status,
            isPrimary: true,
            sslActive: true,
            appType: 'WordPress',
            appVersion: '6.9',
            phpVersion: '8.3',
            clusterNode: serverHost,
            storageUsedMb: 3300,
            databaseCount: 1,
            emailCount: 2,
            createdAt: '2025-12-23T11:53:00.000Z',
          },
          {
            id: 'web_02',
            domain: 'craftsalad.dev',
            status: 'ACTIVE',
            isPrimary: false,
            sslActive: true,
            appType: 'PHP/Static',
            appVersion: '(Nginx FastCGI)',
            phpVersion: '8.3',
            clusterNode: serverHost,
            storageUsedMb: 1200,
            databaseCount: 1,
            emailCount: 0,
            createdAt: '2026-01-13T16:15:00.000Z',
          },
        ],
      },
    };
  }
}