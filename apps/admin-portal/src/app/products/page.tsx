// apps/admin-portal/src/app/products/page.tsx
import React, { Suspense } from 'react';
import { ProductsPage } from '@/components/pages/ProductsPage';

export default function AdminProductsRoutePage() {
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <div className="mx-auto">
        <Suspense
          fallback={
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-xs text-gray-500">
              Loading products...
            </div>
          }
        >
          <ProductsPage />
        </Suspense>
      </div>
    </div>
  );
}