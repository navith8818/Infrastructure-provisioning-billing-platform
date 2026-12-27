export type BillingCycle = 'monthly' | 'annual';

export interface HostingProduct {
  id: string;
  name: string;
  tagline: string;
  type: 'SHARED' | 'VPS';
  priceMonthlyLkr: number;
  priceRenewalUsd: number;
  cpu: string;
  storage: string;
  domainsAllowed: number;
  trial: boolean;
  isAvailable?: boolean;
  features: string[];
  isPopular?: boolean;
}

export interface MigrationDetails {
  sourceUrl: string;
  cpanelUser: string;
  notes: string;
}

export interface OrderState {
  plan: HostingProduct | null;
  billingCycle: BillingCycle;
  setupMode: 'new' | 'migrate';
  migrationDetails: MigrationDetails;
  domains: DomainItem[];
  selectedEmailPlan: EmailPlan | null;
  includeAutoBackup?: boolean;
  promoCode?: string;
  discountPercentage?: number;
  cartCleared?: boolean;
  lastValidatedTotal?: number | null;
  activeOrderId?: string | null;
}

export interface DomainItem {
  name: string;
  type: 'external' | 'registered';
  priceLkr: number;
  status: 'valid' | 'checking';
  isPointerConfigured?: boolean;
  suggestedNameservers?: string[];
}

export interface DomainCheckResponse {
  domain: string;
  type: 'external' | 'registered';
  priceLkr: number;
  status: 'valid' | 'invalid';
  isPointerConfigured: boolean;
  suggestedNameservers: string[];
}

export interface EmailPlan {
  id: string;
  name: string;
  mailboxCount: number;
  storageGb: number;
  aliasesCount: number;
  trialDays: number;
  renewalPriceYearlyUsd: number;
  priceLkr: number;
  assignedDomain: string | null;
}

export interface CalculatedLineItem {
  key: string;
  label: string;
  description?: string;
  billingInterval: 'one_time' | 'monthly' | 'annual' | 'trial';
  amountCents: number;
  amount: number;
  recurringAmountCents?: number;
  recurringAmount?: number;
  isIncluded?: boolean;
}

export interface CalculatedCartTotals {
  currency: string;
  billingCycle: BillingCycle;
  items: CalculatedLineItem[];
  subtotalCents: number;
  subtotal: number;
  setupFeeCents: number;
  setupFee: number;
  taxCents: number;
  tax: number;
  discountCents: number;
  discount: number;
  totalDueTodayCents: number;
  totalDueToday: number;
  recurringAmountCents: number;
  recurringAmount: number;
  promoApplied: string | null;
}

export interface ValidatedCartResponse {
  valid: boolean;
  priceChanged: boolean;
  previousExpectedTotal: number | null;
  demoPaymentsEnabled: boolean;
  product: HostingProduct;
  configuration: {
    setupMode: 'new' | 'migrate';
    migrationDetails: MigrationDetails | null;
    domains: Array<{ name: string; type: 'external' | 'registered' }>;
    emailPlan: {
      id: string;
      name: string;
      trialDays: number;
      renewalPriceYearlyUsd: number;
      assignedDomain?: string | null;
    } | null;
    includeAutoBackup: boolean;
  };
  totals: CalculatedCartTotals;
}

export type OrderStatus =
  | 'PENDING'
  | 'AWAITING_PAYMENT'
  | 'PROCESSING'
  | 'SIMULATED_PAID'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED';

export type CheckoutPaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SIMULATED_SUCCESS'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED';

export interface PaymentRecordResponse {
  id: string;
  paymentRef: string;
  provider: string;
  paymentMethod: string;
  status: CheckoutPaymentStatus;
  amount: number;
  currency: string;
  isSimulated: boolean;
  failureReason: string | null;
  createdAt: string;
}

export interface BillingDetailsInput {
  fullName: string;
  email: string;
  companyName?: string;
  address?: string;
  city?: string;
  country: string;
}

export interface OrderRecordResponse {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  productSlug: string | null;
  productName: string | null;
  productTagline: string | null;
  billingCycle: BillingCycle;
  setupMode: 'new' | 'migrate';
  currency: string;
  subtotal: number;
  setupFee: number;
  taxAmount: number;
  discountAmount: number;
  promoCode: string | null;
  total: number;
  recurringAmount: number | null;
  configSnapshot: {
    product?: {
      id: string;
      name: string;
      tagline: string;
      cpu: string;
      storage: string;
      domainsAllowed: number;
      trial: boolean;
    };
    items?: CalculatedLineItem[];
    setupMode?: 'new' | 'migrate';
    migrationDetails?: MigrationDetails | null;
    domains?: Array<{ name: string; type: 'external' | 'registered' }>;
    emailPlan?: {
      id: string;
      name: string;
      trialDays: number;
      renewalPriceYearlyUsd: number;
      assignedDomain?: string | null;
    } | null;
    includeAutoBackup?: boolean;
  } | null;
  billingSnapshot: BillingDetailsInput | null;
  isSimulated: boolean;
  provisioningStatus: string;
  createdAt: string;
  updatedAt: string;
  payments: PaymentRecordResponse[];
}
