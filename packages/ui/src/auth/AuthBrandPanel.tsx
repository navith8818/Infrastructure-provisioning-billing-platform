import React from "react";
import { LogoMark } from "./icons";

interface AuthBrandPanelProps {
  className?: string;
}

export const AuthBrandPanel: React.FC<AuthBrandPanelProps> = ({ className = "" }) => {
  return (
    <div
      className={`relative hidden lg:flex flex-col justify-between p-12 lg:p-16 bg-[#323D41] text-white overflow-hidden select-none border-r border-[#262E31] ${className}`}
      style={{ minHeight: "100vh" }}
    >
      {/* Subtle geometric line-art motif background */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.07]">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid-pattern" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#FFFFFF" strokeWidth="1" />
              <circle cx="48" cy="0" r="1.5" fill="#FFFFFF" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid-pattern)" />
        </svg>
      </div>

      {/* Ambient warm accent glow behind logo - very subtle */}
      <div
        className="absolute -top-24 -left-24 w-96 h-96 rounded-full pointer-events-none opacity-[0.08]"
        style={{ background: "radial-gradient(circle, #F57E20 0%, transparent 70%)" }}
      />

      {/* Top Header / Branding */}
      <div className="relative z-10">
        <div className="flex items-center gap-3.5">
          <LogoMark size={36} />
          <div className="flex flex-col">
            <span className="font-semibold text-lg tracking-tight text-white leading-none">
              CloudHost
            </span>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#F57E20] font-medium mt-1">
              Infrastructure Control
            </span>
          </div>
        </div>
      </div>

      {/* Center Statement & Architectural Focus */}
      <div className="relative z-10 max-w-md my-auto py-12">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#FFFFFF]/[0.06] border border-[#FFFFFF]/10 text-xs text-gray-300 font-mono mb-6">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F57E20] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F57E20]"></span>
          </span>
          Next-Gen Bare Metal & Cloud Provisioning
        </div>

        <h1 className="text-3xl xl:text-4xl font-semibold tracking-tight text-white leading-[1.18]">
          Automated cloud hosting and billing engineered for scale.
        </h1>

        <p className="mt-4 text-sm text-gray-400 leading-relaxed">
          Manage customer accounts, automated cPanel/WHM provisioning, real-time invoicing,
          and high-performance server clusters from a single unified control plane.
        </p>

        {/* Minimal architectural feature checklist */}
        <div className="mt-8 pt-8 border-t border-[#FFFFFF]/10 grid grid-cols-2 gap-4 text-xs font-mono text-gray-300">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            <span>99.99% Uptime SLA</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            <span>Instant WHM Provision</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            <span>PCI-DSS Compliant Billing</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#F57E20]" />
            <span>Sub-second API Latency</span>
          </div>
        </div>
      </div>

      {/* Bottom Status / Operational line */}
      <div className="relative z-10 flex items-center justify-between text-xs text-gray-400 font-mono pt-6 border-t border-[#FFFFFF]/10">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>All cloud systems operational</span>
        </div>
        <span className="text-gray-500">v2.4.0</span>
      </div>
    </div>
  );
};
