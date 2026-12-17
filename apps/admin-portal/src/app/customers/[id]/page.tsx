// apps/admin-portal/src/app/customers/[id]/page.tsx
import React from 'react';
import { CustomerDetailPage } from '@/components/pages/CustomerDetailPage';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCustomerDetailRoutePage({ params }: PageProps) {
  const { id } = await params;
  return <CustomerDetailPage customerId={id} />;
}