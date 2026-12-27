"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  AlertCircle,
  Plus,
  Minus,
} from "lucide-react";
import { useOrder } from "@/context/OrderContext";
import { apiFetch } from "@/lib/api";
import { HostingProduct } from "@/types/order";

const ANNUAL_MONTHS_CHARGED = 10; // Matches backend pricing.util.ts (2 months free)

const FAQS = [
  {
    q: "Can I switch between monthly and annual billing later?",
    a: "Yes, you can upgrade, downgrade, or switch between billing cycles anytime from your account dashboard with pro-rated billing.",
  },
  {
    q: "How does the 14-day money-back guarantee work?",
    a: "If you are not completely satisfied with our performance or service within the first 14 days, contact our support team for a full refund—no questions asked.",
  },
  {
    q: "Do you offer free website migrations?",
    a: "Absolutely! Our migration specialists will seamlessly transfer your cPanel accounts, databases, files, and emails with zero downtime completely free of charge.",
  },
  {
    q: "Where are your data centers located?",
    a: "Our primary high-speed enterprise NVMe data centers are located in London, UK, connected directly to major global Internet Exchanges with low-latency routing.",
  },
  {
    q: "What payment methods do you accept?",
    a: "We accept Visa, MasterCard, American Express, PayPal, and local payments via PayHere in Sri Lankan Rupees (LKR).",
  },
];

function PricingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectPlan } = useOrder();

  const category: "SHARED" | "VPS" =
    searchParams.get("type")?.toLowerCase() === "vps" ? "VPS" : "SHARED";

  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("annual");
  const [plans, setPlans] = useState<HostingProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Fetch published plans from PostgreSQL via GET /catalog/products?type=...
  useEffect(() => {
    let active = true;

    async function loadPlans() {
      setIsLoading(true);
      setError("");

      try {
        const result = await apiFetch<
          HostingProduct[] | { success?: boolean; data?: HostingProduct[] }
        >(`/catalog/products?type=${category}`);

        const list = Array.isArray(result) ? result : result?.data;
        if (!Array.isArray(list)) {
          throw new Error("Invalid catalog response from server.");
        }

        if (active) {
          setPlans(list.filter((p) => p.type === category).slice(0, 3));
        }
      } catch (err: any) {
        if (active) {
          setPlans([]);
          setError(
            err?.message ||
            "Unable to load hosting plans right now. Please try again."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadPlans();

    return () => {
      active = false;
    };
  }, [category]);

  const handleCategoryChange = (next: "SHARED" | "VPS") => {
    if (next === category) return;
    router.replace(`/pricing?type=${next === "VPS" ? "vps" : "web"}`, {
      scroll: false,
    });
  };

    const handleChoosePlan = (plan: HostingProduct) => {
    if (plan.isAvailable === false) return;
    selectPlan(plan, billingPeriod);
    router.push("/order/setup");
  };

  const featuredOrFirstPlan =
    plans.find((p) => p.isPopular && p.isAvailable !== false) ??
    plans.find((p) => p.isAvailable !== false) ??
    null;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white tracking-[-0.02em] selection:bg-[#e8702a]/30">
      <main className="pt-36 sm:pt-44 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
        {/* Glow Effects */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-[#e8702a]/10 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute top-40 right-10 w-[400px] h-[300px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />

        {/* Hero Title & Toggles */}
        <div className="text-center max-w-3xl mx-auto mb-14 relative z-10">
          <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight leading-[1.1] mb-5">
            High-Performance Cloud Hosting with{" "}
            <span className="font-playfair italic font-normal text-[#e8702a]">
              Zero Surprise Fees
            </span>
          </h1>
          <p className="text-base sm:text-lg text-white/60 leading-relaxed max-w-2xl mx-auto">
            100% genuine licensed software, pure NVMe cloud performance, and
            complimentary 24/7 technical care on every tier.
          </p>

          {/* Toggle Controls */}
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
            {/* Web Hosting / VPS Hosting Toggle */}
            <div
              role="group"
              aria-label="Hosting Category"
              className="inline-flex items-center gap-3.5 bg-[#141417] p-2 px-4 rounded-full border border-white/10 shadow-xl"
            >
              <button
                type="button"
                onClick={() => handleCategoryChange("SHARED")}
                className={`text-xs font-semibold cursor-pointer transition-colors ${category === "SHARED"
                    ? "text-white"
                    : "text-white/40 hover:text-white/70"
                  }`}
              >
                Web Hosting
              </button>

              <button
                type="button"
                onClick={() =>
                  handleCategoryChange(category === "SHARED" ? "VPS" : "SHARED")
                }
                className="relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out bg-[#e8702a] focus:outline-none focus:ring-2 focus:ring-[#e8702a]/60"
                aria-label="Toggle between Web Hosting and VPS Hosting"
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${category === "VPS" ? "translate-x-6" : "translate-x-0"
                    }`}
                />
              </button>

              <button
                type="button"
                onClick={() => handleCategoryChange("VPS")}
                className={`text-xs font-semibold cursor-pointer transition-colors ${category === "VPS"
                    ? "text-white"
                    : "text-white/40 hover:text-white/70"
                  }`}
              >
                VPS Hosting
              </button>
            </div>

            {/* Monthly / Annually Toggle */}
            <div
              role="group"
              aria-label="Billing Cycle"
              className="inline-flex items-center gap-3.5 bg-[#141417] p-2 px-4 rounded-full border border-white/10 shadow-xl"
            >
              <button
                type="button"
                onClick={() => setBillingPeriod("monthly")}
                className={`text-xs font-semibold cursor-pointer transition-colors ${billingPeriod === "monthly"
                    ? "text-white"
                    : "text-white/40 hover:text-white/70"
                  }`}
              >
                Monthly
              </button>

              <button
                type="button"
                onClick={() =>
                  setBillingPeriod(
                    billingPeriod === "monthly" ? "annual" : "monthly"
                  )
                }
                className="relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out bg-[#e8702a] focus:outline-none focus:ring-2 focus:ring-[#e8702a]/60"
                aria-label="Toggle Billing Cycle"
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${billingPeriod === "annual" ? "translate-x-6" : "translate-x-0"
                    }`}
                />
              </button>

              <button
                type="button"
                onClick={() => setBillingPeriod("annual")}
                className="flex items-center gap-2 cursor-pointer"
              >
                <span
                  className={`text-xs font-semibold transition-colors ${billingPeriod === "annual"
                      ? "text-white"
                      : "text-white/40 hover:text-white/70"
                    }`}
                >
                  Annually
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#e8702a] text-white shadow-sm shadow-[#e8702a]/30">
                  2 MONTHS FREE
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <Loader2 size={28} className="animate-spin text-[#e8702a] mb-3" />
            <p className="text-sm text-white/60">
              Loading {category === "VPS" ? "VPS" : "Web Hosting"} plans...
            </p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && error && (
          <div
            role="alert"
            className="max-w-xl mx-auto p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-center space-y-2 mb-16"
          >
            <AlertCircle size={24} className="text-rose-400 mx-auto" />
            <p className="text-sm font-semibold text-rose-200">{error}</p>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && plans.length === 0 && (
          <div className="max-w-xl mx-auto p-8 rounded-2xl bg-[#121216] border border-white/10 text-center mb-16">
            <p className="text-sm text-white/60">
              No {category === "VPS" ? "VPS" : "Web Hosting"} plans are currently
              published.
            </p>
          </div>
        )}

        {/* 3 Dynamic Plan Cards from PostgreSQL */}
        {!isLoading && !error && plans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 max-w-6xl mx-auto mb-20 relative z-10">
            {plans.map((plan) => {
              const monthly = Number(plan.priceMonthlyLkr);
              const annualTotal = monthly * ANNUAL_MONTHS_CHARGED;
              const displayedMonthly =
                billingPeriod === "annual"
                  ? Math.round(annualTotal / 12)
                  : monthly;
              const isFeatured = Boolean(plan.isPopular);

              return (
                <div
                  key={plan.id}
                  className={`relative rounded-[32px] p-8 sm:p-9 flex flex-col justify-between transition-all duration-300 shadow-2xl ${isFeatured
                      ? "bg-gradient-to-b from-[#1a120c] via-[#141215] to-[#121216] border-2 border-[#e8702a] shadow-[0_0_50px_rgba(232,112,42,0.18)] md:scale-[1.02] z-20 hover:-translate-y-2"
                      : "bg-[#121216] border border-white/10 hover:border-white/20 hover:-translate-y-1.5"
                    }`}
                >
                  {isFeatured && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#e8702a] text-white text-[10px] font-black uppercase tracking-widest px-4 py-1 rounded-full shadow-lg shadow-[#e8702a]/30">
                      MOST POPULAR
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${isFeatured
                            ? "text-[#e8702a] bg-[#e8702a]/15 border-[#e8702a]/30"
                            : "text-white/50 bg-white/5 border-white/5"
                          }`}
                      >
                        {plan.type === "VPS" ? "VPS Tier" : "Web Hosting Tier"}
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold text-white tracking-tight mb-2">
                      {plan.name}
                    </h3>
                    <p className="text-sm text-white/55 min-h-[44px] leading-relaxed">
                      {plan.tagline}
                    </p>

                    <div className="mt-6 pb-6 border-b border-white/10">
                      <div className="flex items-baseline gap-1.5">
                        <span
                          className={`text-4xl sm:text-5xl font-black tracking-tight ${isFeatured ? "text-[#e8702a]" : "text-white"
                            }`}
                        >
                          LKR {displayedMonthly.toLocaleString()}
                        </span>
                        <span className="text-sm text-white/50">/month</span>
                      </div>
                      <p className="text-xs text-white/40 mt-2 font-medium">
                        {billingPeriod === "annual"
                          ? `billed as LKR ${annualTotal.toLocaleString()}/year (2 months free)`
                          : `LKR ${annualTotal.toLocaleString()}/year when billed annually`}
                      </p>
                    </div>

                    <ul className="py-6 space-y-3.5 text-xs text-white/75">
                      {plan.features.map((feat, i) => (
                        <li key={i} className="flex items-center gap-3">
                          <CheckCircle2
                            size={16}
                            className="text-[#e8702a] flex-shrink-0"
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4">
                                        <button
                      type="button"
                      disabled={plan.isAvailable === false}
                      onClick={() => handleChoosePlan(plan)}
                      className={`w-full rounded-full font-bold text-xs tracking-wider uppercase transition-all hover:scale-[1.01] active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${isFeatured
                          ? "py-4 bg-[#e8702a] hover:bg-[#d2611f] text-white shadow-lg shadow-[#e8702a]/30"
                          : "py-3.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white"
                        }`}
                    >
                      {plan.isAvailable === false
                        ? "Currently Unavailable"
                        : `Order ${plan.name}`}
                    </button>
                    <p className="text-[11px] text-center text-white/40 mt-2.5 font-medium">
                      14-Day Money Back Guarantee
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* FAQ Section */}
        <section className="max-w-4xl mx-auto mb-20">
          <div className="text-center mb-12">
            <h2 className="text-[#e8702a] font-semibold tracking-wide uppercase text-xs mb-3">
              Answers
            </h2>
            <h3 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Frequently Asked Questions
            </h3>
          </div>

          <div className="space-y-4">
            {FAQS.map((faq, i) => {
              const isOpen = openFaqIndex === i;
              return (
                <div
                  key={i}
                  className={`border rounded-2xl transition-all duration-300 overflow-hidden ${isOpen
                      ? "border-[#e8702a]/40 bg-[#161414]"
                      : "border-white/10 bg-[#111114] hover:border-white/20"
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : i)}
                    className="w-full flex items-center justify-between p-5 sm:p-6 text-left cursor-pointer"
                  >
                    <span
                      className={`font-semibold text-base sm:text-lg transition-colors pr-6 ${isOpen ? "text-[#e8702a]" : "text-white"
                        }`}
                    >
                      {faq.q}
                    </span>
                    <div
                      className={`flex-shrink-0 ml-4 transition-transform duration-300 ${isOpen ? "rotate-180 text-[#e8702a]" : "text-white/40"
                        }`}
                    >
                      {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                    </div>
                  </button>
                  <div
                    className={`px-5 sm:px-6 overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? "max-h-40 pb-6 opacity-100" : "max-h-0 opacity-0"
                      }`}
                  >
                    <p className="text-white/60 leading-relaxed text-sm">
                      {faq.a}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Enterprise CTA Banner */}
        <div className="rounded-[32px] bg-gradient-to-r from-[#e8702a] to-[#d2611f] p-8 sm:p-12 text-center relative overflow-hidden shadow-2xl">
          <div className="relative z-10 max-w-2xl mx-auto">
            <h3 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
              Need custom infrastructure for an enterprise project?
            </h3>
            <p className="text-white/90 text-sm sm:text-base leading-relaxed mb-8">
              From dedicated private clusters to hybrid multi-region CDN routing,
              speak with our cloud engineers for a tailored configuration.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                disabled={!featuredOrFirstPlan}
                onClick={() =>
                  featuredOrFirstPlan && handleChoosePlan(featuredOrFirstPlan)
                }
                className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white text-[#e8702a] font-bold text-sm hover:bg-gray-100 transition-all shadow-lg hover:scale-[1.02] active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Get Started Today
              </button>
              <a
                href="mailto:sales@serversalad.com"
                className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-black/20 hover:bg-black/30 text-white font-bold text-sm border border-white/20 transition-all cursor-pointer"
              >
                Contact Enterprise Sales
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-[#e8702a]" />
        </div>
      }
    >
      <PricingPageContent />
    </Suspense>
  );
}