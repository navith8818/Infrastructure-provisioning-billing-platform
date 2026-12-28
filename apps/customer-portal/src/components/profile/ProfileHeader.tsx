// apps/customer-portal/src/components/profile/ProfileHeader.tsx
'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useAccount } from '@/context/AccountContext';

export const ProfileHeader: React.FC = () => {
  const { profile, customerProfile } = useAccount();
  const account = customerProfile?.account;

  return (
    <section className="shrink-0 rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#fcf5f1] border-2 border-[#e8702a]/30 flex items-center justify-center text-xl sm:text-2xl font-bold text-[#e8702a] shadow-xs select-none">
            {profile.initials || 'C'}
          </div>
          <div
            className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center text-white ${
              account?.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
            title={`Account Status: ${account?.status ?? 'ACTIVE'}`}
          >
            <CheckCircle2 className="w-3 h-3" />
          </div>
        </div>

        <div>
          <h2 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">
            {profile.name || 'Customer Account'}
          </h2>
          <p className="text-xs text-gray-500 mt-0.5 font-medium">
            {profile.memberSince
              ? `Member since ${profile.memberSince}`
              : 'Customer Portal Account'}
          </p>
        </div>
      </div>
    </section>
  );
};