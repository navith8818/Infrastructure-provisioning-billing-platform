// apps/api/src/hosting/hosting.controller.ts
import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { CustomerHostingService } from './hosting.service.js';
import { CustomerGuard } from './customer.guard.js';
@Controller('customer/hosting')
@UseGuards(CustomerGuard)
export class CustomerHostingController {
  constructor(private readonly hostingService: CustomerHostingService) {}

  @Get('overview')
  async getOverview(@Req() req: any) {
    const customerId = req.user.id;
    return this.hostingService.getHostingOverview(customerId);
    
  }
}