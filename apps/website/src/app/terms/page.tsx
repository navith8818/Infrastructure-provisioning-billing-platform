import React from "react";
import Link from "next/link";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar />

      <main className="flex-1 py-16 lg:py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="border-b border-gray-100 pb-6">
            <span className="text-xs font-mono uppercase tracking-widest text-[#F57E20] font-semibold">
              Legal &amp; Compliance
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#323D41] mt-2">
              Terms of Service
            </h1>
            <p className="text-xs text-gray-400 font-mono mt-2">
              Last updated: September 10, 2026
            </p>
          </div>

          <div className="prose prose-sm text-gray-600 space-y-6 leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-lg font-bold text-[#323D41]">1. Infrastructure Usage &amp; Provisioning</h2>
              <p>
                By accessing or provisioning hosting services, compute instances, cPanel accounts, or billing services
                via CloudHost, you agree to comply with our acceptable resource utilization guidelines and all applicable laws.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-bold text-[#323D41]">2. Service Level Agreement (SLA)</h2>
              <p>
                CloudHost provides a 99.99% network and hypervisor uptime guarantee for active production tiers.
                Scheduled maintenance is performed with proactive advance notice.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-bold text-[#323D41]">3. Invoicing, Payments &amp; Suspension</h2>
              <p>
                Recurring subscription invoices are generated automatically at the beginning of each billing period.
                Accounts with unpaid balances after the due date grace period are subject to automated suspension.
              </p>
            </section>
          </div>

          <div className="pt-6 border-t border-gray-100">
            <Link href="/register" className="text-xs font-semibold text-[#F57E20] hover:underline">
              &larr; Back to Registration
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
