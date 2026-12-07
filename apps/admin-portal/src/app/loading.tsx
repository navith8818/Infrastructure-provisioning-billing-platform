// apps/admin-portal/src/app/loading.tsx
import React from 'react';
import { RefreshCw } from 'lucide-react';

export default function AdminRouteLoading() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-gray-500 p-8">
      <RefreshCw className="w-6 h-6 animate-spin text-[#e8702a] mb-2" />
      <p className="text-xs font-semibold tracking-wider uppercase text-gray-400">
        Loading workspace...
      </p>
    </div>
  );
}