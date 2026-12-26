// apps/customer-portal/src/types/account.ts
export type NotificationType = 'system' | 'security' | 'billing' | 'backup';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  type: NotificationType;
  read: boolean;
  link?: string;
}

export type PermittedCurrency = 'USD' | 'LKR' | 'EUR' | 'GBP';

export type PermittedTimezone =
  | 'UTC'
  | 'Asia/Colombo'
  | 'Asia/Kolkata'
  | 'Asia/Singapore'
  | 'Asia/Tokyo'
  | 'Europe/London'
  | 'Europe/Berlin'
  | 'Europe/Helsinki'
  | 'America/New_York'
  | 'America/Los_Angeles';

export type PermittedLanguage =
  | 'en'
  | 'en-GB'
  | 'si'
  | 'ta'
  | 'de'
  | 'fr'
  | 'es'
  | 'ja';

export interface CustomerAccountInfo {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'PENDING_VERIFICATION';
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  hasPassword: boolean;
  isGoogleLinked: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerContactInfo {
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
}

export interface CustomerBillingInfo {
  companyName: string | null;
  billingName: string | null;
  billingAddressLine1: string | null;
  billingAddressLine2: string | null;
  billingCity: string | null;
  billingState: string | null;
  billingPostalCode: string | null;
  billingCountry: string | null;
  taxId: string | null;
  currency: PermittedCurrency;
}

export interface CustomerLocalePreferences {
  timezone: PermittedTimezone;
  language: PermittedLanguage;
}

export interface CustomerNotificationPreferences {
  emailAccountSecurity: boolean;
  emailBillingInvoices: boolean;
  emailServiceProvisioning: boolean;
  emailRenewalReminders: boolean;
  emailSupportTickets: boolean;
  emailWeeklyDigest: boolean;
  inAppNotifications: boolean;
}

export interface CustomerAccountSummary {
  servicesCount: number;
  ordersCount: number;
  invoicesCount: number;
  ticketsCount: number;
}

export interface CustomerProfileResponse {
  account: CustomerAccountInfo;
  contact: CustomerContactInfo;
  billing: CustomerBillingInfo;
  preferences: CustomerLocalePreferences;
  notificationPreferences: CustomerNotificationPreferences;
  summary: CustomerAccountSummary;
}

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  timezone?: PermittedTimezone;
  language?: PermittedLanguage;
}

export interface UpdateBillingPayload {
  companyName?: string;
  billingName?: string;
  billingAddressLine1?: string;
  billingAddressLine2?: string;
  billingCity?: string;
  billingState?: string;
  billingPostalCode?: string;
  billingCountry?: string;
  taxId?: string;
  currency?: PermittedCurrency;
}

export type UpdateNotificationPreferencesPayload =
  Partial<CustomerNotificationPreferences>;

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  message: string;
  requiresReLogin: boolean;
}

export interface CustomerActiveSession {
  id: string;
  portalScope: string;
  ipAddress: string | null;
  userAgent: string | null;
  lastUsedAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface CustomerActivityEvent {
  id: string;
  action: string;
  actorType: 'SELF' | 'SYSTEM';
  updatedFields?: string[];
  createdAt: string;
}

export interface CustomerActivityResponse {
  activeSessions: CustomerActiveSession[];
  recentActivity: CustomerActivityEvent[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Lightweight header/navbar summary kept in sync with live CustomerProfileResponse
 */
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  initials: string;
  memberSince: string;
  emailVerified: boolean;
}

export const TIMEZONE_OPTIONS: ReadonlyArray<{
  value: PermittedTimezone;
  label: string;
}> = [
  { value: 'UTC', label: 'UTC+00:00 (Coordinated Universal Time)' },
  { value: 'Asia/Colombo', label: 'UTC+05:30 (Colombo, Sri Lanka)' },
  { value: 'Asia/Kolkata', label: 'UTC+05:30 (Mumbai, New Delhi)' },
  { value: 'Asia/Singapore', label: 'UTC+08:00 (Singapore, Hong Kong)' },
  { value: 'Asia/Tokyo', label: 'UTC+09:00 (Tokyo, Seoul)' },
  { value: 'Europe/London', label: 'UTC+00:00 (London, Lisbon)' },
  { value: 'Europe/Berlin', label: 'UTC+01:00 (Berlin, Paris, Amsterdam)' },
  { value: 'Europe/Helsinki', label: 'UTC+02:00 (Helsinki, Athens, Cairo)' },
  { value: 'America/New_York', label: 'UTC-05:00 (Eastern Time - US & Canada)' },
  {
    value: 'America/Los_Angeles',
    label: 'UTC-08:00 (Pacific Time - US & Canada)',
  },
];

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  value: PermittedLanguage;
  label: string;
}> = [
  { value: 'en', label: 'English (United States)' },
  { value: 'en-GB', label: 'English (United Kingdom)' },
  { value: 'si', label: 'සිංහල (Sinhala)' },
  { value: 'ta', label: 'தமிழ் (Tamil)' },
  { value: 'de', label: 'Deutsch (German)' },
  { value: 'fr', label: 'Français (French)' },
  { value: 'es', label: 'Español (Spanish)' },
  { value: 'ja', label: '日本語 (Japanese)' },
];

export const CURRENCY_OPTIONS: ReadonlyArray<{
  value: PermittedCurrency;
  label: string;
}> = [
  { value: 'USD', label: 'USD ($) — US Dollar' },
  { value: 'LKR', label: 'LKR (Rs) — Sri Lankan Rupee' },
  { value: 'EUR', label: 'EUR (€) — Euro' },
  { value: 'GBP', label: 'GBP (£) — British Pound' },
];