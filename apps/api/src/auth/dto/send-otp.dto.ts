import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

export class SendOtpDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @MaxLength(254, { message: 'Email address is too long' })
  email: string;
}