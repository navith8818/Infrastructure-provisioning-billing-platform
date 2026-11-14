import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { cookies } from "next/headers";
import { AuthProvider } from "@/context/AuthContext";
import { OrderProvider } from "@/context/OrderContext";
import { AuthNavButton } from "@/components/auth/AuthNavButton";
import { ConditionalChrome } from "@/components/ConditionalChrome";
import { SiteShell } from "@/components/layout/SiteShell";
import {
  Menu,
  ChevronDown,
  Search,
  Globe,
  Cpu,
  Wallet,
  Shield,
  ArrowRight,
  CreditCard,
  DollarSign,
} from "lucide-react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Server Salad - Cloud Infrastructure Provisioning & Web Hosting",
  description:
    "Instant cloud infrastructure provisioning, automated cPanel hosting, and scalable cloud solutions.",
};

/**
 * Reusable Header component with floating glassmorphic nav and mega-menus.
 * Built using CSS hover groups (group/services, group/support) for zero client-side overhead
 * and server-component compatibility.
 */
async function Header() {

  const cookieStore = await cookies();
  const hasSession = cookieStore.has("refreshToken") || cookieStore.has("ss_auth");

  return (
    <header className="fixed top-6 left-4 right-4 z-[100] flex justify-center pointer-events-none">
      <div className="pointer-events-auto relative w-full max-w-[1200px]">
        {/* Main Nav Pill */}
        <nav className="bg-[#111111]/90 backdrop-blur-xl border border-white/5 rounded-full px-5 py-3.5 flex items-center justify-between w-full shadow-2xl relative z-20">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 mr-8 group">
            <svg
              width="22"
              height="22"
              viewBox="0 0 256 256"
              fill="#e8702a"
              xmlns="http://www.w3.org/2000/svg"
              className="group-hover:scale-105 transition-transform"
            >
              <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
            </svg>
            <span className="text-white text-lg font-bold tracking-tight">
              Server Salad
            </span>
          </Link>

          {/* Center Links & Mega Menu Triggers */}
          <div className="hidden lg:flex items-center gap-7">
            {/* Services Dropdown */}
            <div className="group/services py-1">
              <button
                type="button"
                className="flex items-center gap-1 text-[13px] font-medium text-white/80 group-hover/services:text-white transition-colors cursor-pointer"
              >
                Services{" "}
                <ChevronDown
                  size={14}
                  className="opacity-50 group-hover/services:rotate-180 transition-transform duration-200"
                />
              </button>

              {/* Services Mega Menu Panel */}
              <div className="absolute top-full left-0 right-0 pt-3 opacity-0 -translate-y-2 pointer-events-none group-hover/services:opacity-100 group-hover/services:translate-y-0 group-hover/services:pointer-events-auto transition-all duration-300 z-50">
                <div className="bg-[#111111]/95 backdrop-blur-3xl border border-white/5 rounded-3xl shadow-2xl overflow-hidden flex">
                  {/* Left Column - Category Highlights */}
                  <div className="w-[280px] bg-gradient-to-br from-[#e8702a] to-[#a3440e] p-8 flex flex-col gap-2">
                    <span className="text-[11px] font-bold text-white/80 uppercase tracking-[0.1em] mb-4">
                      Overview
                    </span>
                    <button
                      type="button"
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/20 border border-white/20 text-white text-[14px] font-semibold text-left transition-colors"
                    >
                      <Globe size={20} className="opacity-80" /> Hosting Solutions
                      <ChevronDown
                        size={14}
                        className="ml-auto -rotate-90 opacity-80"
                      />
                    </button>
                    <button
                      type="button"
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 text-white text-[14px] font-semibold text-left transition-colors"
                    >
                      <Cpu size={20} className="opacity-80" /> Infrastructure
                      Management
                    </button>
                    <button
                      type="button"
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 text-white text-[14px] font-semibold text-left transition-colors"
                    >
                      <Wallet size={20} className="opacity-80" /> Billing &amp;
                      Finance
                    </button>
                    <button
                      type="button"
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 text-white text-[14px] font-semibold text-left transition-colors"
                    >
                      <Shield size={20} className="opacity-80" /> Security
                    </button>
                  </div>

                  {/* Middle Column - Services List */}
                  <div className="flex-1 p-8 pr-12 flex flex-col">
                    <span className="text-[11px] font-bold text-white/40 uppercase tracking-[0.1em] mb-6">
                      Hosting Solutions
                    </span>
                    <div className="grid grid-cols-2 gap-x-12 gap-y-8">
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Automated Web Hosting
                        </span>
                        <span className="text-[12px] text-white/50 mt-1.5 leading-relaxed">
                          Instant account provisioning and activation via direct WHM API integration
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Reseller Packages
                        </span>
                        <span className="text-[12px] text-white/50 mt-1.5 leading-relaxed">
                          Seamlessly manage multiple hosting accounts with automated resource allocation
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Service Lifecycle Management
                        </span>
                        <span className="text-[12px] text-white/50 mt-1.5 leading-relaxed">
                          Automated upgrades, downgrades, and suspension handling directly synced with billing
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Cloud VPS (Coming Soon)
                        </span>
                        <span className="text-[12px] text-white/50 mt-1.5 leading-relaxed">
                          Scalable virtual private server provisioning powered by hypervisor automation
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Automated Cloud Backups
                        </span>
                        <span className="text-[12px] text-white/50 mt-1.5 leading-relaxed">
                          Secure your data with daily automated snapshots and instant one-click restoration
                        </span>
                      </div>
                    </div>

                    <div className="mt-10 bg-gradient-to-r from-[#e8702a] to-[#d2611f] rounded-2xl p-5 flex items-center justify-between">
                      <span className="text-[14px] text-white font-medium">
                        Need a custom dedicated server configuration?
                      </span>
                      <Link
                        href="#pricing"
                        className="bg-white text-[#e8702a] text-[13px] font-bold px-5 py-2.5 rounded-full hover:bg-gray-50 transition-colors"
                      >
                        Explore Plans
                      </Link>
                    </div>
                  </div>

                  {/* Right Column - Featured Spotlight */}
                  <div className="w-[300px] border-l border-white/5 p-8 flex flex-col">
                    <span className="text-[11px] font-bold text-white/40 uppercase tracking-[0.1em] mb-6">
                      Control Panel Platform
                    </span>
                    <div className="flex-1 bg-[#1a1a1a] border border-white/10 rounded-2xl overflow-hidden flex flex-col group/panel cursor-pointer">
                      <div className="h-[120px] bg-gradient-to-br from-orange-600 to-amber-900 flex items-center justify-center p-6 relative overflow-hidden">
                        <span className="text-white font-bold text-2xl relative z-10 italic">
                          cPanel &amp; WHM
                        </span>
                      </div>
                      <div className="p-5 flex flex-col flex-1">
                        <span className="text-[14px] font-semibold text-white leading-snug">
                          Industry Standard Hosting Automation
                        </span>
                        <span className="text-[12px] text-white/50 mt-2 mb-6">
                          Simplify web management. Automate domains, DNS, databases, and emails with zero manual overhead.
                        </span>
                        <div className="mt-auto flex items-center gap-2 text-white/80 text-[12px] font-medium group-hover/panel:text-white transition-colors">
                          View details <ArrowRight size={14} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Support Dropdown */}
            <div className="group/support py-1">
              <button
                type="button"
                className="flex items-center gap-1 text-[13px] font-medium text-white/80 group-hover/support:text-white transition-colors cursor-pointer"
              >
                Support{" "}
                <ChevronDown
                  size={14}
                  className="opacity-50 group-hover/support:rotate-180 transition-transform duration-200"
                />
              </button>

              {/* Support Mega Menu Panel */}
              <div className="absolute top-full left-0 right-0 pt-3 opacity-0 -translate-y-2 pointer-events-none group-hover/support:opacity-100 group-hover/support:translate-y-0 group-hover/support:pointer-events-auto transition-all duration-300 z-50">
                <div className="bg-[#111111]/95 backdrop-blur-3xl border border-white/5 rounded-3xl shadow-2xl overflow-hidden flex">
                  {/* Left Column */}
                  <div className="w-[280px] bg-gradient-to-br from-[#e8702a] to-[#a3440e] p-8 flex flex-col gap-2">
                    <span className="text-[11px] font-bold text-white/80 uppercase tracking-[0.1em] mb-4">
                      Overview
                    </span>
                    <button
                      type="button"
                      className="flex items-center justify-between p-3 rounded-xl bg-white/20 border border-white/20 text-white text-[14px] font-semibold text-left transition-colors"
                    >
                      Help &amp; Contact
                      <ChevronDown size={14} className="-rotate-90 opacity-80" />
                    </button>
                    <button
                      type="button"
                      className="flex items-center justify-between p-3 rounded-xl hover:bg-white/10 text-white text-[14px] font-semibold text-left transition-colors"
                    >
                      Self Service Resources
                    </button>
                  </div>

                  {/* Center Column - Support Grid */}
                  <div className="flex-1 p-8 pr-12 flex flex-col">
                    <span className="text-[11px] font-bold text-white/40 uppercase tracking-[0.1em] mb-6">
                      Help &amp; Contact
                    </span>
                    <div className="grid grid-cols-3 gap-x-8 gap-y-8">
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Submit a Ticket
                        </span>
                        <span className="text-[12px] text-white/50 mt-1 leading-relaxed">
                          Open a prioritized request for technical assistance
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Live Chat
                        </span>
                        <span className="text-[12px] text-white/50 mt-1 leading-relaxed">
                          Connect in real-time with our online support agents
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Billing Inquiries
                        </span>
                        <span className="text-[12px] text-white/50 mt-1 leading-relaxed">
                          Resolve invoice, payment, or subscription questions
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Service Status
                        </span>
                        <span className="text-[12px] text-white/50 mt-1 leading-relaxed">
                          Check real-time network uptime and server maintenance
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Migration Assistance
                        </span>
                        <span className="text-[12px] text-white/50 mt-1 leading-relaxed">
                          Get help securely moving your existing sites to us
                        </span>
                      </div>
                      <div className="flex flex-col cursor-pointer group/item">
                        <span className="text-[14px] font-semibold text-white group-hover/item:text-[#e8702a] transition-colors">
                          Report Abuse
                        </span>
                        <span className="text-[12px] text-white/50 mt-1 leading-relaxed">
                          Report malicious activity or terms of service violations
                        </span>
                      </div>
                    </div>

                    <div className="mt-10 bg-[#e8702a] rounded-2xl p-5 flex items-center justify-between">
                      <span className="text-[14px] text-white font-medium">
                        Can&apos;t find the answer you&apos;re looking for? Our technical engineers are ready to assist.
                      </span>
                      <Link
                        href="#faq"
                        className="bg-white text-[#e8702a] text-[13px] font-bold px-5 py-2.5 rounded-full hover:bg-gray-50 transition-colors"
                      >
                        Check FAQs
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Direct Links */}
            <Link
              href="#network"
              className="text-white/80 text-[13px] font-medium hover:text-white transition-colors"
            >
              Infrastructure
            </Link>
            <Link
              href="#pricing"
              className="text-white/80 text-[13px] font-medium hover:text-white transition-colors"
            >
              Pricing
            </Link>
          </div>

          {/* Right Actions */}
          <div className="hidden lg:flex items-center gap-5 ml-auto">

            <AuthNavButton initialLoggedIn={hasSession} />
            <Link
              href="#pricing"
              className="bg-[#e8702a] hover:bg-[#d2611f] text-white text-[13px] font-semibold px-5 py-2 rounded-full transition-all hover:scale-[1.02] active:scale-95"
            >
              Get Started
            </Link>
          </div>

          {/* Mobile Menu Icon */}
          <div className="lg:hidden flex items-center">
            <Link
              href="#pricing"
              className="bg-[#e8702a] text-white text-xs font-semibold px-3 py-1.5 rounded-full mr-2"
            >
              Get Started
            </Link>
            <button
              type="button"
              className="text-white p-1 cursor-pointer"
              aria-label="Toggle navigation"
            >
              <Menu size={24} />
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}

/**
 * Reusable Footer component with multi-column links, newsletter form, and compliance badges.
 */
function Footer() {
  return (
    <footer className="bg-[#050505] pt-24 pb-12 relative overflow-hidden text-white/70 border-t border-white/10">
      {/* Soft Ambient Brand Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#e8702a] opacity-[0.04] blur-[100px] pointer-events-none rounded-full" />

      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        {/* Main Footer Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-12 lg:gap-8 mb-20">
          {/* Brand Column */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 bg-[#e8702a] rounded-full flex items-center justify-center">
                <Globe size={18} className="text-white" />
              </div>
              <span className="text-white text-2xl font-bold tracking-tight">
                Server Salad
              </span>
            </div>
            <p className="text-sm leading-relaxed mb-8 max-w-sm text-white/60">
              Powerful cloud solutions to help your business grow globally. Experience superior performance, automated provisioning, and 24/7 technical expertise.
            </p>
            <div className="flex items-center gap-4 text-white/40">
              <a
                href="#"
                className="hover:text-white transition-colors"
                aria-label="LinkedIn"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>
              <a
                href="#"
                className="hover:text-white transition-colors"
                aria-label="Twitter"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
                </svg>
              </a>
              <a
                href="#"
                className="hover:text-white transition-colors"
                aria-label="GitHub"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
                </svg>
              </a>
            </div>
          </div>

          {/* Products Column */}
          <div>
            <h5 className="text-white font-semibold mb-6">Products</h5>
            <ul className="space-y-3 text-sm">
              {[
                "Web Hosting",
                "Cloud VPS",
                "Reseller Hosting",
                "Dedicated Servers",
                "Automated Backups",
                "SSL Certificates",
                "DDoS Protection",
              ].map((item, idx) => (
                <li key={idx}>
                  <Link
                    href="#pricing"
                    className="hover:text-white transition-colors"
                  >
                    {item}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Column */}
          <div>
            <h5 className="text-white font-semibold mb-6">Company</h5>
            <ul className="space-y-3 text-sm">
              {[
                "About Us",
                "Infrastructure",
                "SLA Guarantees",
                "Datacenters",
                "Careers",
                "News",
              ].map((item, idx) => (
                <li key={idx}>
                  <a href="#" className="hover:text-white transition-colors">
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Resources Column */}
          <div>
            <h5 className="text-white font-semibold mb-6">Resources</h5>
            <ul className="space-y-3 text-sm">
              {[
                "Knowledgebase",
                "API Documentation",
                "System Status",
                "Network Looking Glass",
                "Community Forum",
              ].map((item, idx) => (
                <li key={idx}>
                  <a href="#" className="hover:text-white transition-colors">
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div>
            <h5 className="text-white font-semibold mb-6">Contact</h5>
            <div className="space-y-6 text-sm">
              <div>
                <p className="mb-1 text-white/50">Sales Inquiries</p>
                <a
                  href="mailto:sales@serversalad.com"
                  className="hover:text-white transition-colors text-[#e8702a]"
                >
                  sales@serversalad.com
                </a>
              </div>
              <div>
                <h6 className="text-white font-semibold mb-1">Technical Support</h6>
                <a
                  href="mailto:support@serversalad.com"
                  className="block hover:text-white transition-colors mb-1 text-white/70"
                >
                  support@serversalad.com
                </a>
                <span className="text-xs text-white/40">24/7/365 Available</span>
              </div>
            </div>
          </div>
        </div>

        {/* Newsletter Section */}
        <div className="flex flex-col md:flex-row items-center justify-between py-10 border-y border-white/10 mb-10 gap-8">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 border border-white/20 rounded-full flex items-center justify-center text-white font-bold text-xs">
              ISO
            </div>
            <div className="w-10 h-10 border border-white/20 rounded-full flex items-center justify-center text-white font-bold text-xs">
              PCI
            </div>
          </div>

          <div className="text-center md:text-left flex-1 max-w-md">
            <p className="text-white font-semibold text-sm">
              Subscribe to discover the latest cloud hosting updates and releases
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <input
              type="email"
              placeholder="Enter your email"
              className="w-full bg-[#111] border border-white/10 rounded-full py-3.5 pl-6 pr-14 text-sm text-white focus:outline-none focus:border-[#e8702a]/50 transition-colors"
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full flex items-center justify-center text-black hover:bg-[#e8702a] hover:text-white transition-colors cursor-pointer"
              aria-label="Subscribe"
            >
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 text-xs text-white/40">
          <div className="max-w-2xl">
            <p className="mb-2">
              Protected by enterprise DDoS mitigations and industry-standard security practices.
            </p>
            <p>
              Server Salad Cloud Platform &copy; 2026 All rights reserved.
            </p>
          </div>

          {/* Payment Badges (aligned with PayHere & PCI architecture in API_CONTRACT.md) */}
          <div className="flex items-center gap-4 text-white/50">
            <CreditCard size={22} />
            <DollarSign size={22} />
            <span className="font-bold tracking-tight text-white/70">VISA</span>
            <span className="font-bold italic tracking-tight text-white/70">Mastercard</span>
            <span className="font-bold tracking-tight text-[#e8702a]">PayHere</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth`}
    >
      <body className="min-h-full flex flex-col font-sans antialiased text-white bg-[#0a0a0a]">
        <AuthProvider>
          <OrderProvider>
            <ConditionalChrome>
              <Header />
            </ConditionalChrome>
            <main className="flex-1 w-full">{children}</main>
            <ConditionalChrome>
              <Footer />
            </ConditionalChrome>
          </OrderProvider>
        </AuthProvider>
      </body>
    </html>
  );
}