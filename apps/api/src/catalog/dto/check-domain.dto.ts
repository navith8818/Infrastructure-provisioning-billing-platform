import { IsEnum, IsNotEmpty, IsString, Matches } from 'class-validator';

export enum DomainType {
  EXTERNAL = 'external',
  REGISTERED = 'registered',
}

export class CheckDomainDto {
  @IsString()
  @IsNotEmpty()
  // Validates fully qualified domain names (e.g., example.com, my-site.lk)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9](?:\.[a-zA-Z]{2,})+$/, {
    message: 'Invalid domain name format. Must include a valid extension.',
  })
  domain: string;

  @IsEnum(DomainType)
  type: DomainType;
}