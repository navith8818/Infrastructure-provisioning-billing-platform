// apps/admin-portal/src/app/servers/page.tsx
'use client';

import { ServersPage } from '@/components/pages/ServersPage';

export default function Page() {
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <div className="mx-auto">
        <ServersPage />
      </div>
    </div>
  );
}