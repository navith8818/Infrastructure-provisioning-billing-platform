// apps/api/src/customer-profile/dto/customer-profile.dto.ts
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const PERMITTED_CURRENCIES = ['USD', 'LKR', 'EUR', 'GBP'] as const;
export type PermittedCurrency = (typeof PERMITTED_CURRENCIES)[number];

// Canonical IANA timezone identifiers (stored in PostgreSQL; friendly labels rendered in UI)
export const PERMITTED_TIMEZONES = [
  'UTC',
  'Asia/Colombo',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Helsinki',
  'America/New_York',
  'America/Los_Angeles',
] as const;
export type PermittedTimezone = (typeof PERMITTED_TIMEZONES)[number];

// Canonical BCP-47 language codes
export const PERMITTED_LANGUAGES = [
  'en',
  'en-GB',
  'si',
  'ta',
  'de',
  'fr',
  'es',
  'ja',
] as const;
export type PermittedLanguage = (typeof PERMITTED_LANGUAGES)[number];

/**
 * Strict allowlist for customer self-service personal & contact updates.
 * Restricted account fields (id, email, role, status, isSuspended, emailVerifiedAt,
 * password, tokenVersion, googleId) are intentionally omitted and rejected by the
 * global ValidationPipe (whitelist: true, forbidNonWhitelisted: true).
 */
export class UpdateCustomerProfileDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'First name cannot be empty' })
  @MaxLength(50, { message: 'First name must not exceed 50 characters' })
  firstName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Last name cannot be empty' })
  @MaxLength(50, { message: 'Last name must not exceed 50 characters' })
  lastName?: string;

  // Contact details
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30, { message: 'Phone number must not exceed 30 characters' })
  @Matches(/^[0-9+\-().\s]*$/, {
    message: 'Phone number contains invalid characters',
  })
  phone?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(150)
  addressLine1?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(150)
  addressLine2?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  state?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
  postalCode?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  country?: string;

  // Portal preferences
  @IsOptional()
  @Transform(trimString)
  @IsIn(PERMITTED_TIMEZONES, { message: 'Unsupported timezone selection' })
  timezone?: PermittedTimezone;

  @IsOptional()
  @Transform(trimString)
  @IsIn(PERMITTED_LANGUAGES, { message: 'Unsupported language selection' })
  language?: PermittedLanguage;
}

/**
 * Strict allowlist for customer billing information updates.
 */
export class UpdateCustomerBillingDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  companyName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  billingName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(150)
  billingAddressLine1?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(150)
  billingAddressLine2?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  billingCity?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  billingState?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
  billingPostalCode?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  billingCountry?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(60)
  @Matches(/^[A-Za-z0-9\-.\s/]*$/, {
    message: 'Tax ID contains invalid characters',
  })
  taxId?: string;

  @IsOptional()
  @Transform(trimString)
  @IsIn(PERMITTED_CURRENCIES, {
    message: 'Currency must be one of USD, LKR, EUR, or GBP',
  })
  currency?: PermittedCurrency;
}

/**
 * Strict boolean allowlist for notification preference toggles.
 */
export class UpdateNotificationPreferencesDto {
  @IsOptional()
  @IsBoolean()
  emailAccountSecurity?: boolean;

  @IsOptional()
  @IsBoolean()
  emailBillingInvoices?: boolean;

  @IsOptional()
  @IsBoolean()
  emailServiceProvisioning?: boolean;

  @IsOptional()
  @IsBoolean()
  emailRenewalReminders?: boolean;

  @IsOptional()
  @IsBoolean()
  emailSupportTickets?: boolean;

  @IsOptional()
  @IsBoolean()
  emailWeeklyDigest?: boolean;

  @IsOptional()
  @IsBoolean()
  inAppNotifications?: boolean;
}

/**
 * Bounded pagination query for customer account activity history.
 */
export class ActivityQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}