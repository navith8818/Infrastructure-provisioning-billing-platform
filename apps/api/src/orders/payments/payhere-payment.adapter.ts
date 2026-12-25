// apps/api/src/orders/payments/payhere-payment.adapter.ts
import { Injectable, NotImplementedException } from '@nestjs/common';
import { CheckoutPaymentStatus } from '@prisma/client';
import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGatewayAdapter,
  PaymentStatusResult,
} from './payment-gateway.interface.js';

/**
 * Placeholder adapter for future PayHere integration.
 * Intentionally throws NotImplementedException so it can never be mistaken
 * for a live payment processor.
 */
@Injectable()
export class PayHerePaymentAdapter implements PaymentGatewayAdapter {
  readonly providerName = 'PAYHERE';

  async initiatePayment(
    _input: InitiatePaymentInput,
  ): Promise<InitiatePaymentResult> {
    throw new NotImplementedException(
      'PayHere payment gateway integration is not enabled yet. Use Demo Payment for testing.',
    );
  }

  async getPaymentStatus(
    _paymentRef: string,
  ): Promise<PaymentStatusResult | null> {
    throw new NotImplementedException(
      'PayHere payment status lookup is not enabled yet.',
    );
  }

  async verifyPayment(): Promise<{
    verified: boolean;
    status: CheckoutPaymentStatus;
  }> {
    throw new NotImplementedException(
      'PayHere payment verification is not enabled yet.',
    );
  }

  async handleWebhook(): Promise<{ acknowledged: boolean }> {
    throw new NotImplementedException(
      'PayHere webhook handler is not enabled yet.',
    );
  }

  async refundPayment(): Promise<{ refunded: boolean; message: string }> {
    throw new NotImplementedException(
      'PayHere refund integration is not enabled yet.',
    );
  }
}
