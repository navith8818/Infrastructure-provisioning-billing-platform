"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@repo/ui/auth";

export const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { label: "Home", href: "/" },
    { label: "Services", href: "/services" },
    { label: "About Us", href: "/aboutus" },
    { label: "Contact Us", href: "/contactus" },
  ];

  const isActive = (href: string) => {
    if (href === "/" && pathname === "/") return true;
    if (href !== "/" && pathname.startsWith(href)) return true;
    return false;
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-[#FFFFFF]/90 backdrop-blur-md border-b border-gray-100 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand identity */}
        <Link href="/" className="flex items-center gap-3 group focus:outline-none focus:ring-2 focus:ring-[#F57E20]/50 rounded-lg p-1">
          <LogoMark size={32} />
          <div className="flex flex-col">
            <span className="font-bold text-base tracking-tight text-[#323D41]">
              CloudHost
            </span>
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#F57E20] font-semibold -mt-0.5">
              Infrastructure
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1 font-medium text-sm text-[#323D41]">
          {navLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-1.5 rounded-md transition-all duration-150 ${
                  active
                    ? "text-[#F57E20] font-semibold bg-[#F57E20]/5"
                    : "hover:text-black hover:bg-gray-50"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right CTA / Auth Action Buttons */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/login"
            className="px-4 py-2 text-sm font-medium text-[#323D41] hover:text-black hover:bg-gray-100/80 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-[#F57E20]/30"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="
              px-4 py-2 text-sm font-medium text-white bg-[#F57E20] hover:bg-[#E06C12]
              rounded-lg shadow-xs hover:shadow transition-all duration-150 active:scale-[0.985]
              focus:outline-none focus:ring-2 focus:ring-[#F57E20]/50
            "
          >
            Get Started
          </Link>
        </div>

        {/* Mobile menu hamburger toggle */}
        <div className="flex md:hidden items-center gap-2">
          <Link
            href="/login"
            className="px-3 py-1.5 text-xs font-semibold text-[#F57E20] border border-[#F57E20]/30 rounded-md"
          >
            Sign in
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-md text-[#323D41] hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[#F57E20]/30"
          >
            {mobileMenuOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-gray-200 bg-[#FFFFFF] px-4 pt-2 pb-4 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 rounded-md text-sm font-medium ${
                isActive(link.href)
                  ? "text-[#F57E20] bg-[#F57E20]/5 font-semibold"
                  : "text-[#323D41] hover:bg-gray-50"
              }`}
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-gray-100 flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2 text-sm font-medium text-[#323D41] border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2 text-sm font-medium text-white bg-[#F57E20] rounded-lg shadow-xs"
            >
              Create Account
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
