import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { Roles } from '../authorization/decorators/roles.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';
import type { AuthContext } from '../authorization/auth-context.interface.js';
import { CustomerBillingService } from './customer-billing.service.js';
import { ListCustomerInvoicesQueryDto } from './dto/customer-billing.dto.js';

@Controller('customer/billing')
@RequirePortal(PortalScope.CUSTOMER_PORTAL)
@Roles(Role.CUSTOMER)
export class CustomerBillingController {
  constructor(private readonly billingService: CustomerBillingService) {}

  @Get('summary')
  async getSummary(@CurrentUser() actor: AuthContext) {
    return this.billingService.getSummary(actor);
  }

  @Get('invoices')
  async listInvoices(
    @CurrentUser() actor: AuthContext,
    @Query() query: ListCustomerInvoicesQueryDto,
  ) {
    return this.billingService.listInvoices(actor, query);
  }

  @Get('invoices/:id')
  async getInvoice(
    @CurrentUser() actor: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billingService.getInvoice(actor, id);
  }
}