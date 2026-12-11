// apps/api/src/hosting-servers/hosting-servers.controller.ts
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
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { Roles } from '../authorization/decorators/roles.decorator.js';
import { RequirePermissions } from '../authorization/decorators/permissions.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';
import { HostingServersService } from './hosting-servers.service.js';
import { HostingServersMetricsService } from './hosting-servers-metrics.service.js';
import { ServerStatusMonitorService } from './server-status-monitor.service.js';
import {
  CreateServerDto,
  UpdateServerDto,
  TestPanelConnectionDto,
  TestHypervisorConnectionDto,
  ToggleAllocationDto,
} from './dto/server-form.dto.js';
import { RecordServerMetricDto } from './dto/record-server-metric.dto.js';
import { ServerMetricQueryDto } from './dto/server-metric-query.dto.js';

@Controller(['admin/servers', 'admin/hosting-servers'])
@RequirePortal(PortalScope.ADMIN_PORTAL)
export class HostingServersController {
  constructor(
    private readonly serversService: HostingServersService,
    private readonly metricsService: HostingServersMetricsService,
    private readonly statusMonitor: ServerStatusMonitorService,
  ) {}

  @Get()
  @RequirePermissions('servers.read')
  async getAllServers() {
    return this.serversService.getAllServers();
  }

  @Get('groups')
  @RequirePermissions('server_groups.read')
  async getServerGroups() {
    return this.serversService.getServerGroups();
  }

  @Get('status-events')
  @RequirePermissions('servers.read')
  getStatusEvents(@Query('since') since?: string) {
    return this.statusMonitor.getEventsSince(since);
  }

  @Post('test-connection')
  @Roles(Role.ADMIN)
  @RequirePermissions('servers.manage')
  async testPanelConnection(@Body() dto: TestPanelConnectionDto) {
    return this.serversService.testPanelConnectionPayload(dto);
  }

  @Post('test-hypervisor')
  @Roles(Role.ADMIN)
  @RequirePermissions('servers.manage')
  async testHypervisor(@Body() dto: TestHypervisorConnectionDto) {
    return this.serversService.testHypervisorPayload(dto);
  }

  @Get(':id')
  @RequirePermissions('servers.read')
  async getServerById(@Param('id') id: string) {
    return this.serversService.getServerById(id);
  }

  @Post()
  @Roles(Role.ADMIN)
  @RequirePermissions('servers.manage')
  async createServer(
    @Body() dto: CreateServerDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.serversService.createServer(dto, actor);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @RequirePermissions('servers.manage')
  async updateServer(
    @Param('id') id: string,
    @Body() dto: UpdateServerDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.serversService.updateServer(id, dto, actor);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @RequirePermissions('servers.delete')
  async removeServer(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.serversService.removeServer(id, actor);
  }

  @Patch(':id/allocation')
  @RequirePermissions('server_groups.manage')
  async toggleAllocation(
    @Param('id') id: string,
    @CurrentUser() actor: AuthContext,
    @Body() dto: ToggleAllocationDto,
  ) {
    return this.serversService.toggleAllocation(id, actor, dto?.allocationEnabled);
  }

  @Post(':id/test-connection')
  @Roles(Role.ADMIN)
  @RequirePermissions('servers.manage')
  async testSavedConnection(@Param('id') id: string) {
    return this.serversService.testSavedServerConnection(id);
  }

  @Get(':id/metrics')
  @RequirePermissions('servers.read')
  async getLiveMetrics(
    @Param('id') id: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.metricsService.getLiveNormalizedMetrics(id, refresh === 'true');
  }

  @Get(':id/metrics/history')
  @RequirePermissions('servers.read')
  async getHistoricalMetrics(
    @Param('id') id: string,
    @Query() query: ServerMetricQueryDto,
  ) {
    return this.metricsService.getHistoricalMetrics(id, query.timeRange);
  }

  @Post(':id/metrics')
  @Roles(Role.ADMIN)
  @RequirePermissions('servers.manage')
  async recordMetric(
    @Param('id') id: string,
    @Body() dto: RecordServerMetricDto,
  ) {
    return this.metricsService.recordMetric(id, dto);
  }
}