// apps/admin-portal/src/app/products/new/page.tsx
import React from 'react';
import { ProductForm } from '@/components/products/ProductForm';

export default function NewProductPage() {
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <ProductForm mode="create" />
    </div>
  );
}