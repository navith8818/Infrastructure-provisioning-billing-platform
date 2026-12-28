import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PortalScope, Role } from '@prisma/client';
import type { Response } from 'express';
import { RequirePortal } from '../../authorization/decorators/portal.decorator.js';
import { Roles } from '../../authorization/decorators/roles.decorator.js';
import { RequirePermissions } from '../../authorization/decorators/permissions.decorator.js';
import { CurrentUser } from '../../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import { AdminBillingService } from './admin-billing.service.js';
import {
  CreateBillingAdjustmentDto,
  ListBillingInvoicesQueryDto,
  UpdateBillingDatesDto,
} from './dto/admin-billing.dto.js';

@Controller('admin/billing')
@RequirePortal(PortalScope.ADMIN_PORTAL)
@Roles(Role.ADMIN, Role.BILLING_STAFF, Role.OPERATIONAL_STAFF)
export class AdminBillingController {
  constructor(private readonly billingService: AdminBillingService) {}

  @Get('invoices')
  @RequirePermissions('invoices.read')
  async listInvoices(@Query() query: ListBillingInvoicesQueryDto) {
    return this.billingService.listInvoices(query);
  }

  @Get('invoices/export')
  @RequirePermissions('invoices.export')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async exportInvoices(
    @Query() query: ListBillingInvoicesQueryDto,
    @CurrentUser() actor: AuthContext,
    @Res() res: Response,
  ) {
    const csv = await this.billingService.exportInvoicesCsv(query, actor);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="billing-records.csv"',
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  }

  @Get('invoices/:id')
  @RequirePermissions('invoices.read')
  async getInvoice(@Param('id', ParseUUIDPipe) id: string) {
    return this.billingService.getInvoiceDetails(id);
  }

  @Patch('invoices/:id/dates')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async updateDates(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBillingDatesDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.billingService.updateBillingDates(id, dto, actor);
  }

  @Post('invoices/:id/adjustments')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  async applyAdjustment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateBillingAdjustmentDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.billingService.applyAdjustment(id, dto, actor);
  }
}