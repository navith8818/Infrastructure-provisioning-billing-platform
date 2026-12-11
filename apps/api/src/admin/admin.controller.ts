// apps/api/src/admin/admin.controller.ts
import { Controller, Get, Post, Param } from '@nestjs/common';
import { PortalScope } from '@prisma/client';
import { AdminService } from './admin.service.js';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { RequirePermissions } from '../authorization/decorators/permissions.decorator.js';

@Controller('admin')
@RequirePortal(PortalScope.ADMIN_PORTAL)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard/stats')
  @RequirePermissions('dashboard.read')
  async getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Post('provisioning/:id/retry')
  @RequirePermissions('provisioning.retry')
  async retryProvisioningJob(@Param('id') id: string) {
    return this.adminService.retryProvisioningJob(id);
  }
}