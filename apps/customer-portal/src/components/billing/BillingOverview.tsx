'use client';

import React from 'react';
import { DollarSign, AlertCircle, RefreshCw, Gift } from 'lucide-react';
import { Invoice, Subscription } from '@/types/billing';

interface BillingOverviewProps {
  invoices: Invoice[];
  subscriptions: Subscription[];
  creditBalance: number;
}

export function BillingOverview({ invoices, subscriptions, creditBalance }: BillingOverviewProps) {
  const unpaidTotal = invoices
    .filter((inv) => inv.status === 'unpaid' || inv.status === 'overdue')
    .reduce((sum, inv) => sum + inv.outstandingBalance, 0);

  const activeSubsCount = subscriptions.filter((s) => s.status === 'active').length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {/* 1. Outstanding Invoices Card */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-2xs">
        <div className="flex items-center justify-between text-gray-400 mb-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Unpaid Balance</span>
          <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertCircle className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-extrabold text-gray-900">${unpaidTotal.toFixed(2)}</div>
        <span className="text-[11px] text-gray-400 mt-1 block">
          {invoices.filter((i) => i.status === 'unpaid').length} invoices awaiting payment
        </span>
      </div>

      {/* 2. Active Subscriptions */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-2xs">
        <div className="flex items-center justify-between text-gray-400 mb-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Active Subscriptions</span>
          <div className="w-8 h-8 rounded-xl bg-orange-50 text-[#e8702a] flex items-center justify-center">
            <RefreshCw className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-extrabold text-gray-900">{activeSubsCount}</div>
        <span className="text-[11px] text-gray-400 mt-1 block">Recurring cloud services</span>
      </div>

      {/* 3. Account Credits */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-2xs">
        <div className="flex items-center justify-between text-gray-400 mb-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Account Credits</span>
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Gift className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-extrabold text-gray-900">${creditBalance.toFixed(2)}</div>
        <span className="text-[11px] text-gray-400 mt-1 block">Automatically applied to next invoice</span>
      </div>

      {/* 4. Security Status */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-2xs">
        <div className="flex items-center justify-between text-gray-400 mb-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Payment Vault</span>
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>
        <div className="text-sm font-bold text-gray-900">PCI-DSS Level 1</div>
        <span className="text-[11px] text-emerald-600 font-medium mt-1 block">
          ✓ PayHere Hosted Tokenization Active
        </span>
      </div>
    </div>
  );
}