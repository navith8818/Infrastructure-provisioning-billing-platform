// apps/admin-portal/src/app/staff/page.tsx
'use client';

import React from 'react';
import { StaffManagementPage } from '@/components/pages/StaffManagementPage';

export default function StaffPage() {
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <div className="mx-auto">
        <StaffManagementPage />
      </div>
    </div>
  );
}