import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CustomerBillingController } from './customer-billing.controller.js';
import { CustomerBillingService } from './customer-billing.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [CustomerBillingController],
  providers: [CustomerBillingService],
})
export class CustomerBillingModule {}
