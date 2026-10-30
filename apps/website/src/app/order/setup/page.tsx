'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ShieldCheck, Loader2 } from 'lucide-react';
import { useOrder } from '@/context/OrderContext';
import { useAuth } from '@/context/AuthContext';

export default function SetupPage() {
  const router = useRouter();
  const { user, accessToken, logout, isLoading: authLoading } = useAuth();
  useEffect(() => {
    if (!authLoading && !accessToken) {
      router.replace('/login');
    }
  }, [authLoading, accessToken, router]);
  const { order, setSetupMode, setMigrationDetails } = useOrder();
  if (authLoading || !accessToken) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-24 text-center">
        <Loader2 size={24} className="animate-spin text-[#e8702a] mb-3" />
        <span className="text-xs text-white/40">Verifying session...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#F57E20]">Hosting Setup</span>
        <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2 mb-3">
          How would you like to get started?
        </h2>
        <p className="text-white/60 text-sm leading-relaxed max-w-xl">
          Choose whether to provision a fresh hosting container or seamlessly migrate an existing website with zero downtime.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

        {/* OPTION A: Start a New Hosting Account */}
        <div
          onClick={() => setSetupMode('new')}
          className={`relative p-8 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between ${order.setupMode === 'new'
            ? 'bg-[#141418] border-[#F57E20] shadow-lg shadow-[#F57E20]/10'
            : 'bg-[#111115] border-white/5 hover:border-white/15'
            }`}
        >
          {order.setupMode === 'new' && (
            <div className="absolute top-5 right-5 bg-[#F57E20] text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
              Recommended
            </div>
          )}
          <div>
            <span className="text-[11px] font-bold tracking-widest uppercase text-[#F57E20] block mb-2">Option A</span>
            <h3 className="text-xl font-bold text-white mb-3">Start a New Hosting Account</h3>
            <p className="text-sm text-white/50 leading-relaxed mb-8">
              Get a clean, high-performance environment provisioned instantly with genuine cPanel & high-speed NVMe storage.
            </p>
          </div>

          <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs font-semibold">
            <span className={order.setupMode === 'new' ? 'text-[#F57E20]' : 'text-white/40'}>
              {order.setupMode === 'new' ? 'Selected' : 'Select option'}
            </span>
            <CheckCircle2 size={18} className={order.setupMode === 'new' ? 'text-[#F57E20]' : 'text-white/20'} />
          </div>
        </div>

        {/* OPTION B: Migrate Existing Hosting */}
        <div
          onClick={() => setSetupMode('migrate')}
          className={`relative p-8 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between ${order.setupMode === 'migrate'
            ? 'bg-[#141418] border-[#F57E20]'
            : 'bg-[#111115] border-white/5 hover:border-white/15'
            }`}
        >
          <div>
            <span className="text-[11px] font-bold tracking-widest uppercase text-[#F57E20] block mb-2">Option B</span>
            <h3 className="text-xl font-bold text-white mb-3">Migrate Existing Hosting</h3>
            <p className="text-sm text-white/50 leading-relaxed mb-8">
              Moving from another host? Our certified migration engineers handle everything for you at zero extra charge with no downtime.
            </p>
          </div>

          <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs font-semibold">
            <span className={order.setupMode === 'migrate' ? 'text-[#F57E20]' : 'text-white/40'}>
              {order.setupMode === 'migrate' ? 'Selected' : 'Select option'}
            </span>
            <CheckCircle2 size={18} className={order.setupMode === 'migrate' ? 'text-[#F57E20]' : 'text-white/20'} />
          </div>
        </div>

      </div>

      {/* Conditionally rendered details for Option B (kept hidden when Option A is active) */}
      {order.setupMode === 'migrate' && (
        <div className="p-6 rounded-3xl bg-[#141419] border border-white/10 space-y-4 animate-fadeIn">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F57E20]">
            <ShieldCheck size={16} /> Free Migration Concierge Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5">Current Website URL</label>
              <input
                type="text"
                placeholder="https://mycurrentsite.com"
                value={order.migrationDetails.sourceUrl}
                onChange={(e) => setMigrationDetails({ sourceUrl: e.target.value })}
                className="w-full bg-[#0a0a0d] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5">Current Host / Control Panel</label>
              <input
                type="text"
                placeholder="e.g. cPanel, Plesk, Bluehost"
                value={order.migrationDetails.cpanelUser}
                onChange={(e) => setMigrationDetails({ cpanelUser: e.target.value })}
                className="w-full bg-[#0a0a0d] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}