'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Printer } from 'lucide-react';
import { fetchCustomerInvoiceDetail } from '@/lib/billing-api';
import type { CustomerInvoiceDetail } from '@/types/billing';

function formatMoney(amount: number, currency = 'LKR') {
  return `${currency} ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function CustomerInvoicePrintPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [invoice, setInvoice] = useState<CustomerInvoiceDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    fetchCustomerInvoiceDetail(id)
      .then((data) => setInvoice(data))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Unable to load invoice.'),
      );
  }, [id]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6 text-sm text-rose-600">
        {error}
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6 text-sm text-gray-500">
        Preparing printable invoice...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white py-8 px-4 overflow-y-auto flex-1">
      <div className="max-w-3xl mx-auto mb-4 flex justify-end print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#e8702a] hover:bg-[#d2611f] text-white text-xs font-semibold cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          Print / Save as PDF
        </button>
      </div>

      <div className="max-w-3xl mx-auto bg-white rounded-2xl print:rounded-none border border-gray-200 print:border-0 shadow-sm print:shadow-none p-8 sm:p-10 space-y-8 text-gray-900">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-gray-200 pb-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">
              Server Salad <span className="text-[#e8702a] italic">Cloud</span>
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Cloud Hosting &amp; Infrastructure Billing
            </p>
          </div>
          <div className="sm:text-right">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Invoice
            </div>
            <div className="text-xl font-extrabold text-gray-900">
              {invoice.invoiceNumber}
            </div>
            <div className="mt-1 inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-gray-300 text-gray-700">
              {invoice.status}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          <div>
            <div className="font-semibold uppercase tracking-wider text-gray-400 mb-1">
              Billed To
            </div>
            <div className="font-semibold text-sm text-gray-900">
              {invoice.customerSnapshot?.name ||
                `${invoice.customer.firstName} ${invoice.customer.lastName}`.trim()}
            </div>
            <div className="text-gray-600">
              {invoice.customerSnapshot?.email || invoice.customer.email}
            </div>
          </div>
          <div className="sm:text-right space-y-1">
            <div>
              <span className="text-gray-500">Issue Date: </span>
              <span className="font-medium">{formatDate(invoice.issuedAt)}</span>
            </div>
            <div>
              <span className="text-gray-500">Due Date: </span>
              <span className="font-medium">{formatDate(invoice.dueDate)}</span>
            </div>
            {invoice.paidAt && (
              <div>
                <span className="text-gray-500">Paid Date: </span>
                <span className="font-medium">{formatDate(invoice.paidAt)}</span>
              </div>
            )}
            {invoice.service?.domain && (
              <div>
                <span className="text-gray-500">Service: </span>
                <span className="font-medium">{invoice.service.domain}</span>
              </div>
            )}
          </div>
        </div>

        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-y border-gray-200 bg-gray-50 text-[11px] uppercase text-gray-500">
              <th className="py-2.5 px-3 text-left">Description</th>
              <th className="py-2.5 px-3 text-right">Qty</th>
              <th className="py-2.5 px-3 text-right">Unit Price</th>
              <th className="py-2.5 px-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {invoice.lineItems.map((li) => (
              <tr key={li.id}>
                <td className="py-3 px-3 text-gray-800">{li.description}</td>
                <td className="py-3 px-3 text-right text-gray-600">{li.quantity}</td>
                <td className="py-3 px-3 text-right text-gray-600 whitespace-nowrap">
                  {formatMoney(li.unitPrice, invoice.currency)}
                </td>
                <td className="py-3 px-3 text-right font-medium text-gray-900 whitespace-nowrap">
                  {formatMoney(li.lineTotal, invoice.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-full max-w-xs space-y-1.5 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatMoney(invoice.subtotal, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Discount</span>
              <span>-{formatMoney(invoice.discountAmount, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Tax ({invoice.taxRatePct}%)</span>
              <span>{formatMoney(invoice.taxAmount, invoice.currency)}</span>
            </div>
            <div className="flex justify-between font-bold text-sm text-gray-900 pt-2 border-t border-gray-200">
              <span>Total</span>
              <span>{formatMoney(invoice.amount, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Paid</span>
              <span>{formatMoney(invoice.paidAmount, invoice.currency)}</span>
            </div>
            <div className="flex justify-between font-semibold text-gray-900 pt-1 border-t border-gray-100">
              <span>Balance Due</span>
              <span>{formatMoney(invoice.outstandingBalance, invoice.currency)}</span>
            </div>
          </div>
        </div>

        {invoice.notes && (
          <div className="pt-4 border-t border-gray-200 text-xs text-gray-600">
            <div className="font-semibold text-gray-800 mb-1">Notes</div>
            <p className="whitespace-pre-wrap">{invoice.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}