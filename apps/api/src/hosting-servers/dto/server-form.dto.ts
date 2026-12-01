// apps/api/src/hosting-servers/dto/server-form.dto.ts
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsBoolean,
  IsIP,
  Matches,
  ValidateNested,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  ProviderType,
  ServerStatus,
  HypervisorType,
  ProxmoxGuestType,
  VirtualizorApiMode,
} from '@prisma/client';

export class HypervisorInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  host?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  port?: number;

  // Proxmox VE fields
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{1,64}$/, {
    message: 'Proxmox node name must be alphanumeric (hyphens/dots allowed)',
  })
  node?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  vmId?: number;

  @IsOptional()
  @IsEnum(ProxmoxGuestType)
  vmType?: ProxmoxGuestType;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tokenId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  tokenSecret?: string;

  // Virtualizor fields
  @IsOptional()
  @IsEnum(VirtualizorApiMode)
  apiMode?: VirtualizorApiMode;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  vpsId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  apiKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiPass?: string;

  @IsOptional()
  @IsBoolean()
  verifySsl?: boolean;
}

export class CreateServerDto {
  // --- Section A: Essential Server Details (4 fields) ---
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsEnum(ProviderType)
  providerType!: ProviderType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(253)
  hostname!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  apiPort?: number;

  // --- Section B: Control Panel Credentials (2 dynamic fields) ---
  // HestiaCP
  @IsOptional()
  @IsString()
  @MaxLength(255)
  accessKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  secretKey?: string;

  // WHM / cPanel
  @IsOptional()
  @IsString()
  @MaxLength(120)
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiToken?: string;

  // --- Section C: Optional Hypervisor Telemetry ---
  @IsOptional()
  @IsEnum(HypervisorType)
  hypervisorType?: HypervisorType;

  @IsOptional()
  @ValidateNested()
  @Type(() => HypervisorInputDto)
  hypervisor?: HypervisorInputDto;

  // --- Section D: Optional Advanced & Allocation Settings ---
  @IsOptional()
  @IsString()
  serverGroupId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  maxAccounts?: number;

  @IsOptional()
  @IsIP('4')
  publicIp?: string;

  @IsOptional()
  @IsString()
  @MaxLength(253)
  ns1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(253)
  ns2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  defaultPackage?: string;

  @IsOptional()
  @IsBoolean()
  verifySsl?: boolean;

  @IsOptional()
  @IsBoolean()
  allocationEnabled?: boolean;
}

export class UpdateServerDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsEnum(ProviderType)
  providerType?: ProviderType;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(253)
  hostname?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  apiPort?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  accessKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  secretKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiToken?: string;

  @IsOptional()
  @IsEnum(HypervisorType)
  hypervisorType?: HypervisorType;

  @IsOptional()
  @ValidateNested()
  @Type(() => HypervisorInputDto)
  hypervisor?: HypervisorInputDto;

  @IsOptional()
  @IsString()
  serverGroupId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  maxAccounts?: number;

  @IsOptional()
  @IsIP('4')
  publicIp?: string;

  @IsOptional()
  @IsString()
  @MaxLength(253)
  ns1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(253)
  ns2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  defaultPackage?: string;

  @IsOptional()
  @IsBoolean()
  verifySsl?: boolean;

  @IsOptional()
  @IsBoolean()
  allocationEnabled?: boolean;

  @IsOptional()
  @IsEnum(ServerStatus)
  status?: ServerStatus;
}

export class TestPanelConnectionDto {
  @IsOptional()
  @IsString()
  serverId?: string; // Optional in Edit Mode to test using stored encrypted secret

  @IsEnum(ProviderType)
  providerType!: ProviderType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(253)
  hostname!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  apiPort?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  accessKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  secretKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  apiToken?: string;

  @IsOptional()
  @IsBoolean()
  verifySsl?: boolean;
}

export class TestHypervisorConnectionDto {
  @IsOptional()
  @IsString()
  serverId?: string; // Optional in Edit Mode to test using stored encrypted secret

  @IsEnum(HypervisorType)
  hypervisorType!: HypervisorType;

  @ValidateNested()
  @Type(() => HypervisorInputDto)
  hypervisor!: HypervisorInputDto;
}

export class ToggleAllocationDto {
  @IsOptional()
  @IsBoolean()
  allocationEnabled?: boolean;
}