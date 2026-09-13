import React from "react";
import Link from "next/link";
import { LogoMark } from "@repo/ui/auth";

export const Footer = () => {
  return (
    <footer className="w-full bg-[#323D41] text-gray-400 text-sm border-t border-[#262E31]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 lg:gap-12">
          {/* Brand Col */}
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center gap-3">
              <LogoMark size={32} />
              <span className="font-bold text-lg text-white tracking-tight">
                CloudHost
              </span>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              Autonomous cloud infrastructure provisioning, cPanel/WHM orchestration,
              and real-time usage billing platform for modern enterprises.
            </p>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>All Systems Operational (99.99%)</span>
            </div>
          </div>

          {/* Hosting Solutions */}
          <div>
            <h3 className="font-semibold text-xs uppercase tracking-wider text-white mb-3">
              Solutions
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/services" className="hover:text-white transition-colors">
                  High-Performance Cloud Web Hosting
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white transition-colors">
                  NVMe Dedicated Compute Instances
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white transition-colors">
                  cPanel & WHM Reseller Hosting
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white transition-colors">
                  Automated Snapshot Backups
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Support */}
          <div>
            <h3 className="font-semibold text-xs uppercase tracking-wider text-white mb-3">
              Company
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/aboutus" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contactus" className="hover:text-white transition-colors">
                  Contact Sales & Support
                </Link>
              </li>
              <li>
                <a href="#datacenters" className="hover:text-white transition-colors">
                  Global Datacenter Map
                </a>
              </li>
              <li>
                <a href="#compliance" className="hover:text-white transition-colors">
                  Security & SOC2 Compliance
                </a>
              </li>
            </ul>
          </div>

          {/* Auth & Account */}
          <div>
            <h3 className="font-semibold text-xs uppercase tracking-wider text-white mb-3">
              Portals & Access
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/login" className="text-[#F57E20] hover:text-[#FFA052] transition-colors font-medium">
                  Client Portal Sign In &rarr;
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white transition-colors">
                  Create Cloud Account
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-8 border-t border-gray-700/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-gray-500">
          <span>&copy; {new Date().getFullYear()} CloudHost Technologies Inc. All rights reserved.</span>
          <div className="flex gap-6">
            <Link href="/terms" className="hover:text-gray-300 transition-colors">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-gray-300 transition-colors">
              Privacy
            </Link>
            <Link href="/contactus" className="hover:text-gray-300 transition-colors">
              Status
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
