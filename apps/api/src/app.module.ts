// apps/api/src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthorizationModule } from './authorization/authorization.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { AdminModule } from './admin/admin.module.js';
import { HostingServersModule } from './hosting-servers/hosting-servers.module.js';
import { ServerGroupsModule } from './server-groups/server-groups.module.js';
import { HostingModule } from './hosting/hosting.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { CustomerProfileModule } from './customer-profile/customer-profile.module.js';
import { CustomerBillingModule } from './customer-billing/customer-billing.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    PrismaModule,
    AuthorizationModule,
    AuthModule,
    CatalogModule,
    AdminModule,
    HostingServersModule,
    ServerGroupsModule,
    HostingModule,
    OrdersModule,
    CustomerProfileModule,
    CustomerBillingModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}