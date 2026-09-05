import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Create Default Super Admin
  const adminPassword = await bcrypt.hash('Admin@123456', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@serversalad.com' },
    update: {},
    create: {
      email: 'admin@serversalad.com',
      password: adminPassword,
      firstName: 'Super',
      lastName: 'Admin',
      role: Role.ADMIN,
    },
  });

  // 2. Create Base WHM Package Plans
  const starterPlan = await prisma.hostingPlan.upsert({
    where: { id: 'starter-plan-uuid' },
    update: {},
    create: {
      id: 'starter-plan-uuid',
      name: 'Starter Cloud',
      whmPackage: 'starter_package', // Must match your WHM package name
      monthlyPrice: 9.99,
      diskLimitMb: 10240, // 10 GB
      bwLimitMb: 102400,  // 100 GB
    },
  });

  console.log(`✅ Seeded Admin: ${admin.email}`);
  console.log(`✅ Seeded Hosting Plan: ${starterPlan.name}`);
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });