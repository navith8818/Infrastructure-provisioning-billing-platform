// apps/api/src/hosting-servers/hosting-servers.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../common/guards/admin.guard.js';
import { HostingServersService } from './hosting-servers.service.js';
import { HostingServersMetricsService } from './hosting-servers-metrics.service.js';
import { CreateHostingServerDto } from './dto/create-hosting-server.dto.js';
import { UpdateHostingServerDto } from './dto/update-hosting-server.dto.js';
import { RecordServerMetricDto } from './dto/record-server-metric.dto.js';
import { ServerMetricQueryDto } from './dto/server-metric-query.dto.js';

@Controller('admin/hosting-servers')
@UseGuards(AdminGuard)
export class HostingServersController {
  constructor(
    private serversService: HostingServersService,
    private metricsService: HostingServersMetricsService,
  ) {}

  @Get()
  async getAllServers() {
    return this.serversService.getAllServers();
  }

  @Get(':id')
  async getServerById(@Param('id') id: string) {
    return this.serversService.getServerById(id);
  }

  @Post()
  async createServer(@Body() dto: CreateHostingServerDto) {
    return this.serversService.createServer(dto);
  }

  @Patch(':id')
  async updateServer(
    @Param('id') id: string,
    @Body() dto: UpdateHostingServerDto
  ) {
    return this.serversService.updateServer(id, dto);
  }

  @Patch(':id/allocation')
  async toggleAllocation(
    @Param('id') id: string,
    @Body('allocationEnabled') allocationEnabled?: boolean
  ) {
    return this.serversService.toggleAllocation(id, allocationEnabled);
  }

  @Post(':id/test-connection')
  async testConnection(@Param('id') id: string) {
    return this.serversService.testConnection(id);
  }

  @Get(':id/metrics')
  async getHistoricalMetrics(
    @Param('id') id: string,
    @Query() query: ServerMetricQueryDto
  ) {
    return this.metricsService.getHistoricalMetrics(id, query.timeRange);
  }

  @Post(':id/metrics')
  async recordMetric(
    @Param('id') id: string,
    @Body() dto: RecordServerMetricDto
  ) {
    return this.metricsService.recordMetric(id, dto);
  }
}