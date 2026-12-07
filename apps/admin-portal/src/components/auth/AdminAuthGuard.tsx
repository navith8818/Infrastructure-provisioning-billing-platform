// apps/admin-portal/src/components/auth/AdminAuthGuard.tsx
'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { RefreshCw } from 'lucide-react';

export const AdminAuthGuard: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, isLoading } = useAdminAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isAuthPage = pathname === '/login' || pathname === '/logout';

  useEffect(() => {
    if (!isLoading) {
      if (!user && !isAuthPage) {
        router.replace('/login');
      } else if (user && pathname === '/login') {
        router.replace('/');
      }
    }
  }, [user, isLoading, isAuthPage, pathname, router]);

  // Initial session check: neutral layout skeleton (never leaks staff menu items before auth)
  if (isLoading) {
    if (isAuthPage) {
      return (
        <div className="min-h-screen bg-[#f8f9fa] flex items-center justify-center">
          <RefreshCw className="w-6 h-6 animate-spin text-[#e8702a]" />
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#f8f9fa] flex">
        <div className="fixed inset-y-0 left-0 w-16 bg-white border-r border-gray-200/90 flex flex-col items-center py-4 gap-4">
          <div className="w-9 h-9 rounded-full bg-[#fcf5f1] border border-[#e8702a]/20" />
          <div className="w-8 h-8 rounded-lg bg-gray-100 animate-pulse" />
          <div className="w-8 h-8 rounded-lg bg-gray-100 animate-pulse" />
          <div className="w-8 h-8 rounded-lg bg-gray-100 animate-pulse" />
        </div>
        <div className="pl-16 flex-1 flex flex-col">
          <div className="h-14 bg-white border-b border-gray-200/80" />
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <RefreshCw className="w-6 h-6 animate-spin text-[#e8702a] mb-2" />
            <p className="text-xs font-semibold tracking-wider uppercase text-gray-400">
              Verifying security credentials...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!user && !isAuthPage) {
    return null;
  }

  return <>{children}</>;
};