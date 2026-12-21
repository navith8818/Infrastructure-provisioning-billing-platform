// apps/api/src/billing/billing.controller.ts
import { Controller, Get, Post, Delete, Body, Param, Query } from '@nestjs/common';
import { PortalScope, Role } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { CustomerBillingService } from './billing.service.js';
import { PayInvoiceDto } from './dto/billing.dto.js';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { Roles } from '../authorization/decorators/roles.decorator.js';
import { CheckPolicy } from '../authorization/decorators/policy.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';

@Controller('customer/billing')
@RequirePortal(PortalScope.CUSTOMER_PORTAL)
@Roles(Role.CUSTOMER)
export class CustomerBillingController {
  constructor(private readonly billingService: CustomerBillingService) {}

  @Get('summary')
  async getSummary(@CurrentUser('userId') customerId: string) {
    return this.billingService.getBillingSummary(customerId);
  }

  @Get('invoices')
  async getInvoices(
    @CurrentUser('userId') customerId: string,
    @Query('status') status?: string,
  ) {
    return this.billingService.getInvoices(customerId, status);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('invoices/:id/pay')
  @CheckPolicy('update', 'Invoice', 'id')
  async payInvoice(
    @CurrentUser('userId') customerId: string,
    @Param('id') id: string,
    @Body() dto: PayInvoiceDto,
  ) {
    return this.billingService.payInvoice(customerId, id, dto);
  }

  @Get('payment-methods')
  async getPaymentMethods(@CurrentUser('userId') customerId: string) {
    return this.billingService.getPaymentMethods(customerId);
  }

  @Delete('payment-methods/:id')
  @CheckPolicy('delete', 'PaymentMethod', 'id')
  async deletePaymentMethod(
    @CurrentUser('userId') customerId: string,
    @Param('id') id: string,
  ) {
    return this.billingService.deletePaymentMethod(customerId, id);
  }
}