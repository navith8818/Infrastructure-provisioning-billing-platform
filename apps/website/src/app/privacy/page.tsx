import React from "react";
import Link from "next/link";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF]">
      <Navbar />

      <main className="flex-1 py-16 lg:py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="border-b border-gray-100 pb-6">
            <span className="text-xs font-mono uppercase tracking-widest text-[#F57E20] font-semibold">
              Data Protection &amp; Security
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#323D41] mt-2">
              Privacy Policy
            </h1>
            <p className="text-xs text-gray-400 font-mono mt-2">
              Last updated: September 10, 2026
            </p>
          </div>

          <div className="prose prose-sm text-gray-600 space-y-6 leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-lg font-bold text-[#323D41]">1. Data Collection &amp; Encryption</h2>
              <p>
                CloudHost encrypts all authentication credentials, billing records, and personal account data
                in transit (TLS 1.3) and at rest (AES-256). We never sell or distribute customer data to third-party advertisers.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-bold text-[#323D41]">2. Security Compliance</h2>
              <p>
                Our infrastructure complies with global data sovereignty standards, SOC 2 Type II controls,
                and PCI-DSS Level 1 compliance for payment transaction handling.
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
