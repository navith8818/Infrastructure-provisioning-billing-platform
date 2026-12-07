// apps/api/src/hosting-servers/hosting-servers.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { HostingServersController } from './hosting-servers.controller.js';
import { CustomerServiceUsageController } from './customer-service-usage.controller.js';
import { HostingServersService } from './hosting-servers.service.js';
import { HostingServersMetricsService } from './hosting-servers-metrics.service.js';
import { CustomerServiceUsageService } from './customer-service-usage.service.js';
import { ServerCryptoService } from './credentials/server-crypto.service.js';
import { HestiaProviderService } from './providers/hestia/hestia-provider.service.js';
import { WhmProviderService } from './providers/whm/whm-provider.service.js';
import { ProxmoxProviderService } from './providers/hypervisor/proxmox-provider.service.js';
import { VirtualizorProviderService } from './providers/hypervisor/virtualizor-provider.service.js';
import { ServerStatusMonitorService } from './server-status-monitor.service.js';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [HostingServersController, CustomerServiceUsageController],
  providers: [
    HostingServersService,
    HostingServersMetricsService,
    ServerStatusMonitorService,
    CustomerServiceUsageService,
    ServerCryptoService,
    HestiaProviderService,
    WhmProviderService,
    ProxmoxProviderService,
    VirtualizorProviderService,
  ],
  exports: [
    HostingServersService,
    HostingServersMetricsService,
    ServerStatusMonitorService,
    CustomerServiceUsageService,
  ],
})
export class HostingServersModule {}