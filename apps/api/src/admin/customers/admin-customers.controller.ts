// apps/api/src/admin/customers/admin-customers.controller.ts
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { AdminCustomersService } from './admin-customers.service.js';
import {
  CreateCustomerDto,
  CreateCustomerNoteDto,
  CustomerFilterQueryDto,
  ListCustomersQueryDto,
  PaginationQueryDto,
  ReactivateCustomerDto,
  SuspendCustomerDto,
  UpdateCustomerDto,
} from './dto/admin-customers.dto.js';

@Controller('admin/customers')
@RequirePortal(PortalScope.ADMIN_PORTAL)
@Roles(
  Role.ADMIN,
  Role.OPERATIONAL_STAFF,
  Role.SUPPORT_AGENT,
  Role.BILLING_STAFF,
)
export class AdminCustomersController {
  constructor(private readonly customersService: AdminCustomersService) {}

  @Get()
  @RequirePermissions('customers.read')
  async listCustomers(@Query() query: ListCustomersQueryDto) {
    return this.customersService.listCustomers(query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('customers.update')
  async createCustomer(
    @Body() dto: CreateCustomerDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.customersService.createCustomer(dto, actor);
  }

  // Must remain declared BEFORE :id so "export" is not treated as a UUID
  @Get('export')
  @RequirePermissions('customers.export')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async exportCustomers(
    @Query() query: CustomerFilterQueryDto,
    @CurrentUser() actor: AuthContext,
    @Res() res: Response,
  ) {
    const { csv, filename } = await this.customersService.exportCustomersCsv(
      query,
      actor,
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.status(HttpStatus.OK).send(csv);
  }

  @Get(':id')
  @RequirePermissions('customers.read')
  async getCustomerDetail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.customersService.getCustomerDetail(id);
  }

  @Patch(':id')
  @RequirePermissions('customers.update')
  async updateCustomer(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.customersService.updateCustomer(id, dto, actor);
  }

  @Get(':id/orders')
  @RequirePermissions('customers.read', 'orders.read')
  async getCustomerOrders(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerOrders(id, query);
  }

  @Get(':id/invoices')
  @RequirePermissions('customers.read', 'invoices.read')
  async getCustomerInvoices(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerInvoices(id, query);
  }

  @Get(':id/payments')
  @RequirePermissions('customers.read', 'payments.read')
  async getCustomerPayments(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerPayments(id, query);
  }

  @Get(':id/services')
  @RequirePermissions('customers.read', 'services.read')
  async getCustomerServices(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerServices(id, query);
  }

  @Get(':id/subscriptions')
  @RequirePermissions('customers.read', 'subscriptions.read')
  async getCustomerSubscriptions(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerSubscriptions(id, query);
  }

  @Get(':id/tickets')
  @RequirePermissions('customers.read', 'tickets.read')
  async getCustomerTickets(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerTickets(id, query);
  }

  @Get(':id/activity')
  @RequirePermissions('customers.read')
  async getCustomerActivity(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.getCustomerActivity(id, query);
  }

  @Get(':id/notes')
  @RequirePermissions('customers.read', 'customers.notes')
  async listCustomerNotes(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.customersService.listCustomerNotes(id, query);
  }

  @Post(':id/notes')
  @RequirePermissions('customers.notes')
  async addCustomerNote(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCustomerNoteDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.customersService.addCustomerNote(id, dto, actor);
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('customers.suspend')
  async suspendCustomer(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SuspendCustomerDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.customersService.suspendCustomer(id, dto, actor);
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('customers.suspend')
  async reactivateCustomer(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReactivateCustomerDto,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.customersService.reactivateCustomer(id, dto, actor);
  }

  @Post(':id/password-reset')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('customers.update')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async initiatePasswordReset(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthContext,
  ) {
    return this.customersService.initiatePasswordReset(id, actor);
  }
}