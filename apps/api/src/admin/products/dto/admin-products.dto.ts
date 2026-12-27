import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  IsNumber,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import {
  ProductCategoryType,
  ProductStatus,
  ProductVisibility,
} from '@prisma/client';

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const parseOptionalBoolean = ({ value }: { value: unknown }) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return undefined;
};

export enum ProductSortField {
  DISPLAY_ORDER = 'displayOrder',
  NAME = 'name',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
  STATUS = 'status',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

// Rules for searching, filtering, sorting, and paging the product list
export class ListProductsQueryDto {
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
  limit?: number = 15;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(128)
  categoryId?: string;

  @IsOptional()
  @IsEnum(ProductCategoryType)
  categoryType?: ProductCategoryType;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @IsOptional()
  @IsEnum(ProductVisibility)
  visibility?: ProductVisibility;

  @IsOptional()
  @Transform(parseOptionalBoolean)
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsEnum(ProductSortField)
  sortBy?: ProductSortField = ProductSortField.DISPLAY_ORDER;

  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.ASC;
}

// Rules when creating a new product
export class CreateProductDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(SLUG_REGEX, {
    message:
      'Slug must contain only lowercase letters, numbers, and single hyphens',
  })
  slug?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(160)
  tagline?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(4000)
  description?: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  categoryId!: string;

  @IsOptional()
  @IsEnum(ProductVisibility)
  visibility?: ProductVisibility = ProductVisibility.PUBLIC;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean = false;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  displayOrder?: number;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus = ProductStatus.DRAFT;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10000000)
  priceMonthlyLkr?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000)
  priceRenewalUsd?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  cpu?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  storage?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  domainsAllowed?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(25)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  features?: string[];

  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @IsOptional()
  @IsBoolean()
  trial?: boolean;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  whmPackageName?: string;
}

// Rules when editing an existing product (every field is optional)
export class UpdateProductDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(SLUG_REGEX, {
    message:
      'Slug must contain only lowercase letters, numbers, and single hyphens',
  })
  slug?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(160)
  tagline?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  categoryId?: string;

  @IsOptional()
  @IsEnum(ProductVisibility)
  visibility?: ProductVisibility;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  displayOrder?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10000000)
  priceMonthlyLkr?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000)
  priceRenewalUsd?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  cpu?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  storage?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  domainsAllowed?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(25)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  features?: string[];

  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @IsOptional()
  @IsBoolean()
  trial?: boolean;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(80)
  whmPackageName?: string;
}

// Rule for turning availability ON or OFF
export class ToggleAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}

// Rules for changing display order of many products at once
export class ReorderProductItemDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  id!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  displayOrder!: number;
}

export class ReorderProductsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ReorderProductItemDto)
  items!: ReorderProductItemDto[];
}
