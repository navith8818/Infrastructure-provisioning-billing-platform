// apps/customer-portal/src/components/profile/ProfileHeader.tsx
'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Building,
  CheckCircle2,
  Globe,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAccount } from '@/context/AccountContext';
import { logoutCustomer } from '@/lib/api';
import { LANGUAGE_OPTIONS } from '@/types/account';

export const ProfileHeader: React.FC = () => {
  const { profile, customerProfile } = useAccount();
  const [signingOut, setSigningOut] = useState(false);

  const account = customerProfile?.account;
  const billing = customerProfile?.billing;
  const preferences = customerProfile?.preferences;

  const languageLabel =
    LANGUAGE_OPTIONS.find((opt) => opt.value === preferences?.language)?.label ??
    preferences?.language ??
    'English (United States)';

  const shortCustomerId = account?.id
    ? account.id.slice(0, 8).toUpperCase()
    : '—';

  const handleSignOut = async () => {
    setSigningOut(true);
    await logoutCustomer();
  };

  return (
    <section className="shrink-0 rounded-3xl border border-gray-200/80 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Avatar & Identity */}
        <div className="flex items-center gap-4 shrink-0">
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
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">
                {profile.name || 'Customer Account'}
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fcf5f1] text-[#e8702a] border border-[#e8702a]/20">
                {profile.role}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5 font-medium">
              {profile.memberSince
                ? `Member since ${profile.memberSince}`
                : 'Customer Portal Account'}
            </p>
          </div>
        </div>

        {/* Middle: 3 Structured Live Account Metadata Columns */}
        <div className="hidden lg:grid grid-cols-3 gap-6 flex-1 px-6 border-x border-gray-100 max-w-2xl">
          {/* Column 1: Primary Email & Verification Status */}
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">
              Primary Email
            </span>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 truncate">
              <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span className="truncate">{account?.email ?? profile.email}</span>
            </div>
            {account?.emailVerified ? (
              <div className="flex items-center gap-1 text-[11px] text-emerald-600 mt-0.5 font-medium">
                <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                <span>Email Verified</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-[11px] text-amber-600 mt-0.5 font-medium">
                <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />
                <span>Email Unverified</span>
              </div>
            )}
          </div>

          {/* Column 2: Organization & Customer ID */}
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">
              Organization
            </span>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 truncate">
              <Building className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span className="truncate">
                {billing?.companyName || 'Personal Account'}
              </span>
            </div>
            <span className="text-[11px] text-gray-400 mt-0.5 block font-mono">
              Customer ID: {shortCustomerId}
            </span>
          </div>

          {/* Column 3: Locale & Timezone */}
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">
              Locale & Region
            </span>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 truncate">
              <Globe className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span className="truncate">{preferences?.timezone ?? 'UTC'}</span>
            </div>
            <span className="text-[11px] text-gray-400 mt-0.5 block truncate">
              {languageLabel}
            </span>
          </div>
        </div>

        {/* Right: Live Status Pill & Real Sign Out */}
        <div className="flex items-center gap-2.5 self-start lg:self-center shrink-0">
          <div
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold ${
              account?.status === 'ACTIVE'
                ? 'bg-emerald-50 border-emerald-200/70 text-emerald-800'
                : 'bg-amber-50 border-amber-200/70 text-amber-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{account?.status ?? 'ACTIVE'}</span>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gray-100 hover:bg-red-50 text-gray-700 hover:text-red-600 border border-transparent hover:border-red-200 transition-all cursor-pointer disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5" />
            )}
            <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};