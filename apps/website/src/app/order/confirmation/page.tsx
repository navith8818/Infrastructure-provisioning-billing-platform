'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FlaskConical,
  Loader2,
  Receipt,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchOrderById } from '@/lib/orders-api';
import { OrderRecordResponse } from '@/types/order';
import { OrderFlowShell } from '@/components/order/OrderFlowShell';

const CUSTOMER_PORTAL_URL =
  process.env.NEXT_PUBLIC_CUSTOMER_PORTAL_URL || 'http://localhost:3000';

function ConfirmationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');
  const { accessToken, isLoading: authLoading } = useAuth();

  const [order, setOrder] = useState<OrderRecordResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDetails, setShowDetails] = useState(true);

  useEffect(() => {
    if (!authLoading && !accessToken) {
      router.replace('/login');
    }
  }, [authLoading, accessToken, router]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (authLoading || !accessToken) return;
      if (!orderId) {
        setError('Missing order reference. Unable to load confirmation details.');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError('');
      try {
        const data = await fetchOrderById(accessToken, orderId);
        if (active) setOrder(data);
      } catch (err: any) {
        if (active) {
          setError(
            err?.message || 'Order not found or you do not have permission to view it.',
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [authLoading, accessToken, orderId]);

  if (authLoading || isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-center">
        <Loader2 size={28} className="animate-spin text-[#F57E20] mb-3" />
        <p className="text-sm text-white/60">Loading order confirmation...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div
        role="alert"
        className="max-w-xl mx-auto p-8 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-center space-y-4"
      >
        <AlertCircle size={32} className="text-rose-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Order Confirmation Unavailable</h1>
        <p className="text-sm text-rose-200/80">{error || 'Unable to load order.'}</p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-sm font-semibold text-white"
          >
            Back to Home
          </Link>
          <a
            href={CUSTOMER_PORTAL_URL}
            className="px-6 py-2.5 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-sm font-bold text-white"
          >
            Return to Dashboard
          </a>
        </div>
      </div>
    );
  }

  const latestPayment = order.payments?.[0] ?? null;
  const createdDate = new Date(order.createdAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Main Confirmation Header */}
      <section className="rounded-3xl bg-[#121217] border border-white/10 p-7 sm:p-10 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <CheckCircle2 size={32} />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
          Demo Order Confirmed
        </h1>
        <p className="text-sm text-white/60 max-w-lg mx-auto">
          Thank you! Your order has been recorded and your simulated payment completed
          successfully.
        </p>

        {/* Explicit Simulated Payment Notice */}
        <div className="max-w-xl mx-auto mt-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-left flex items-start gap-3">
          <FlaskConical size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-200 leading-relaxed">
            <strong>Simulated Payment Notice:</strong> This payment was processed in demo
            mode. No real money was charged, and no live hosting server has been
            provisioned yet.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="px-6 py-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Receipt size={16} />
            <span>{showDetails ? 'Hide Order Details' : 'View Order'}</span>
          </button>

          <a
            href={CUSTOMER_PORTAL_URL}
            className="px-7 py-3 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-sm font-bold text-white inline-flex items-center gap-2 transition-colors"
          >
            <span>Return to Dashboard</span>
            <ExternalLink size={15} />
          </a>
        </div>
      </section>

      {/* Order & Payment Snapshot Details */}
      {showDetails && (
        <section className="rounded-3xl bg-[#121217] border border-white/10 p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5">
              <span className="text-[11px] uppercase tracking-wider text-white/40 font-semibold block">
                Order Reference
              </span>
              <span className="text-white font-mono font-bold mt-1 block">
                {order.orderNumber}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5">
              <span className="text-[11px] uppercase tracking-wider text-white/40 font-semibold block">
                Simulated Payment Reference
              </span>
              <span className="text-white font-mono font-bold mt-1 block">
                {latestPayment?.paymentRef || 'Pending'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5">
              <span className="text-[11px] uppercase tracking-wider text-white/40 font-semibold block">
                Selected Hosting Service
              </span>
              <span className="text-white font-bold mt-1 block">
                {order.productName || 'Hosting Service'}
              </span>
              <span className="text-xs text-white/50 capitalize">
                {order.billingCycle} billing
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5">
              <span className="text-[11px] uppercase tracking-wider text-white/40 font-semibold block">
                Order Total
              </span>
              <span className="text-white font-bold mt-1 block">
                {order.currency}{' '}
                {order.total.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <span className="text-xs text-white/50">Simulated payment</span>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5">
              <span className="text-[11px] uppercase tracking-wider text-white/40 font-semibold block">
                Payment Status
              </span>
              <span className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <FlaskConical size={12} />
                {latestPayment?.status || order.status}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5">
              <span className="text-[11px] uppercase tracking-wider text-white/40 font-semibold block">
                Provisioning Status
              </span>
              <span className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 text-white/80 border border-white/15">
                <Clock size={12} />
                Demo order created — Awaiting provisioning
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-white/50">
            <span>Created: {createdDate}</span>
            <span>Order Status: {order.status}</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0b0b0e] border border-white/5 space-y-2 text-xs text-white/65">
            <h2 className="text-sm font-bold text-white">Next Steps</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Refreshing this page is safe — it will only display your saved order and
                will never create another payment.
              </li>
              <li>
                Because this was a simulated payment, real server provisioning is
                intentionally paused until a live payment gateway (PayHere) is enabled.
              </li>
              <li>
                You can return to your dashboard or start a new hosting configuration from
                the pricing page.
              </li>
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <OrderFlowShell activeStage="confirmation">
      <Suspense
        fallback={
          <div className="py-24 flex flex-col items-center justify-center text-center">
            <Loader2 size={28} className="animate-spin text-[#F57E20] mb-3" />
            <p className="text-sm text-white/60">Loading order confirmation...</p>
          </div>
        }
      >
        <ConfirmationContent />
      </Suspense>
    </OrderFlowShell>
  );
}
