import React from "react";
import Link from "next/link";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { ArrowRightIcon, ServerIcon, ShieldIcon, CheckIcon, CpuIcon } from "@repo/ui/auth";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#111827]">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 lg:pt-24 lg:pb-28 border-b border-gray-100">
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.035] pointer-events-none">
          <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="hero-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#000000" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-grid)" />
          </svg>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            {/* Top pill badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gray-50 border border-gray-200/90 text-xs font-mono text-[#323D41] shadow-xs mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F57E20] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F57E20]"></span>
              </span>
              <span>Next-Gen Cloud Orchestration</span>
              <span className="text-gray-300">&bull;</span>
              <span className="text-gray-500 font-medium">WHM &amp; cPanel Automation</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#323D41] leading-[1.08]">
              Cloud Hosting Provisioning &amp; Real-Time Billing.
            </h1>

            <p className="mt-6 text-base sm:text-lg text-gray-600 leading-relaxed max-w-2xl mx-auto">
              Automate customer accounts, cPanel/WHM instance provisioning, metered billing,
              and enterprise infrastructure in one cohesive, high-reliability control plane.
            </p>

            {/* Action buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                href="/register"
                className="
                  w-full sm:w-auto h-11 px-6 rounded-lg font-medium text-sm text-white
                  bg-[#F57E20] hover:bg-[#E06C12] active:scale-[0.985] shadow-xs hover:shadow
                  transition-all duration-150 flex items-center justify-center gap-2
                "
              >
                <span>Create Cloud Account</span>
                <ArrowRightIcon size={16} />
              </Link>
              <Link
                href="/login"
                className="
                  w-full sm:w-auto h-11 px-6 rounded-lg font-medium text-sm text-[#323D41]
                  bg-white hover:bg-gray-50 border border-gray-200 active:scale-[0.985] shadow-xs
                  transition-all duration-150 flex items-center justify-center gap-2
                "
              >
                <span>Sign in to Console</span>
              </Link>
            </div>

            {/* Quiet trust indicator */}
            <div className="mt-8 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-center gap-6 text-xs text-gray-500 font-mono">
              <span className="flex items-center gap-1.5">
                <CheckIcon size={14} className="text-emerald-600" />
                99.99% Uptime Guarantee
              </span>
              <span className="flex items-center gap-1.5">
                <CheckIcon size={14} className="text-emerald-600" />
                Sub-30s WHM Provisioning
              </span>
              <span className="flex items-center gap-1.5">
                <CheckIcon size={14} className="text-emerald-600" />
                Enterprise NVMe Storage
              </span>
            </div>
          </div>

          {/* Sleek Infrastructure Control Mockup Card */}
          <div className="mt-14 max-w-4xl mx-auto rounded-xl border border-gray-200 bg-[#323D41] text-white shadow-xl overflow-hidden">
            {/* Terminal Header */}
            <div className="px-4 py-3 bg-[#262E31] border-b border-gray-700/60 flex items-center justify-between text-xs font-mono text-gray-400">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                <span className="ml-2 text-gray-300">cloudhost-cli ~ provisioning cluster node</span>
              </div>
              <span className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                REST API CONNECTED
              </span>
            </div>

            {/* Terminal Body */}
            <div className="p-5 font-mono text-xs text-gray-300 space-y-2 leading-relaxed bg-[#323D41]">
              <div className="flex items-center gap-2 text-[#F57E20]">
                <span>&gt;</span>
                <span className="text-white">cloudhost provision --plan business-nvme --whm-package Tier-B2B</span>
              </div>
              <div className="text-gray-400 pl-4">
                &bull; Creating cPanel namespace: <span className="text-gray-200">usr_prod_902</span>
              </div>
              <div className="text-gray-400 pl-4">
                &bull; Allocating NVMe storage: <span className="text-gray-200">100 GB Gen4 NVMe</span>
              </div>
              <div className="text-gray-400 pl-4">
                &bull; Provisioning automatic SSL certificates: <span className="text-emerald-400">2048-bit TLS OK</span>
              </div>
              <div className="text-gray-400 pl-4">
                &bull; Setting up recurring billing invoice: <span className="text-gray-200">$29.99/mo [Auto-Bill Scheduled]</span>
              </div>
              <div className="text-emerald-400 pl-4 pt-1 font-semibold">
                &check; WHM Account Provisioned in 18.4s &bull; Status: LIVE (IP: 198.51.100.42)
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="py-20 bg-gray-50/60 border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-xs uppercase font-mono tracking-widest text-[#F57E20] font-semibold">
              Engineered For Modern Workloads
            </h2>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[#323D41]">
              Everything required to orchestrate hosting at scale.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200/90 shadow-xs hover:border-[#F57E20]/50 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
              <div>
                <div
                  className="w-10 h-10 rounded-lg bg-[#323D41] text-white flex items-center justify-center mb-5 shrink-0"
                  style={{ width: "40px", height: "40px", minWidth: "40px", minHeight: "40px" }}
                >
                  <ServerIcon size={20} />
                </div>
                <h3 className="text-lg font-bold text-[#323D41] mb-2">
                  Automated WHM / cPanel Provisioning
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">
                  Connect your master servers. Accounts, DNS records, package quotas, and SSL certificates
                  are provisioned in seconds through direct API integration.
                </p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200/90 shadow-xs hover:border-[#F57E20]/50 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
              <div>
                <div
                  className="w-10 h-10 rounded-lg bg-[#323D41] text-white flex items-center justify-center mb-5 shrink-0"
                  style={{ width: "40px", height: "40px", minWidth: "40px", minHeight: "40px" }}
                >
                  <span className="font-mono text-base font-bold text-[#F57E20]">$</span>
                </div>
                <h3 className="text-lg font-bold text-[#323D41] mb-2">
                  Real-Time Billing &amp; Invoicing
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">
                  Built-in recurring subscriptions, automatic PDF invoice generation, pro-rated upgrades,
                  and payment gateway synchronization with zero manual reconciliation.
                </p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-gray-200/90 shadow-xs hover:border-[#F57E20]/50 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
              <div>
                <div
                  className="w-10 h-10 rounded-lg bg-[#323D41] text-white flex items-center justify-center mb-5 shrink-0"
                  style={{ width: "40px", height: "40px", minWidth: "40px", minHeight: "40px" }}
                >
                  <ShieldIcon size={20} />
                </div>
                <h3 className="text-lg font-bold text-[#323D41] mb-2">
                  Enterprise Infrastructure Security
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">
                  Role-based access control, PCI-DSS compliance readiness, automated snapshot backups,
                  and multi-region failover protection designed for serious workloads.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hosting Plans Snapshot */}
      <section className="py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div>
              <span className="text-xs font-mono text-[#F57E20] uppercase tracking-wider font-semibold">
                Transparent Pricing
              </span>
              <h2 className="text-3xl font-bold tracking-tight text-[#323D41] mt-1">
                Hosting plans tailored for every tier.
              </h2>
            </div>
            <Link
              href="/services"
              className="mt-4 md:mt-0 text-sm font-medium text-[#F57E20] hover:text-[#E06C12] inline-flex items-center gap-1"
            >
              <span>Explore all specifications</span>
              <ArrowRightIcon size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Starter */}
            <div className="p-6 sm:p-8 rounded-xl border border-gray-200 bg-white hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <span className="text-xs font-mono text-gray-500 uppercase font-medium">Starter Cloud</span>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#323D41]">$9.99</span>
                  <span className="text-xs text-gray-500 font-mono">/ month</span>
                </div>
                <p className="text-xs text-gray-500 mt-2">Perfect for single websites and early stage ventures.</p>
                <ul className="mt-6 space-y-3 text-xs text-gray-600 border-t border-gray-100 pt-4">
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>25 GB High-Speed NVMe</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>1 cPanel Account Included</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>Unmetered Bandwidth</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>Daily Snapshot Backups</span>
                  </li>
                </ul>
              </div>
              <Link
                href="/register"
                className="mt-8 block text-center py-2.5 px-4 rounded-lg text-xs font-semibold text-[#323D41] bg-gray-100 hover:bg-gray-200 transition"
              >
                Provision Starter
              </Link>
            </div>

            {/* Pro - Featured */}
            <div className="p-6 sm:p-8 rounded-xl border-2 border-[#F57E20] shadow-md flex flex-col justify-between relative bg-white">
              <span className="absolute -top-3 right-6 bg-[#F57E20] text-white text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-xs">
                Most Popular
              </span>
              <div>
                <span className="text-xs font-mono text-[#F57E20] uppercase font-semibold">Business Cloud</span>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#323D41]">$29.99</span>
                  <span className="text-xs text-gray-500 font-mono">/ month</span>
                </div>
                <p className="text-xs text-gray-500 mt-2">Engineered for growing businesses and high traffic.</p>
                <ul className="mt-6 space-y-3 text-xs text-gray-600 border-t border-gray-100 pt-4">
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>100 GB NVMe Storage</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>Unlimited cPanel Accounts</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>WHM Reseller Management</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>Dedicated IP &amp; Free SSL</span>
                  </li>
                </ul>
              </div>
              <Link
                href="/register"
                className="mt-8 block text-center py-2.5 px-4 rounded-lg text-xs font-semibold text-white bg-[#F57E20] hover:bg-[#E06C12] transition shadow-xs"
              >
                Provision Business
              </Link>
            </div>

            {/* Dedicated */}
            <div className="p-6 sm:p-8 rounded-xl border border-gray-200 bg-white hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <span className="text-xs font-mono text-gray-500 uppercase font-medium">Dedicated Compute</span>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#323D41]">$99.99</span>
                  <span className="text-xs text-gray-500 font-mono">/ month</span>
                </div>
                <p className="text-xs text-gray-500 mt-2">Bare metal performance with isolated resources.</p>
                <ul className="mt-6 space-y-3 text-xs text-gray-600 border-t border-gray-100 pt-4">
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>1 TB Enterprise NVMe</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>8 Dedicated vCPUs / 32 GB RAM</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>Root WHM &amp; SSH Access</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckIcon size={14} className="text-[#F57E20]" />
                    <span>24/7 Priority SLA Support</span>
                  </li>
                </ul>
              </div>
              <Link
                href="/register"
                className="mt-8 block text-center py-2.5 px-4 rounded-lg text-xs font-semibold text-[#323D41] bg-gray-100 hover:bg-gray-200 transition"
              >
                Provision Dedicated
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Bottom Banner */}
      <section className="bg-[#323D41] text-white py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <h2 className="text-3xl font-bold tracking-tight">
            Ready to deploy high-availability cloud infrastructure?
          </h2>
          <p className="text-gray-300 text-sm max-w-xl mx-auto">
            Get started in minutes with automated provisioning, instant billing, and 24/7 monitoring.
          </p>
          <div className="pt-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-[#F57E20] hover:bg-[#E06C12] transition shadow-md active:scale-95"
            >
              <span>Create Your Account</span>
              <ArrowRightIcon size={16} />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
