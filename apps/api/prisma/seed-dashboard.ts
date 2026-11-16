// apps/api/prisma/seed-dashboard.ts
import {
  PrismaClient,
  Role,
  ServiceStatus,
  InvoiceStatus,
  ServerStatus,
  OrderStatus,
  TicketStatus,
  TicketPriority,
  ProvisioningJobStatus,
  ProductType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding complete Dashboard Demo Database...');
  const passwordHash = await bcrypt.hash('CustomerPass123!', 10);

  // 1. Seed Demo Customers
  const customerEmails = [
    { email: 'alex.j@gmail.com', first: 'Alex', last: 'Jayawardena' },
    { email: 'dinuka.p@cloudtech.lk', first: 'Dinuka', last: 'Perera' },
    { email: 'kavinda.s@lankabiz.com', first: 'Kavinda', last: 'Silva' },
    { email: 'nimesh.f@ceylonweb.io', first: 'Nimesh', last: 'Fernando' },
    { email: 'dilani.w@aurora.lk', first: 'Dilani', last: 'Wickramasinghe' },
  ];

  const createdCustomers: any[] = [];
  for (const c of customerEmails) {
    const user = await prisma.user.upsert({
      where: { email: c.email },
      update: {},
      create: {
        email: c.email,
        password: passwordHash,
        firstName: c.first,
        lastName: c.last,
        role: Role.CUSTOMER,
      },
    });
    createdCustomers.push(user);
  }

  // 2. Seed Hosting Plans
  const plans = [
    { id: 'plan-starter', name: 'Cloud Essential Plan', whmPackage: 'salad_starter', price: 458.0, disk: 50000, bw: 200000 },
    { id: 'plan-growth', name: 'Cloud Growth Pro', whmPackage: 'salad_growth', price: 1250.0, disk: 150000, bw: 600000 },
    { id: 'plan-business', name: 'Enterprise Cluster Tier', whmPackage: 'salad_enterprise', price: 3450.0, disk: 500000, bw: 2000000 },
  ];

  for (const p of plans) {
    await prisma.hostingPlan.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        name: p.name,
        whmPackage: p.whmPackage,
        monthlyPrice: p.price,
        diskLimitMb: p.disk,
        bwLimitMb: p.bw,
      },
    });
  }

  // 3. Seed Active Hosting Services
  for (let i = 1; i <= 6; i++) {
    const user = createdCustomers[i % createdCustomers.length];
    const plan = plans[i % plans.length];
    await prisma.hostingService.upsert({
      where: { accountUsername: `saladusr${i}` },
      update: { planId: plan.id },
      create: {
        userId: user.id,
        planId: plan.id,
        domain: `clientproject${i}.lk`,
        accountUsername: `saladusr${i}`,
        status: ServiceStatus.ACTIVE,
      },
    });
  }

  // 4. Seed Infrastructure Nodes
    // 4. Seed Infrastructure Nodes
  const nodes = [
    { name: 'US-East WHM Cluster 01', host: 'node-us-east-1.serversalad.com', ip: '198.51.100.10', status: ServerStatus.ACTIVE, count: 184, limit: 250, cpu: 28.5, ram: 42.0, storage: 680.0, alloc: true },
    { name: 'US-East WHM Cluster 02', host: 'node-us-east-2.serversalad.com', ip: '198.51.100.11', status: ServerStatus.ACTIVE, count: 210, limit: 250, cpu: 45.2, ram: 52.0, storage: 810.0, alloc: true },
    { name: 'EU-Central KVM Node 01', host: 'node-eu-central-1.serversalad.com', ip: '198.51.100.20', status: ServerStatus.ACTIVE, count: 42, limit: 60, cpu: 18.0, ram: 28.0, storage: 320.0, alloc: true },
    { name: 'AP-South WHM Cluster 01', host: 'node-ap-south-1.serversalad.com', ip: '198.51.100.30', status: ServerStatus.ACTIVE, count: 96, limit: 200, cpu: 32.1, ram: 38.0, storage: 490.0, alloc: true },
    { name: 'US-West Maintenance Node', host: 'node-us-west-maint.serversalad.com', ip: '198.51.100.40', status: ServerStatus.MAINTENANCE, count: 0, limit: 150, cpu: 4.5, ram: 8.0, storage: 80.0, alloc: false },
  ];

  for (const n of nodes) {
    await prisma.hostingServer.upsert({
      where: { hostname: n.host },
      update: {
        status: n.status,
        accountsCount: n.count,
        accountsLimit: n.limit,
        allocationEnabled: n.alloc,
        cpuUsagePct: n.cpu,
        ramUsageGb: n.ram,
        storageUsageGb: n.storage,
      },
      create: {
        name: n.name,
        hostname: n.host,
        ipAddress: n.ip,
        status: n.status,
        accountsCount: n.count,
        accountsLimit: n.limit,
        allocationEnabled: n.alloc,
        cpuUsagePct: n.cpu,
        ramUsageGb: n.ram,
        storageUsageGb: n.storage,
      },
    });
  }

  // 5. Seed 30-Day Historical Orders & Invoices for Time-Series Velocity
  const firstUser = createdCustomers[0];
  for (let d = 29; d >= 0; d--) {
    const pointDate = new Date(Date.now() - d * 86400000);
    const orderCount = (d % 4) + 1;

    for (let o = 1; o <= orderCount; o++) {
      const orderNum = `ORD-2026-${d.toString().padStart(2, '0')}-${o}`;
      const amount = 4580.0 + ((d * 17) % 15000);

      await prisma.order.upsert({
        where: { orderNumber: orderNum },
        update: {},
        create: {
          orderNumber: orderNum,
          userId: firstUser.id,
          total: amount,
          status: o === 1 && d < 2 ? OrderStatus.AWAITING_PAYMENT : OrderStatus.COMPLETED,
          createdAt: pointDate,
        },
      });

      if (o !== 1 || d >= 2) {
        await prisma.invoice.create({
          data: {
            invoiceNumber: `INV-${Date.now()}-${d}-${o}`,
            customerId: firstUser.id,
            amount: amount,
            paidAmount: amount,
            outstandingBalance: 0.0,
            status: InvoiceStatus.PAID,
            dueDate: pointDate,
            paidAt: pointDate,
            createdAt: pointDate,
          },
        });
      }
    }
  }

  // 6. Seed 5 Current Unpaid Invoices
  for (let i = 1; i <= 5; i++) {
    const user = createdCustomers[i % createdCustomers.length];
    await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-${Date.now()}-UNPAID-${i}`,
        customerId: user.id,
        amount: 4580.0,
        paidAmount: 0.0,
        outstandingBalance: 4580.0,
        status: InvoiceStatus.UNPAID,
        dueDate: new Date(Date.now() + i * 86400000),
      },
    });
  }

  // 7. Seed 14 Days of Provisioning Jobs
  for (let d = 13; d >= 0; d--) {
    const jobDate = new Date(Date.now() - d * 86400000);
    for (let j = 1; j <= 3; j++) {
      const code = `PROV-JOB-D${d}-J${j}`;
      await prisma.provisioningJob.upsert({
        where: { jobCode: code },
        update: {},
        create: {
          jobCode: code,
          serviceDomain: `subproject-${d}-${j}.lk`,
          status: ProvisioningJobStatus.SUCCEEDED,
          createdAt: jobDate,
        },
      });
    }
  }

  // Top Failing Job
  await prisma.provisioningJob.upsert({
    where: { jobCode: 'PROV-FAIL-001' },
    update: {},
    create: {
      jobCode: 'PROV-FAIL-001',
      serviceDomain: 'clientproject-timeout.lk',
      status: ProvisioningJobStatus.FAILED,
      errorMessage: 'WHM socket timeout during account creation. Safe idempotent retry is available.',
      attemptsCount: 2,
    },
  });

  // 8. Seed Support Tickets
  await prisma.supportTicket.upsert({
    where: { ticketNumber: 'TICK-901' },
    update: {},
    create: {
      ticketNumber: 'TICK-901',
      userId: firstUser.id,
      subject: 'Reverse DNS PTR record configuration for VPS',
      priority: TicketPriority.HIGH,
      status: TicketStatus.OPEN,
    },
  });

  await prisma.supportTicket.upsert({
    where: { ticketNumber: 'TICK-902' },
    update: {},
    create: {
      ticketNumber: 'TICK-902',
      userId: firstUser.id,
      subject: 'PHP 8.3 OPcache memory limit increase',
      priority: TicketPriority.MEDIUM,
      status: TicketStatus.IN_PROGRESS,
    },
  });

  console.log('✅ Dedicated Dashboard Demo Database Seed Complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });