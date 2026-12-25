'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  Layers,
  Loader2,
  Mail,
  RefreshCw,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useOrder } from '@/context/OrderContext';
import { validateCart } from '@/lib/orders-api';
import { ValidatedCartResponse } from '@/types/order';
import { OrderFlowShell } from '@/components/order/OrderFlowShell';

export default function CartPage() {
  const router = useRouter();
  const {
    order,
    isHydrated,
    setBillingCycle,
    setLastValidatedTotal,
    clearCart,
  } = useOrder();

  const [validated, setValidated] = useState<ValidatedCartResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [priceConfirmed, setPriceConfirmed] = useState(false);
  const [isProceeding, setIsProceeding] = useState(false);
  const proceedLockRef = useRef(false);

  const isCartEmpty = order.cartCleared || !order.plan?.id || order.domains.length === 0;

  const runValidation = useCallback(async () => {
    if (!isHydrated) return;

    if (order.cartCleared || !order.plan?.id || order.domains.length === 0) {
      setValidated(null);
      setIsLoading(false);
      setError('');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const result = await validateCart(
        order,
        order.lastValidatedTotal ?? undefined,
      );
      setValidated(result);
      if (result.priceChanged) {
        setPriceConfirmed(false);
      } else {
        setPriceConfirmed(true);
        setLastValidatedTotal(result.totals.totalDueToday);
      }
    } catch (err: any) {
      setValidated(null);
      setError(
        err?.message ||
          'We could not validate your cart against the live catalog. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [isHydrated, order.cartCleared, order.plan?.id, order.billingCycle, order.setupMode, order.domains, order.selectedEmailPlan, order.includeAutoBackup, order.promoCode]);

  useEffect(() => {
    runValidation();
  }, [runValidation]);

  const handleConfirmUpdatedPrice = () => {
    if (!validated) return;
    setLastValidatedTotal(validated.totals.totalDueToday);
    setPriceConfirmed(true);
  };

  const handleRemoveItem = () => {
    clearCart();
    setValidated(null);
    setError('');
  };

  const handleGoToCheckout = () => {
    if (proceedLockRef.current || !validated || !validated.valid) return;
    if (validated.priceChanged && !priceConfirmed) {
      setError('Please review and confirm the updated price before proceeding to checkout.');
      return;
    }

    proceedLockRef.current = true;
    setIsProceeding(true);
    setLastValidatedTotal(validated.totals.totalDueToday);
    router.push('/order/checkout');
  };

  const canProceed =
    Boolean(validated?.valid) &&
    !isLoading &&
    !error &&
    (!validated?.priceChanged || priceConfirmed) &&
    !isProceeding;

  return (
    <OrderFlowShell activeStage="cart">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#F57E20]">
              Your Order Cart
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2">
              Review your selected service
            </h1>
            <p className="text-white/60 text-sm mt-2">
              Pricing and availability are verified directly against our catalog before checkout.
            </p>
          </div>

          <Link
            href="/pricing"
            className="text-xs font-semibold text-white/70 hover:text-white transition-colors inline-flex items-center gap-1.5 w-fit"
          >
            Continue Shopping
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* Loading state while hydrating or validating */}
        {(!isHydrated || isLoading) && !isCartEmpty && (
          <div className="p-12 rounded-3xl bg-[#111115] border border-white/10 flex flex-col items-center justify-center text-center">
            <Loader2 size={28} className="animate-spin text-[#F57E20] mb-3" />
            <p className="text-sm font-medium text-white">Validating cart &amp; live pricing...</p>
            <p className="text-xs text-white/40 mt-1">Checking product availability with the server</p>
          </div>
        )}

        {/* Empty Cart State */}
        {isHydrated && isCartEmpty && (
          <div className="p-10 sm:p-14 rounded-3xl bg-[#111115] border border-dashed border-white/15 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
              <ShoppingCart size={26} />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-xl font-bold text-white">Your cart is empty</h2>
              <p className="text-sm text-white/50">
                {order.domains.length === 0 && !order.cartCleared
                  ? 'Please connect at least one domain in the setup wizard before proceeding to checkout.'
                  : 'Browse our hosting plans to configure your next cloud service.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              {!order.cartCleared && order.plan?.id && (
                <button
                  type="button"
                  onClick={() => router.push('/order/domain')}
                  className="px-6 py-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white cursor-pointer transition-colors"
                >
                  Back to Setup
                </button>
              )}
              <Link
                href="/pricing"
                className="px-7 py-3 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-sm font-bold text-white transition-colors"
              >
                Browse Hosting Plans
              </Link>
            </div>
          </div>
        )}

        {/* Validation Error State */}
        {!isLoading && !isCartEmpty && error && (
          <div
            role="alert"
            className="p-6 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle size={20} className="text-rose-400 flex-shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-rose-200">Cart validation failed</h2>
                <p className="text-xs text-rose-200/80 mt-1">{error}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={runValidation}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} /> Retry
              </button>
              <Link
                href="/pricing"
                className="px-4 py-2 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-xs font-bold text-white"
              >
                Choose Plan
              </Link>
            </div>
          </div>
        )}

        {/* Validated Cart Layout */}
        {!isLoading && !isCartEmpty && validated && (
          <>
            {/* Price Change Notice */}
            {validated.priceChanged && !priceConfirmed && (
              <div
                role="alert"
                className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle size={20} className="text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-amber-200">
                      Catalog price has changed
                    </p>
                    <p className="text-xs text-amber-200/80 mt-0.5">
                      The previous total was{' '}
                      <strong>
                        {validated.totals.currency}{' '}
                        {Number(validated.previousExpectedTotal ?? 0).toLocaleString()}
                      </strong>
                      . The updated server-verified total is{' '}
                      <strong>
                        {validated.totals.currency}{' '}
                        {validated.totals.totalDueToday.toLocaleString()}
                      </strong>
                      . Please confirm before proceeding.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmUpdatedPrice}
                  className="px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold cursor-pointer flex-shrink-0 transition-colors"
                >
                  Confirm Updated Price
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-start">
              {/* Left Column: Selected Hosting Item & Configuration */}
              <div className="lg:col-span-2 space-y-5">
                <section className="rounded-3xl bg-[#121217] border border-white/10 p-6 sm:p-7 space-y-6">
                  {/* Product Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-white/10">
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#F57E20]/10 border border-[#F57E20]/25 flex items-center justify-center text-[#F57E20] flex-shrink-0">
                        <Layers size={20} />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-xl font-bold text-white">
                            {validated.product.name}
                          </h2>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                            {validated.product.type}
                          </span>
                          {validated.product.trial && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F57E20]/15 text-[#F57E20] border border-[#F57E20]/30">
                              Trial
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-white/50 mt-1">
                          {validated.product.tagline}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleRemoveItem}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/50 hover:text-rose-400 transition-colors cursor-pointer w-fit"
                    >
                      <Trash2 size={14} />
                      <span>Remove Item</span>
                    </button>
                  </div>

                  {/* Resource Specs & Billing Cycle */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1">
                      <span className="text-white/40 uppercase tracking-wider font-semibold text-[10px]">
                        Resources
                      </span>
                      <p className="text-white font-semibold">{validated.product.cpu}</p>
                      <p className="text-white/70">{validated.product.storage}</p>
                      <p className="text-white/50">
                        Up to {validated.product.domainsAllowed} domain(s)
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-2">
                      <span className="text-white/40 uppercase tracking-wider font-semibold text-[10px] block">
                        Billing Cycle
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setBillingCycle('monthly')}
                          className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                            order.billingCycle === 'monthly'
                              ? 'bg-[#F57E20] text-white border-[#F57E20]'
                              : 'bg-[#0b0b0e] text-white/60 border-white/10 hover:text-white'
                          }`}
                        >
                          Monthly
                        </button>
                        <button
                          type="button"
                          onClick={() => setBillingCycle('annual')}
                          className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                            order.billingCycle === 'annual'
                              ? 'bg-[#F57E20] text-white border-[#F57E20]'
                              : 'bg-[#0b0b0e] text-white/60 border-white/10 hover:text-white'
                          }`}
                        >
                          Annual (Save)
                        </button>
                      </div>
                      <span className="text-[11px] text-white/40 block">
                        Setup Mode:{' '}
                        <span className="text-white/75 font-medium">
                          {validated.configuration.setupMode === 'new'
                            ? 'New Hosting Account'
                            : 'Website Migration'}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Configured Domains & Add-ons */}
                  <div className="space-y-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/40 block">
                      Connected Domains &amp; Add-ons
                    </span>

                    {validated.totals.items.map((item) => (
                      <div
                        key={item.key}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-white/[0.02] border border-white/5"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center text-[#F57E20] flex-shrink-0 mt-0.5">
                            {item.key.startsWith('domain-') ? (
                              <Globe size={15} />
                            ) : item.key.startsWith('email-') ? (
                              <Mail size={15} />
                            ) : item.key.startsWith('addon-') ? (
                              <Database size={15} />
                            ) : (
                              <Layers size={15} />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-white">{item.label}</p>
                            {item.description && (
                              <p className="text-xs text-white/45 mt-0.5">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-left sm:text-right pl-11 sm:pl-0 flex-shrink-0">
                          <span className="text-sm font-bold text-white">
                            {item.amount === 0
                              ? item.isIncluded
                                ? 'Included'
                                : `${validated.totals.currency} 0.00`
                              : `${validated.totals.currency} ${item.amount.toLocaleString()}`}
                          </span>
                          {item.recurringAmount !== undefined &&
                            item.recurringAmount > 0 &&
                            item.amount === 0 && (
                              <span className="block text-[11px] text-white/40">
                                Then {validated.totals.currency}{' '}
                                {item.recurringAmount.toLocaleString()}/
                                {item.billingInterval === 'annual' ? 'yr' : 'mo'}
                              </span>
                            )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Secondary Actions */}
                  <div className="pt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => router.push('/order/review')}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-white/70 hover:text-white px-4 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer transition-colors"
                    >
                      <ArrowLeft size={14} />
                      <span>Back to Setup</span>
                    </button>

                    <Link
                      href="/pricing"
                      className="text-xs font-semibold text-white/60 hover:text-[#F57E20] transition-colors"
                    >
                      Change Plan / Continue Shopping
                    </Link>
                  </div>
                </section>
              </div>

              {/* Right Column: Order Summary */}
              <aside className="rounded-3xl bg-[#121217] border border-white/10 p-6 sm:p-7 space-y-5 lg:sticky lg:top-24">
                <h2 className="text-lg font-bold text-white">Order Summary</h2>

                <div className="space-y-3 text-sm pb-5 border-b border-white/10">
                  <div className="flex items-center justify-between text-white/70">
                    <span>Subtotal</span>
                    <span className="font-medium text-white">
                      {validated.totals.currency}{' '}
                      {validated.totals.subtotal.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>

                  {validated.totals.setupFee > 0 && (
                    <div className="flex items-center justify-between text-white/70">
                      <span>One-time Setup Fee</span>
                      <span className="font-medium text-white">
                        {validated.totals.currency}{' '}
                        {validated.totals.setupFee.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  )}

                  {validated.totals.discount > 0 && (
                    <div className="flex items-center justify-between text-emerald-400">
                      <span>Discount ({validated.totals.promoApplied})</span>
                      <span className="font-medium">
                        -{validated.totals.currency}{' '}
                        {validated.totals.discount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-white/70">
                    <span>Taxes</span>
                    <span className="font-medium text-white">
                      {validated.totals.currency}{' '}
                      {validated.totals.tax.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-white">Total Due Today</span>
                    <span className="text-2xl font-extrabold text-white">
                      {validated.totals.currency}{' '}
                      {validated.totals.totalDueToday.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-white/50">
                    Recurring renewal: {validated.totals.currency}{' '}
                    {validated.totals.recurringAmount.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    / {validated.totals.billingCycle === 'annual' ? 'year' : 'month'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleGoToCheckout}
                  disabled={!canProceed}
                  className="w-full py-3.5 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#121217] focus:ring-[#F57E20]"
                >
                  {isProceeding ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Proceeding...</span>
                    </>
                  ) : (
                    <>
                      <span>Go to Checkout</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>

                <div className="flex items-start gap-2 text-[11px] text-white/45 pt-1">
                  <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>
                    Server-verified totals. Next step uses a simulated demo payment — no real card details are required.
                  </span>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </OrderFlowShell>
  );
}
