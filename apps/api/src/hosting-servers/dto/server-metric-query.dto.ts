// apps/api/src/hosting-servers/dto/server-metric-query.dto.ts
import { IsIn, IsOptional } from 'class-validator';

export class ServerMetricQueryDto {
  @IsOptional()
  @IsIn(['24h', '7d', '30d', '90d'])
  timeRange?: '24h' | '7d' | '30d' | '90d' = '24h';
}