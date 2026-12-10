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
  Req,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { AdminGuard } from '../common/guards/admin.guard.js';
import { HostingServersService, AdminActor } from './hosting-servers.service.js';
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

interface AuthenticatedAdminRequest {
  user: AdminActor;
}

const INFRA_WRITE_ROLES = new Set(['ADMIN', 'OPERATIONAL_STAFF']);

@Controller(['admin/servers', 'admin/hosting-servers'])
@UseGuards(AdminGuard)
export class HostingServersController {
  constructor(
    private serversService: HostingServersService,
    private metricsService: HostingServersMetricsService,
    private statusMonitor: ServerStatusMonitorService,
  ) {}

  private assertCanManageInfrastructure(user: AdminActor) {
    if (!user?.role || !INFRA_WRITE_ROLES.has(user.role)) {
      throw new ForbiddenException(
        'Administrator or Operational Staff role required for server management',
      );
    }
  }

  @Get()
  async getAllServers() {
    return this.serversService.getAllServers();
  }

  @Get('groups')
  async getServerGroups() {
    return this.serversService.getServerGroups();
  }

  @Get('status-events')
  getStatusEvents(@Query('since') since?: string) {
    return this.statusMonitor.getEventsSince(since);
  }

  @Post('test-connection')
  async testPanelConnection(
    @Body() dto: TestPanelConnectionDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    this.assertCanManageInfrastructure(req.user);
    return this.serversService.testPanelConnectionPayload(dto);
  }

  @Post('test-hypervisor')
  async testHypervisor(
    @Body() dto: TestHypervisorConnectionDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    this.assertCanManageInfrastructure(req.user);
    return this.serversService.testHypervisorPayload(dto);
  }

  @Get(':id')
  async getServerById(@Param('id') id: string) {
    return this.serversService.getServerById(id);
  }

  @Post()
  async createServer(
    @Body() dto: CreateServerDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    this.assertCanManageInfrastructure(req.user);
    return this.serversService.createServer(dto, req.user);
  }

  @Patch(':id')
  async updateServer(
    @Param('id') id: string,
    @Body() dto: UpdateServerDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    this.assertCanManageInfrastructure(req.user);
    return this.serversService.updateServer(id, dto, req.user);
  }

    @Delete(':id')
  async removeServer(
    @Param('id') id: string,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    if (req.user.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Administrator role required to remove a server',
      );
    }
    return this.serversService.removeServer(id, req.user);
  }

  @Patch(':id/allocation')
  async toggleAllocation(
    @Param('id') id: string,
    @Req() req: AuthenticatedAdminRequest,
    @Body() dto: ToggleAllocationDto,
  ) {
    this.assertCanManageInfrastructure(req.user);
    return this.serversService.toggleAllocation(
      id,
      req.user,
      dto?.allocationEnabled,
    );
  }

  @Post(':id/test-connection')
  async testSavedConnection(
    @Param('id') id: string,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    this.assertCanManageInfrastructure(req.user);
    return this.serversService.testSavedServerConnection(id);
  }

  /**
   * Unified live metrics (Proxmox VE / Virtualizor / HestiaCP fallback) with 45s TTL cache
   */
  @Get(':id/metrics')
  async getLiveMetrics(
    @Param('id') id: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.metricsService.getLiveNormalizedMetrics(id, refresh === 'true');
  }

  /**
   * Preserved historical time-series endpoint for charts
   */
  @Get(':id/metrics/history')
  async getHistoricalMetrics(
    @Param('id') id: string,
    @Query() query: ServerMetricQueryDto,
  ) {
    return this.metricsService.getHistoricalMetrics(id, query.timeRange);
  }

  @Post(':id/metrics')
  async recordMetric(
    @Param('id') id: string,
    @Body() dto: RecordServerMetricDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    this.assertCanManageInfrastructure(req.user);
    return this.metricsService.recordMetric(id, dto);
  }

  
}