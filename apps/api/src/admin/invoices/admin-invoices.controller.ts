import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../../authorization/decorators/portal.decorator.js';
import { Roles } from '../../authorization/decorators/roles.decorator.js';
import { RequirePermissions } from '../../authorization/decorators/permissions.decorator.js';
import { CurrentUser } from '../../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../../authorization/auth-context.interface.js';
import { AdminInvoicesService } from './admin-invoices.service.js';
import {
  CreateManualInvoiceDto,
  ListInvoicesQueryDto,
  UpdateDraftInvoiceDto,
  UpdateInvoiceStatusDto,
  VoidInvoiceDto,
} from './dto/admin-invoices.dto.js';

@Controller('admin/invoices')
@RequirePortal(PortalScope.ADMIN_PORTAL)
@Roles(Role.ADMIN, Role.BILLING_STAFF, Role.OPERATIONAL_STAFF)
export class AdminInvoicesController {
  constructor(private readonly invoicesService: AdminInvoicesService) {}

  @Get()
  @RequirePermissions('invoices.read')
  async list(@Query() query: ListInvoicesQueryDto) {
    return this.invoicesService.listInvoices(query);
  }

  @Get(':id')
  @RequirePermissions('invoices.read')
  async getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.invoicesService.getInvoice(id);
  }

  @Post()
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async createManual(
    @Body() dto: CreateManualInvoiceDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.invoicesService.createManualInvoice(dto, actor);
  }

  @Post('from-order/:orderId')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  async fromOrder(
    @Param('orderId') orderId: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.invoicesService.generateFromOrder(orderId, actor);
  }

  @Post('renew/:serviceId')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  async renew(
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.invoicesService.generateRenewalInvoice(serviceId, actor);
  }

  @Patch(':id')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  async updateDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDraftInvoiceDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.invoicesService.updateDraftInvoice(id, dto, actor);
  }

  @Patch(':id/status')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInvoiceStatusDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.invoicesService.updateStatus(id, dto, actor);
  }

  @Post(':id/void')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  async voidInvoice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoidInvoiceDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.invoicesService.voidOrCancelInvoice(id, dto, actor);
  }

  @Post(':id/send')
  @RequirePermissions('invoices.manage')
  @Roles(Role.ADMIN, Role.BILLING_STAFF)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async resendEmail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.invoicesService.resendInvoiceEmail(id, actor);
  }
}