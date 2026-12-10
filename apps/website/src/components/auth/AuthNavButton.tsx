'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { User, LogOut, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface AuthNavButtonProps {
  initialLoggedIn?: boolean;
}

export const AuthNavButton: React.FC<AuthNavButtonProps> = ({
  initialLoggedIn = false,
}) => {
  const { user, accessToken } = useAuth();
  const [isLoggedIn, setIsLoggedIn] = useState(initialLoggedIn);
  const [cachedName, setCachedName] = useState<string>('');

  useEffect(() => {
    // Read from localStorage only on client after hydration
    const savedName = localStorage.getItem('ss_user_name');
    if (savedName) {
      setCachedName(savedName);
    }

    const hasAuthCookie =
      typeof document !== 'undefined' &&
      (document.cookie.includes('ss_auth=1') ||
        document.cookie.includes('refreshToken='));

    setIsLoggedIn(Boolean(accessToken || hasAuthCookie));

    if (user) {
      const fullName = `${user.firstName} ${user.lastName}`.trim();
      setCachedName(fullName);
      localStorage.setItem('ss_user_name', fullName);
    }
  }, [accessToken, user]);

  // ─── LOGGED IN: Person Icon with Profile Card ───
  if (isLoggedIn) {
    const activeName = user
      ? `${user.firstName} ${user.lastName}`.trim()
      : cachedName || 'My Account';

    const initials = activeName
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'SS';

    return (
      <div className="relative group/user py-1">
        {/* Person Icon Trigger in Navbar */}
        <button
          type="button"
          className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#e8702a]/60 flex items-center justify-center text-white/80 hover:text-white transition-all cursor-pointer group-hover/user:border-[#e8702a] group-hover/user:text-[#e8702a] group-hover/user:bg-[#e8702a]/10"
          aria-label="Account menu"
        >
          <User size={15} />
        </button>

        {/* Floating Profile Card */}
        <div className="absolute top-full left-[-20px] pt-2 opacity-0 -translate-y-2 pointer-events-none group-hover/user:opacity-100 group-hover/user:translate-y-0 group-hover/user:pointer-events-auto transition-all duration-300 delay-200 group-hover/user:delay-0 z-50 w-60 origin-top-left before:content-[''] before:absolute before:-top-3 before:left-0 before:right-0 before:h-4">
          <div className="bg-[#111115]/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-4 shadow-2xl shadow-black/80">
            
            {/* Header: DP / Initials + Name with suppressHydrationWarning */}
            <div className="flex items-center gap-3 mb-3">
              <div 
                suppressHydrationWarning
                className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#e8702a]/25 to-white/5 border border-white/10 flex items-center justify-center text-[#e8702a] font-bold text-xs shrink-0 shadow-inner"
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div 
                  suppressHydrationWarning
                  className="text-[18px] font-semibold text-white truncate capitalize"
                >
                  {activeName}
                </div>
              </div>
            </div>

            {/* Subtle Divider */}
            <div className="border-t border-white/5 my-2.5" />

            {/* Actions: Manage & Log out */}
            <div className="space-y-2">
              <Link
                href={`${process.env.NEXT_PUBLIC_CUSTOMER_PORTAL_URL || 'http://localhost:3000'}/dashboard`}
                className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-[#e8702a] hover:bg-[#d2611f] text-white text-xs font-bold transition-all shadow-lg shadow-[#e8702a]/20 hover:scale-[1.01] active:scale-95"
              >
                <LayoutDashboard size={14} />
                <span>Manage</span>
              </Link>

              <Link
                href="/logout"
                className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-[#16161c] hover:bg-[#e8702a]/10 text-white/70 hover:text-[#e8702a]-400 border border-white/10 hover:border-[#e8702a]-500/80 text-xs font-semibold transition-all cursor-pointer"
              >
                <LogOut size={13} />
                <span>Log out</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── LOGGED OUT: Clean "Sign In" link ───
  return (
    <Link
      href="/login"
      className="text-white/80 hover:text-white text-[13px] font-medium transition-colors"
    >
      Sign In
    </Link>
  );
};