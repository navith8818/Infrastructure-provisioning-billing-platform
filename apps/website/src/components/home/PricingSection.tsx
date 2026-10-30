'use client';

import { useRouter } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { useOrder } from '@/context/OrderContext';
import { HostingProduct } from '@/types/order';

interface PricingSectionProps {
  products: HostingProduct[];
}

export function PricingSection({ products }: PricingSectionProps) {
  const router = useRouter();
  const { selectPlan } = useOrder();

  const handleChoosePlan = (product: HostingProduct) => {
    selectPlan(product);
    router.push('/order/setup');
  };

  return (
    <section className="bg-[#0a0a0a] py-24 sm:py-32 relative overflow-hidden border-t border-white/5">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-[#F57E20] font-semibold tracking-wide uppercase text-sm mb-3">Pricing</h2>
          <h3 className="text-4xl sm:text-5xl font-bold text-white tracking-tight leading-tight">
            Simple, Transparent Pricing
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {products.map((plan) => {
            const isVps = plan.type === 'VPS';
            return (
              <div
                key={plan.id}
                className={`rounded-[32px] p-10 relative border transition-all ${
                  isVps
                    ? 'bg-gradient-to-b from-[#1a1310] to-[#111111] border-[#F57E20]/40 shadow-xl'
                    : 'bg-[#111111] border-white/10 hover:border-white/20'
                }`}
              >
                {isVps && (
                  <div className="absolute top-0 right-10 -translate-y-1/2 bg-[#F57E20] text-white text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wide">
                    Most Popular
                  </div>
                )}
                <h4 className="text-2xl font-bold text-white mb-2">{plan.name}</h4>
                <p className="text-white/50 text-sm mb-8">{plan.tagline}</p>
                <div className="flex items-baseline gap-2 mb-8 pb-8 border-b border-white/10">
                  <span className="text-5xl font-bold text-white">
                    LKR {plan.priceMonthlyLkr.toLocaleString()}
                  </span>
                  <span className="text-white/50">/month</span>
                </div>

                <ul className="space-y-4 mb-10">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="flex items-center gap-3 text-white/80 text-sm">
                      <CheckCircle2 size={18} className="text-[#F57E20] flex-shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => handleChoosePlan(plan)}
                  className={`w-full py-4 rounded-full font-semibold transition-all hover:scale-[1.01] active:scale-95 cursor-pointer ${
                    isVps
                      ? 'bg-[#F57E20] hover:bg-[#E06C12] text-white'
                      : 'bg-white/5 hover:bg-white/10 border border-white/10 text-white'
                  }`}
                >
                  {isVps ? 'Deploy Server' : 'Get Started'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}