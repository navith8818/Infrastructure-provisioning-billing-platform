'use client';

import React, { useEffect, useState } from 'react';
import { Mail, Check, ChevronDown, ShieldCheck, Sparkles } from 'lucide-react';
import { useOrder } from '@/context/OrderContext';
import { apiFetch } from '@/lib/api';
import { EmailPlan } from '@/types/order';

interface EmailPlanResponse {
  id: string;
  name: string;
  mailboxCount: number;
  storageGb: number;
  aliasesCount: number;
  trialDays: number;
  renewalPriceYearlyUsd: number;
  priceLkr: number;
}

export default function EmailPage() {
  const { order, setEmailPlan } = useOrder();
  const [plans, setPlans] = useState<EmailPlanResponse[]>([]);
  const isSelected = order.selectedEmailPlan !== null;

  // Fetch email add-ons from API_CONTRACT: GET /catalog/addons/email-plans
  useEffect(() => {
    apiFetch<EmailPlanResponse[]>('/catalog/addons/email-plans')
      .then((data) => setPlans(data))
      .catch(() => {
        // Fallback default from API_CONTRACT.md
        setPlans([
          {
            id: 'spacemail-pro',
            name: 'Spacemail Pro',
            mailboxCount: 1,
            storageGb: 5,
            aliasesCount: 10,
            trialDays: 30,
            renewalPriceYearlyUsd: 11.76,
            priceLkr: 0,
          },
        ]);
      });
  }, []);

  const activePlanTemplate = plans[0] || {
    id: 'spacemail-pro',
    name: 'Spacemail Pro',
    mailboxCount: 1,
    storageGb: 5,
    aliasesCount: 10,
    trialDays: 30,
    renewalPriceYearlyUsd: 11.76,
    priceLkr: 0,
  };

  const handleTogglePlan = () => {
    if (isSelected) {
      setEmailPlan(null);
    } else {
      const defaultDomain = order.domains[0]?.name || null;
      setEmailPlan({
        id: activePlanTemplate.id,
        name: activePlanTemplate.name,
        mailboxCount: activePlanTemplate.mailboxCount,
        storageGb: activePlanTemplate.storageGb,
        aliasesCount: activePlanTemplate.aliasesCount,
        trialDays: activePlanTemplate.trialDays,
        renewalPriceYearlyUsd: activePlanTemplate.renewalPriceYearlyUsd,
        priceLkr: activePlanTemplate.priceLkr,
        assignedDomain: defaultDomain,
      });
    }
  };

  const handleDomainChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (order.selectedEmailPlan) {
      setEmailPlan({
        ...order.selectedEmailPlan,
        assignedDomain: e.target.value,
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#F57E20]">Step 3: Email</span>
        <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2 mb-3">
          Connect my email
        </h2>
        <p className="text-white/60 text-sm leading-relaxed max-w-xl">
          Use Spacemail to create and manage professional email accounts with your domain. Simple, spam-free, and secure.
        </p>
      </div>

      {/* Spacemail Pro Card */}
      <div
        onClick={handleTogglePlan}
        className={`p-7 rounded-3xl border transition-all cursor-pointer relative ${
          isSelected
            ? 'bg-[#141418] border-[#F57E20] shadow-lg shadow-[#F57E20]/10'
            : 'bg-[#111115] border-white/5 hover:border-white/15'
        }`}
      >
        {/* Top Row: Icon + Name + Trial Badge + Applied Status */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F57E20]/10 border border-[#F57E20]/30 flex items-center justify-center text-[#F57E20]">
              <Mail size={18} />
            </div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-white">{activePlanTemplate.name}</h3>
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#F57E20]/15 text-[#F57E20] border border-[#F57E20]/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles size={11} /> Trial
              </span>
            </div>
          </div>

          {isSelected && (
            <span className="text-xs font-bold text-[#F57E20] flex items-center gap-1.5 bg-[#F57E20]/10 px-3 py-1 rounded-full border border-[#F57E20]/20">
              <Check size={14} className="stroke-[3]" /> Applied
            </span>
          )}
        </div>

        {/* Feature Specs */}
        <ul className="space-y-2 text-xs text-white/70 mb-6 pl-1">
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            {activePlanTemplate.mailboxCount} mailbox per domain
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            {activePlanTemplate.storageGb} GB of cloud storage per mailbox
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            {activePlanTemplate.aliasesCount} custom aliases included
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            Anti-Spam &amp; Advanced Phishing Protection
          </li>
        </ul>

        {/* Pricing Info */}
        <div className="pt-4 border-t border-white/10 flex items-baseline justify-between">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white">LKR 0.00</span>
              <span className="text-xs text-white/50 font-medium">for {activePlanTemplate.trialDays} days</span>
            </div>
            <span className="text-[11px] text-white/40 block mt-0.5">
              ${activePlanTemplate.renewalPriceYearlyUsd}/yr after trial · Cancel anytime
            </span>
          </div>

          <button
            type="button"
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              isSelected
                ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30'
                : 'bg-[#F57E20] text-white hover:bg-[#E06C12]'
            }`}
          >
            {isSelected ? 'Remove' : 'Select Plan'}
          </button>
        </div>
      </div>

      {/* Domain Assignment Selector (Visible only when Spacemail is selected) */}
      {isSelected && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between text-xs text-white/70">
            <span className="font-semibold flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#F57E20]" /> Assign mailbox to domain:
            </span>
            <button
              onClick={() => setEmailPlan(null)}
              className="text-white/40 hover:text-white transition-colors cursor-pointer"
            >
              Clear selection
            </button>
          </div>

          <div className="bg-[#121217] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-sm font-bold text-white">
                {order.selectedEmailPlan?.assignedDomain || 'No domain assigned'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-white/40 font-mono">⇄</span>
              <div className="relative">
                <select
                  value={order.selectedEmailPlan?.assignedDomain || ''}
                  onChange={handleDomainChange}
                  className="appearance-none bg-[#1a1a22] border border-white/15 rounded-xl px-4 py-2 pr-9 text-xs font-semibold text-white focus:outline-none focus:border-[#F57E20] cursor-pointer"
                >
                  {order.domains.map((dom, i) => (
                    <option key={i} value={dom.name}>
                      {dom.name} (Spacemail Pro - LKR 0.00)
                    </option>
                  ))}
                  {order.domains.length === 0 && (
                    <option value="">No domains connected</option>
                  )}
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/50"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}