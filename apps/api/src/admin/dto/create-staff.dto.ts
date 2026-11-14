// apps/api/src/admin/dto/create-staff.dto.ts
import { IsEmail, IsString, MinLength, MaxLength, Matches, IsEnum } from 'class-validator';
import { Role } from '@prisma/client';

export class CreateStaffDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128, { message: 'Password must not exceed 128 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/, {
    message: 'Password must contain at least one uppercase, lowercase, number, and special character',
  })
  password: string;

  @IsString()
  @MinLength(2)
  @MaxLength(50)
  firstName: string;

  @IsString()
  @MinLength(2)
  @MaxLength(50)
  lastName: string;

  @IsEnum(Role, {
    message: 'Role must be ADMIN, OPERATIONAL_STAFF, SUPPORT_AGENT, or BILLING_STAFF',
  })
  role: Role;
}