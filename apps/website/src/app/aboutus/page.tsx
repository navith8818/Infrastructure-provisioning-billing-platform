import React from "react";
import Link from "next/link";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { ShieldIcon, ServerIcon, CheckIcon, ArrowRightIcon } from "@repo/ui/auth";

export default function AboutUsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar />

      <main className="flex-1">
        {/* Header */}
        <section className="py-16 lg:py-24 bg-gray-50 border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-3xl">
            <span className="text-xs font-mono uppercase tracking-widest text-[#F57E20] font-semibold">
              About CloudHost
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#323D41] mt-3">
              Building the Future of Autonomous Cloud Infrastructure
            </h1>
            <p className="mt-4 text-base text-gray-600 leading-relaxed">
              We started CloudHost to eliminate the manual friction in web hosting, cPanel provisioning,
              and billing management.
            </p>
          </div>
        </section>

        {/* Story / Mission */}
        <section className="py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-[#323D41]">Our Mission</h2>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                Traditional hosting operations require juggling disparate billing platforms, manual server setup,
                DNS configuration, and ticket-based support that slows businesses down.
                CloudHost merges cPanel/WHM server orchestration, real-time metered billing,
                and client management into a single, intuitive interface.
              </p>
            </div>

            {/* Core Values */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6">
              <div className="p-6 rounded-xl border border-gray-200 bg-white">
                <div className="w-8 h-8 rounded-lg bg-[#323D41] text-white flex items-center justify-center mb-4">
                  <ServerIcon size={16} />
                </div>
                <h3 className="font-semibold text-sm text-[#323D41] mb-1">
                  100% Autonomous
                </h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Zero manual intervention from the moment an order is placed to DNS and account activation.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-gray-200 bg-white">
                <div className="w-8 h-8 rounded-lg bg-[#323D41] text-white flex items-center justify-center mb-4">
                  <ShieldIcon size={16} />
                </div>
                <h3 className="font-semibold text-sm text-[#323D41] mb-1">
                  Uncompromising Security
                </h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Every instance is shielded by automated DDoS mitigation, isolated namespaces, and continuous auditing.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-gray-200 bg-white">
                <div className="w-8 h-8 rounded-lg bg-[#323D41] text-white flex items-center justify-center mb-4">
                  <span className="font-mono font-bold text-xs text-[#F57E20]">%</span>
                </div>
                <h3 className="font-semibold text-sm text-[#323D41] mb-1">
                  Predictable Billing
                </h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Accurate, itemized, and transparent billing without unexpected resource overage surprises.
                </p>
              </div>
            </div>

            {/* Stats row */}
            <div className="p-8 rounded-xl bg-[#323D41] text-white grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
              <div>
                <div className="text-3xl font-extrabold text-[#F57E20]">99.99%</div>
                <div className="text-xs text-gray-400 font-mono mt-1">Uptime SLA</div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-white">45+</div>
                <div className="text-xs text-gray-400 font-mono mt-1">Global Datacenters</div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-[#F57E20]">&lt; 30s</div>
                <div className="text-xs text-gray-400 font-mono mt-1">Provision Time</div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-white">24/7/365</div>
                <div className="text-xs text-gray-400 font-mono mt-1">SLA Support</div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
