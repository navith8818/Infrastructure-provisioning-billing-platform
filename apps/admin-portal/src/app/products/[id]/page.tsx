// apps/admin-portal/src/app/products/[id]/page.tsx
import React from 'react';
import { ProductDetailPage } from '@/components/pages/ProductDetailPage';

export default async function ProductDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <ProductDetailPage productId={decodeURIComponent(id)} />
    </div>
  );
}