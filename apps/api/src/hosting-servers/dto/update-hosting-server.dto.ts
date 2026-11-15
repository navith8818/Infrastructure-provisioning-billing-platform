// apps/api/src/hosting-servers/dto/update-hosting-server.dto.ts
import {
  IsString,
  IsOptional,
  IsIP,
  IsEnum,
  IsInt,
  IsNumber,
  Min,
  Max,
  IsUrl,
  IsBoolean,
} from 'class-validator';
import { ProviderType, ServerType, ServerStatus } from '@prisma/client';

export class UpdateHostingServerDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  hostname?: string;

  @IsOptional()
  @IsIP()
  ipAddress?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  operatingSystem?: string;

  @IsOptional()
  @IsEnum(ProviderType)
  providerType?: ProviderType;

  @IsOptional()
  @IsEnum(ServerType)
  serverType?: ServerType;

  @IsOptional()
  @IsUrl()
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

  @IsOptional()
  @IsEnum(ServerStatus)
  status?: ServerStatus;

  @IsOptional()
  @IsBoolean()
  allocationEnabled?: boolean;

  // Optional sensitive credentials update
  @IsOptional()
  @IsString()
  apiAccessKey?: string;

  @IsOptional()
  @IsString()
  apiSecret?: string;
}