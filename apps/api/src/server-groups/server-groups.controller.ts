import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { PortalScope } from '@prisma/client';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { RequirePermissions } from '../authorization/decorators/permissions.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';
import { ServerGroupsService } from './server-groups.service.js';
import { ServerAllocationService } from './server-allocation.service.js';
import {
  AddServersToGroupDto,
  AllocationHistoryQueryDto,
  AssignProductsToGroupDto,
  CreateServerGroupDto,
  ListServerGroupsQueryDto,
  SimulateAllocationDto,
  UpdateServerGroupDto,
  UpdateServerMembershipDto,
} from './dto/server-group.dto.js';

@Controller('admin/server-groups')
@RequirePortal(PortalScope.ADMIN_PORTAL)
export class ServerGroupsController {
  constructor(
    private readonly groupsService: ServerGroupsService,
    private readonly allocationService: ServerAllocationService,
  ) {}

  @Get()
  @RequirePermissions('server_groups.read')
  async listGroups(@Query() query: ListServerGroupsQueryDto) {
    return this.groupsService.listGroups(query);
  }

  @Get(':id')
  @RequirePermissions('server_groups.read')
  async getGroupById(@Param('id') id: string) {
    return this.groupsService.getGroupById(id);
  }

  @Post()
  @RequirePermissions('server_groups.manage')
  async createGroup(
    @Body() dto: CreateServerGroupDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.groupsService.createGroup(dto, actor);
  }

  @Patch(':id')
  @RequirePermissions('server_groups.manage')
  async updateGroup(
    @Param('id') id: string,
    @Body() dto: UpdateServerGroupDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.groupsService.updateGroup(id, dto, actor);
  }

  @Delete(':id')
  @RequirePermissions('server_groups.manage')
  async deleteGroup(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.groupsService.deleteGroup(id, actor);
  }

  @Get(':id/available-servers')
  @RequirePermissions('server_groups.read')
  async getAvailableServers(@Param('id') id: string) {
    return this.groupsService.getAvailableServersForGroup(id);
  }

  @Post(':id/servers')
  @RequirePermissions('server_groups.manage')
  async addServers(
    @Param('id') id: string,
    @Body() dto: AddServersToGroupDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.groupsService.addServersToGroup(id, dto, actor);
  }

  @Patch(':id/servers/:serverId')
  @RequirePermissions('server_groups.manage')
  async updateMembership(
    @Param('id') id: string,
    @Param('serverId') serverId: string,
    @Body() dto: UpdateServerMembershipDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.groupsService.updateServerMembership(id, serverId, dto, actor);
  }

  @Delete(':id/servers/:serverId')
  @RequirePermissions('server_groups.manage')
  async removeServer(
    @Param('id') id: string,
    @Param('serverId') serverId: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.groupsService.removeServerFromGroup(id, serverId, actor);
  }

  @Get(':id/available-products')
  @RequirePermissions('server_groups.read')
  async getAvailableProducts(@Param('id') id: string) {
    return this.groupsService.getAvailableProductsForGroup(id);
  }

  @Put(':id/products')
  @RequirePermissions('server_groups.manage')
  async assignProducts(
    @Param('id') id: string,
    @Body() dto: AssignProductsToGroupDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.groupsService.assignProducts(id, dto, actor);
  }

  @Post(':id/simulate-allocation')
  @RequirePermissions('server_groups.manage')
  async simulateAllocation(
    @Param('id') id: string,
    @Body() dto: SimulateAllocationDto,
  ) {
    return this.allocationService.selectServerForGroup(id, {
      requiredCapacity: dto?.requiredCapacity ?? 1,
      dryRun: true,
    });
  }

  @Get(':id/allocations')
  @RequirePermissions('server_groups.read')
  async getAllocationHistory(
    @Param('id') id: string,
    @Query() query: AllocationHistoryQueryDto,
  ) {
    return this.groupsService.getAllocationHistory(id, query);
  }
}