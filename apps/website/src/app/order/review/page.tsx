'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
    Globe,
    Mail,
    Layers,
    Database,
    Edit2,
    Lock,
    CheckCircle2,
    Sparkles,
} from 'lucide-react';
import { useOrder } from '@/context/OrderContext';
import { calculateOrderPreview, formatLkr } from '@/lib/order-pricing';

export default function ReviewPage() {
    const router = useRouter();
    const { order } = useOrder();

    if (!order.plan) return null;

    const primaryDomain = order.domains[0]?.name || 'No domain selected';
    const isTrial = order.plan.trial ?? false;
    const preview = calculateOrderPreview(order);

    return (
        <div className="space-y-8">
            {/* Header */}
            <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#F57E20]">Step 5: Review</span>
                <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2 mb-3">
                    Ready to deploy your service?
                </h2>
                <p className="text-white/60 text-sm leading-relaxed max-w-xl">
                    Review the connected products and domain associations below. Once confirmed, proceed to final checkout and instant provisioning.
                </p>
            </div>

            {/* Association Tree Card */}
            <div className="bg-[#121217] border border-white/10 rounded-3xl p-7 relative overflow-hidden">
                {/* Root Domain Header */}
                <div className="flex items-center justify-between pb-6 border-b border-white/10">
                    <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-[#F57E20]/10 border border-[#F57E20]/20 flex items-center justify-center text-[#F57E20]">
                            <Globe size={20} />
                        </div>
                        <div>
                            <span className="text-xs font-semibold text-white/40 uppercase tracking-wider block">
                                Target Primary Domain
                            </span>
                            <span className="text-xl font-bold text-white">{primaryDomain}</span>
                        </div>
                    </div>

                    <button
                        onClick={() => router.push('/order/domain')}
                        className="text-xs font-semibold text-white/50 hover:text-[#F57E20] flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                        <Edit2 size={13} />
                        <span>Change</span>
                    </button>
                </div>

                {/* Connected Services Tree */}
                <div className="pt-6 space-y-3.5">
                    <span className="text-[11px] font-bold text-white/40 uppercase tracking-widest block mb-4">
                        Services to be provisioned:
                    </span>

                    {/* 1. Hosting Container */}
                    <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                        <div className="flex items-center gap-3.5">
                            <div className="w-9 h-9 rounded-xl bg-white/5 text-[#F57E20] flex items-center justify-center">
                                <Layers size={18} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold text-white">{order.plan.name}</span>
                                    <span className="text-xs text-white/50">({order.plan.tagline})</span>
                                    {isTrial && (
                                        <span className="text-[10px] font-bold uppercase tracking-wider bg-[#F57E20]/15 text-[#F57E20] border border-[#F57E20]/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                                            <Sparkles size={10} /> Trial
                                        </span>
                                    )}
                                </div>
                                <span className="text-xs text-white/40 block mt-0.5">
                                    {order.plan.cpu} · {order.plan.storage} · {order.setupMode === 'new' ? 'Clean Install' : 'Migration Concierge'}
                                </span>
                            </div>
                        </div>
                        <span className="text-xs font-bold text-white">
                            LKR {order.plan.priceMonthlyLkr.toLocaleString()}/mo
                        </span>
                    </div>

                    {/* 2. Lifetime SSL Certificate */}
                    <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                        <div className="flex items-center gap-3.5">
                            <div className="w-9 h-9 rounded-xl bg-white/5 text-emerald-400 flex items-center justify-center">
                                <Lock size={18} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-bold text-white">Let’s Encrypt Wildcard SSL</span>
                                    <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                                        Free Lifetime
                                    </span>
                                </div>
                                <span className="text-xs text-white/40 block mt-0.5">
                                    Automated installation and auto-renewal
                                </span>
                            </div>
                        </div>
                        <span className="text-xs font-bold text-emerald-400">Included</span>
                    </div>

                    {/* 3. Spacemail Pro (if configured) */}
                    {order.selectedEmailPlan && (
                        <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                            <div className="flex items-center gap-3.5">
                                <div className="w-9 h-9 rounded-xl bg-white/5 text-[#F57E20] flex items-center justify-center">
                                    <Mail size={18} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-white">{order.selectedEmailPlan.name}</span>
                                        <span className="text-[10px] font-bold uppercase tracking-wider bg-[#F57E20]/15 text-[#F57E20] border border-[#F57E20]/30 px-2 py-0.5 rounded-full">
                                            30-Day Trial
                                        </span>
                                    </div>
                                    <span className="text-xs text-white/40 block mt-0.5">
                                        Assigned to {order.selectedEmailPlan.assignedDomain || primaryDomain} · 5 GB Cloud Storage
                                    </span>
                                </div>
                            </div>
                            <div className="text-right">
                                <span className="text-xs font-bold text-white">LKR 0.00</span>
                                <span className="text-[10px] text-white/40 block">
                                    ${order.selectedEmailPlan.renewalPriceYearlyUsd}/yr after
                                </span>
                            </div>
                        </div>
                    )}

                    {/* 4. Daily AutoBackup (if enabled) */}
                    {order.includeAutoBackup && (
                        <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
                            <div className="flex items-center gap-3.5">
                                <div className="w-9 h-9 rounded-xl bg-white/5 text-[#F57E20] flex items-center justify-center">
                                    <Database size={18} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-white">Daily AutoBackup Suite</span>
                                        <span className="text-[10px] font-bold uppercase tracking-wider bg-white/10 text-white/80 border border-white/10 px-2 py-0.5 rounded-full">
                                            Active
                                        </span>
                                    </div>
                                    <span className="text-xs text-white/40 block mt-0.5">
                                        7-Day rolling snapshot retention with 1-click restore
                                    </span>
                                </div>
                            </div>
                            <span className="text-xs font-bold text-emerald-400">Included</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Order Total Summary Card */}
            {/* Order Total Summary Card */}
            <div className="p-6 rounded-2xl bg-[#09090c] border border-white/10 space-y-2.5 text-xs">
                <div className="flex justify-between text-white/70">
                    <span>Hosting Plan ({preview.billingCycle})</span>
                    <span>{formatLkr(preview.planTotal)}</span>
                </div>
                {preview.domainsTotal > 0 && (
                    <div className="flex justify-between text-white/70">
                        <span>Domains ({order.domains.length})</span>
                        <span>{formatLkr(preview.domainsTotal)}</span>
                    </div>
                )}
                {order.selectedEmailPlan && (
                    <div className="flex justify-between text-white/70">
                        <span>{order.selectedEmailPlan.name}</span>
                        <span>{formatLkr(preview.emailTotal)}</span>
                    </div>
                )}
                {order.includeAutoBackup && (
                    <div className="flex justify-between text-white/70">
                        <span>Daily AutoBackup Suite</span>
                        <span>{formatLkr(preview.backupTotal)}</span>
                    </div>
                )}
                <div className="flex justify-between text-white/70 pt-2 border-t border-white/10">
                    <span>Subtotal</span>
                    <span>{formatLkr(preview.subtotal)}</span>
                </div>
                <div className="flex justify-between text-white/70">
                    <span>One-Time Setup Fee</span>
                    <span>{formatLkr(preview.setupFee)}</span>
                </div>
                <div className="flex justify-between text-white/70">
                    <span>Tax ({preview.taxRatePct}%)</span>
                    <span>{formatLkr(preview.tax)}</span>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-[#F57E20]" />
                        <span className="text-sm font-bold text-white">
                            Total due today
                        </span>
                    </div>
                    <span className="text-xl font-extrabold text-white">
                        {formatLkr(preview.totalDueToday)}
                    </span>
                </div>
            </div>
        </div>
    );
}