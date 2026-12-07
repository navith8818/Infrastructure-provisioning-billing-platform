// apps/admin-portal/src/app/[...slug]/page.tsx
import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Wrench } from 'lucide-react';

const PLANNED_ADMIN_ROUTES: Record<string, string> = {
  customers: 'Customers',
  packages: 'Hosting Packages',
  orders: 'Orders',
  services: 'Hosting Services',
  servers: 'Hosting Servers',
  'server-groups': 'Server Groups',
  provisioning: 'Provisioning Queue',
  invoices: 'Invoices',
  payments: 'Payments',
  subscriptions: 'Subscriptions',
  tickets: 'Support Tickets',
  'live-chat': 'Live Chat',
  notifications: 'Notifications',
  staff: 'Staff Roles',
  reports: 'Reports',
  'audit-logs': 'Audit Logs',
  domains: 'Domains',
  settings: 'System Settings',
};

export default async function PlannedAdminModulePage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const firstSegment = slug?.[0] ?? '';
  const moduleTitle = PLANNED_ADMIN_ROUTES[firstSegment];

  // Reject unknown/arbitrary URLs with a genuine 404
  if (!moduleTitle) {
    notFound();
  }

  return (
    <div className="p-6 sm:p-8 lg:p-10">
      <div className="max-w-lg bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div className="w-10 h-10 rounded-xl bg-[#fcf5f1] border border-[#e8702a]/20 flex items-center justify-center text-[#e8702a]">
          <Wrench className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900 tracking-tight">
            {moduleTitle}
          </h1>
          <p className="text-xs text-gray-500 mt-1 leading-relaxed">
            This module route is registered in the navigation shell and ready for implementation.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e8702a] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Operational Dashboard
        </Link>
      </div>
    </div>
  );
}