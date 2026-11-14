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

  // 2. Seed Catalog Products (Existing code)
  await prisma.hostingProduct.upsert({
    where: { slug: 'web' },
    update: {},
    create: {
      id: 'web',
      slug: 'web',
      name: 'Web Hosting',
      tagline: 'Essential',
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
        'Fully optimised for WordPress',
        '2x CPU Performance',
        '50 GB SSD Cloud storage',
        'Unlimited hosted domains',
        'Unlimited websites',
        'Secured by SSL',
        '5 mailboxes per domain free for 1 year',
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