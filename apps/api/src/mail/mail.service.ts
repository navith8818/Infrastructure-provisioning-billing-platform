import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

function escapeHtml(input: string): string {
    return String(input ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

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
    async sendInvoiceEmail(input: {
        toEmail: string;
        customerName: string;
        invoiceNumber: string;
        currency: string;
        total: string;
        outstandingBalance: string;
        dueDate: string;
        status: string;
        lineItems: Array<{ description: string; quantity: number; lineTotal: string }>;
    }): Promise<void> {
        if (!this.resend) {
            this.logger.error('RESEND_API_KEY is not configured');
            throw new InternalServerErrorException(
                'Email delivery service is currently unavailable.',
            );
        }

        const rowsHtml = input.lineItems
            .map(
                (item) => `
          <tr>
            <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;">${escapeHtml(item.description)}</td>
            <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;font-size:13px;color:#4b5563;text-align:center;">${item.quantity}</td>
            <td style="padding:8px 0;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;text-align:right;">${escapeHtml(input.currency)} ${escapeHtml(item.lineTotal)}</td>
          </tr>`,
            )
            .join('');

        const { error } = await this.resend.emails.send({
            from: this.fromAddress,
            to: [input.toEmail],
            subject: `Invoice ${escapeHtml(input.invoiceNumber)} from Server Salad`,
            text: `Hello ${input.customerName}, your invoice ${input.invoiceNumber} (${input.currency} ${input.total}, balance due ${input.currency} ${input.outstandingBalance}) is due on ${input.dueDate}. Status: ${input.status}.`,
            html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#111827;">
          <h2 style="margin:0 0 8px;font-size:20px;font-weight:700;">Invoice ${escapeHtml(input.invoiceNumber)}</h2>
          <p style="margin:0 0 20px;font-size:14px;color:#4b5563;">
            Hello ${escapeHtml(input.customerName)}, here is a summary of your Server Salad invoice.
          </p>
          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
            <thead>
              <tr>
                <th style="text-align:left;padding-bottom:8px;border-bottom:2px solid #e5e7eb;font-size:11px;color:#6b7280;text-transform:uppercase;">Item</th>
                <th style="text-align:center;padding-bottom:8px;border-bottom:2px solid #e5e7eb;font-size:11px;color:#6b7280;text-transform:uppercase;">Qty</th>
                <th style="text-align:right;padding-bottom:8px;border-bottom:2px solid #e5e7eb;font-size:11px;color:#6b7280;text-transform:uppercase;">Total</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <p style="margin:4px 0;font-size:14px;"><strong>Total:</strong> ${escapeHtml(input.currency)} ${escapeHtml(input.total)}</p>
          <p style="margin:4px 0;font-size:14px;"><strong>Balance Due:</strong> ${escapeHtml(input.currency)} ${escapeHtml(input.outstandingBalance)}</p>
          <p style="margin:4px 0;font-size:13px;color:#4b5563;"><strong>Due Date:</strong> ${escapeHtml(input.dueDate)} · <strong>Status:</strong> ${escapeHtml(input.status)}</p>
        </div>
      `,
        });

        if (error) {
            this.logger.error(`Resend invoice email failed: ${error.name}`);
            throw new InternalServerErrorException('Failed to send invoice email.');
        }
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