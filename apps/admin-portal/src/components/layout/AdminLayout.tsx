'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AdminSidebar } from './AdminSidebar';
import { AdminTopBar } from './AdminTopBar';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const isAuthPage = pathname === '/login' || pathname === '/logout';

  // If on login or logout page, render children directly without admin chrome
  if (isAuthPage) {
    return <main className="min-h-screen bg-[#f8f9fa]">{children}</main>;
  }

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#111827] flex flex-col font-sans selection:bg-[#e8702a]/15 selection:text-[#e8702a]">
      {/* Permanent Icon Sidebar Rail (Expands on Hover) */}
      <AdminSidebar />

      {/* Content Area offset by pl-16 for the collapsed rail */}
      <div className="pl-16 flex flex-col min-h-screen flex-1">
        <AdminTopBar />
        <main className="flex-1 w-full">
          {children}
        </main>
      </div>
    </div>
  );
};