// apps/api/src/hosting-servers/dto/create-hosting-server.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsIP,
  IsEnum,
  IsInt,
  IsNumber,
  Min,
  Max,
  IsUrl,
} from 'class-validator';
import { ProviderType, ServerType } from '@prisma/client';

export class CreateHostingServerDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  hostname: string;

  @IsIP()
  @IsNotEmpty()
  ipAddress: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  operatingSystem?: string;

  @IsEnum(ProviderType)
  providerType: ProviderType;

  @IsEnum(ServerType)
  serverType: ServerType;

  @IsOptional()
  @IsString()
  panelUrl?: string;

  @IsOptional()
  @IsString()
  apiEndpoint?: string;

  @IsOptional()
  @IsString()
  panelVersion?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  cpuCores?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  totalMemoryGB?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  totalDiskGB?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  bandwidthLimitGB?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  maxHostingAccounts?: number;

  // Sensitive credentials (encrypted upon creation)
  @IsOptional()
  @IsString()
  apiAccessKey?: string;

  @IsOptional()
  @IsString()
  apiSecret?: string;
}