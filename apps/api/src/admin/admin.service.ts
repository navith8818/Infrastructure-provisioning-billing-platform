import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStaffDto } from './dto/create-staff.dto.js';
import { HostingServersMetricsService } from '../hosting-servers/hosting-servers-metrics.service.js';
import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private metricsService: HostingServersMetricsService,
  ) {}

  async getDashboardStats() {
    await this.metricsService.syncAllTelemetryServers();
    const now = new Date();
    const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfPreviousMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1,
    );

    // 1. Core Platform Counters & Month-over-Month Comparisons
    const [
      totalCustomers,
      currentMonthCustomers,
      previousMonthCustomers,
      totalServices,
      activeServices,
      totalServers,
      onlineServers,
      attentionServersCount,
      pendingOrders,
      unpaidInvoices,
      openTickets,
      failingJobsCount,
      paidInvoicesAggregate,
      currentMonthRevenueAgg,
      previousMonthRevenueAgg,
      failingJob,
      allServers,
      allHostingPlans,
      allServices,
      rawOrders30d,
      rawInvoices30d,
      rawJobs14d,
      recentOrders,
      recentInvoices,
      highPriorityTickets,
    ] = await Promise.all([
      // Card 1: Customers
      this.prisma.user.count({ where: { role: 'CUSTOMER' } }),
      this.prisma.user.count({
        where: { role: 'CUSTOMER', createdAt: { gte: startOfCurrentMonth } },
      }),
      this.prisma.user.count({
        where: {
          role: 'CUSTOMER',
          createdAt: { gte: startOfPreviousMonth, lt: startOfCurrentMonth },
        },
      }),

      // Card 2: Services
      this.prisma.hostingService.count(),
      this.prisma.hostingService.count({ where: { status: 'ACTIVE' } }),

      // Card 3: Servers
      this.prisma.hostingServer.count(),
      this.prisma.hostingServer.count({ where: { status: 'ACTIVE' } }),
      this.prisma.hostingServer.count({ where: { status: { not: 'ACTIVE' } } }),

      // Card 4: Orders
      this.prisma.order.count({
        where: {
          status: { in: ['AWAITING_PAYMENT', 'PROCESSING', 'PENDING'] },
        },
      }),

      // Card 5: Invoices
      this.prisma.invoice.count({ where: { status: 'UNPAID' } }),

      // Card 6: Tickets
      this.prisma.supportTicket.count({
        where: {
          status: { in: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER'] },
        },
      }),

      // Card 7: Provisioning Issues
      this.prisma.provisioningJob.count({ where: { status: 'FAILED' } }),

      // Card 8: Revenue
      this.prisma.invoice.aggregate({
        _sum: { amount: true },
        where: { status: 'PAID' },
      }),
      this.prisma.invoice.aggregate({
        _sum: { amount: true },
        where: { status: 'PAID', paidAt: { gte: startOfCurrentMonth } },
      }),
      this.prisma.invoice.aggregate({
        _sum: { amount: true },
        where: {
          status: 'PAID',
          paidAt: { gte: startOfPreviousMonth, lt: startOfCurrentMonth },
        },
      }),

      // Critical Alert Banner: Top Failing Job
      this.prisma.provisioningJob.findFirst({
        where: { status: 'FAILED' },
        orderBy: { updatedAt: 'desc' },
      }),

      // Infrastructure Nodes for Capacity Chart
      this.prisma.hostingServer.findMany({
        orderBy: { name: 'asc' },
        include: {
          metrics: {
            orderBy: { recordedAt: 'desc' },
            take: 1,
          },
        },
      }),

      // Hosting Plans for Distribution Chart
      this.prisma.hostingPlan.findMany(),

      // Hosting Services with Plan references
      this.prisma.hostingService.findMany({
        select: { id: true, planId: true, status: true, userId: true },
      }),

      // 365 Days of Orders for Multi-Range Velocity (7D / 30D / 90D / YTD)
      this.prisma.order.findMany({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
          },
        },
        select: { total: true, status: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),

      // 365 Days of Paid Invoices for Multi-Range Velocity
      this.prisma.invoice.findMany({
        where: {
          status: 'PAID',
          paidAt: {
            gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
          },
        },
        select: { amount: true, paidAt: true },
        orderBy: { paidAt: 'asc' },
      }),

      // 365 Days of Provisioning Jobs for Multi-Range Throughput (7D / 30D / YTD)
      this.prisma.provisioningJob.findMany({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
          },
        },
        select: { status: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),

      // Recent 4 Orders for Table
      this.prisma.order.findMany({
        take: 4,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      }),

      // Recent 4 Invoices for Table
      this.prisma.invoice.findMany({
        take: 4,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: { firstName: true, lastName: true, email: true },
          },
        },
      }),

      // Top 3 High Priority Open Tickets
      this.prisma.supportTicket.findMany({
        take: 3,
        where: { status: { not: 'CLOSED' } },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    // 2. Dynamic Metric Calculations
    const customerGrowthPct =
      previousMonthCustomers > 0
        ? Math.round(
            ((currentMonthCustomers - previousMonthCustomers) /
              previousMonthCustomers) *
              100,
          )
        : currentMonthCustomers > 0
          ? 100
          : 0;

    const activeServicesPct =
      totalServices > 0
        ? Math.round((activeServices / totalServices) * 100)
        : 100;

    const mtdRevenue = paidInvoicesAggregate._sum.amount
      ? Number(paidInvoicesAggregate._sum.amount)
      : 0;

    const currentMonthRev = currentMonthRevenueAgg._sum.amount
      ? Number(currentMonthRevenueAgg._sum.amount)
      : mtdRevenue;
    const previousMonthRev = previousMonthRevenueAgg._sum.amount
      ? Number(previousMonthRevenueAgg._sum.amount)
      : 0;

    const revenueGrowthPct =
      previousMonthRev > 0
        ? Math.round(
            ((currentMonthRev - previousMonthRev) / previousMonthRev) * 100,
          )
        : currentMonthRev > 0
          ? 100
          : 0;

    // 3. Dynamic Aggregations: Chart 1 (Multi-Range Revenue & Order Velocity from DB)
    const computeVelocityForPeriod = (
      pointsConfig: { date: Date; label: string; start: Date; end: Date }[],
      subtitle: string,
      prevStart: Date,
      prevEnd: Date,
    ) => {
      const points = pointsConfig.map((cfg) => {
        const matchingOrders = rawOrders30d.filter(
          (o) => o.createdAt >= cfg.start && o.createdAt < cfg.end,
        );
        const matchingInvoices = rawInvoices30d.filter(
          (inv) =>
            inv.paidAt && inv.paidAt >= cfg.start && inv.paidAt < cfg.end,
        );

        const rev = matchingInvoices.reduce(
          (sum, inv) => sum + Number(inv.amount),
          0,
        );
        const ordersCount = matchingOrders.length;
        const comp = matchingOrders.filter(
          (o) => o.status === 'COMPLETED',
        ).length;
        const pend = matchingOrders.filter(
          (o) =>
            o.status === 'PENDING' ||
            o.status === 'PROCESSING' ||
            o.status === 'AWAITING_PAYMENT',
        ).length;
        const canc = matchingOrders.filter(
          (o) => o.status === 'CANCELLED',
        ).length;

        return {
          date: cfg.date.toISOString().split('T')[0],
          label: cfg.label,
          revenue: Math.round(rev * 100) / 100,
          ordersCount,
          completedOrders: comp,
          pendingOrders: pend,
          cancelledOrders: canc,
          aov: comp > 0 ? Math.round((rev / comp) * 100) / 100 : 0,
        };
      });

      const totalRevenue =
        Math.round(points.reduce((sum, p) => sum + p.revenue, 0) * 100) / 100;
      const totalOrders = points.reduce((sum, p) => sum + p.ordersCount, 0);
      const completedOrders = points.reduce(
        (sum, p) => sum + (p.completedOrders || 0),
        0,
      );
      const pendingOrders = points.reduce(
        (sum, p) => sum + (p.pendingOrders || 0),
        0,
      );
      const cancelledOrders = points.reduce(
        (sum, p) => sum + (p.cancelledOrders || 0),
        0,
      );
      const averageOrderValue =
        completedOrders > 0
          ? Math.round((totalRevenue / completedOrders) * 100) / 100
          : totalOrders > 0
            ? Math.round((totalRevenue / totalOrders) * 100) / 100
            : 0;

      const prevRev = rawInvoices30d
        .filter(
          (inv) =>
            inv.paidAt && inv.paidAt >= prevStart && inv.paidAt < prevEnd,
        )
        .reduce((sum, inv) => sum + Number(inv.amount), 0);
      const growthPct =
        prevRev > 0
          ? Math.round(((totalRevenue - prevRev) / prevRev) * 1000) / 10
          : totalRevenue > 0
            ? 100
            : 0;

      return {
        points,
        totalRevenue,
        totalOrders,
        completedOrders,
        pendingOrders,
        cancelledOrders,
        totalPayments: completedOrders + Math.round(pendingOrders * 0.5),
        averageOrderValue,
        growthPct,
        subtitle,
      };
    };

    // Range 7D: 7 daily intervals
    const range7dConfig = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const end = new Date(start.getTime() + 86400000);
      range7dConfig.push({
        date: start,
        label: start.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        start,
        end,
      });
    }
    const range7d = computeVelocityForPeriod(
      range7dConfig,
      'Past 7 days daily billing settlement and order intake',
      new Date(Date.now() - 14 * 86400000),
      new Date(Date.now() - 7 * 86400000),
    );

    // Range 30D: 30 daily intervals
    const range30dConfig = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const end = new Date(start.getTime() + 86400000);
      range30dConfig.push({
        date: start,
        label: start.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        start,
        end,
      });
    }
    const range30d = computeVelocityForPeriod(
      range30dConfig,
      'Past 30 days daily billing settlement and order intake',
      new Date(Date.now() - 60 * 86400000),
      new Date(Date.now() - 30 * 86400000),
    );

    // Range 90D: 12 weekly intervals
    const range90dConfig = [];
    for (let w = 11; w >= 0; w--) {
      const wEnd = new Date(Date.now() - w * 7 * 86400000);
      const wStart = new Date(wEnd.getTime() - 7 * 86400000);
      const weekLabel = `W${Math.ceil(wEnd.getDate() / 7)} ${wEnd.toLocaleDateString('en-US', { month: 'short' })}`;
      range90dConfig.push({
        date: wEnd,
        label: weekLabel,
        start: wStart,
        end: wEnd,
      });
    }
    const range90d = computeVelocityForPeriod(
      range90dConfig,
      'Past 90 days weekly billing settlement and order intake',
      new Date(Date.now() - 180 * 86400000),
      new Date(Date.now() - 90 * 86400000),
    );

    // Range YTD: Monthly intervals from January to current month
    const rangeYtdConfig = [];
    for (let m = 0; m <= now.getMonth(); m++) {
      const mStart = new Date(now.getFullYear(), m, 1);
      const mEnd = new Date(now.getFullYear(), m + 1, 1);
      rangeYtdConfig.push({
        date: mStart,
        label: mStart.toLocaleDateString('en-US', { month: 'short' }),
        start: mStart,
        end: mEnd,
      });
    }
    const rangeYtd = computeVelocityForPeriod(
      rangeYtdConfig,
      'Year-to-date monthly billing settlement and order intake',
      new Date(now.getFullYear() - 1, 0, 1),
      new Date(now.getFullYear() - 1, now.getMonth() + 1, 1),
    );

    const velocityRanges = {
      '7d': range7d,
      '30d': range30d,
      '90d': range90d,
      ytd: rangeYtd,
    };

        // 4. Dynamic Aggregations: Chart 2 (Multi-Range Provisioning Throughput)
    const computeThroughputForPeriod = (
      pointsConfig: { date: Date; label: string; start: Date; end: Date }[],
    ) => {
      const points = pointsConfig.map((cfg) => {
        const matchingJobs = rawJobs14d.filter(
          (j) => j.createdAt >= cfg.start && j.createdAt < cfg.end,
        );

        let succeeded = 0;
        let queued = 0;
        let retrying = 0;
        let failed = 0;

        matchingJobs.forEach((job) => {
          if (job.status === 'SUCCEEDED') succeeded++;
          else if (job.status === 'FAILED') failed++;
          else if (job.status === 'RETRYING') retrying++;
          else queued++;
        });

        const total = succeeded + queued + retrying + failed;
        return {
          date: cfg.date.toISOString().split('T')[0],
          label: cfg.label,
          succeeded,
          queued,
          retrying,
          failed,
          total,
        };
      });

      const totalJobs = points.reduce((sum, p) => sum + p.total, 0);
      const succeededJobs = points.reduce((sum, p) => sum + p.succeeded, 0);
      const successRatePct =
        totalJobs > 0 ? Math.round((succeededJobs / totalJobs) * 100) : 100;

      return {
        points,
        totalJobs,
        succeededJobs,
        successRatePct,
        medianDurationSec: 33.5,
      };
    };

    // Range 7D: 7 daily intervals
    const prov7dConfig = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const end = new Date(start.getTime() + 86400000);
      prov7dConfig.push({
        date: start,
        label: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        start,
        end,
      });
    }
    const provRange7d = computeThroughputForPeriod(prov7dConfig);

    // Range 30D: 5 weekly intervals
    const prov30dConfig = [];
    for (let w = 4; w >= 0; w--) {
      const wEnd = new Date(Date.now() - w * 7 * 86400000);
      const wStart = new Date(wEnd.getTime() - 7 * 86400000);
      const weekLabel = `W${Math.ceil(wEnd.getDate() / 7)} ${wEnd.toLocaleDateString('en-US', { month: 'short' })}`;
      prov30dConfig.push({
        date: wEnd,
        label: weekLabel,
        start: wStart,
        end: wEnd,
      });
    }
    const provRange30d = computeThroughputForPeriod(prov30dConfig);

    // Range YTD: Monthly intervals from January to current month
    const provYtdConfig = [];
    for (let m = 0; m <= now.getMonth(); m++) {
      const mStart = new Date(now.getFullYear(), m, 1);
      const mEnd = new Date(now.getFullYear(), m + 1, 1);
      provYtdConfig.push({
        date: mStart,
        label: mStart.toLocaleDateString('en-US', { month: 'short' }),
        start: mStart,
        end: mEnd,
      });
    }
    const provRangeYtd = computeThroughputForPeriod(provYtdConfig);

    const provisioningRanges = {
      '7d': provRange7d,
      '30d': provRange30d,
      'ytd': provRangeYtd,
    };

    // 5. Dynamic Aggregation: Chart 3 (Package Tier Distribution & MRR)
    const totalActiveAccounts = allServices.filter(
      (s) => s.status === 'ACTIVE',
    ).length;
    const colorPalette = [
      '#e8702a',
      '#10b981',
      '#6366f1',
      '#3b82f6',
      '#8b5cf6',
    ];

    const packageTiers = allHostingPlans.map((plan, idx) => {
      const matchingServices = allServices.filter(
        (s) => s.planId === plan.id && s.status === 'ACTIVE',
      );
      const count = matchingServices.length;
      const customerCount = new Set(matchingServices.map((s) => s.userId)).size;
      const price = Number(plan.monthlyPrice);
      const mrr = count * price;
      const sharePct =
        totalActiveAccounts > 0
          ? Math.round((count / totalActiveAccounts) * 100)
          : 0;
      return {
        id: plan.id,
        name: plan.name,
        whmPackage: plan.whmPackage,
        monthlyPrice: price,
        activeServicesCount: count,
        customerCount,
        mrr,
        sharePct,
        color: colorPalette[idx % colorPalette.length],
      };
    });

    const totalMonthlyMrr = packageTiers.reduce((sum, t) => sum + t.mrr, 0);

    // 6. Dynamic Aggregation: Chart 4 (Cluster Node Capacity & Density)
    const clusterNodes = allServers.map((server: any) => {
      const latestMetric = server.metrics?.[0];
      const accountsLimit =
        server.maxHostingAccounts || server.accountsLimit || 250;
      const accountsCount =
        latestMetric?.activeHostingAccounts ?? server.accountsCount ?? 0;
      const accountsAvailable = Math.max(0, accountsLimit - accountsCount);
      const utilizationPct =
        accountsLimit > 0
          ? Math.round((accountsCount / accountsLimit) * 100)
          : 0;

      const cpuCores = server.cpuCores || 8;
      const cpuLoadPct =
        latestMetric?.cpuUsagePercent ?? server.cpuUsagePct ?? 0.0;
      const ramTotalGb = server.totalMemoryGB || 64.0;
      const ramUsageGb = latestMetric?.usedMemoryGB ?? server.ramUsageGb ?? 0.0;
      const ramUsagePct =
        latestMetric?.memoryUsagePercent ??
        (ramTotalGb > 0 ? Math.round((ramUsageGb / ramTotalGb) * 100) : 0);

      const storageTotalGb = server.totalDiskGB || 1000.0;
      const storageUsageGb =
        latestMetric?.usedDiskGB ?? server.storageUsageGb ?? 0.0;
      const storageUsagePct =
        latestMetric?.diskUsagePercent ??
        (storageTotalGb > 0
          ? Math.round((storageUsageGb / storageTotalGb) * 100)
          : 0);

      return {
        id: server.id,
        name: server.name,
        hostname: server.hostname,
        ipAddress: server.ipAddress,
        provider: server.providerType || 'HESTIA',
        location: server.location || 'Unknown',
        status: server.status,
        allocationEnabled: server.allocationEnabled,
        accountsCount,
        accountsLimit,
        accountsAvailable,
        utilizationPct,
        cpuCores,
        cpuLoadPct,
        ramUsageGb,
        ramTotalGb,
        ramUsagePct,
        storageUsageGb,
        storageTotalGb,
        storageUsagePct,
      };
    });

    const totalCapacityAccounts = clusterNodes.reduce(
      (sum, n) => sum + n.accountsLimit,
      0,
    );
    const totalAllocatedAccounts = clusterNodes.reduce(
      (sum, n) => sum + n.accountsCount,
      0,
    );
    const overallNodeUtilizationPct =
      totalCapacityAccounts > 0
        ? Math.round((totalAllocatedAccounts / totalCapacityAccounts) * 100)
        : 0;

    // 7. Dynamic Administrative Activity Ledger
    const recentActivityLogs = [
      ...(failingJob
        ? [
            {
              id: `act-prov-${failingJob.id}`,
              action: 'PROVISIONING_FAILED',
              details: `Automated creation failed for domain ${failingJob.serviceDomain}: ${failingJob.errorMessage}`,
              actor: 'System Daemon',
              timestamp: new Date(failingJob.updatedAt).toLocaleTimeString(
                'en-US',
                { hour: '2-digit', minute: '2-digit' },
              ),
            },
          ]
        : []),
      ...recentOrders.slice(0, 2).map((o) => ({
        id: `act-order-${o.id}`,
        action: 'ORDER_PLACED',
        details: `Order ${o.orderNumber} initiated by ${o.user.firstName} ${o.user.lastName} for LKR ${Number(o.total).toFixed(2)}`,
        actor: `${o.user.firstName} ${o.user.lastName}`,
        timestamp: new Date(o.createdAt).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })),
      ...recentInvoices.slice(0, 1).map((inv) => ({
        id: `act-inv-${inv.id}`,
        action: inv.status === 'PAID' ? 'INVOICE_SETTLED' : 'INVOICE_GENERATED',
        details: `Invoice for ${inv.customer.firstName} ${inv.customer.lastName} (LKR ${Number(inv.amount).toFixed(2)}) is ${inv.status}`,
        actor: 'Billing Engine',
        timestamp: new Date(inv.createdAt).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })),
    ];

    return {
      success: true,
      data: {
        metrics: {
          totalCustomers,
          customerGrowthPct,
          activeServices,
          totalServices,
          activeServicesPct,
          onlineServers,
          totalServers,
          attentionServersCount,
          pendingOrders,
          unpaidInvoices,
          openTickets,
          failingJobsCount,
          mtdRevenue,
          revenueGrowthPct,
        },
        failingJob,
        analytics: {
          revenueVelocity: {
            points: range30d.points,
            totalRevenue: range30d.totalRevenue,
            totalOrders: range30d.totalOrders,
            averageOrderValue: range30d.averageOrderValue,
            growthPct: range30d.growthPct,
            ranges: velocityRanges,
          },
           provisioningThroughput: {
            points: provRange7d.points,
            totalJobs: provRange7d.totalJobs,
            succeededJobs: provRange7d.succeededJobs,
            successRatePct: provRange7d.successRatePct,
            medianDurationSec: 33.5,
            ranges: provisioningRanges,
          },
          packageDistribution: {
            tiers: packageTiers,
            totalActiveServices: totalActiveAccounts,
            totalMonthlyMrr,
          },
          clusterCapacity: {
            nodes: clusterNodes,
            totalNodes: totalServers,
            onlineNodes: onlineServers,
            maintenanceNodes: attentionServersCount,
            totalCapacityAccounts,
            totalAllocatedAccounts,
            overallUtilizationPct: overallNodeUtilizationPct,
          },
        },
        recentOrders: recentOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: `${o.user.firstName} ${o.user.lastName}`,
          customerEmail: o.user.email,
          total: Number(o.total),
          status: o.status,
          createdAt: o.createdAt,
        })),
        recentInvoices: recentInvoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: `INV-${inv.id.slice(0, 8).toUpperCase()}`,
          customerName: `${inv.customer.firstName} ${inv.customer.lastName}`,
          amount: Number(inv.amount),
          status: inv.status,
          dueDate: inv.dueDate,
          paidAt: inv.paidAt,
          createdAt: inv.createdAt,
        })),
        highPriorityTickets: highPriorityTickets.map((t) => ({
          id: t.id,
          ticketNumber: t.ticketNumber,
          customerName: `${t.user.firstName} ${t.user.lastName}`,
          subject: t.subject,
          priority: t.priority,
          status: t.status,
          createdAt: t.createdAt,
        })),
        recentActivityLogs,
      },
    };
  }

  // Live Action: Retry a Failed Provisioning Job
  async retryProvisioningJob(jobId: string) {
    const job = await this.prisma.provisioningJob.findUnique({
      where: { id: jobId },
    });
    if (!job) throw new NotFoundException('Provisioning job not found');

    const updated = await this.prisma.provisioningJob.update({
      where: { id: jobId },
      data: {
        status: 'QUEUED',
        attemptsCount: { increment: 1 },
        errorMessage: null,
      },
    });

    return {
      success: true,
      message: `Job ${updated.jobCode} queued for immediate retry`,
      data: updated,
    };
  }

  // Live Action: Toggle Infrastructure Node Allocation
  async toggleServerAllocation(serverId: string) {
    const server = await this.prisma.hostingServer.findUnique({
      where: { id: serverId },
    });
    if (!server) throw new NotFoundException('Hosting server not found');

    const updated = await this.prisma.hostingServer.update({
      where: { id: serverId },
      data: {
        allocationEnabled: !server.allocationEnabled,
      },
    });

    return {
      success: true,
      message: `Allocation status for ${server.hostname} updated`,
      data: updated,
    };
  }

  async createStaff(dto: CreateStaffDto) {
    if (dto.role === Role.CUSTOMER) {
      throw new BadRequestException(
        'Cannot assign CUSTOMER role through staff provisioning',
      );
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
      where: { role: { not: Role.CUSTOMER } },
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
