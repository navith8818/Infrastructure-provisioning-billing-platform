import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GoogleAuthDto {
  @IsOptional()
  @IsString({ message: 'Google ID token must be a string' })
  @MaxLength(4096, { message: 'Invalid Google ID token' })
  idToken?: string;

  @IsOptional()
  @IsString({ message: 'Google access token must be a string' })
  @MaxLength(4096, { message: 'Invalid Google access token' })
  accessToken?: string;
}