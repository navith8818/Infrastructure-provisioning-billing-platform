// apps/admin-portal/src/app/customers/page.tsx
import React, { Suspense } from 'react';
import { CustomersPage } from '@/components/pages/CustomersPage';

export default function AdminCustomersRoutePage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-xs text-gray-500">
          Loading customers...
        </div>
      }
    >
      <CustomersPage />
    </Suspense>
  );
}