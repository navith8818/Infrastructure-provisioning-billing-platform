// apps/api/src/orders/orders.module.ts
import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { DemoPaymentAdapter } from './payments/demo-payment.adapter.js';
import { PayHerePaymentAdapter } from './payments/payhere-payment.adapter.js';
import { PaymentGatewayRegistry } from './payments/payment-gateway.registry.js';

@Module({
  imports: [CatalogModule],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    DemoPaymentAdapter,
    PayHerePaymentAdapter,
    PaymentGatewayRegistry,
  ],
  exports: [OrdersService, PaymentGatewayRegistry],
})
export class OrdersModule {}
