// apps/customer-portal/src/app/profile/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ChevronRight,
  CreditCard,
  Loader2,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAccount } from '@/context/AccountContext';
import { logoutCustomer } from '@/lib/api';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { PersonalDetailsSection } from '@/components/profile/PersonalDetailsSection';
import { BillingDetailsSection } from '@/components/profile/BillingDetailsSection';
import { SecuritySettingsSection } from '@/components/profile/SecuritySettingsSection';

type TabKey = 'personal' | 'billing' | 'security';

const TABS: {
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'personal', label: 'Personal & Contact', icon: User },
  { key: 'billing', label: 'Billing Information', icon: CreditCard },
  { key: 'security', label: 'Security & Password', icon: ShieldCheck },
];

export default function ProfilePage() {
  const { customerProfile, profileLoading, profileError, refreshProfile } =
    useAccount();
  const [activeTab, setActiveTab] = useState<TabKey>('personal');
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!showSignOutModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !signingOut) {
        setShowSignOutModal(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showSignOutModal, signingOut]);

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    await logoutCustomer();
  };

  return (
    <div className="h-full flex-1 min-h-0 flex flex-col bg-[#f8f9fa] text-gray-900 overflow-hidden">
      {/* Top Subheader: Breadcrumb & Title */}
      <section className="shrink-0 w-full px-4 sm:px-6 lg:px-8 pt-3 pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-gray-400 font-medium mb-0.5">
            <Link
              href="/dashboard"
              className="hover:text-gray-600 transition-colors"
            >
              Customer Portal
            </Link>
            <ChevronRight className="w-3 h-3 text-gray-300" />
            <span className="text-gray-700 font-semibold">
              Profile &amp; Account
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight leading-tight">
            Account Settings &amp; Security
          </h1>
          <p className="text-xs text-gray-500 mt-0.5 max-w-xl">
            Manage your personal profile, contact &amp; billing details, and
            password security.
          </p>
        </div>

        {/* Quick Link back to Hosting Dashboard */}
        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 shadow-2xs transition-all cursor-pointer"
          >
            <span>My Hosting Plans</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#e8702a]" />
          </Link>
        </div>
      </section>

      {/* Main Content Workspace */}
      <main className="flex-1 min-h-0 w-full px-4 sm:px-6 lg:px-8 pb-2.5 flex flex-col gap-3.5 overflow-hidden">
        {profileLoading && !customerProfile ? (
          <div className="flex-1 rounded-3xl border border-gray-200/80 bg-white flex flex-col items-center justify-center gap-3 p-10 shadow-xs">
            <Loader2 className="w-7 h-7 text-[#e8702a] animate-spin" />
            <p className="text-xs font-semibold text-gray-600">
              Loading your live account profile...
            </p>
          </div>
        ) : profileError && !customerProfile ? (
          <div className="flex-1 rounded-3xl border border-red-200/80 bg-white flex flex-col items-center justify-center gap-3 p-10 shadow-xs text-center">
            <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-500">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">
                Unable to load customer profile
              </p>
              <p className="text-xs text-gray-500 mt-1 max-w-md">
                {profileError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => refreshProfile()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#e8702a] hover:bg-[#d2611f] text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Try Again</span>
            </button>
          </div>
        ) : (
          <>
            {/* Top Live Profile Summary Banner */}
            <ProfileHeader />

            {/* Lower Content Area: Hover-Expanding Left Icon Rail + Scrollable Tab Content */}
            <div className="flex-1 min-h-0 flex flex-row gap-3 overflow-hidden">
              <aside
                aria-label="Profile section tabs"
                className="group/rail shrink-0 w-12 sm:w-13 hover:w-56 transition-all duration-300 ease-in-out flex flex-col items-start py-2.5 px-1.5 bg-white border border-gray-200/80 rounded-3xl shadow-xs min-h-0 z-20 overflow-hidden"
              >
                <div className="flex flex-col items-start gap-1.5 w-full">
                  {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`group/btn relative flex items-center w-full h-10 px-2 rounded-xl transition-all cursor-pointer overflow-hidden ${
                          isActive
                            ? 'bg-[#fcf5f1] text-[#e8702a]'
                            : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100/70'
                        }`}
                        aria-label={tab.label}
                        title={tab.label}
                      >
                        <span
                          className={`absolute left-0.5 top-2.5 bottom-2.5 w-[2.5px] rounded-full transition-all ${
                            isActive ? 'bg-[#e8702a]' : 'bg-transparent'
                          }`}
                        />

                        <div className="w-6 h-6 flex items-center justify-center shrink-0 ml-1">
                          <Icon
                            className={`w-4 h-4 transition-transform group-hover/btn:scale-105 ${
                              isActive
                                ? 'text-[#e8702a]'
                                : 'text-gray-400 group-hover/btn:text-gray-700'
                            }`}
                          />
                        </div>

                        <div className="ml-2.5 flex items-center flex-1 min-w-0 opacity-0 group-hover/rail:opacity-100 transition-opacity duration-200 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold truncate ${
                              isActive ? 'text-gray-900' : 'text-gray-600'
                            }`}
                          >
                            {tab.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                  {/* Sign Out Trigger (Opens Confirmation Modal instead of immediate logout) */}
                  <div className="w-full pt-1.5 mt-1 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => setShowSignOutModal(true)}
                      aria-label="Sign Out"
                      title="Sign Out"
                      className="group/signout relative flex items-center w-full h-10 px-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all cursor-pointer overflow-hidden"
                    >
                      <div className="w-6 h-6 flex items-center justify-center shrink-0 ml-1">
                        <LogOut className="w-4 h-4 transition-transform group-hover/signout:scale-105 text-gray-400 group-hover/signout:text-red-600" />
                      </div>

                      <div className="ml-2.5 flex items-center flex-1 min-w-0 opacity-0 group-hover/rail:opacity-100 transition-opacity duration-200 whitespace-nowrap">
                        <span className="text-xs font-semibold truncate text-gray-600 group-hover/signout:text-red-600">
                          Sign Out
                        </span>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex-1 w-full min-h-[40px]" />
              </aside>

              {/* Scrollable Active Tab Workspace */}
              <div className="flex-1 min-w-0 min-h-0 overflow-y-auto pr-1">
                {activeTab === 'personal' && <PersonalDetailsSection />}
                {activeTab === 'billing' && <BillingDetailsSection />}
                {activeTab === 'security' && <SecuritySettingsSection />}
              </div>
            </div>
          </>
        )}
      </main>

      {/* Pinned Bottom Status Bar */}
      <footer className="shrink-0 border-t border-gray-200/80 bg-white/70 backdrop-blur-xs py-2 px-4 sm:px-6 lg:px-8">
        <div className="w-full flex items-center justify-between text-[11px] text-gray-500">
          <div className="flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              Protected Session • Server Salad Cloud Infrastructure
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-3">
            <span className="text-gray-400">Need account assistance?</span>
            <a
              href="mailto:support@serversalad.com"
              className="text-[#e8702a] hover:underline font-medium"
            >
              support@serversalad.com
            </a>
          </div>
        </div>
      </footer>

      {/* Sign Out Confirmation Modal */}
      {showSignOutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-xs p-4"
          onClick={() => {
            if (!signingOut) setShowSignOutModal(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="signout-dialog-title"
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-gray-200/90 shadow-xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200/80 flex items-center justify-center text-red-600 shrink-0">
                  <LogOut className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="signout-dialog-title"
                    className="text-sm font-bold text-gray-900 tracking-tight"
                  >
                    Sign Out of Your Account?
                  </h2>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {customerProfile?.account.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={signingOut}
                onClick={() => setShowSignOutModal(false)}
                aria-label="Close confirmation dialog"
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Your current Customer Portal session will be securely terminated
              and any unsaved profile changes will be discarded. You will need
              to sign in again to continue.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setShowSignOutModal(false)}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-gray-100 hover:bg-gray-200/80 text-gray-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                Stay Signed In
              </button>

              <button
                type="button"
                disabled={signingOut}
                onClick={handleConfirmSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingOut ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Signing out...</span>
                  </>
                ) : (
                  <>
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Yes, Sign Out</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}