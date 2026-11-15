// apps/api/src/hosting-servers/hosting-servers.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { HostingServersController } from './hosting-servers.controller.js';
import { HostingServersService } from './hosting-servers.service.js';
import { HostingServersMetricsService } from './hosting-servers-metrics.service.js';
import { ServerCryptoService } from './credentials/server-crypto.service.js';
import { HestiaProviderService } from './providers/hestia/hestia-provider.service.js';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [HostingServersController],
  providers: [
    HostingServersService,
    HostingServersMetricsService,
    ServerCryptoService,
    HestiaProviderService,
  ],
  exports: [HostingServersService, HostingServersMetricsService],
})
export class HostingServersModule {}