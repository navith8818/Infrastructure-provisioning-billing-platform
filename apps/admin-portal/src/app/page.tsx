// apps/admin-portal/src/app/page.tsx
'use client';

import React from 'react';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { LogOut, ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';

export default function DashboardHome() {
  const { user, logout } = useAdminAuth();

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Bar with Logout Button */}
        <div className="flex items-center justify-between bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#fcf5f1] border border-[#e8702a]/20 flex items-center justify-center text-[#e8702a]">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">
                Welcome back, {user?.firstName} {user?.lastName}
              </h1>
              <p className="text-xs text-gray-500">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-orange-50 text-[#e8702a] border border-[#e8702a]/30">
              {user?.role.replace('_', ' ')}
            </span>
            <Link
              href="/logout"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </Link>
          </div>
        </div>

        {/* Status Card */}
        <div className="bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs">
          <h2 className="text-sm font-bold text-gray-800 mb-2">Session Health</h2>
          <p className="text-xs text-gray-500">
            Authenticated via isolated <code className="bg-gray-100 px-1 py-0.5 rounded">adminRefreshToken</code> cookie and short-lived in-memory Access Token.
          </p>
        </div>
      </div>
    </div>
  );
}