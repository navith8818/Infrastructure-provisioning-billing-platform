'use client';

import React from 'react';
import Link from 'next/link';
import { AuthTopBar } from '@/components/auth/AuthTopBar';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#09090c] text-white flex flex-col justify-between p-4 sm:p-6 font-sans selection:bg-[#e8702a]/30 selection:text-white">
      {/* Top Header */}
      <AuthTopBar />

      {/* Main Centered Content */}
      <main className="w-full max-w-[460px] mx-auto my-auto py-8">
        {children}
      </main>

      {/* Bottom Legal bar */}
      <footer className="w-full max-w-[1200px] mx-auto py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-white/30 border-t border-white/5 gap-2">
        <span>© {new Date().getFullYear()} Server Salad Inc. All rights reserved.</span>
        <div className="flex items-center gap-4">
          <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
          <Link href="/security" className="hover:text-white transition-colors">Security</Link>
        </div>
      </footer>
    </div>
  );
}