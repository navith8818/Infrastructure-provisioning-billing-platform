'use client';

import React from 'react';
import { Database, ShieldCheck, Check, Clock, RefreshCw } from 'lucide-react';
import { useOrder } from '@/context/OrderContext';

export default function BackupPage() {
    const { order, toggleAutoBackup } = useOrder();
    const isEnabled = order.includeAutoBackup ?? true;
    if (!order.plan) return null;

    return (
        <div className="space-y-8">
            {/* Header */}
            <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#F57E20]">Step 4: Protection</span>
                                <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-2 mb-3 flex flex-wrap items-center gap-3">
                    <span>Automated Cloud Backups</span>
                    <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-white/60 border border-white/10">
                        Optional
                    </span>
                </h2>
                <p className="text-white/60 text-sm leading-relaxed max-w-xl">
                    Never risk losing your codebase or MySQL database. Daily snapshot retention stored safely offsite with instant 1-click restore.
                </p>
            </div>

            {/* Feature Card */}
            <div
                onClick={toggleAutoBackup}
                className={`p-7 rounded-3xl border transition-all cursor-pointer relative ${isEnabled
                        ? 'bg-[#141418] border-[#F57E20] shadow-lg shadow-[#F57E20]/10'
                        : 'bg-[#111115] border-white/5 hover:border-white/15'
                    }`}
            >
                <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-[#F57E20]/10 border border-[#F57E20]/30 flex items-center justify-center text-[#F57E20]">
                            <Database size={18} />
                        </div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold text-white">Daily AutoBackup Suite</h3>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#F57E20]/15 text-[#F57E20] border border-[#F57E20]/30 px-2.5 py-0.5 rounded-full">
                                Included
                            </span>
                        </div>
                    </div>

                    {isEnabled && (
                        <span className="text-xs font-bold text-[#F57E20] flex items-center gap-1.5 bg-[#F57E20]/10 px-3 py-1 rounded-full border border-[#F57E20]/20">
                            <Check size={14} className="stroke-[3]" /> Enabled
                        </span>
                    )}
                </div>

                <ul className="space-y-2.5 text-xs text-white/70 mb-6 pl-1">
                    <li className="flex items-center gap-2.5">
                        <Clock size={15} className="text-[#F57E20] flex-shrink-0" />
                        Automated daily incremental snapshots (7-day rolling retention)
                    </li>
                    <li className="flex items-center gap-2.5">
                        <RefreshCw size={15} className="text-[#F57E20] flex-shrink-0" />
                        Instant 1-click full site and database rollback
                    </li>
                    <li className="flex items-center gap-2.5">
                        <ShieldCheck size={15} className="text-[#F57E20] flex-shrink-0" />
                        Offsite immutable cloud storage protected from ransomware
                    </li>
                </ul>

                <div className="pt-4 border-t border-white/10 flex items-baseline justify-between">
                    <div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold text-white">LKR 750.00</span>
                            <span className="text-xs text-white/50 font-medium">/month</span>
                        </div>
                        <span className="text-[11px] text-white/40 block mt-0.5">
                            Included at no extra charge with your {order.plan.name} package
                        </span>
                    </div>

                    <button
                        type="button"
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${isEnabled
                                ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30'
                                : 'bg-[#F57E20] text-white hover:bg-[#E06C12]'
                            }`}
                    >
                        {isEnabled ? 'Disable' : 'Enable Backup'}
                    </button>
                </div>
            </div>
        </div>
    );
}