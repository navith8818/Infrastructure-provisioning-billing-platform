import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { PayInvoiceDto, UpdateBillingAddressDto } from './dto/billing.dto.js';

@Injectable()
export class CustomerBillingService {
  constructor(private prisma: PrismaService) {}

  // 1. Financial Summary
  async getBillingSummary(customerId: string) {
    const invoices = await this.prisma.invoice.findMany({
      where: { customerId }, // Strict tenant isolation
    });

    const totalOutstanding = invoices
      .filter((inv) => inv.status === 'UNPAID' || inv.status === 'OVERDUE')
      .reduce((sum, inv) => sum + Number(inv.outstandingBalance), 0);

    return {
      currentPlanName: 'Web Hosting Essential',
      currentPlanPrice: 458.0,
      billingCycle: 'monthly',
      nextBillingDate: '2026-11-15T00:00:00.000Z',
      autoRenew: true,
      creditBalance: 25.0,
      totalOutstanding,
      unpaidInvoicesCount: invoices.filter((i) => i.status === 'UNPAID').length,
    };
  }

  // 2. Invoices List (Anti-IDOR Tenant Filter)
  async getInvoices(customerId: string, status?: string) {
    return this.prisma.invoice.findMany({
      where: {
        customerId, // Never allow customer A to see customer B's invoices
        ...(status && status !== 'all' ? { status: status.toUpperCase() as any } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 3. Settle Unpaid Invoice
  async payInvoice(customerId: string, invoiceId: string, dto: PayInvoiceDto) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, customerId }, // Anti-IDOR check
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found or unauthorized');
    }

    if (invoice.status === 'PAID') {
      throw new BadRequestException('This invoice is already settled');
    }

    // Atomic update
    return this.prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: 'PAID',
        paidAmount: invoice.amount,
        outstandingBalance: 0,
        paidAt: new Date(),
      },
    });
  }

  // 4. Tokenized Saved Cards (Zero PAN Storage)
  async getPaymentMethods(customerId: string) {
    return this.prisma.paymentMethod.findMany({
      where: { customerId },
      select: {
        id: true,
        brand: true,
        last4: true,
        expMonth: true,
        expYear: true,
        cardholderName: true,
        isDefault: true,
        // Notice: customerToken is omitted from public response!
      },
    });
  }

  // 5. Delete Card Token
  async deletePaymentMethod(customerId: string, methodId: string) {
    const method = await this.prisma.paymentMethod.findFirst({
      where: { id: methodId, customerId },
    });
    if (!method) throw new NotFoundException('Payment method not found');

    return this.prisma.paymentMethod.delete({
      where: { id: methodId },
    });
  }
}