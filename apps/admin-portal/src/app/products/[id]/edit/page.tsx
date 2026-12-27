// apps/admin-portal/src/app/products/[id]/edit/page.tsx
import React from 'react';
import { ProductForm } from '@/components/products/ProductForm';

export default async function EditProductRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <ProductForm mode="edit" productId={decodeURIComponent(id)} />
    </div>
  );
}