import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { AdminModule } from './admin/admin.module.js';
import { HostingServersModule } from './hosting-servers/hosting-servers.module.js';

@Module({
  imports: [
    // Load .env file and make ConfigService available everywhere
    ConfigModule.forRoot({
      isGlobal: true,
      
    }),
    // Rate limiting — 60 requests per 60 seconds per IP (global)
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60000,   // 60 seconds window
          limit: 60,    // max 60 requests per window
        },
      ],
    }),
    PrismaModule, 
    AuthModule,
    CatalogModule,
    AdminModule,
    HostingServersModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Apply rate limiting globally to ALL routes
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
