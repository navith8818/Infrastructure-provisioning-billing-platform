// apps/admin-portal/src/app/customers/[id]/page.tsx
import React from 'react';
import { CustomerDetailPage } from '@/components/pages/CustomerDetailPage';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCustomerDetailRoutePage({ params }: PageProps) {
  const { id } = await params;
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <div className="mx-auto">
        <CustomerDetailPage customerId={id} />
      </div>
    </div>
  );
}