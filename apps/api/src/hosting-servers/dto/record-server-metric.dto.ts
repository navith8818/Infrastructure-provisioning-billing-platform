// apps/api/src/hosting-servers/dto/record-server-metric.dto.ts
import { IsNumber, IsOptional, IsInt, Min, Max } from 'class-validator';

export class RecordServerMetricDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  cpuUsagePercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  memoryUsagePercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  diskUsagePercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  usedMemoryGB?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  usedDiskGB?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  uptimeSeconds?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  activeHostingAccounts?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  activeWebDomains?: number;
}