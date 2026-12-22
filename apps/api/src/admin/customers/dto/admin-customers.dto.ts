// apps/api/src/admin/customers/dto/admin-customers.dto.ts
import { AccountStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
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

export const CUSTOMER_SORT_FIELDS = [
  'createdAt',
  'name',
  'email',
  'status',
] as const;
export type CustomerSortField = (typeof CUSTOMER_SORT_FIELDS)[number];

export const PERMITTED_CURRENCIES = ['USD', 'LKR', 'EUR', 'GBP'] as const;

export class CustomerFilterQueryDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;

  @IsOptional()
  @IsISO8601()
  registeredFrom?: string;

  @IsOptional()
  @IsISO8601()
  registeredTo?: string;

  @IsOptional()
  @IsIn(CUSTOMER_SORT_FIELDS)
  sortBy?: CustomerSortField;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}

export class ListCustomersQueryDto extends CustomerFilterQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

/**
 * Strict allowlist for editing permitted customer fields.
 * Sensitive fields (id, email, password, role, status, isSuspended, emailVerifiedAt,
 * tokenVersion, permissions) are intentionally omitted and rejected by the global
 * ValidationPipe (whitelist: true, forbidNonWhitelisted: true).
 */
export class UpdateCustomerDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'First name cannot be empty' })
  @MaxLength(50)
  firstName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Last name cannot be empty' })
  @MaxLength(50)
  lastName?: string;

  // Contact details
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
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

  // Billing details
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
  taxId?: string;

  @IsOptional()
  @IsIn(PERMITTED_CURRENCIES)
  currency?: string;
}

export class CreateCustomerNoteDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Note content cannot be empty' })
  @MaxLength(2000, { message: 'Note cannot exceed 2000 characters' })
  content!: string;
}

export class SuspendCustomerDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'A suspension reason is required' })
  @MinLength(5, { message: 'Please provide a clear reason (minimum 5 characters)' })
  @MaxLength(500)
  reason!: string;
}

export class ReactivateCustomerDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  note?: string;
}
export class CreateCustomerDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'First name is required' })
  @MaxLength(50)
  firstName!: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Last name is required' })
  @MaxLength(50)
  lastName!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @MaxLength(150)
  email!: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  companyName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
  @Matches(/^[0-9+\-().\s]*$/, {
    message: 'Phone number contains invalid characters',
  })
  phone?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(150)
  billingAddressLine1?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  billingCity?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  billingCountry?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
  billingPostalCode?: string;
}