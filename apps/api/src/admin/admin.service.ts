import { Injectable, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStaffDto } from './dto/create-staff.dto.js';
import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async getDashboardStats() {
    const [
      totalCustomers,
      totalServices,
      activeServices,
      unpaidInvoices,
      paidInvoices,
      recentServices,
      recentInvoices,
    ] = await Promise.all([
      // 1. Total Customers
      this.prisma.user.count({
        where: { role: 'CUSTOMER' },
      }),

      // 2. Total Services
      this.prisma.hostingService.count(),

      // 3. Active Services
      this.prisma.hostingService.count({
        where: { status: 'ACTIVE' },
      }),

      // 4. Unpaid Invoices
      this.prisma.invoice.count({
        where: { status: 'UNPAID' },
      }),

      // 5. Total Revenue (Sum of PAID invoices)
      this.prisma.invoice.aggregate({
        _sum: { amount: true },
        where: { status: 'PAID' },
      }),

      // 6. Recent provisioned services (last 5)
      this.prisma.hostingService.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { firstName: true, lastName: true, email: true },
          },
          plan: {
            select: { name: true },
          },
        },
      }),

      // 7. Recent Invoices (last 5)
      this.prisma.invoice.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { firstName: true, lastName: true, email: true },
          },
        },
      }),
    ]);

    const totalRevenue = paidInvoices._sum.amount
      ? Number(paidInvoices._sum.amount)
      : 0;

    return {
      success: true,
      data: {
        metrics: {
          totalCustomers,
          totalServices,
          activeServices,
          unpaidInvoices,
          totalRevenue,
        },
        recentServices: recentServices.map((service) => ({
          id: service.id,
          domain: service.domain,
          cpanelUsername: service.cpanelUsername,
          status: service.status,
          planName: service.plan.name,
          customerName: `${service.user.firstName} ${service.user.lastName}`,
          customerEmail: service.user.email,
          createdAt: service.createdAt,
        })),
        recentInvoices: recentInvoices.map((inv) => ({
          id: inv.id,
          amount: Number(inv.amount),
          status: inv.status,
          dueDate: inv.dueDate,
          paidAt: inv.paidAt,
          customerName: `${inv.user.firstName} ${inv.user.lastName}`,
          customerEmail: inv.user.email,
          createdAt: inv.createdAt,
        })),
      },
    };
  }

  async createStaff(dto: CreateStaffDto) {
  if (dto.role === Role.CUSTOMER) {
    throw new BadRequestException('Cannot assign CUSTOMER role through staff provisioning');
  }
  const existing = await this.prisma.user.findUnique({
    where: { email: dto.email.trim().toLowerCase() },
  });
  if (existing) {
    throw new ConflictException('Email already registered on platform');
  }
  const hashedPassword = await bcrypt.hash(dto.password, 12);
  const staff = await this.prisma.user.create({
    data: {
      email: dto.email.trim().toLowerCase(),
      password: hashedPassword,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      role: dto.role,
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      createdAt: true,
    },
  });
  return {
    success: true,
    message: `Staff member ${staff.firstName} ${staff.lastName} provisioned successfully`,
    data: staff,
  };
}
async getStaffMembers() {
  const staff = await this.prisma.user.findMany({
    where: {
      role: { not: Role.CUSTOMER },
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  return { success: true, data: staff };
}

}
