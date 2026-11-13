'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export const AuthTopBar: React.FC = () => {
  const pathname = usePathname();
  const isRegister = pathname?.includes('/register');
  const isLogout = pathname?.includes('/logout');

  return (
    <div className="w-full max-w-[1100px] mx-auto flex items-center justify-between py-[0px] pt-[90px]">
      <Link 
        href="/" 
        className="flex items-center gap-2 text-white/50 hover:text-white text-xs font-semibold transition-colors group cursor-pointer"
      >
        <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
        <span>Back to home</span>
      </Link>

      {/* Hide the Switch Link on /logout */}
      {!isLogout && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-white/40">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}
          </span>
          <Link
            href={isRegister ? '/login' : '/register'}
            className="text-xs font-bold text-[#e8702a] hover:text-[#ff8f4d] transition-colors"
          >
            {isRegister ? 'Sign in' : 'Sign up'}
          </Link>
        </div>
      )}
    </div>
  );
};