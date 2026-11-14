'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { X, Check, ArrowLeft, ArrowRight, Layers } from 'lucide-react';
import { OrderProvider, useOrder } from '@/context/OrderContext';

const STEPS = [
  { id: 'setup', label: 'Get started', path: '/order/setup' },
  { id: 'domain', label: 'Domain', path: '/order/domain' },
  { id: 'email', label: 'Email', path: '/order/email' },
  { id: 'backup', label: 'Auto backup', path: '/order/backup' },
  { id: 'review', label: 'Review', path: '/order/review' },
];

function OrderLayoutContent({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { order } = useOrder();
  const domains = order?.domains ?? [];
  const currentPlan = order?.plan ?? { name: 'Hosting Plan', tagline: '' };
  const isDomainStep = pathname.includes('/order/domain');
  const isNextDisabled = isDomainStep && order.domains.length === 0;
  const currentIdx = STEPS.findIndex((s) => pathname.includes(s.id));

  const handleNext = () => {
    if (currentIdx < STEPS.length - 1) {
      router.push(STEPS[currentIdx + 1].path);
    } else {
      router.push('/order/checkout');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="relative w-full max-w-[1240px] h-[92vh] min-h-[640px] bg-[#0e0e11] border border-white/10 rounded-[28px] flex flex-col overflow-hidden text-white font-sans">

        {/* Top Bar */}
        <div className="h-16 px-8 border-b border-white/5 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-bold text-lg text-white">Server Salad</span>
            <span className="text-xs font-semibold text-[#F57E20] bg-[#F57E20]/10 px-2 py-0.5 rounded-full border border-[#F57E20]/20">
              Setup
            </span>
          </div>
          <button
            onClick={() => router.push('/')}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 flex items-center justify-center text-white/60 hover:text-white transition-all cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Center Container: Left Stepper + Right Content */}
        <div className="flex-1 flex overflow-hidden">
          <aside className="w-[280px] border-r border-white/5 p-8 flex flex-col justify-between flex-shrink-0 bg-[#0b0b0e]">
            <div>
              <div className="flex items-start gap-3 mb-8 pb-6 border-b border-white/5">
                <div className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#F57E20] flex-shrink-0">
                  <Layers size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-white text-[15px]">{order.plan.name}</h4>
                  <span className="text-xs text-white/40 block mt-0.5">{order.plan.tagline}</span>
                </div>
              </div>

              {/* Steps Vertical Timeline with Dynamic Orange Connector Line */}
              <div className="pl-1 space-y-0">
                {STEPS.map((step, idx) => {
                  const isCompleted = idx < currentIdx;
                  const isCurrent = idx === currentIdx;
                  const isClickable = idx <= currentIdx;
                  const isLast = idx === STEPS.length - 1;

                  return (
                    <div
                      key={step.id}
                      onClick={() => isClickable && router.push(step.path)}
                      className={`flex items-start gap-3.5 group ${isClickable ? 'cursor-pointer' : 'cursor-not-allowed opacity-45'
                        }`}
                    >
                      {/* Left Column: Circle Node + Dedicated Connector Line */}
                      <div className="flex flex-col items-center flex-shrink-0">
                        {/* Step Circle Node */}
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 z-10 ${isCurrent
                            ? 'bg-[#F57E20] text-white shadow-lg shadow-[#F57E20]/30'
                            : isCompleted
                              ? 'bg-[#18110b] text-[#F57E20] border border-[#F57E20]/60'
                              : 'bg-[#141418] text-white/40 border border-white/10'
                            }`}
                        >
                          {isCompleted ? (
                            <Check size={14} className="stroke-[3]" />
                          ) : (
                            <span>{idx + 1}</span>
                          )}
                        </div>

                        {/* Connector line between steps: turns orange when previous step is completed */}
                        {!isLast && (
                          <div
                            className={`w-[2px] h-4 my-0.5 rounded-full transition-colors duration-300 ${idx < currentIdx ? 'bg-[#F57E20]' : 'bg-white/10'
                              }`}
                          />
                        )}
                      </div>

                      {/* Step Text Label + 'In progress' Pill */}
                      <div className="pt-1.5 flex flex-col">
                        <span
                          className={`text-[14px] font-semibold transition-colors leading-tight ${isCurrent
                            ? 'text-white'
                            : isCompleted
                              ? 'text-white/80 group-hover:text-white'
                              : 'text-white/40'
                            }`}
                        >
                          {step.label}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] text-[#F57E20] font-medium tracking-wide mt-1">
                            In progress
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 text-xs text-white/50">
              <span className="text-white font-medium block mb-1">Need setup assistance?</span>
              24/7 technical concierge available.
            </div>
          </aside>

          <main className="flex-1 overflow-y-auto p-8 sm:p-12 flex flex-col justify-between">
            <div className="max-w-[740px] w-full mx-auto">{children}</div>
          </main>
        </div>

        {/* Bottom Navigation Bar */}
        <div className="h-20 px-8 border-t border-white/5 bg-[#09090c] flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/')}
              className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs">
              <span className="text-white/60">Configuring:</span>
              <span className="bg-white/5 text-white font-medium px-2.5 py-0.5 rounded-full border border-white/10">
                1 {order.plan.name}
              </span>
              {order.domains.map((d, i) => (
                <span key={i} className="bg-white/5 text-white/90 px-2 py-0.5 rounded-full border border-white/10 text-[11px]">
                  {d.name}
                </span>
              ))}
              {order.selectedEmailPlan && (
                <span className="bg-[#F57E20]/10 text-[#F57E20] font-medium px-2.5 py-0.5 rounded-full border border-[#F57E20]/20 text-[11px]">
                  1 {order.selectedEmailPlan.name}
                </span>
              )}
              {order.includeAutoBackup && (
                <span className="bg-white/5 text-white/90 px-2 py-0.5 rounded-full border border-white/10 text-[11px]">
                  Auto-Backup
                </span>
              )}
            </div>
          </div>

          <button
            onClick={handleNext}
            disabled={isNextDisabled}
            className="px-8 py-3 rounded-full text-sm font-bold bg-[#F57E20] hover:bg-[#E06C12] text-white flex items-center gap-2 transition-all cursor-pointer"
          >
            <span>{currentIdx === STEPS.length - 1 ? 'Proceed to Checkout' : 'Continue'}</span>
            <ArrowRight size={16} />
          </button>
        </div>

      </div>
    </div>
  );
}
export default function OrderLayout({ children }: { children: React.ReactNode }) {
  return (
    <OrderProvider>
      <OrderLayoutContent>{children}</OrderLayoutContent>
    </OrderProvider>
  );
}