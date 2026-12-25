// apps/api/src/orders/dto/order.dto.ts
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  IsEmail,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CartDomainDto {
  @IsString()
  @MinLength(3)
  @MaxLength(253)
  name!: string;

  @IsIn(['external', 'registered'])
  type!: 'external' | 'registered';
}

export class MigrationDetailsDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  sourceUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  cpanelUser?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CartEmailPlanDto {
  @IsString()
  @MaxLength(80)
  id!: string;

  @IsOptional()
  @IsString()
  @MaxLength(253)
  assignedDomain?: string | null;
}

export class ValidateCartDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  productSlug!: string;

  @IsIn(['monthly', 'annual'])
  billingCycle!: 'monthly' | 'annual';

  @IsIn(['new', 'migrate'])
  setupMode!: 'new' | 'migrate';

  @IsOptional()
  @ValidateNested()
  @Type(() => MigrationDetailsDto)
  migrationDetails?: MigrationDetailsDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CartDomainDto)
  domains!: CartDomainDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => CartEmailPlanDto)
  emailPlan?: CartEmailPlanDto | null;

  @IsOptional()
  @IsBoolean()
  includeAutoBackup?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  promoCode?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  expectedTotal?: number;
}

export class BillingDetailsDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  @MaxLength(160)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  country!: string;
}

export class CreateOrderDto extends ValidateCartDto {
  @ValidateNested()
  @Type(() => BillingDetailsDto)
  billingDetails!: BillingDetailsDto;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}

export class InitiateDemoPaymentDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  expectedTotal?: number;
}

export enum PaymentProviderType {
  DEMO = 'DEMO',
  PAYHERE = 'PAYHERE',
}

export class PaymentProviderDto {
  @IsOptional()
  @IsEnum(PaymentProviderType)
  provider?: PaymentProviderType;
}
