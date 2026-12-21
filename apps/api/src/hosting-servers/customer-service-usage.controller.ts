// apps/api/src/hosting-servers/customer-service-usage.controller.ts
import { Controller, Get, Param } from '@nestjs/common';
import { PortalScope, Role } from '@prisma/client';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { Roles } from '../authorization/decorators/roles.decorator.js';
import { CheckPolicy } from '../authorization/decorators/policy.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';
import { CustomerServiceUsageService } from './customer-service-usage.service.js';

@Controller('customer/services')
@RequirePortal(PortalScope.CUSTOMER_PORTAL)
@Roles(Role.CUSTOMER)
export class CustomerServiceUsageController {
  constructor(private readonly usageService: CustomerServiceUsageService) {}

  @Get(':id/usage')
  @CheckPolicy('read', 'HostingService', 'id')
  async getUsage(
    @Param('id') serviceId: string,
    @CurrentUser('userId') customerId: string,
  ) {
    return this.usageService.getServiceUsageForCustomer(customerId, serviceId);
  }
}