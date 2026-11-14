'use client';

import React, { useState } from 'react';
import { Invoice } from '@/types/billing';
import { Download, CreditCard, Eye, FileText } from 'lucide-react';

interface InvoicesListProps {
  invoices: Invoice[];
  onSelectInvoice: (invoice: Invoice) => void;
  onPayInvoice: (invoice: Invoice) => void;
}

export function InvoicesList({ invoices, onSelectInvoice, onPayInvoice }: InvoicesListProps) {
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all');

  const filtered = invoices.filter((inv) => {
    if (filter === 'unpaid') return inv.status === 'unpaid' || inv.status === 'overdue';
    if (filter === 'paid') return inv.status === 'paid';
    return true;
  });

  return (
    <div className="bg-white rounded-3xl border border-gray-200/80 shadow-xs flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Table Filter Header */}
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {(['all', 'unpaid', 'paid'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition-all cursor-pointer ${
                filter === tab
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table Body */}
      <div className="flex-1 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50/75 border-b border-gray-100 text-gray-400 font-semibold uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3">Invoice</th>
              <th className="px-6 py-3">Issue Date</th>
              <th className="px-6 py-3">Due Date</th>
              <th className="px-6 py-3">Total Amount</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((inv) => (
              <tr key={inv.id} className="hover:bg-gray-50/50 transition-colors">
                <td className="px-6 py-3.5 font-bold text-gray-900 flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-gray-400" />
                  {inv.invoiceNumber}
                </td>
                <td className="px-6 py-3.5 text-gray-500">{inv.date}</td>
                <td className="px-6 py-3.5 text-gray-500">{inv.dueDate}</td>
                <td className="px-6 py-3.5 font-bold text-gray-900">${inv.total.toFixed(2)}</td>
                <td className="px-6 py-3.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      inv.status === 'paid'
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        : 'bg-rose-50 text-rose-600 border border-rose-100'
                    }`}
                  >
                    {inv.status}
                  </span>
                </td>
                <td className="px-6 py-3.5 text-right space-x-2">
                  <button
                    onClick={() => onSelectInvoice(inv)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                    title="View Details"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {inv.status !== 'paid' && (
                    <button
                      onClick={() => onPayInvoice(inv)}
                      className="px-3 py-1 rounded-full text-xs font-bold bg-[#e8702a] hover:bg-[#d2611f] text-white shadow-2xs transition-all cursor-pointer"
                    >
                      Pay Now
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}