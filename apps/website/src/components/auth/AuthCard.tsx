import React from 'react';
import Link from 'next/link';

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footerLink?: {
    text: string;
    linkText: string;
    href: string;
  };
  footerText?: string;
}

export const AuthCard: React.FC<AuthCardProps> = ({
  title,
  subtitle,
  children,
  footerLink,
  footerText,
}) => {
  return (
    <div className="w-full">
      <div className="bg-[#111115] border border-white/10 rounded-3xl p-7 sm:p-9 shadow-2xl">
        {/* Logo & Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-4 group cursor-pointer">
            <div className="w-9 h-9 rounded-xl bg-[#e8702a] flex items-center justify-center text-white shadow-lg shadow-[#e8702a]/20 group-hover:scale-105 transition-transform">
              <svg width="20" height="20" viewBox="0 0 256 256" fill="currentColor">
                <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
              </svg>
            </div>
            <span className="font-bold text-xl text-white tracking-tight">Server Salad</span>
          </Link>
          <h1 className="text-2xl font-extrabold text-white tracking-tight mb-2">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-white/50">
              {subtitle}
            </p>
          )}
        </div>

        {children}
      </div>

      {footerLink && (
        <div className="text-center mt-6 text-xs text-white/40">
          {footerLink.text}{' '}
          <Link href={footerLink.href} className="text-[#e8702a] font-semibold hover:underline">
            {footerLink.linkText}
          </Link>
        </div>
      )}

      {footerText && !footerLink && (
        <div className="text-center mt-6 text-xs text-white/40">
          {footerText}
        </div>
      )}
    </div>
  );
};
