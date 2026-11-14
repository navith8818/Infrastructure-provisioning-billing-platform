import { Invoice, PaymentTransaction, Subscription, PaymentMethod, BillingAddress } from '@/types/billing';

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: 'inv_101',
    invoiceNumber: 'INV-2026-084',
    date: 'Oct 15, 2026',
    dueDate: 'Nov 01, 2026',
    period: 'Oct 15 - Nov 15, 2026',
    amount: 14.99,
    paidAmount: 0,
    outstandingBalance: 14.99,
    currency: 'USD',
    status: 'unpaid',
    paymentMethodSummary: 'Visa ending in 4242',
    items: [{ id: 'item_1', description: 'Startup Cloud Hosting (Monthly)', quantity: 1, unitPrice: 14.99, total: 14.99 }],
    subtotal: 14.99,
    taxRate: 0,
    taxAmount: 0,
    total: 14.99,
  },
  {
    id: 'inv_100',
    invoiceNumber: 'INV-2026-079',
    date: 'Sep 15, 2026',
    dueDate: 'Oct 01, 2026',
    period: 'Sep 15 - Oct 15, 2026',
    amount: 14.99,
    paidAmount: 14.99,
    outstandingBalance: 0,
    currency: 'USD',
    status: 'paid',
    paymentMethodSummary: 'Visa ending in 4242',
    items: [{ id: 'item_0', description: 'Startup Cloud Hosting (Monthly)', quantity: 1, unitPrice: 14.99, total: 14.99 }],
    subtotal: 14.99,
    taxRate: 0,
    taxAmount: 0,
    total: 14.99,
  },
];

export const INITIAL_PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'pm_1',
    brand: 'visa',
    last4: '4242',
    expMonth: 12,
    expYear: 2028,
    cardholderName: 'Sarah Jenkins',
    isDefault: true,
  },
];

export const INITIAL_SUBSCRIPTIONS: Subscription[] = [
  {
    id: 'sub_1',
    subscriptionId: 'SUB-9941',
    serviceName: 'freshkitchen.io',
    package: 'Startup Cloud Hosting',
    billingCycle: 'monthly',
    amount: 14.99,
    currency: 'USD',
    nextBillingDate: 'Nov 15, 2026',
    status: 'active',
    autoRenew: true,
  },
];

export const INITIAL_BILLING_ADDRESS: BillingAddress = {
  companyName: 'Fresh Kitchen Media S.A.',
  contactName: 'Sarah Jenkins',
  email: 'sarah.jenkins@serversalad.cloud',
  vatId: 'LU3029104',
  addressLine1: '2-4, Rue Edmond Reuter',
  city: 'Contern',
  postalCode: 'L-5326',
  country: 'Luxembourg',
};