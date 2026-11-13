// apps/admin-portal/src/app/(auth)/logout/page.tsx
'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { LogOut, ArrowLeft, ShieldAlert, Loader2 } from 'lucide-react';

export default function AdminLogoutPage() {
  const { user, logout } = useAdminAuth();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Compute staff initials for Display Picture (DP)
  const initials = user
    ? `${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`.toUpperCase()
    : 'OP';

  const handleConfirmLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
    } catch {
      setIsLoggingOut(false);
    }
  };

  const handleCancel = () => {
    // Navigate back to dashboard or previous view
    router.push('/');
  };

  // Role color formatting
  const getRoleBadgeColor = (role?: string) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-rose-50 text-rose-700 border-rose-200/80';
      case 'OPERATIONAL_STAFF':
        return 'bg-blue-50 text-blue-700 border-blue-200/80';
      case 'SUPPORT_AGENT':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'BILLING_STAFF':
        return 'bg-amber-50 text-amber-700 border-amber-200/80';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f7] flex flex-col justify-center items-center p-4 selection:bg-[#e8702a]/20">
      <div className="w-full max-w-[420px]">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white border border-gray-200 shadow-xs mb-3 text-[#e8702a]">
            <svg width="24" height="24" viewBox="0 0 256 256" fill="currentColor">
              <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900">
            Server Salad Administration
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Operations & Cloud Infrastructure Control
          </p>
        </div>

        {/* Confirmation Card */}
        <div className="bg-white border border-gray-200/90 rounded-2xl p-6 sm:p-8 shadow-xs text-center">
          
          {/* Avatar Initial DP */}
          <div className="relative inline-block mb-4">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#fcf5f1] to-orange-100/60 border-2 border-[#e8702a]/30 flex items-center justify-center text-2xl font-extrabold text-[#e8702a] shadow-inner">
              {initials}
            </div>
            {/* Status Indicator Dot */}
            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white" title="Active Session" />
          </div>

          {/* User Details */}
          <h2 className="text-lg font-bold text-gray-900 tracking-tight">
            {user ? `${user.firstName} ${user.lastName}` : 'Administrator'}
          </h2>
          

          {/* Role Pill */}
          <div className="mt-2.5 inline-flex">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase border ${getRoleBadgeColor(
                user?.role
              )}`}
            >
              {user?.role?.replace('_', ' ') || 'STAFF'}
            </span>
          </div>

          {/* Divider */}
          <div className="my-6 border-t border-gray-100" />

          {/* Prompt */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-800">
              Confirm Sign Out?
            </h3>
            
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5">
            {/* Confirm Logout Button */}
            <button
              type="button"
              onClick={handleConfirmLogout}
              disabled={isLoggingOut}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {isLoggingOut ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Terminating Session...</span>
                </>
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out of Admin Portal</span>
                </>
              )}
            </button>

            {/* Cancel Button */}
            <button
              type="button"
              onClick={handleCancel}
              disabled={isLoggingOut}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-semibold border border-gray-200 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-gray-500" />
              <span>Cancel & Return to Dashboard</span>
            </button>
          </div>
        </div>

        
      </div>
    </div>
  );
}