export type InvoiceStatus = 'draft' | 'unpaid' | 'paid' | 'overdue' | 'cancelled' | 'refunded';
export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'paypal';
export type PaymentStatus = 'pending' | 'successful' | 'failed' | 'refund_pending' | 'refunded';
export type SubscriptionBillingCycle = 'monthly' | 'quarterly' | 'semi-annually' | 'annually';
export type SubscriptionStatus = 'active' | 'pending' | 'suspended' | 'cancelled' | 'expired';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface PaymentTransaction {
  id: string;
  transactionId: string;
  invoiceId: string;
  invoiceNumber: string;
  gateway: string;
  paymentMethod: string;
  date: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  customerName: string;
  customerEmail: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerName?: string;
  customerEmail?: string;
  description?: string;
  date: string;
  dueDate: string;
  period: string;
  amount: number;
  paidAmount: number;
  outstandingBalance: number;
  currency: string;
  status: InvoiceStatus;
  paymentMethodSummary: string;
  items: InvoiceLineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

export interface PaymentMethod {
  id: string;
  brand: CardBrand;
  last4: string;
  expMonth: number;
  expYear: number;
  cardholderName: string;
  isDefault: boolean;
}

export interface BillingAddress {
  companyName: string;
  contactName: string;
  email: string;
  phone?: string;
  vatId?: string;
  addressLine1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Subscription {
  id: string;
  subscriptionId: string;
  serviceName: string;
  package: string;
  billingCycle: SubscriptionBillingCycle;
  amount: number;
  currency: string;
  nextBillingDate: string;
  status: SubscriptionStatus;
  autoRenew: boolean;
}

export interface CreditTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  balanceAfter: number;
}