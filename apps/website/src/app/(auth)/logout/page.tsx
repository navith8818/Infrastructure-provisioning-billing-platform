'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function LogoutPage() {
  const router = useRouter();
  const { user, accessToken, logout, isLoading: authLoading } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [cachedName, setCachedName] = useState<string>('');

  // Read saved name immediately on client mount
  useEffect(() => {
    const savedName = localStorage.getItem('ss_user_name');
    if (savedName) {
      setCachedName(savedName);
    }
  }, []);

  // ROUTE GUARD: If session check finishes and user is NOT logged in, redirect immediately to login
  useEffect(() => {
    if (!authLoading && !accessToken) {
      router.replace('/login');
    }
  }, [authLoading, accessToken, router]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      router.push('/');
    } catch {
      router.push('/');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

  // Prevent flash of content while checking auth or if unauthenticated
  if (authLoading || !accessToken) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-24 text-center">
        <Loader2 size={24} className="animate-spin text-[#e8702a] mb-3" />
        <span className="text-xs text-white/40">Verifying session...</span>
      </div>
    );
  }

  // Prioritize active context user -> cached local name -> generic fallback (Never 'Customer')
  const displayName = user
    ? `${user.firstName} ${user.lastName}`.trim()
    : cachedName || 'My Account';
  
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'SS';

  return (
    <div className="w-full">
      <div className="bg-[#111115] border border-white/10 rounded-3xl p-7 sm:p-9 shadow-2xl">
        
        {/* Brand Icon Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-extrabold text-white tracking-tight mb-1.5">
            Log out of Server Salad?
          </h1>
        </div>

        {/* User Profile Identity Box */}
        <div className="bg-[#0b0b0e] border border-white/10 rounded-2xl p-4 my-5 flex items-center gap-4.5">
          <div 
            suppressHydrationWarning
            className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#e8702a]/20 to-white/5 border border-white/10 flex items-center justify-center text-[#e8702a] font-bold text-sm shrink-0"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div 
              suppressHydrationWarning
              className="text-[22px] font-semibold text-white truncate capitalize"
            >
              {displayName}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full py-3 rounded-full text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer bg-[#e8702a] hover:bg-[#D2611F] text-white hover:scale-[1.01] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
          >
            {isLoggingOut ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Logging out...</span>
              </>
            ) : (
              <>
                <LogOut size={15} />
                <span>Log out</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCancel}
            disabled={isLoggingOut}
            className="w-full py-3 rounded-full text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer bg-[#16161c] hover:bg-[#1f1f28] text-white border border-white/10 hover:border-white/20 active:scale-95 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}