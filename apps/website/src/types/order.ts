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
  features: string[];
  isPopular?: boolean;
}

export interface MigrationDetails {
  sourceUrl: string;
  cpanelUser: string;
  notes: string;
}

export interface OrderState {
  plan: HostingProduct;
  setupMode: 'new' | 'migrate';
  migrationDetails: MigrationDetails;
  domains: DomainItem[];
  selectedEmailPlan: EmailPlan | null;
  includeAutoBackup?: boolean;
  promoCode?: string;
  discountPercentage?: number;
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