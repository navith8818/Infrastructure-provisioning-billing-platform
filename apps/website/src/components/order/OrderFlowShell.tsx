'use client';

import React from 'react';
import Link from 'next/link';
import { X, ShoppingCart, CreditCard, CheckCircle2 } from 'lucide-react';

interface OrderFlowShellProps {
  activeStage: 'cart' | 'checkout' | 'confirmation';
  children: React.ReactNode;
}

const STAGES: Array<{
  id: 'cart' | 'checkout' | 'confirmation';
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'cart', label: 'Cart', icon: ShoppingCart },
  { id: 'checkout', label: 'Checkout', icon: CreditCard },
  { id: 'confirmation', label: 'Confirmation', icon: CheckCircle2 },
];

export function OrderFlowShell({ activeStage, children }: OrderFlowShellProps) {
  const activeIdx = STAGES.findIndex((s) => s.id === activeStage);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans flex flex-col">
      {/* Top Bar matching Server Salad setup aesthetic */}
      <header className="sticky top-0 z-40 h-16 border-b border-white/10 bg-[#09090c]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-[#F57E20] rounded-lg"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 256 256"
                fill="#e8702a"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
              </svg>
              <span className="font-bold text-base sm:text-lg text-white tracking-tight">
                Server Salad
              </span>
            </Link>
            <span className="hidden sm:inline-flex text-[11px] font-semibold text-[#F57E20] bg-[#F57E20]/10 px-2.5 py-0.5 rounded-full border border-[#F57E20]/20 capitalize">
              {activeStage}
            </span>
          </div>

          {/* Stage Progress Indicator */}
          <nav aria-label="Checkout progress" className="hidden md:flex items-center gap-2">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isCompleted = idx < activeIdx;
              const isCurrent = idx === activeIdx;

              return (
                <React.Fragment key={stage.id}>
                  <div
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      isCurrent
                        ? 'bg-[#F57E20]/15 text-[#F57E20] border-[#F57E20]/40'
                        : isCompleted
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : 'bg-white/[0.03] text-white/40 border-white/10'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{stage.label}</span>
                  </div>
                  {idx < STAGES.length - 1 && (
                    <span
                      className={`w-6 h-[2px] rounded-full ${
                        idx < activeIdx ? 'bg-emerald-500/50' : 'bg-white/10'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {/* Dedicated Exit-to-Home Control */}
          <Link
            href="/"
            aria-label="Exit to home page"
            title="Exit to home"
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/70 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-[#F57E20]"
          >
            <X size={18} />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {children}
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-white/5 py-5 px-4 sm:px-6 lg:px-8 text-center text-xs text-white/40">
        Server Salad Cloud Services &copy; {new Date().getFullYear()} · Demo checkout environment — no real financial transactions are processed.
      </footer>
    </div>
  );
}
