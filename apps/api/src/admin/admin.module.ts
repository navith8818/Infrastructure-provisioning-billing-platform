import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminAuthModule } from './auth/admin-auth.module.js';
import { HostingServersModule } from '../hosting-servers/hosting-servers.module.js';

@Module({
  imports: [PrismaModule, AdminAuthModule, HostingServersModule, JwtModule.register({})],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}