// apps/api/src/orders/payments/payment-gateway.registry.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { DemoPaymentAdapter } from './demo-payment.adapter.js';
import { PayHerePaymentAdapter } from './payhere-payment.adapter.js';
import type { PaymentGatewayAdapter } from './payment-gateway.interface.js';

@Injectable()
export class PaymentGatewayRegistry {
  private readonly adapters: Map<string, PaymentGatewayAdapter>;

  constructor(
    private readonly demoAdapter: DemoPaymentAdapter,
    private readonly payHereAdapter: PayHerePaymentAdapter,
  ) {
    this.adapters = new Map<string, PaymentGatewayAdapter>([
      [demoAdapter.providerName, demoAdapter],
      [payHereAdapter.providerName, payHereAdapter],
    ]);
  }

  getAdapter(provider = 'DEMO'): PaymentGatewayAdapter {
    const adapter = this.adapters.get(provider.toUpperCase());
    if (!adapter) {
      throw new BadRequestException(`Unsupported payment provider: ${provider}`);
    }
    return adapter;
  }

  isDemoEnabled(): boolean {
    return this.demoAdapter.isEnabled();
  }
}
