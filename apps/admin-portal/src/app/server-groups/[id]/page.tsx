'use client';

import { useParams } from 'next/navigation';
import { ServerGroupDetailPage } from '@/components/pages/ServerGroupDetailPage';

export default function Page() {
  const params = useParams<{ id: string }>();
  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6 lg:p-8 2xl:p-10 font-sans">
      <div className="mx-auto">
        <ServerGroupDetailPage groupId={params.id} />
      </div>
    </div>
  );
}