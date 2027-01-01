export type CustomerInvoiceStatus =
  | 'UNPAID'
  | 'PAID'
  | 'OVERDUE'
  | 'CANCELLED'
  | 'VOID'
  | 'REFUNDED';

export type CustomerChargeType = 'INITIAL' | 'RECURRING' | 'ADJUSTMENT';

export interface CustomerBillingSummary {
  totalInvoices: number;
  unpaidCount: number;
  overdueCount: number;
  totalOutstanding: number;
  totalPaid: number;
  nextDueInvoice: {
    id: string;
    invoiceNumber: string;
    currency: string;
    outstandingBalance: number;
    dueDate: string;
    status: CustomerInvoiceStatus;
  } | null;
}

export interface CustomerInvoiceListItem {
  id: string;
  invoiceNumber: string;
  status: CustomerInvoiceStatus;
  chargeType: CustomerChargeType;
  billingCycle: string;
  currency: string;
  amount: number;
  paidAmount: number;
  outstandingBalance: number;
  issuedAt: string;
  dueDate: string;
  paidAt: string | null;
  service: { id: string; domain: string } | null;
  order: { id: string; orderNumber: string } | null;
  lineItemsCount: number;
}

export interface CustomerInvoiceDetail {
  id: string;
  invoiceNumber: string;
  status: CustomerInvoiceStatus;
  chargeType: CustomerChargeType;
  billingCycle: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxRatePct: number;
  taxAmount: number;
  amount: number;
  paidAmount: number;
  outstandingBalance: number;
  issuedAt: string;
  dueDate: string;
  paidAt: string | null;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
  notes: string | null;
  voidReason: string | null;
  customerSnapshot: {
    name?: string;
    email?: string;
  } | null;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  service: {
    id: string;
    domain: string;
    status: string;
    plan: { name: string } | null;
  } | null;
  order: {
    id: string;
    orderNumber: string;
    productName: string | null;
    billingCycle: string | null;
  } | null;
  lineItems: {
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  transactions: {
    id: string;
    transactionRef: string;
    provider: string;
    amount: number;
    currency: string;
    status: string;
    createdAt: string;
  }[];
  adjustments: {
    id: string;
    type: string;
    amount: number;
    reason: string;
    newBalance: number;
    createdAt: string;
  }[];
}