// apps/api/src/admin/admin.module.ts
import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminAuthModule } from './auth/admin-auth.module.js';
import { HostingServersModule } from '../hosting-servers/hosting-servers.module.js';
import { StaffManagementController } from './staff/staff-management.controller.js';
import { StaffManagementService } from './staff/staff-management.service.js';

@Module({
  imports: [PrismaModule, AdminAuthModule, HostingServersModule],
  controllers: [AdminController, StaffManagementController],
  providers: [AdminService, StaffManagementService],
  exports: [AdminService, StaffManagementService],
})
export class AdminModule {}