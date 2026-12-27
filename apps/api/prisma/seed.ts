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

  // 2. Seed Product Categories (idempotent)
  const sharedCategory = await prisma.productCategory.upsert({
    where: { slug: 'shared-hosting' },
    update: {
      name: 'Shared Hosting',
      type: 'SHARED_HOSTING',
      description: 'Managed cPanel/Hestia shared web hosting plans for websites and apps.',
      displayOrder: 0,
      isActive: true,
    },
    create: {
      name: 'Shared Hosting',
      slug: 'shared-hosting',
      type: 'SHARED_HOSTING',
      description: 'Managed cPanel/Hestia shared web hosting plans for websites and apps.',
      displayOrder: 0,
      isActive: true,
    },
  });

  const vpsCategory = await prisma.productCategory.upsert({
    where: { slug: 'vps-hosting' },
    update: {
      name: 'VPS Hosting',
      type: 'VPS_HOSTING',
      description: 'Virtual private servers with dedicated vCPU, RAM, and NVMe storage.',
      displayOrder: 1,
      isActive: true,
    },
    create: {
      name: 'VPS Hosting',
      slug: 'vps-hosting',
      type: 'VPS_HOSTING',
      description: 'Virtual private servers with dedicated vCPU, RAM, and NVMe storage.',
      displayOrder: 1,
      isActive: true,
    },
  });
  console.log(`✅ Categories seeded: ${sharedCategory.slug}, ${vpsCategory.slug}`);

  // 2a. Archive legacy single-tier slugs ('web', 'vps') if they exist from older seeds
  // so Web Hosting and VPS Hosting each show exactly 3 published tiers.
  await prisma.hostingProduct.updateMany({
    where: { slug: { in: ['web', 'vps'] } },
    data: {
      status: 'ARCHIVED',
      published: false,
      isAvailable: false,
      archivedAt: new Date(),
    },
  });

  // 2b. Seed Authoritative 6-Tier Catalog (3 Web Hosting + 3 VPS Hosting)
  const now = new Date();
  const catalogProducts = [
    // --- 3 WEB HOSTING (SHARED) TIERS ---
    {
      id: 'web-starter',
      slug: 'web-starter',
      name: 'Starter Web',
      tagline: 'Fast NVMe shared hosting for personal sites and blogs',
      description:
        'Entry-level shared hosting with genuine control panel access, NVMe SSD storage, free SSL, and automated security.',
      type: 'SHARED' as const,
      categoryId: sharedCategory.id,
      displayOrder: 0,
      priceMonthlyLkr: 549.0,
      priceRenewalUsd: 1.8,
      cpu: '2 Cores CPU',
      storage: '10 GB NVMe Storage',
      domainsAllowed: 1,
      trial: false,
      isPopular: false,
      whmPackageName: 'salad_starter',
      features: [
        '1 Hosted Website',
        '10 GB Pure NVMe Cloud Storage',
        '100 GB Monthly Bandwidth',
        '2 Cores CPU & 2 GB RAM',
        'Auto-Renewing Free SSL',
        'Advanced cPGuard Security & WAF',
      ],
    },
    {
      id: 'web-standard',
      slug: 'web-standard',
      name: 'Standard Web',
      tagline: 'Balanced performance for growing business websites',
      description:
        'Our most popular shared web hosting tier built for business sites, e-commerce stores, and multi-site workloads.',
      type: 'SHARED' as const,
      categoryId: sharedCategory.id,
      displayOrder: 1,
      priceMonthlyLkr: 649.0,
      priceRenewalUsd: 2.15,
      cpu: '2 Cores CPU',
      storage: '25 GB NVMe Storage',
      domainsAllowed: 3,
      trial: false,
      isPopular: true,
      whmPackageName: 'salad_standard',
      features: [
        '3 Hosted Websites',
        '25 GB Pure NVMe Cloud Storage',
        '500 GB High-Speed Bandwidth',
        'Unlimited MySQL Databases & Emails',
        'LiteSpeed Cache + Daily Cloud Backups',
        'Auto-Renewing Free SSL & cPGuard',
      ],
    },
    {
      id: 'web-premium',
      slug: 'web-premium',
      name: 'Premium Web',
      tagline: 'High-capacity hosting for agencies and high-traffic sites',
      description:
        'Maximum shared hosting capacity with unmetered bandwidth, Node.js/Python support, and priority infrastructure support.',
      type: 'SHARED' as const,
      categoryId: sharedCategory.id,
      displayOrder: 2,
      priceMonthlyLkr: 829.0,
      priceRenewalUsd: 2.75,
      cpu: '4 Cores CPU',
      storage: '60 GB NVMe Storage',
      domainsAllowed: 10,
      trial: false,
      isPopular: false,
      whmPackageName: 'salad_premium',
      features: [
        '10 Hosted Websites',
        '60 GB Pure NVMe Cloud Storage',
        'Unmetered High-Capacity Bandwidth',
        'Node.js & Python App Support',
        'Daily Offsite Snapshots & Backups',
        'Priority 24/7 Infrastructure Support',
      ],
    },

    // --- 3 VPS HOSTING TIERS ---
    {
      id: 'vps-starter',
      slug: 'vps-starter',
      name: 'VPS Starter',
      tagline: 'Dedicated KVM compute for developers and growing apps',
      description:
        'Isolated KVM virtual private server with dedicated vCPU cores, NVMe storage, static IPv4, and full root SSH access.',
      type: 'VPS' as const,
      categoryId: vpsCategory.id,
      displayOrder: 0,
      priceMonthlyLkr: 2450.0,
      priceRenewalUsd: 12.5,
      cpu: '4x Dedicated vCPU',
      storage: '100 GB NVMe Storage',
      domainsAllowed: 10,
      trial: false,
      isPopular: true,
      whmPackageName: 'salad_vps_starter',
      features: [
        'Dedicated IPv4 Address',
        '4x Dedicated vCPU & 8 GB RAM',
        '100 GB NVMe Storage',
        'Unlimited Bandwidth',
        'Full Root / SSH Access',
        'Automated Weekly Backups',
      ],
    },
    {
      id: 'vps-pro',
      slug: 'vps-pro',
      name: 'VPS Pro',
      tagline: 'High-capacity dedicated compute for production workloads',
      description:
        'Production-ready KVM VPS delivering high IOPS NVMe storage, 6 dedicated vCPUs, and daily automated backups.',
      type: 'VPS' as const,
      categoryId: vpsCategory.id,
      displayOrder: 1,
      priceMonthlyLkr: 4950.0,
      priceRenewalUsd: 24.5,
      cpu: '6x Dedicated vCPU',
      storage: '200 GB NVMe Storage',
      domainsAllowed: 25,
      trial: false,
      isPopular: false,
      whmPackageName: 'salad_vps_pro',
      features: [
        'Dedicated IPv4 Address',
        '6x Dedicated vCPU & 16 GB RAM',
        '200 GB NVMe Storage',
        'Unlimited Bandwidth',
        'Full Root / SSH Access',
        'Daily Automated Backups',
      ],
    },
    {
      id: 'vps-enterprise',
      slug: 'vps-enterprise',
      name: 'VPS Enterprise',
      tagline: 'Maximum performance for agencies and high-traffic platforms',
      description:
        'Enterprise-grade virtual private server with 8 dedicated vCPUs, 400 GB NVMe storage, offsite snapshots, and VIP SLA.',
      type: 'VPS' as const,
      categoryId: vpsCategory.id,
      displayOrder: 2,
      priceMonthlyLkr: 8950.0,
      priceRenewalUsd: 44.0,
      cpu: '8x Dedicated vCPU',
      storage: '400 GB NVMe Storage',
      domainsAllowed: 50,
      trial: false,
      isPopular: false,
      whmPackageName: 'salad_vps_enterprise',
      features: [
        'Dedicated IPv4 Address',
        '8x Dedicated vCPU & 32 GB RAM',
        '400 GB NVMe Storage',
        'Unlimited Bandwidth',
        'Full Root / SSH Access',
        'Priority 24/7 VIP Support & Daily Offsite Snapshots',
      ],
    },
  ];

  for (const prod of catalogProducts) {
    await prisma.hostingProduct.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        tagline: prod.tagline,
        description: prod.description,
        type: prod.type,
        categoryId: prod.categoryId,
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        isAvailable: true,
        published: true,
        displayOrder: prod.displayOrder,
        priceMonthlyLkr: prod.priceMonthlyLkr,
        priceRenewalUsd: prod.priceRenewalUsd,
        cpu: prod.cpu,
        storage: prod.storage,
        domainsAllowed: prod.domainsAllowed,
        trial: prod.trial,
        isPopular: prod.isPopular,
        whmPackageName: prod.whmPackageName,
        features: prod.features,
      },
      create: {
        ...prod,
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        isAvailable: true,
        published: true,
        publishedAt: now,
      },
    });
  }

  // 2c. Backfill missing categories for any custom admin-created products
  await prisma.hostingProduct.updateMany({
    where: { categoryId: null, type: 'SHARED' },
    data: { categoryId: sharedCategory.id },
  });
  await prisma.hostingProduct.updateMany({
    where: { categoryId: null, type: 'VPS' },
    data: { categoryId: vpsCategory.id },
  });
  console.log('✅ 6 Hosting Products seeded (3 Web + 3 VPS).');
  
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