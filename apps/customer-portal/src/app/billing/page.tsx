'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Download,
  FileText,
  CreditCard,
  RefreshCw,
  Gift,
  Building2,
  Receipt,
} from 'lucide-react';
import {
  INITIAL_INVOICES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_BILLING_ADDRESS,
  INITIAL_SUBSCRIPTIONS,
} from '@/data/mockBillingData';
import { BillingOverview } from '@/components/billing/BillingOverview';
import { InvoicesList } from '@/components/billing/InvoicesList';
import { PaymentMethodsList } from '@/components/billing/PaymentMethodsList';

type BillingTab = 'invoices' | 'transactions' | 'subscriptions' | 'payment-methods' | 'billing-details' | 'discounts';

export default function BillingPage() {
  const [activeTab, setActiveTab] = useState<BillingTab>('invoices');
  const [invoices, setInvoices] = useState(INITIAL_INVOICES);
  const [paymentMethods, setPaymentMethods] = useState(INITIAL_PAYMENT_METHODS);
  const [creditBalance] = useState(25.0);

  const billingTabs = [
    { id: 'invoices' as BillingTab, label: 'Invoices & Statements', icon: FileText, count: invoices.length },
    { id: 'payment-methods' as BillingTab, label: 'Payment Methods', icon: CreditCard, count: paymentMethods.length },
    { id: 'subscriptions' as BillingTab, label: 'Hosting Subscriptions', icon: RefreshCw, count: INITIAL_SUBSCRIPTIONS.length },
    { id: 'transactions' as BillingTab, label: 'Transactions', icon: Receipt },
    { id: 'billing-details' as BillingTab, label: 'Billing Details', icon: Building2 },
    { id: 'discounts' as BillingTab, label: 'Credits & Discounts', icon: Gift },
  ];

  return (
    <div className="h-full flex-1 flex flex-col bg-[#f8f9fa] text-gray-900 overflow-hidden">
      {/* Subheader */}
      <section className="shrink-0 w-full px-6 pt-4 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium mb-1">
            <Link href="/" className="hover:text-gray-600 transition-colors">Customer Portal</Link>
            <ChevronRight className="w-3 h-3 text-gray-300" />
            <span className="text-gray-700 font-semibold">Billing & Financial Hub</span>
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            Billing & Invoices Management
          </h1>
        </div>

        <button
          type="button"
          onClick={() => alert('Exporting consolidated statements...')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 shadow-2xs transition-all cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#e8702a]" />
          <span>Export Statement</span>
        </button>
      </section>

      {/* Main Grid */}
      <main className="flex-1 w-full px-6 pb-6 flex flex-col gap-4 overflow-hidden">
        {/* KPI Row */}
        <BillingOverview
          invoices={invoices}
          subscriptions={INITIAL_SUBSCRIPTIONS}
          creditBalance={creditBalance}
        />

        {/* Left Side Icon Rail + Active Tab Panel */}
        <div className="flex-1 min-h-0 flex flex-row gap-3 overflow-hidden">
          {/* Rail */}
          <aside className="shrink-0 w-12 sm:w-14 flex flex-col items-center py-3 bg-white border border-gray-200/80 rounded-3xl shadow-xs">
            <div className="flex flex-col items-center gap-2">
              {billingTabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    title={tab.label}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                      isActive ? 'bg-[#fcf5f1] text-[#e8702a]' : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active View Container */}
          <section className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {activeTab === 'invoices' && (
              <InvoicesList
                invoices={invoices}
                onSelectInvoice={(inv) => alert(`Selected ${inv.invoiceNumber}`)}
                onPayInvoice={(inv) => {
                  setInvoices((prev) =>
                    prev.map((i) => (i.id === inv.id ? { ...i, status: 'paid', outstandingBalance: 0 } : i))
                  );
                }}
              />
            )}
            {activeTab === 'payment-methods' && (
              <PaymentMethodsList
                methods={paymentMethods}
                onAddNew={() => alert('PayHere Hosted Tokenization Modal Triggered')}
                onDelete={(id) => setPaymentMethods((prev) => prev.filter((p) => p.id !== id))}
              />
            )}
            {activeTab !== 'invoices' && activeTab !== 'payment-methods' && (
              <div className="bg-white rounded-3xl border border-gray-200/80 p-8 flex-1 flex items-center justify-center text-gray-400 text-sm font-medium">
                {billingTabs.find((t) => t.id === activeTab)?.label} Module Active
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}