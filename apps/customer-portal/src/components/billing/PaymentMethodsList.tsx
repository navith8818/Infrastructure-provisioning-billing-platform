'use client';

import React from 'react';
import { PaymentMethod } from '@/types/billing';
import { CreditCard, Trash2, CheckCircle2, ShieldCheck, Plus } from 'lucide-react';

interface PaymentMethodsListProps {
  methods: PaymentMethod[];
  onAddNew: () => void;
  onDelete: (id: string) => void;
}

export function PaymentMethodsList({ methods, onAddNew, onDelete }: PaymentMethodsListProps) {
  return (
    <div className="bg-white rounded-3xl border border-gray-200/80 p-6 shadow-xs space-y-5">
      <div className="flex items-center justify-between pb-4 border-b border-gray-100">
        <div>
          <h2 className="text-base font-bold text-gray-900">Saved Payment Methods</h2>
          <p className="text-xs text-gray-500">
            Tokenized cards are securely vaulted by PayHere. No raw numbers or CVVs are stored on our servers.
          </p>
        </div>
        <button
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-gray-900 hover:bg-black text-white transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Card</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {methods.map((method) => (
          <div
            key={method.id}
            className={`p-4 rounded-2xl border flex items-center justify-between transition-all ${
              method.isDefault ? 'border-[#e8702a] bg-orange-50/20' : 'border-gray-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-600">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-gray-900 uppercase">
                    {method.brand} •••• {method.last4}
                  </span>
                  {method.isDefault && (
                    <span className="text-[10px] font-bold uppercase bg-[#e8702a]/10 text-[#e8702a] px-2 py-0.5 rounded-md">
                      Default
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-400 block mt-0.5">
                  Expires {method.expMonth}/{method.expYear} · {method.cardholderName}
                </span>
              </div>
            </div>

            <button
              onClick={() => onDelete(method.id)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
              title="Remove Card"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-2 text-xs text-gray-400">
        <ShieldCheck className="w-4 h-4 text-emerald-600" />
        <span>PCI-DSS Level 1 Encrypted Vault · 256-bit SSL Handshake</span>
      </div>
    </div>
  );
}