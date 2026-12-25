// apps/api/src/orders/payments/demo-payment.adapter.ts
import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CheckoutPaymentStatus } from '@prisma/client';
import crypto from 'node:crypto';
import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGatewayAdapter,
  PaymentStatusResult,
} from './payment-gateway.interface.js';

@Injectable()
export class DemoPaymentAdapter implements PaymentGatewayAdapter {
  readonly providerName = 'DEMO';

  constructor(private readonly configService: ConfigService) {}

  isEnabled(): boolean {
    const nodeEnv = this.configService.get<string>('NODE_ENV') || 'development';
    const flag = this.configService.get<string>('DEMO_PAYMENTS_ENABLED');

    if (nodeEnv === 'production') {
      return flag === 'true';
    }
    return flag !== 'false';
  }

  assertEnabled(): void {
    if (!this.isEnabled()) {
      throw new ForbiddenException(
        'Demo payment mode is disabled in this environment.',
      );
    }
  }

  async initiatePayment(
    input: InitiatePaymentInput,
  ): Promise<InitiatePaymentResult> {
    this.assertEnabled();

    const suffix = crypto.randomBytes(5).toString('hex').toUpperCase();
    const paymentRef = `DEMO-${suffix}`;

    return {
      provider: this.providerName,
      paymentMethod: 'DEMO_PAYMENT',
      paymentRef,
      status: CheckoutPaymentStatus.SIMULATED_SUCCESS,
      isSimulated: true,
      message: 'Simulated payment completed. No real money was charged.',
    };
  }

  async getPaymentStatus(
    _paymentRef: string,
  ): Promise<PaymentStatusResult | null> {
    // Status is persisted in PaymentRecord in PostgreSQL via OrdersService
    return null;
  }

  async verifyPayment(
    _paymentRef: string,
  ): Promise<{ verified: boolean; status: CheckoutPaymentStatus }> {
    this.assertEnabled();
    return {
      verified: true,
      status: CheckoutPaymentStatus.SIMULATED_SUCCESS,
    };
  }

  async handleWebhook(): Promise<{ acknowledged: boolean }> {
    return { acknowledged: false };
  }

  async refundPayment(): Promise<{ refunded: boolean; message: string }> {
    return {
      refunded: false,
      message: 'Refunds are not applicable to simulated demo payments.',
    };
  }
}
