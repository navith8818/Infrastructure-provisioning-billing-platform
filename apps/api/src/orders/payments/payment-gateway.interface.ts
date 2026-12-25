// apps/api/src/orders/payments/payment-gateway.interface.ts
import { CheckoutPaymentStatus } from '@prisma/client';

export interface InitiatePaymentInput {
  orderId: string;
  orderNumber: string;
  userId: string;
  amount: string; // Decimal-safe string, e.g. "458.00"
  currency: string;
  idempotencyKey?: string;
  customerEmail?: string;
  customerName?: string;
}

export interface InitiatePaymentResult {
  provider: string;
  paymentMethod: string;
  paymentRef: string;
  status: CheckoutPaymentStatus;
  isSimulated: boolean;
  message: string;
  redirectUrl?: string;
}

export interface PaymentStatusResult {
  paymentRef: string;
  status: CheckoutPaymentStatus;
  isSimulated: boolean;
  provider: string;
}

export interface PaymentGatewayAdapter {
  readonly providerName: string;
  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  getPaymentStatus(paymentRef: string): Promise<PaymentStatusResult | null>;
  verifyPayment(
    paymentRef: string,
    payload?: Record<string, unknown>,
  ): Promise<{ verified: boolean; status: CheckoutPaymentStatus }>;
  handleWebhook(
    payload: Record<string, unknown>,
    headers?: Record<string, string | string[] | undefined>,
  ): Promise<{ acknowledged: boolean }>;
  refundPayment(
    paymentRef: string,
    amount?: string,
    reason?: string,
  ): Promise<{ refunded: boolean; message: string }>;
}
