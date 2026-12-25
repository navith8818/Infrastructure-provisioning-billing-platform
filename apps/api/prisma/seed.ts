// apps/api/prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database with real infrastructure & customer data...');

  // 1. Seed Initial Super Admin
  const adminEmail = 'admin@serversalad.com';
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash('Admin@ServerSalad2026!', 12);
    await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedPassword,
        firstName: 'System',
        lastName: 'Administrator',
        role: 'ADMIN' as any,
      },
    });
    console.log(`✅ Default Super Admin seeded: ${adminEmail}`);
  }

  // 2. Keep legacy 'web' product unpublished so Web Hosting shows exactly 3 tiers
  await prisma.hostingProduct.upsert({
    where: { slug: 'web' },
    update: {
      published: false,
    },
    create: {
      id: 'web',
      slug: 'web',
      name: 'Shared Web Hosting',
      tagline: 'High-Speed cPanel Shared Hosting',
      type: 'SHARED' as any,
      priceMonthlyLkr: 458.0,
      priceRenewalUsd: 2.99,
      cpu: '2x CPU Performance',
      storage: '50 GB SSD Cloud storage',
      domainsAllowed: 5,
      trial: true,
      isPopular: false,
      published: false,
      features: ['5 Domains', 'cPanel Control Panel', 'Free SSL', 'Daily Backups'],
    },
  });

  // 2b. Seed Pricing Page & Homepage Hosting Products (idempotent)
  const catalogProducts = [
        {
      id: 'vps-pro',
      slug: 'vps-pro',
      name: 'VPS Pro',
      tagline: 'High-capacity dedicated compute for production workloads',
      type: 'VPS' as any,
      priceMonthlyLkr: 4950.0,
      priceRenewalUsd: 24.5,
      cpu: '6x Dedicated vCPU',
      storage: '200 GB NVMe Storage',
      domainsAllowed: 25,
      trial: false,
      isPopular: false,
      features: [
        'Dedicated IP Address',
        '6x Dedicated vCPU',
        '200 GB NVMe Storage',
        'Unlimited Bandwidth',
        'Full Root Access',
        'Advanced cPGuard Security',
        'Daily Automated Backups',
      ],
    },
    {
      id: 'vps-enterprise',
      slug: 'vps-enterprise',
      name: 'VPS Enterprise',
      tagline: 'Maximum performance for agencies and high-traffic platforms',
      type: 'VPS' as any,
      priceMonthlyLkr: 8950.0,
      priceRenewalUsd: 44.0,
      cpu: '8x Dedicated vCPU',
      storage: '400 GB NVMe Storage',
      domainsAllowed: 50,
      trial: false,
      isPopular: false,
      features: [
        'Dedicated IP Address',
        '8x Dedicated vCPU',
        '400 GB NVMe Storage',
        'Unlimited Bandwidth',
        'Full Root Access',
        'Priority 24/7 VIP Support',
        'Daily Offsite Snapshots',
      ],
    },
  ];

  for (const prod of catalogProducts) {
    await prisma.hostingProduct.upsert({
      where: { slug: prod.slug },
      update: {
        published:true,
        name: prod.name,
        tagline: prod.tagline,
        type: prod.type,
        priceMonthlyLkr: prod.priceMonthlyLkr,
        priceRenewalUsd: prod.priceRenewalUsd,
        cpu: prod.cpu,
        storage: prod.storage,
        domainsAllowed: prod.domainsAllowed,
        trial: prod.trial,
        isPopular: prod.isPopular,
        features: prod.features,
      },
      create: prod,
    });
  }

  // 3. Seed Real Hosting Server (London Cluster Node 1)
  let server = await prisma.hostingServer.findFirst({
    where: { hostname: 'cp1.serversalad.com' },
  });

  if (!server) {
    server = await prisma.hostingServer.create({
      data: {
        name: 'London Cloud Node 1',
        hostname: 'cp1.serversalad.com',
        ipAddress: '198.51.100.42',
        accountsCount: 2,
        accountsLimit: 250,
        cpuUsagePct: 18.5,
        ramUsageGb: 6.2,
        storageUsageGb: 8.4,
        allocationEnabled: true,
      },
    });
    console.log('✅ Hosting Server cp1.serversalad.com (198.51.100.42) seeded.');
  }

  // 4. Seed Real Hosting Plan (WEB HOSTING ESSENTIAL)
  let plan = await prisma.hostingPlan.findFirst({
    where: { name: 'WEB HOSTING ESSENTIAL' },
  });

  if (!plan) {
    plan = await prisma.hostingPlan.create({
      data: {
        id: 'plan_785df5d6',
        name: 'WEB HOSTING ESSENTIAL',
        whmPackage: 'salad_essential',
        monthlyPrice: 9.99,
        diskLimitMb: 25600, // 25 GB NVMe
        bwLimitMb: 512000,   // 500 GB
      },
    });
    console.log('✅ Hosting Plan WEB HOSTING ESSENTIAL seeded.');
  }

  // 5. Seed Real Demo Customer (Alex Jayawardena)
  const customerEmail = 'alex.j@gmail.com';
  let customer = await prisma.user.findUnique({
    where: { email: customerEmail },
  });

  if (!customer) {
    const customerPassword = await bcrypt.hash('Customer@2026!', 12);
    customer = await prisma.user.create({
      data: {
        email: customerEmail,
        password: customerPassword,
        firstName: 'Alex',
        lastName: 'Jayawardena',
        role: 'CUSTOMER' as any,
      },
    });
    console.log(`✅ Customer seeded: ${customerEmail}`);
  }

  // 6. Seed Real Hosting Service for the Customer
  const existingService = await prisma.hostingService.findFirst({
    where: { userId: customer.id },
  });

  if (!existingService) {
    await prisma.hostingService.create({
      data: {
        id: 'srv_785df5d6',
        userId: customer.id,
        planId: plan.id,
        domain: 'freshkitchen.io',
        accountUsername: 'usr_salad_84',
        status: 'ACTIVE' as any,
      },
    });
    console.log('✅ Hosting Service freshkitchen.io linked to customer.');
  }

  console.log('🎉 Seeding successfully completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });