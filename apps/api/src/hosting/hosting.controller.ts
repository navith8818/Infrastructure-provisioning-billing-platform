// apps/api/src/hosting/hosting.controller.ts
import { Controller, Get } from '@nestjs/common';
import { PortalScope, Role } from '@prisma/client';
import { CustomerHostingService } from './hosting.service.js';
import { RequirePortal } from '../authorization/decorators/portal.decorator.js';
import { Roles } from '../authorization/decorators/roles.decorator.js';
import { CurrentUser } from '../authorization/decorators/current-user.decorator.js';

@Controller('customer/hosting')
@RequirePortal(PortalScope.CUSTOMER_PORTAL)
@Roles(Role.CUSTOMER)
export class CustomerHostingController {
  constructor(private readonly hostingService: CustomerHostingService) {}

  @Get('overview')
  async getOverview(@CurrentUser('userId') customerId: string) {
    return this.hostingService.getHostingOverview(customerId);
  }
}