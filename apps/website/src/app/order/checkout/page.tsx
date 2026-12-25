'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useOrder } from '@/context/OrderContext';
import {
  createOrder,
  initiateDemoPayment,
  validateCart,
} from '@/lib/orders-api';
import { BillingDetailsInput, ValidatedCartResponse } from '@/types/order';
import { OrderFlowShell } from '@/components/order/OrderFlowShell';

function generateIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutPage() {
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'bank'>('card');
  const [remarks, setRemarks] = useState('');
  const router = useRouter();
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const { order, isHydrated, setActiveOrderId, setLastValidatedTotal, resetAfterConfirmation } =
    useOrder();

  const [validated, setValidated] = useState<ValidatedCartResponse | null>(null);
  const [isValidating, setIsValidating] = useState(true);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');


  const [billing, setBilling] = useState<BillingDetailsInput>({
    fullName: '',
    email: '',
    companyName: '',
    address: '',
    city: '',
    country: 'Sri Lanka',
  });

  const submitLockRef = useRef(false);
  const orderIdempotencyKeyRef = useRef<string>(generateIdempotencyKey('ord'));
  const paymentIdempotencyKeyRef = useRef<string>(generateIdempotencyKey('pay'));
  const createdOrderIdRef = useRef<string | null>(null);

  // Redirect unauthenticated users to login while preserving cart in localStorage
  useEffect(() => {
    if (!authLoading && !accessToken) {
      router.replace('/login');
    }
  }, [authLoading, accessToken, router]);

  // Prefill billing contact from authenticated account
  useEffect(() => {
    if (user) {
      setBilling((prev) => ({
        ...prev,
        fullName:
          prev.fullName || `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const loadValidatedCart = useCallback(async () => {
    if (!isHydrated || authLoading || !accessToken) return;

    if (order.cartCleared || !order.plan?.id || order.domains.length === 0) {
      setValidated(null);
      setIsValidating(false);
      return;
    }

    setIsValidating(true);
    setError('');
    try {
      const result = await validateCart(order, order.lastValidatedTotal ?? undefined);
      setValidated(result);
      if (result.priceChanged) {
        setError(
          'Product pricing has changed since you visited your cart. Please return to your cart to confirm the updated total.',
        );
      } else {
        setLastValidatedTotal(result.totals.totalDueToday);
      }
    } catch (err: any) {
      setValidated(null);
      setError(err?.message || 'Unable to verify your order total with the server.');
    } finally {
      setIsValidating(false);
    }
  }, [
    isHydrated,
    authLoading,
    accessToken,
    order.cartCleared,
    order.plan?.id,
    order.billingCycle,
    order.setupMode,
    order.domains,
    order.selectedEmailPlan,
    order.includeAutoBackup,
    order.promoCode,
  ]);

  useEffect(() => {
    loadValidatedCart();
  }, [loadValidatedCart]);

  const validateBillingForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (billing.fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billing.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (billing.country.trim().length < 2) {
      errors.country = 'Please enter your country or region.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleDemoPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || !accessToken || !validated) return;

    if (validated.priceChanged) {
      setError(
        'Please return to your cart and confirm the updated price before paying.',
      );
      return;
    }

    if (!validated.demoPaymentsEnabled) {
      setError('Demo payment mode is disabled in this environment.');
      return;
    }

    if (!validateBillingForm()) {
      return;
    }

    submitLockRef.current = true;
    setIsProcessing(true);
    setError('');

    try {
      let targetOrderId = createdOrderIdRef.current || order.activeOrderId || null;
      let authoritativeTotal = validated.totals.totalDueToday;

      if (!targetOrderId) {
        setStatusMessage('Creating your order...');
        const created = await createOrder(
          accessToken,
          order,
          {
            fullName: billing.fullName.trim(),
            email: billing.email.trim().toLowerCase(),
            companyName: billing.companyName?.trim() || undefined,
            address: billing.address?.trim() || undefined,
            city: billing.city?.trim() || undefined,
            country: billing.country.trim(),
          },
          validated.totals.totalDueToday,
          orderIdempotencyKeyRef.current,
        );
        targetOrderId = created.orderNumber;
        authoritativeTotal = created.total;
        createdOrderIdRef.current = created.orderNumber;
        setActiveOrderId(created.orderNumber);
      }

      setStatusMessage('Processing demo payment...');
      const paymentOutcome = await initiateDemoPayment(
        accessToken,
        targetOrderId,
        authoritativeTotal,
        paymentIdempotencyKeyRef.current,
      );

      if (paymentOutcome.payment.status !== 'SIMULATED_SUCCESS') {
        throw new Error('Demo payment did not complete successfully.');
      }

      resetAfterConfirmation();
      router.replace(
        `/order/confirmation?orderId=${encodeURIComponent(
          paymentOutcome.order.orderNumber,
        )}`,
      );
    } catch (err: any) {
      setError(
        err?.message ||
        'Something went wrong while processing the demo payment. No real money was charged.',
      );
      submitLockRef.current = false;
      setIsProcessing(false);
      setStatusMessage('');
    }
  };

  if (authLoading || !accessToken || !isHydrated) {
    return (
      <OrderFlowShell activeStage="checkout">
        <div className="py-24 flex flex-col items-center justify-center text-center">
          <Loader2 size={26} className="animate-spin text-[#F57E20] mb-3" />
          <p className="text-sm text-white/60">Verifying your session...</p>
        </div>
      </OrderFlowShell>
    );
  }

  const isCartEmpty = order.cartCleared || !order.plan?.id || order.domains.length === 0;


  return (
    <OrderFlowShell activeStage="checkout">
      <div className="space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#F57E20]">
            Checkout &amp; Demo Payment
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2">
            Complete your order
          </h1>
          <p className="text-white/60 text-sm mt-2">
            Review your billing details and complete the simulated test payment.
          </p>
        </div>

        {/* Empty cart guard */}
        {!isValidating && isCartEmpty && (
          <div className="p-10 rounded-3xl bg-[#111115] border border-dashed border-white/15 text-center space-y-4">
            <h2 className="text-xl font-bold text-white">No active cart found</h2>
            <p className="text-sm text-white/50">
              Select and configure a hosting service before proceeding to checkout.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Link
                href="/order/cart"
                className="px-6 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white"
              >
                Go to Cart
              </Link>
              <Link
                href="/pricing"
                className="px-6 py-2.5 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-sm font-bold text-white"
              >
                Browse Plans
              </Link>
            </div>
          </div>
        )}

        {/* Loading validation */}
        {isValidating && !isCartEmpty && (
          <div className="p-12 rounded-3xl bg-[#111115] border border-white/10 flex flex-col items-center justify-center text-center">
            <Loader2 size={26} className="animate-spin text-[#F57E20] mb-3" />
            <p className="text-sm text-white">Verifying order total with the server...</p>
          </div>
        )}

        {/* Checkout form */}
        {!isValidating && !isCartEmpty && (
          <form
            onSubmit={handleDemoPayment}
            noValidate
            className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-start"
          >
            {/* Left column: Billing Info + Demo Payment Method */}
            <div className="lg:col-span-2 space-y-6">
              {error && (
                <div
                  role="alert"
                  className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-start gap-3"
                >
                  <AlertCircle size={18} className="text-rose-400 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">Unable to complete checkout</p>
                    <p className="text-xs text-rose-200/80">{error}</p>
                    {validated?.priceChanged && (
                      <Link
                        href="/order/cart"
                        className="inline-block mt-1 text-xs font-bold text-[#F57E20] hover:underline"
                      >
                        Return to Cart to review updated price
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {/* Billing Information */}
              <section className="rounded-3xl bg-[#121217] border border-white/10 p-6 sm:p-7 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">Billing Information</h2>
                  <span className="text-[11px] text-white/40">Required fields marked *</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="billing-fullName"
                      className="block text-xs font-medium text-white/70 mb-1.5"
                    >
                      Full Name *
                    </label>
                    <input
                      id="billing-fullName"
                      type="text"
                      value={billing.fullName}
                      onChange={(e) => {
                        setBilling((p) => ({ ...p, fullName: e.target.value }));
                        setFieldErrors((p) => ({ ...p, fullName: '' }));
                      }}
                      disabled={isProcessing}
                      required
                      className="w-full bg-[#0a0a0d] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20] disabled:opacity-60"
                    />
                    {fieldErrors.fullName && (
                      <p className="text-xs text-rose-400 mt-1">{fieldErrors.fullName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="billing-email"
                      className="block text-xs font-medium text-white/70 mb-1.5"
                    >
                      Email Address *
                    </label>
                    <input
                      id="billing-email"
                      type="email"
                      value={billing.email}
                      onChange={(e) => {
                        setBilling((p) => ({ ...p, email: e.target.value }));
                        setFieldErrors((p) => ({ ...p, email: '' }));
                      }}
                      disabled={isProcessing}
                      required
                      className="w-full bg-[#0a0a0d] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20] disabled:opacity-60"
                    />
                    {fieldErrors.email && (
                      <p className="text-xs text-rose-400 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="billing-country"
                      className="block text-xs font-medium text-white/70 mb-1.5"
                    >
                      Country / Region *
                    </label>
                    <input
                      id="billing-country"
                      type="text"
                      value={billing.country}
                      onChange={(e) => {
                        setBilling((p) => ({ ...p, country: e.target.value }));
                        setFieldErrors((p) => ({ ...p, country: '' }));
                      }}
                      disabled={isProcessing}
                      required
                      className="w-full bg-[#0a0a0d] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20] disabled:opacity-60"
                    />
                    {fieldErrors.country && (
                      <p className="text-xs text-rose-400 mt-1">{fieldErrors.country}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="billing-company"
                      className="block text-xs font-medium text-white/70 mb-1.5"
                    >
                      Company Name (optional)
                    </label>
                    <input
                      id="billing-company"
                      type="text"
                      value={billing.companyName || ''}
                      onChange={(e) =>
                        setBilling((p) => ({ ...p, companyName: e.target.value }))
                      }
                      disabled={isProcessing}
                      className="w-full bg-[#0a0a0d] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20] disabled:opacity-60"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="billing-address"
                      className="block text-xs font-medium text-white/70 mb-1.5"
                    >
                      Billing Address (optional)
                    </label>
                    <input
                      id="billing-address"
                      type="text"
                      value={billing.address || ''}
                      onChange={(e) =>
                        setBilling((p) => ({ ...p, address: e.target.value }))
                      }
                      disabled={isProcessing}
                      className="w-full bg-[#0a0a0d] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20] disabled:opacity-60"
                    />
                  </div>
                </div>
              </section>

              <section className="rounded-3xl bg-[#121217] border border-white/10 p-6 sm:p-7 space-y-5">
                <h2 className="text-lg font-bold text-white">Payment Method</h2>

                {/* Payment Option Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Select payment method">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'card'}
                    onClick={() => setPaymentMethod('card')}
                    className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${paymentMethod === 'card'
                      ? 'bg-[#181411] border-[#F57E20] text-white'
                      : 'bg-[#0b0b0e] border-white/10 text-white/60 hover:border-white/20'
                      }`}
                  >
                    <span className="text-sm font-bold block">Credit / Debit Card</span>
                    <span className="text-xs text-white/50 mt-0.5 block">Visa &amp; Mastercard</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'bank'}
                    onClick={() => setPaymentMethod('bank')}
                    className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${paymentMethod === 'bank'
                      ? 'bg-[#181411] border-[#F57E20] text-white'
                      : 'bg-[#0b0b0e] border-white/10 text-white/60 hover:border-white/20'
                      }`}
                  >
                    <span className="text-sm font-bold block">Bank Transfer</span>
                    <span className="text-xs text-white/50 mt-0.5 block">Manual payment verification</span>
                  </button>
                </div>

                {/* Gateway Mount / Instructions (no raw card fields collected on this server) */}
                {paymentMethod === 'card' ? (
                  <div className="p-5 rounded-2xl bg-[#0b0b0e] border border-dashed border-white/15 space-y-1.5">
                    <p className="text-sm font-semibold text-white">Secure Card Checkout</p>
                    <p className="text-xs text-white/55 leading-relaxed">
                      Card entry will be handled directly by our payment gateway once connected so card numbers and CVV codes never pass through our servers.
                    </p>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-[#0b0b0e] border border-white/10 space-y-1.5">
                    <p className="text-sm font-semibold text-white">Bank Transfer Instructions</p>
                    <p className="text-xs text-white/55 leading-relaxed">
                      After submitting your order, bank transfer instructions and your order reference will be shown for verification.
                    </p>
                  </div>
                )}

                {/* Remarks / Order Notes */}
                <div>
                  <label
                    htmlFor="checkout-remarks"
                    className="block text-xs font-medium text-white/70 mb-1.5"
                  >
                    Remarks / Order Notes (optional)
                  </label>
                  <textarea
                    id="checkout-remarks"
                    rows={3}
                    maxLength={500}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add any setup notes or billing instructions..."
                    className="w-full bg-[#0a0a0d] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F57E20] resize-none"
                  />
                </div>
              </section>
            </div>

            {/* Right column: Authoritative Order Summary */}
            <aside className="rounded-3xl bg-[#121217] border border-white/10 p-6 sm:p-7 space-y-5 lg:sticky lg:top-24">
              <h2 className="text-lg font-bold text-white">Order Summary</h2>

              {validated ? (
                <>
                  <div className="space-y-3 text-xs pb-5 border-b border-white/10">
                    {validated.totals.items.map((item) => (
                      <div key={item.key} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-white font-semibold truncate">{item.label}</p>
                          {item.description && (
                            <p className="text-white/45 text-[11px] mt-0.5">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <span className="text-white font-medium flex-shrink-0">
                          {item.amount === 0
                            ? item.isIncluded
                              ? 'Included'
                              : `${validated.totals.currency} 0.00`
                            : `${validated.totals.currency} ${item.amount.toLocaleString()}`}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2.5 text-sm pb-5 border-b border-white/10">
                    <div className="flex items-center justify-between text-white/70">
                      <span>Subtotal</span>
                      <span className="text-white font-medium">
                        {validated.totals.currency}{' '}
                        {validated.totals.subtotal.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                    {validated.totals.discount > 0 && (
                      <div className="flex items-center justify-between text-emerald-400">
                        <span>Discount</span>
                        <span>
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
                      <span className="text-white font-medium">
                        {validated.totals.currency}{' '}
                        {validated.totals.tax.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-semibold text-white">Total Payable</span>
                      <span className="text-2xl font-extrabold text-white">
                        {validated.totals.currency}{' '}
                        {validated.totals.totalDueToday.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-white/50">
                      Recurring: {validated.totals.currency}{' '}
                      {validated.totals.recurringAmount.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      / {validated.totals.billingCycle === 'annual' ? 'year' : 'month'}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      isProcessing ||
                      validated.priceChanged ||
                      !validated.demoPaymentsEnabled
                    }
                    className="w-full py-3.5 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#121217] focus:ring-[#F57E20]"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>{statusMessage || 'Processing demo payment...'}</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={16} />
                        <span>Pay Now (Demo)</span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-center text-white/45">
                    Simulated transaction · Recorded as{' '}
                    <span className="font-mono text-white/70">SIMULATED_SUCCESS</span>
                  </p>
                </>
              ) : (
                <p className="text-xs text-white/50">
                  Unable to load verified order summary. Return to your cart and try again.
                </p>
              )}
            </aside>
          </form>
        )}
      </div>
    </OrderFlowShell>
  );
}
