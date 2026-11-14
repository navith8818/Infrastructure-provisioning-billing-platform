import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { CustomerBillingService } from './billing.service.js';
import { PayInvoiceDto, UpdateBillingAddressDto, RedeemPromoDto } from './dto/billing.dto.js';
import { Throttle } from '@nestjs/throttler';

@Controller('customer/billing')
export class CustomerBillingController {
  constructor(private readonly billingService: CustomerBillingService) {}

  @Get('summary')
  async getSummary(@Req() req: any) {
    const customerId = req.user?.id || 'demo_customer_id';
    return this.billingService.getBillingSummary(customerId);
  }

  @Get('invoices')
  async getInvoices(@Req() req: any, @Query('status') status?: string) {
    const customerId = req.user?.id || 'demo_customer_id';
    return this.billingService.getInvoices(customerId, status);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } }) // Anti-Carding Rate Limit
  @Post('invoices/:id/pay')
  async payInvoice(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: PayInvoiceDto,
  ) {
    const customerId = req.user?.id || 'demo_customer_id';
    return this.billingService.payInvoice(customerId, id, dto);
  }

  @Get('payment-methods')
  async getPaymentMethods(@Req() req: any) {
    const customerId = req.user?.id || 'demo_customer_id';
    return this.billingService.getPaymentMethods(customerId);
  }

  @Delete('payment-methods/:id')
  async deletePaymentMethod(@Req() req: any, @Param('id') id: string) {
    const customerId = req.user?.id || 'demo_customer_id';
    return this.billingService.deletePaymentMethod(customerId, id);
  }
}