// apps/api/prisma/seed.ts
import { PrismaClient, ProductType, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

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
        role: Role.ADMIN,
      },
    });
    console.log(`✅ Default Super Admin seeded: ${adminEmail} (Password: Admin@ServerSalad2026!)`);
  }

    // 2. Seed Shared Web Hosting Product
  await prisma.hostingProduct.upsert({
    where: { slug: 'web' },
    update: {
      name: 'Shared Web Hosting',
      tagline: 'High-Speed cPanel Shared Hosting',
      type: ProductType.SHARED,
      priceMonthlyLkr: 458.00,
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
      type: ProductType.SHARED,
      priceMonthlyLkr: 458.00,
      priceRenewalUsd: 2.99,
      cpu: '2x CPU Performance',
      storage: '50 GB SSD Cloud storage',
      domainsAllowed: 5,
      trial: true,
      isPopular: false,
      whmPackageName: 'salad_starter',
      features: [
        'Fully optimised for WordPress & PHP',
        '2x Shared CPU Performance',
        '50 GB SSD Cloud storage',
        'Host up to 5 Websites',
        'Secured by Free AutoSSL',
        '5 Business mailboxes per domain',
        '1-Click CMS & App Installer',
      ],
    },
  });

  // 3. Seed Cloud VPS Product
  await prisma.hostingProduct.upsert({
    where: { slug: 'vps' },
    update: {
      name: 'Cloud VPS Hosting',
      tagline: 'Dedicated Resources & KVM Virtualization',
      type: ProductType.VPS,
      priceMonthlyLkr: 1450.00,
      priceRenewalUsd: 7.99,
      cpu: '4 vCPU Dedicated Cores',
      storage: '100 GB NVMe Cloud Storage',
      domainsAllowed: 20,
      trial: false,
      isPopular: true,
    },
    create: {
      id: 'vps',
      slug: 'vps',
      name: 'Cloud VPS Hosting',
      tagline: 'Dedicated Resources & KVM Virtualization',
      type: ProductType.VPS,
      priceMonthlyLkr: 1450.00,
      priceRenewalUsd: 7.99,
      cpu: '4 vCPU Dedicated Cores',
      storage: '100 GB NVMe Cloud Storage',
      domainsAllowed: 20,
      trial: false,
      isPopular: true,
      whmPackageName: 'salad_vps',
      features: [
        'Dedicated KVM Virtual Private Server',
        '4 vCPU Dedicated Compute Cores',
        '8 GB High-Speed DDR5 RAM',
        '100 GB Gen4 NVMe SSD Storage',
        'Dedicated Static IPv4 and IPv6',
        'Full Root / SSH Shell Access',
        'Automated Weekly Snapshot Backups & 99.9% SLA',
      ],
    },
  });

  console.log('✅ Seeding complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });