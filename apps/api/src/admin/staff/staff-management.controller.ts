// apps/api/src/admin/staff/staff-management.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { AccountStatus, PortalScope, Role } from '@prisma/client';
import { Roles } from '../../authorization/decorators/roles.decorator.js';
import { RequirePermissions } from '../../authorization/decorators/permissions.decorator.js';
import { RequirePortal } from '../../authorization/decorators/portal.decorator.js';
import { CurrentUser } from '../../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import { PermissionsService } from '../../authorization/permissions.service.js';
import { StaffManagementService } from './staff-management.service.js';
import {
  CreateStaffAccountDto,
  UpdateStaffAccountDto,
  RevokeStaffAccessDto,
} from './dto/staff-management.dto.js';

@Controller('admin/staff')
@RequirePortal(PortalScope.ADMIN_PORTAL)
@Roles(Role.ADMIN)
@RequirePermissions('staff.manage')
export class StaffManagementController {
  constructor(
    private readonly staffService: StaffManagementService,
    private readonly permissionsService: PermissionsService,
  ) {}

  @Get('permissions-catalog')
  async getPermissionsCatalog() {
    const [data, roleDefaults] = await Promise.all([
      this.permissionsService.getPermissionCatalog(),
      this.permissionsService.getRoleDefaults(),
    ]);
    return { success: true, data, roleDefaults };
  }

  @Get()
  async listStaff(
    @Query('search') search?: string,
    @Query('role') role?: Role,
    @Query('status') status?: AccountStatus,
  ) {
    return this.staffService.listStaff({ search, role, status });
  }

  @Post()
  async createStaff(
    @Body() dto: CreateStaffAccountDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.staffService.createStaff(dto, actor);
  }

  @Get(':id')
  async getStaffDetail(@Param('id') id: string) {
    return this.staffService.getStaffDetail(id);
  }

  @Patch(':id')
  async updateStaff(
    @Param('id') id: string,
    @Body() dto: UpdateStaffAccountDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.staffService.updateStaff(id, dto, actor);
  }

  @Post(':id/revoke-access')
  async revokeAccess(
    @Param('id') id: string,
    @Body() dto: RevokeStaffAccessDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.staffService.revokeAccess(id, dto, actor);
  }

  @Delete(':id/sessions/:sessionId')
  async revokeSession(
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.staffService.revokeSession(id, sessionId, actor);
  }

  @Post(':id/reactivate')
  async reactivateStaff(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.staffService.reactivateStaff(id, actor);
  }
}