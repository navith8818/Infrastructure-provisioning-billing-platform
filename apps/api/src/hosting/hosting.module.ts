// apps/api/src/hosting/hosting.module.ts
import { Module } from '@nestjs/common';
import { CustomerHostingController } from './hosting.controller.js';
import { CustomerHostingService } from './hosting.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [CustomerHostingController],
  providers: [CustomerHostingService],
  exports: [CustomerHostingService],
})
export class HostingModule {}