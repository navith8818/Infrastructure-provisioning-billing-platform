// apps/api/src/admin/admin.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  ForbiddenException,
  Req,
} from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { AdminGuard } from '../common/guards/admin.guard.js';
import { CreateStaffDto } from './dto/create-staff.dto.js';
import type { AuthenticatedStaffRequest } from './auth/admin-auth.controller.js';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('dashboard/stats')
  async getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Post('provisioning/:id/retry')
  async retryProvisioningJob(@Param('id') id: string) {
    return this.adminService.retryProvisioningJob(id);
  }

  @Patch('servers/:id/allocation')
  async toggleServerAllocation(@Param('id') id: string) {
    return this.adminService.toggleServerAllocation(id);
  }

  @Get('staff')
  async getStaffMembers() {
    return this.adminService.getStaffMembers();
  }

  @Post('staff')
  async createStaff(
    @Body() dto: CreateStaffDto,
    @Req() req: AuthenticatedStaffRequest,
  ) {
    if (req.user.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Only Super Administrators can provision staff accounts',
      );
    }
    return this.adminService.createStaff(dto);
  }
}