// apps/admin-portal/src/app/page.tsx
'use client';

import React from 'react';
import { DashboardPage } from '@/components/pages/DashboardPage';

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <div className="mx-auto">
        <DashboardPage />
      </div>
    </div>
  );
}