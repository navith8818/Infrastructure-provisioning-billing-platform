import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly fromAddress: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.fromAddress =
      this.configService.get<string>('MAIL_FROM') ||
      'Server Salad <onboarding@resend.dev>';
  }

    async sendRegistrationOtp(toEmail: string, otpCode: string): Promise<void> {
        if (!this.resend) {
        this.logger.error('RESEND_API_KEY is not configured');
        throw new InternalServerErrorException(
            'Email delivery service is currently unavailable. Please try again later.',
        );
        }

        // Strict defense-in-depth check: only allow 6-digit numeric OTP in template
        if (!/^\d{6}$/.test(otpCode)) {
        throw new InternalServerErrorException('Invalid verification code format');
        }

        const { error } = await this.resend.emails.send({
        from: this.fromAddress,
        to: [toEmail],
        subject: `${otpCode} is your Server Salad verification code`,
        text: `Your Server Salad verification code is ${otpCode}. It expires in 10 minutes. If you did not request this, you can safely ignore this email.`,
        html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #111827;">
            <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700;">Verify your email address</h2>
            <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #4b5563;">
                Enter the 6-digit verification code below to continue creating your Server Salad account. This code expires in 10 minutes.
            </p>
            <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
                <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #111827;">${otpCode}</span>
            </div>
            <p style="margin: 0; font-size: 12px; color: #6b7280;">
                If you did not request this code, you can safely ignore this email.
            </p>
            </div>
        `,
        });

        if (error) {
        // Never log otpCode or recipient PII in error logs
        this.logger.error(`Resend email delivery failed: ${error.name}`);
        throw new InternalServerErrorException(
            'Failed to send verification email. Please try again.',
        );
        }
    }

    async sendPasswordResetOtp(toEmail: string, otpCode: string): Promise<void> {
        if (!this.resend) {
        this.logger.error('RESEND_API_KEY is not configured');
        throw new InternalServerErrorException(
            'Email delivery service is currently unavailable. Please try again later.',
        );
        }

        // Strict defense-in-depth check: only allow 6-digit numeric OTP in template
        if (!/^\d{6}$/.test(otpCode)) {
        throw new InternalServerErrorException('Invalid verification code format');
        }

        const { error } = await this.resend.emails.send({
        from: this.fromAddress,
        to: [toEmail],
        subject: `${otpCode} is your Server Salad password reset code`,
        text: `Your Server Salad password reset code is ${otpCode}. It expires in 10 minutes. If you did not request a password reset, you can safely ignore this email.`,
        html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #111827;">
            <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700;">Reset your password</h2>
            <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #4b5563;">
                Enter the 6-digit code below to reset your Server Salad account password. This code expires in 10 minutes.
            </p>
            <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
                <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #111827;">${otpCode}</span>
            </div>
            <p style="margin: 0; font-size: 12px; color: #6b7280;">
                If you did not request a password reset, you can safely ignore this email—your password has not been changed.
            </p>
            </div>
        `,
        });

        if (error) {
        // Never log otpCode or recipient PII in error logs
        this.logger.error(`Resend password reset email failed: ${error.name}`);
        throw new InternalServerErrorException(
            'Failed to send reset email. Please try again.',
        );
        }
    }
}