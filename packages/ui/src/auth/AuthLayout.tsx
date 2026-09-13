import React from "react";
import { AuthBrandPanel } from "./AuthBrandPanel";
import { LogoLightMark, ArrowLeftIcon } from "./icons";

interface AuthLayoutProps {
  children: React.ReactNode;
  homeHref?: string;
  badge?: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  homeHref = "/",
  badge,
}) => {
  return (
    <div className="min-h-screen w-full bg-[#FFFFFF] flex flex-col lg:grid lg:grid-cols-2 text-[#111827] font-sans antialiased selection:bg-[#F57E20]/20 selection:text-[#000000]">
      {/* Desktop Brand Panel (Left 50%) */}
      <AuthBrandPanel />

      {/* Form Column (Right 50%) */}
      <main className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12 xl:p-16 min-h-screen bg-[#FFFFFF] relative overflow-y-auto">
        {/* Top bar with home navigation and mobile logo */}
        <div className="flex items-center justify-between w-full max-w-[440px] mx-auto mb-8">
          <a
            href={homeHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#323D41]/80 hover:text-[#000000] transition-colors py-1.5 px-2 -ml-2 rounded-md hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[#F57E20]/30"
          >
            <ArrowLeftIcon size={14} />
            <span>Back to website</span>
          </a>

          {/* Mobile-only logo mark */}
          <div className="flex lg:hidden items-center gap-2">
            <LogoLightMark size={28} />
            <span className="font-semibold text-sm tracking-tight text-[#323D41]">
              CloudHost
            </span>
          </div>

          {badge && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-gray-100 text-[#323D41] border border-gray-200">
              {badge}
            </span>
          )}
        </div>

        {/* Centered Form Wrapper - Capped around 400-440px */}
        <div className="w-full max-w-[420px] mx-auto my-auto py-4">
          {children}
        </div>

        {/* Minimal Accessible Footer */}
        <div className="w-full max-w-[420px] mx-auto mt-8 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500 font-mono">
          <span>&copy; {new Date().getFullYear()} CloudHost Technologies Inc.</span>
          <div className="flex items-center gap-4">
            <a
              href="/privacy"
              className="hover:text-[#323D41] transition-colors underline-offset-2 hover:underline focus:outline-none focus:ring-1 focus:ring-[#F57E20]"
            >
              Privacy
            </a>
            <span>&bull;</span>
            <a
              href="/terms"
              className="hover:text-[#323D41] transition-colors underline-offset-2 hover:underline focus:outline-none focus:ring-1 focus:ring-[#F57E20]"
            >
              Terms
            </a>
            <span>&bull;</span>
            <a
              href="/contactus"
              className="hover:text-[#323D41] transition-colors underline-offset-2 hover:underline focus:outline-none focus:ring-1 focus:ring-[#F57E20]"
            >
              Support
            </a>
          </div>
        </div>
      </main>
    </div>
  );
};
