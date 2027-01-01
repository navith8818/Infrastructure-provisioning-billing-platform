'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Printer } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AdminButton } from '@/components/ui/AdminButton';

export default function PrintableInvoicePage() {
  const params = useParams<{ id: string }>();
  const [inv, setInv] = useState<any | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!params?.id) return;
    apiFetch<{ success: boolean; data: any }>(`/admin/invoices/${params.id}`)
      .then((res) => setInv(res.data))
      .catch((err: any) => setError(err.message || 'Unable to load invoice.'));
  }, [params?.id]);

  if (error) {
    return (
      <div className="p-8 text-center text-xs text-rose-600">{error}</div>
    );
  }

  if (!inv) {
    return (
      <div className="p-8 text-center text-xs text-gray-500">
        Preparing printable invoice...
      </div>
    );
  }

  const fmt = (n: number) =>
    `${inv.currency} ${Number(n || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const customerName =
    inv.customerSnapshot?.fullName ||
    `${inv.customer.firstName} ${inv.customer.lastName}`.trim();
  const customerEmail = inv.customerSnapshot?.email || inv.customer.email;

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6 print:bg-white print:p-0">
      <div className="max-w-3xl mx-auto mb-4 flex justify-end print:hidden">
        <AdminButton
          variant="primary"
          size="sm"
          icon={<Printer size={14} />}
          onClick={() => window.print()}
        >
          Print / Save PDF
        </AdminButton>
      </div>

      <article className="max-w-3xl mx-auto bg-white border border-gray-200 rounded-2xl p-8 sm:p-10 print:border-0 print:rounded-none space-y-8">
        <header className="flex items-start justify-between border-b border-gray-200 pb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Server Salad</h1>
            <p className="text-xs text-gray-500 mt-1">Cloud Infrastructure &amp; Hosting</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Invoice
            </p>
            <p className="text-lg font-mono font-bold text-gray-900">
              {inv.invoiceNumber}
            </p>
            <p className="text-xs font-semibold text-[#e8702a] mt-1">{inv.status}</p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 text-xs">
          <div>
            <p className="text-[11px] font-semibold uppercase text-gray-400 mb-1">
              Billed To
            </p>
            <p className="font-bold text-gray-900">{customerName}</p>
            <p className="text-gray-600">{customerEmail}</p>
          </div>
          <div className="text-right space-y-1">
            <p className="text-gray-600">
              Issued: <strong>{new Date(inv.issuedAt).toLocaleDateString()}</strong>
            </p>
            <p className="text-gray-600">
              Due: <strong>{new Date(inv.dueDate).toLocaleDateString()}</strong>
            </p>
            {inv.service?.domain && (
              <p className="text-gray-600">
                Service: <strong>{inv.service.domain}</strong>
              </p>
            )}
          </div>
        </section>

        <table className="w-full text-xs">
          <thead>
            <tr className="border-b-2 border-gray-200 text-gray-500 uppercase text-[11px]">
              <th className="py-2 text-left">Description</th>
              <th className="py-2 text-center">Qty</th>
              <th className="py-2 text-right">Unit Price</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {inv.lineItems.map((item: any) => (
              <tr key={item.id}>
                <td className="py-3 text-gray-900">{item.description}</td>
                <td className="py-3 text-center text-gray-600">{item.quantity}</td>
                <td className="py-3 text-right text-gray-600">{fmt(item.unitPrice)}</td>
                <td className="py-3 text-right font-semibold text-gray-900">
                  {fmt(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="flex justify-end">
          <div className="w-64 space-y-2 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{fmt(inv.subtotal)}</span>
            </div>
            {inv.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span>-{fmt(inv.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>Tax ({inv.taxRatePct}%)</span>
              <span>{fmt(inv.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-gray-900 pt-2 border-t border-gray-200">
              <span>Total</span>
              <span>{fmt(inv.amount)}</span>
            </div>
            <div className="flex justify-between text-xs font-semibold text-gray-700">
              <span>Balance Due</span>
              <span>{fmt(inv.outstandingBalance)}</span>
            </div>
          </div>
        </section>

        {inv.notes && (
          <footer className="pt-4 border-t border-gray-200 text-xs text-gray-500">
            <strong className="text-gray-700">Notes:</strong> {inv.notes}
          </footer>
        )}
      </article>
    </div>
  );
}