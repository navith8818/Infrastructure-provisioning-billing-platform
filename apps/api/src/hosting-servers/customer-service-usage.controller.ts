// apps/api/src/hosting-servers/customer-service-usage.controller.ts
import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import {
  CustomerGuard,
  AuthenticatedUserPayload,
} from '../common/guards/customer.guard.js';
import { CustomerServiceUsageService } from './customer-service-usage.service.js';

interface AuthenticatedCustomerRequest {
  user: AuthenticatedUserPayload;
}

@Controller('customer/services')
@UseGuards(CustomerGuard)
export class CustomerServiceUsageController {
  constructor(private readonly usageService: CustomerServiceUsageService) {}

  @Get(':id/usage')
  async getUsage(
    @Param('id') serviceId: string,
    @Req() req: AuthenticatedCustomerRequest,
  ) {
    return this.usageService.getServiceUsageForCustomer(req.user.sub, serviceId);
  }
}