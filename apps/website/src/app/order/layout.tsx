"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  X,
  Check,
  ArrowLeft,
  ArrowRight,
  Layers,
  AlertCircle,
  ShoppingCart,
} from "lucide-react";
import { useOrder } from "@/context/OrderContext";

const STEPS = [
  { id: "setup", label: "Get started", path: "/order/setup" },
  { id: "domain", label: "Domain", path: "/order/domain" },
  { id: "email", label: "Email", path: "/order/email" },
  { id: "backup", label: "Auto backup", path: "/order/backup" },
  { id: "review", label: "Review", path: "/order/review" },
];

export default function OrderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { order, isHydrated, restoreCart } = useOrder();
  const [navError, setNavError] = useState<string>("");
  const [isNavigating, setIsNavigating] = useState(false);
  const navLockRef = useRef(false);

  const isStandaloneOrderRoute =
    pathname.startsWith("/order/cart") ||
    pathname.startsWith("/order/checkout") ||
    pathname.startsWith("/order/confirmation");

  const currentIdx = STEPS.findIndex((s) => pathname.includes(s.id));
  const isFirstStep = currentIdx <= 0;
  const isFinalStep = currentIdx === STEPS.length - 1;

  // Release navigation lock and clear stale validation errors whenever step changes
  useEffect(() => {
    setNavError("");
    setIsNavigating(false);
    navLockRef.current = false;
  }, [pathname]);

  // Cart, Checkout, and Confirmation pages use their own dedicated full-page layout
  if (isStandaloneOrderRoute) {
    return <>{children}</>;
  }

  if (!isHydrated) {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 text-white">
        <span className="text-sm text-white/60">
          Loading your selected plan...
        </span>
      </div>
    );
  }

  if (!order.plan) {
    return (
      <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 text-white">
        <div className="max-w-md w-full rounded-3xl bg-[#0e0e11] border border-white/10 p-8 text-center space-y-5">
          <AlertCircle size={32} className="mx-auto text-rose-400" />
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white">
              No hosting plan selected
            </h2>
            <p className="text-sm text-white/60">
              Please select a live Web Hosting or VPS plan before starting
              setup.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push("/pricing")}
            className="w-full py-3 rounded-full bg-[#F57E20] hover:bg-[#E06C12] text-sm font-bold text-white cursor-pointer transition-colors"
          >
            Choose a Plan
          </button>
        </div>
      </div>
    );
  }

  const selectedPlan = order.plan;

  const validateCurrentStep = (): string | null => {
    if (currentIdx === 0) {
      if (order.setupMode === "migrate") {
        const sourceUrl = order.migrationDetails?.sourceUrl?.trim() || "";
        const host = order.migrationDetails?.cpanelUser?.trim() || "";
        if (!sourceUrl) {
          return "Please enter your current website URL to proceed with migration.";
        }
        if (!host) {
          return "Please enter your current host or control panel name.";
        }
      }
      return null;
    }

    if (currentIdx === 1) {
      if (!order.domains || order.domains.length === 0) {
        return "Please connect or register at least one domain before continuing.";
      }
      return null;
    }

    if (currentIdx === 2) {
      if (
        order.selectedEmailPlan &&
        order.domains.length > 0 &&
        !order.selectedEmailPlan.assignedDomain
      ) {
        return "Please assign your selected email plan to a connected domain.";
      }
      return null;
    }

    if (currentIdx === STEPS.length - 1) {
      if (!order.plan?.id) {
        return "No hosting plan selected. Please select a plan from the pricing page.";
      }
      if (!order.domains || order.domains.length === 0) {
        return "At least one domain is required before proceeding to your cart.";
      }
      return null;
    }

    return null;
  };

  const handleBack = () => {
    if (isFirstStep || navLockRef.current) return;
    navLockRef.current = true;
    setIsNavigating(true);
    setNavError("");
    router.push(STEPS[currentIdx - 1].path);
  };

  const handleNext = () => {
    if (navLockRef.current) return;

    const error = validateCurrentStep();
    if (error) {
      setNavError(error);
      return;
    }

    navLockRef.current = true;
    setIsNavigating(true);
    setNavError("");

    if (currentIdx < STEPS.length - 1) {
      router.push(STEPS[currentIdx + 1].path);
    } else {
      restoreCart();
      router.push("/order/cart");
    }
  };

  const handleExitToHome = () => {
    if (navLockRef.current) return;
    navLockRef.current = true;
    router.push("/");
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-6">
      <div className="relative w-full max-w-[1240px] h-[96vh] sm:h-[92vh] min-h-[560px] bg-[#0e0e11] border border-white/10 rounded-[24px] sm:rounded-[28px] flex flex-col overflow-hidden text-white font-sans">
        {/* Top Bar */}
        <div className="h-16 px-5 sm:px-8 border-b border-white/5 flex items-center justify-between flex-shrink-0 gap-3">
          <div className="flex items-center gap-3">
            <span className="font-bold text-lg text-white">Server Salad</span>
            <span className="text-xs font-semibold text-[#F57E20] bg-[#F57E20]/10 px-2 py-0.5 rounded-full border border-[#F57E20]/20">
              Setup
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs">
              <Layers size={14} className="text-[#F57E20]" />
              <span className="font-semibold text-white">
                {isHydrated ? selectedPlan.name : "Loading..."}
              </span>
              <span className="text-white/40 capitalize">
                · {order.billingCycle}
              </span>
            </div>

            {/* Dedicated Cut / Exit-to-Home button */}
            <button
              type="button"
              onClick={handleExitToHome}
              aria-label="Exit setup and return to home"
              title="Exit to home"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/5 flex items-center justify-center text-white/60 hover:text-white transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F57E20]"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Center Container: Left Stepper + Right Content */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          <aside className="hidden md:flex w-[280px] border-r border-white/5 p-8 flex-col justify-between flex-shrink-0 bg-[#0b0b0e]">
            <div>
              <div className="flex items-start gap-3 mb-8 pb-6 border-b border-white/5">
                <div className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#F57E20] flex-shrink-0">
                  <Layers size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-white text-[15px]">
                    {selectedPlan.name}
                  </h4>
                  <span className="text-xs text-white/40 block mt-0.5">
                    {selectedPlan.tagline}
                  </span>
                  <span className="text-[11px] text-[#F57E20] font-medium block mt-1 capitalize">
                    {order.billingCycle} billing
                  </span>
                </div>
              </div>

              {/* Steps Vertical Timeline */}
              <nav aria-label="Setup progress" className="pl-1 space-y-0">
                {STEPS.map((step, idx) => {
                  const isCompleted = idx < currentIdx;
                  const isCurrent = idx === currentIdx;
                  const isClickable = idx < currentIdx;
                  const isLast = idx === STEPS.length - 1;

                  return (
                    <button
                      key={step.id}
                      type="button"
                      disabled={!isClickable}
                      onClick={() => {
                        if (isClickable && !navLockRef.current) {
                          navLockRef.current = true;
                          setIsNavigating(true);
                          router.push(step.path);
                        }
                      }}
                      aria-current={isCurrent ? "step" : undefined}
                      className={`w-full text-left flex items-start gap-3.5 group focus:outline-none ${
                        isClickable
                          ? "cursor-pointer"
                          : isCurrent
                            ? "cursor-default"
                            : "cursor-not-allowed opacity-45"
                      }`}
                    >
                      <div className="flex flex-col items-center flex-shrink-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 z-10 ${
                            isCurrent
                              ? "bg-[#F57E20] text-white shadow-lg shadow-[#F57E20]/30"
                              : isCompleted
                                ? "bg-[#18110b] text-[#F57E20] border border-[#F57E20]/60"
                                : "bg-[#141418] text-white/40 border border-white/10"
                          }`}
                        >
                          {isCompleted ? (
                            <Check size={14} className="stroke-[3]" />
                          ) : (
                            <span>{idx + 1}</span>
                          )}
                        </div>
                        {!isLast && (
                          <div
                            className={`w-[2px] h-4 my-0.5 rounded-full transition-colors duration-300 ${
                              idx < currentIdx ? "bg-[#F57E20]" : "bg-white/10"
                            }`}
                          />
                        )}
                      </div>

                      <div className="pt-1.5 flex flex-col">
                        <span
                          className={`text-[14px] font-semibold transition-colors leading-tight ${
                            isCurrent
                              ? "text-white"
                              : isCompleted
                                ? "text-white/80 group-hover:text-white"
                                : "text-white/40"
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
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 text-xs text-white/50">
              <span className="text-white font-medium block mb-1">
                Need setup assistance?
              </span>
              24/7 technical concierge available.
            </div>
          </aside>

          {/* Mobile compact step bar */}
          <div className="md:hidden px-5 py-3 border-b border-white/5 bg-[#0b0b0e] flex items-center justify-between text-xs">
            <span className="font-semibold text-white">
              Step {currentIdx + 1} of {STEPS.length}:{" "}
              <span className="text-[#F57E20]">{STEPS[currentIdx]?.label}</span>
            </span>
            <span className="text-white/50 capitalize">
              {order.billingCycle}
            </span>
          </div>

          <main className="flex-1 overflow-y-auto p-5 sm:p-10 flex flex-col justify-between">
            <div className="max-w-[740px] w-full mx-auto space-y-5">
              {children}

              {navError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs sm:text-sm flex items-center gap-2.5"
                >
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{navError}</span>
                </div>
              )}
            </div>
          </main>
        </div>

        {/* Bottom Navigation Bar */}
        <div className="min-h-20 py-3 px-4 sm:px-8 border-t border-white/5 bg-[#09090c] flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {!isFirstStep && (
              <button
                type="button"
                onClick={handleBack}
                disabled={isNavigating}
                className="px-4 h-10 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#F57E20]"
              >
                <ArrowLeft size={16} />
                <span className="hidden sm:inline">Back to Step</span>
              </button>
            )}
            <div className="hidden lg:flex items-center gap-2 text-xs truncate">
              <span className="text-white/60">Configuring:</span>
              <span className="bg-white/5 text-white font-medium px-2.5 py-0.5 rounded-full border border-white/10">
                1 {selectedPlan.name}
              </span>
              {order.domains.map((d, i) => (
                <span
                  key={i}
                  className="bg-white/5 text-white/90 px-2 py-0.5 rounded-full border border-white/10 text-[11px]"
                >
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
            type="button"
            onClick={handleNext}
            disabled={isNavigating}
            className="px-6 sm:px-8 py-3 rounded-full text-xs sm:text-sm font-bold bg-[#F57E20] hover:bg-[#E06C12] text-white flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#09090c] focus:ring-[#F57E20]"
          >
            {isFinalStep ? (
              <>
                <ShoppingCart size={16} />
                <span>{isNavigating ? "Opening Cart..." : "Checkout"}</span>
              </>
            ) : (
              <>
                <span>{isNavigating ? "Please wait..." : "Continue"}</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
