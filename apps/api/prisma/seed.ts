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

    // 2. Seed Product Categories (safe to run multiple times)
  const sharedCategory = await prisma.productCategory.upsert({
    where: { slug: 'shared-hosting' },
    update: {
      name: 'Shared Hosting',
      type: 'SHARED_HOSTING',
      description: 'Managed cPanel/WHM shared web hosting plans for websites and apps.',
      displayOrder: 0,
      isActive: true,
    },
    create: {
      name: 'Shared Hosting',
      slug: 'shared-hosting',
      type: 'SHARED_HOSTING',
      description: 'Managed cPanel/WHM shared web hosting plans for websites and apps.',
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

  // 2b. Seed Shared Web Hosting Product (linked to Shared Hosting category)
  await prisma.hostingProduct.upsert({
    where: { slug: 'web' },
    update: {
      name: 'Shared Web Hosting',
      tagline: 'High-Speed cPanel Shared Hosting',
      description: 'High-speed cPanel shared hosting suitable for personal and business websites.',
      type: 'SHARED',
      categoryId: sharedCategory.id,
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      isAvailable: true,
      published: true,
      displayOrder: 0,
      priceMonthlyLkr: 458.0,
      priceRenewalUsd: 2.99,
      cpu: '2x CPU Performance',
      storage: '50 GB SSD Cloud storage',
      domainsAllowed: 5,
      trial: true,
      isPopular: false,
    },
    create: {
      id: 'web',
      slug: 'web',
      name: 'Shared Web Hosting',
      tagline: 'High-Speed cPanel Shared Hosting',
      description: 'High-speed cPanel shared hosting suitable for personal and business websites.',
      type: 'SHARED',
      categoryId: sharedCategory.id,
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      isAvailable: true,
      published: true,
      publishedAt: new Date(),
      displayOrder: 0,
      priceMonthlyLkr: 458.0,
      priceRenewalUsd: 2.99,
      cpu: '2x CPU Performance',
      storage: '50 GB SSD Cloud storage',
      domainsAllowed: 5,
      trial: true,
      isPopular: false,
      features: ['5 Domains', 'cPanel Control Panel', 'Free SSL', 'Daily Backups'],
    },
  });

  // 2c. Fill in missing category/status for any older existing products
  await prisma.hostingProduct.updateMany({
    where: { categoryId: null, type: 'SHARED' },
    data: { categoryId: sharedCategory.id },
  });
  await prisma.hostingProduct.updateMany({
    where: { categoryId: null, type: 'VPS' },
    data: { categoryId: vpsCategory.id },
  });
  await prisma.hostingProduct.updateMany({
    where: { published: true, status: 'DRAFT' },
    data: { status: 'PUBLISHED', isAvailable: true, publishedAt: new Date() },
  });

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