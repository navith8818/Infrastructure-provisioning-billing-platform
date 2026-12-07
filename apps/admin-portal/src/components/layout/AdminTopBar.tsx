'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAdminAuth } from '@/context/AdminAuthContext';
import {
  UserCheck,
  ChevronDown,
  LogOut,
  Shield,
  User,
} from 'lucide-react';

export const AdminTopBar: React.FC = () => {
  const { user, logout } = useAdminAuth();
  const pathname = usePathname();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Derive breadcrumb from current route
  const pathParts = pathname.split('/').filter(Boolean);
  const currentSection =
    pathParts.length === 0 || pathParts[0] === 'dashboard'
      ? 'Dashboard'
      : pathParts[0].replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase());

  const userRole = user?.role ? user.role.replace(/_/g, ' ') : 'ADMINISTRATOR';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200/80 px-4 sm:px-6 lg:px-8 2xl:px-10 py-2.5">
      <div className="w-full flex items-center justify-between gap-4">
        
        {/* Left: Brand Mark & Breadcrumbs */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link href="/" className="flex items-center gap-2 focus:outline-none">
            <div className="w-7 h-7 rounded-full bg-[#fcf5f1] border border-[#e8702a]/20 flex items-center justify-center text-[#e8702a] shrink-0">
              <svg width="15" height="15" viewBox="0 0 256 256" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
              </svg>
            </div>
            <div className="hidden md:flex items-baseline gap-1.5">
              <span className="text-gray-900 text-xs sm:text-sm font-bold tracking-tight">
                Server Salad
              </span>
              <span className="text-[11px] font-playfair italic text-[#e8702a] font-medium">
                Admin
              </span>
            </div>
          </Link>

          {/* Breadcrumb Separator */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400 pl-2 border-l border-gray-200">
            <span className="text-gray-400">Admin</span>
            <span>/</span>
            <span className="font-semibold text-gray-800">{currentSection}</span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Nodes Online Health Status Badge */}
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/60 text-[11px] font-medium text-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>4/5 Nodes Online</span>
          </div>

          {/* Role Pill & Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs text-gray-700 font-medium transition-colors cursor-pointer"
              title="Staff Profile & Actions"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#e8702a]" />
              <span className="hidden sm:inline text-gray-500 text-[11px]">Role:</span>
              <span className="font-semibold text-gray-900 uppercase">{userRole}</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>

            {isDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-gray-200 py-1.5 z-50 text-xs animate-in fade-in duration-150">
                <div className="px-3 py-2 border-b border-gray-100">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-gray-400">
                    Signed in Staff
                  </div>
                  <div className="font-semibold text-gray-900 truncate mt-0.5">
                    {user?.firstName ? `${user.firstName} ${user.lastName}` : 'Administrator'}
                  </div>
                  <div className="text-[11px] text-gray-500 truncate">{user?.email || 'admin@serversalad.internal'}</div>
                </div>

                <div className="px-3 py-1.5 flex items-center gap-2 text-gray-600 border-b border-gray-100">
                  <Shield className="w-3.5 h-3.5 text-[#e8702a]" />
                  <span className="text-[11px]">Role: <strong className="text-gray-900">{userRole}</strong></span>
                </div>

                <button
                  onClick={() => {
                    setIsDropdownOpen(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};