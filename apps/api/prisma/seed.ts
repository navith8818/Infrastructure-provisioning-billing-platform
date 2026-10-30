import { PrismaClient, ProductType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding hosting products catalog...');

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

  await prisma.hostingProduct.upsert({
    where: { slug: 'vps' },
    update: {},
    create: {
      id: 'vps',
      slug: 'vps',
      name: 'VPS Hosting',
      tagline: 'Pro Dedicated',
      type: ProductType.VPS,
      priceMonthlyLkr: 2450.00,
      priceRenewalUsd: 12.50,
      cpu: '4x Dedicated vCPU',
      storage: '100 GB NVMe Storage',
      domainsAllowed: 10,
      trial: false,
      isPopular: true,
      whmPackageName: 'salad_vps_entry',
      features: [
        'Dedicated IP Address',
        '4x Dedicated vCPU',
        '100 GB NVMe Storage',
        'Unlimited Bandwidth',
        'Root Access Included',
        'Advanced cPGuard Security',
        'Free Weekly Backups',
      ],
    },
  });

  console.log('✅ Hosting products seeded.');
}

main().catch(console.error).finally(() => prisma.$disconnect());