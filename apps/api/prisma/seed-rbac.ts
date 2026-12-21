// apps/api/prisma/seed-rbac.ts
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

export const PERMISSION_CATALOG: Array<{
  key: string;
  module: string;
  description: string;
}> = [
  // Catalog & Dashboard
  { key: 'dashboard.read', module: 'dashboard', description: 'View operational dashboard overview' },
  { key: 'catalog.read', module: 'catalog', description: 'Read public website & catalog products' },

  // Customer Profiles & Notes
  { key: 'customers.read', module: 'customers', description: 'View customer profiles & contact details' },
  { key: 'customers.update', module: 'customers', description: 'Edit customer profiles' },
  { key: 'customers.notes', module: 'customers', description: 'Add and view internal customer notes' },
  { key: 'customers.suspend', module: 'customers', description: 'Suspend or reactivate customer login' },
  { key: 'customers.export', module: 'customers', description: 'Export customer data' },

  // Products & Packages
  { key: 'packages.read', module: 'packages', description: 'Read products, packages & pricing config' },
  { key: 'packages.manage', module: 'packages', description: 'Create, edit, publish, archive & price packages' },

  // Servers & Provider Credentials
  { key: 'servers.read', module: 'servers', description: 'View server health and status only (no secrets)' },
  { key: 'servers.manage', module: 'servers', description: 'Add, edit, test, credentials & maintenance on servers' },
  { key: 'servers.delete', module: 'servers', description: 'Permanently remove hosting servers' },

  // Server Groups & Allocation
  { key: 'server_groups.read', module: 'server_groups', description: 'View server groups and allocation density' },
  { key: 'server_groups.manage', module: 'server_groups', description: 'Manage server groups and node allocation' },

  // Orders
  { key: 'orders.read', module: 'orders', description: 'View customer orders' },
  { key: 'orders.review', module: 'orders', description: 'Review orders' },
  { key: 'orders.manage', module: 'orders', description: 'Approve, cancel, retry & add notes to orders' },

  // Hosting Services & Lifecycle
  { key: 'services.read', module: 'services', description: 'View hosting service status and details' },
  { key: 'services.manage', module: 'services', description: 'Manage eligible hosting services (activate, suspend, upgrade)' },
  { key: 'services.terminate', module: 'services', description: 'Permanently terminate hosting services' },

  // Provisioning Jobs & Queue
  { key: 'provisioning.read', module: 'provisioning', description: 'View provisioning job queue and status' },
  { key: 'provisioning.retry', module: 'provisioning', description: 'Retry failed provisioning jobs' },
  { key: 'provisioning.manage', module: 'provisioning', description: 'Inspect, retry and cancel provisioning jobs' },

  // Invoices, Payments & Subscriptions
  { key: 'invoices.read', module: 'billing', description: 'View invoices and status' },
  { key: 'invoices.manage', module: 'billing', description: 'Create, void, apply credits & resend invoices' },
  { key: 'payments.read', module: 'billing', description: 'View and verify payment transactions' },
  { key: 'invoices.refund', module: 'billing', description: 'Process authorized refunds & reconcile payments' },
  { key: 'subscriptions.read', module: 'billing', description: 'View subscriptions & renewal status' },
  { key: 'subscriptions.manage', module: 'billing', description: 'Monitor, retry & cancel recurring subscriptions' },

  // Support Tickets & Live Chat
  { key: 'tickets.read', module: 'support', description: 'View support tickets' },
  { key: 'tickets.reply', module: 'support', description: 'Reply to support enquiries and add notes' },
  { key: 'tickets.assign', module: 'support', description: 'Transfer, assign & update ticket status' },
  { key: 'chat.manage', module: 'support', description: 'Accept, reply, transfer & resolve live chat' },

  // Staff Accounts & Permissions (ADMIN only)
  { key: 'staff.read', module: 'staff', description: 'View staff accounts and active sessions' },
  { key: 'staff.manage', module: 'staff', description: 'Create staff, edit roles/permissions & revoke access' },

  // Reports & Analytics
  { key: 'reports.operational', module: 'reports', description: 'View operational reports' },
  { key: 'reports.support', module: 'reports', description: 'View support workload reports' },
  { key: 'reports.financial', module: 'reports', description: 'View financial & revenue reports' },

  // Audit Logs & System Settings
  { key: 'audit.financial', module: 'audit', description: 'View financial audit events' },
  { key: 'audit.read', module: 'audit', description: 'View full system audit logs' },
  { key: 'settings.manage', module: 'settings', description: 'Manage system & integration settings' },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, string[]> = {
  // ADMIN: Full access across all modules
  ADMIN: PERMISSION_CATALOG.map((p) => p.key),

  // OPERATIONAL_STAFF (Permission-Scoped STAFF):
  // Default = unconditional row permissions; "(if granted)" / "Assigned perms only" are granted explicitly via UserPermission
  OPERATIONAL_STAFF: [
    'dashboard.read',
    'catalog.read',
    'packages.read',
    'servers.read',        // View health/status only (no secrets)
    'server_groups.read',  // View only (server_groups.manage only if granted)
    'services.read',
    'services.manage',     // Manage eligible services (no services.terminate unless granted)
    'provisioning.read',   // View status (provisioning.retry only if granted)
  ],

  // SUPPORT_AGENT: Strictly support & read context
  SUPPORT_AGENT: [
    'dashboard.read',
    'catalog.read',
    'customers.read',
    'customers.notes',
    'packages.read',
    'orders.read',
    'services.read',
    'provisioning.read',
    'invoices.read',
    'subscriptions.read',
    'tickets.read',
    'tickets.reply',
    'tickets.assign',
    'chat.manage',
    'reports.support',
  ],

  // BILLING_STAFF: Strictly billing, invoices, refunds & financial reports
  BILLING_STAFF: [
    'dashboard.read',
    'catalog.read',
    'customers.read',
    'packages.read',
    'orders.read',
    'services.read',
    'invoices.read',
    'invoices.manage',
    'payments.read',
    'invoices.refund',
    'subscriptions.read',
    'subscriptions.manage',
    'tickets.read',
    'reports.financial',
  ],

  // CUSTOMER: Scoped strictly to own resources via PolicyGuard & Customer controllers
  CUSTOMER: ['catalog.read'],
};

export async function seedRbac() {
  console.log('🔐 Seeding RBAC permission catalog & role mappings...');

  const permissionMap = new Map<string, string>();
  for (const item of PERMISSION_CATALOG) {
    const perm = await prisma.permission.upsert({
      where: { key: item.key },
      update: { module: item.module, description: item.description },
      create: item,
    });
    permissionMap.set(perm.key, perm.id);
  }

  for (const [role, keys] of Object.entries(DEFAULT_ROLE_PERMISSIONS) as [Role, string[]][]) {
    const desiredIds = keys
      .map((k) => permissionMap.get(k))
      .filter((id): id is string => Boolean(id));

    // Remove stale default mappings for this role so re-running seed stays exact
    await prisma.rolePermission.deleteMany({
      where: {
        role,
        permissionId: { notIn: desiredIds },
      },
    });

    for (const permissionId of desiredIds) {
      await prisma.rolePermission.upsert({
        where: { role_permissionId: { role, permissionId } },
        update: {},
        create: { role, permissionId },
      });
    }
  }

  const staffUsers = await prisma.user.findMany({
    where: { role: { not: Role.CUSTOMER } },
    select: { id: true, role: true },
  });

  for (const u of staffUsers) {
    await prisma.staffProfile.upsert({
      where: { userId: u.id },
      update: {},
      create: {
        userId: u.id,
        department: u.role === Role.ADMIN ? 'Administration' : 'Operations',
        jobTitle: u.role.replace(/_/g, ' '),
        isActive: true,
      },
    });
  }

  console.log(`✅ Seeded ${PERMISSION_CATALOG.length} permissions cleanly.`);
}

seedRbac()
  .catch((err) => {
    console.error('❌ RBAC seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });