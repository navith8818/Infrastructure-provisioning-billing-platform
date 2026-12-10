"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAdminAuth } from "@/context/AdminAuthContext";
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  HardDrive,
  Server,
  Layers,
  Cpu,
  Receipt,
  CreditCard,
  RefreshCw,
  LifeBuoy,
  MessageSquare,
  Bell,
  ShieldCheck,
  BarChart3,
  FileClock,
  Globe,
  Settings,
} from "lucide-react";

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  count?: number;
  hidden?: boolean;
}

interface NavGroup {
  title: string;
  hidden?: boolean;
  items: NavItem[];
}

export const AdminSidebar: React.FC = () => {
  const { user } = useAdminAuth();
  const pathname = usePathname();
  const [isHovered, setIsHovered] = useState(false);

  const currentRole = user?.role || "ADMIN";

  // Role permissions
  const isSupportOnly = currentRole === "SUPPORT_AGENT";
  const isBillingOnly = currentRole === "BILLING_STAFF";

  const navGroups: NavGroup[] = [
    {
      title: "OVERVIEW",
      items: [
        { label: "Dashboard", to: "/", icon: <LayoutDashboard size={18} /> },
      ],
    },
    {
      title: "BUSINESS",
      items: [
        { label: "Customers", to: "/customers", icon: <Users size={18} /> },
        {
          label: "Packages",
          to: "/packages",
          icon: <Package size={18} />,
          hidden: isSupportOnly,
        },
        {
          label: "Orders",
          to: "/orders",
          icon: <ShoppingCart size={18} />,
          count: 1,
        },
        { label: "Services", to: "/services", icon: <HardDrive size={18} /> },
      ],
    },
    {
      title: "INFRASTRUCTURE",
      hidden: isBillingOnly,
      items: [
        {
          label: "Servers",
          to: "/servers",
          icon: <Server size={18} />,
          hidden: isSupportOnly,
        },
        {
          label: "Server Groups",
          to: "/server-groups",
          icon: <Layers size={18} />,
          hidden: isSupportOnly,
        },
        {
          label: "Provisioning",
          to: "/provisioning",
          icon: <Cpu size={18} />,
          count: 1,
        },
      ],
    },
    {
      title: "FINANCE",
      hidden: isSupportOnly,
      items: [
        {
          label: "Invoices",
          to: "/invoices",
          icon: <Receipt size={18} />,
          count: 1,
        },
        { label: "Payments", to: "/payments", icon: <CreditCard size={18} /> },
        {
          label: "Subscriptions",
          to: "/subscriptions",
          icon: <RefreshCw size={18} />,
        },
      ],
    },
    {
      title: "SUPPORT",
      items: [
        {
          label: "Tickets",
          to: "/tickets",
          icon: <LifeBuoy size={18} />,
          count: 1,
        },
        {
          label: "Live Chat",
          to: "/live-chat",
          icon: <MessageSquare size={18} />,
        },
        {
          label: "Notifications",
          to: "/notifications",
          icon: <Bell size={18} />,
        },
      ],
    },
    {
      title: "ADMIN",
      items: [
        {
          label: "Staff Roles",
          to: "/staff",
          icon: <ShieldCheck size={18} />,
          hidden: isSupportOnly || isBillingOnly,
        },
        { label: "Reports", to: "/reports", icon: <BarChart3 size={18} /> },
        {
          label: "Audit Logs",
          to: "/audit-logs",
          icon: <FileClock size={18} />,
          hidden: isSupportOnly,
        },
        { label: "Domains", to: "/domains", icon: <Globe size={18} /> },
        {
          label: "Settings",
          to: "/settings",
          icon: <Settings size={18} />,
          hidden: isSupportOnly || isBillingOnly,
        },
      ],
    },
  ];

  return (
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`fixed inset-y-0 left-0 z-50 bg-white border-r border-gray-200/90 flex flex-col transition-all duration-300 ease-in-out select-none ${
        isHovered ? "w-64 shadow-2xl" : "w-16 shadow-xs"
      }`}
    >
      {/* Brand Header */}
      <div className="h-14 flex items-center border-b border-gray-100 shrink-0 px-3.5 overflow-hidden">
        <Link
          href="/"
          className="flex items-center gap-3 w-full focus:outline-none"
        >
          {/* Logo Mark */}
          <div className="w-9 h-9 rounded-full bg-[#fcf5f1] border border-[#e8702a]/20 flex items-center justify-center text-[#e8702a] shrink-0">
            <svg
              width="18"
              height="18"
              viewBox="0 0 256 256"
              fill="currentColor"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
            </svg>
          </div>

          {/* Title & Badge */}
          <div
            className={`transition-all duration-200 min-w-0 ${
              isHovered
                ? "opacity-100 translate-x-0"
                : "opacity-0 -translate-x-3 pointer-events-none w-0"
            }`}
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="font-bold text-gray-900 text-sm tracking-tight">
                Server Salad
              </span>
              <span className="text-[10px] font-bold text-[#e8702a] bg-[#fcf5f1] px-1.5 py-0.2 rounded border border-[#e8702a]/25">
                Admin
              </span>
            </div>
            <p className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
              Cloud Control
            </p>
          </div>
        </Link>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-2.5 space-y-2.5">
        {navGroups
          .filter((g) => !g.hidden)
          .map((group, groupIdx) => {
            const visibleItems = group.items.filter((item) => !item.hidden);
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title} className="space-y-0.5 px-2">
                {/* Section Title / Divider */}
                <div className="h-6 flex items-center px-3 relative">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider text-gray-400 whitespace-nowrap transition-opacity duration-200 select-none ${
                      isHovered
                        ? "opacity-100"
                        : "opacity-0 pointer-events-none"
                    }`}
                  >
                    {group.title}
                  </span>

                  <span
                    className={`absolute inset-x-3.5 top-1/2 -translate-y-1/2 h-px bg-gray-100 transition-opacity duration-200 pointer-events-none ${
                      !isHovered && groupIdx > 0 ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </div>

                {/* Nav Items */}
                {visibleItems.map((item) => {
                  const isActive =
                    item.to === "/"
                      ? pathname === "/" || pathname === "/dashboard"
                      : pathname === item.to ||
                        pathname.startsWith(`${item.to}/`);

                  return (
                    <Link
                      key={item.to}
                      href={item.to}
                      prefetch={false}
                      onClick={() => setIsHovered(false)}
                      title={!isHovered ? item.label : undefined}
                      className={`group/item relative flex items-center h-10 rounded-xl transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#fcf5f1] text-[#e8702a] font-semibold"
                          : "text-gray-600 hover:bg-gray-100/70 hover:text-gray-900"
                      }`}
                    >
                      {/* Left Orange Accent Strip on Active */}
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-[#e8702a] rounded-r-md" />
                      )}

                      {/* Icon */}
                      <div className="w-12 h-10 shrink-0 flex items-center justify-center relative">
                        <span
                          className={
                            isActive
                              ? "text-[#e8702a]"
                              : "text-gray-500 group-hover/item:text-gray-900 transition-colors"
                          }
                        >
                          {item.icon}
                        </span>

                        {/* Collapsed Badge Dot Indicator */}
                        {!isHovered &&
                          typeof item.count === "number" &&
                          item.count > 0 && (
                            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#e8702a] ring-2 ring-white" />
                          )}
                      </div>

                      {/* Label & Expanded Badge */}
                      <div
                        className={`flex-1 flex items-center justify-between pr-3 min-w-0 transition-all duration-200 ${
                          isHovered
                            ? "opacity-100 translate-x-0"
                            : "opacity-0 -translate-x-2 pointer-events-none w-0 overflow-hidden"
                        }`}
                      >
                        <span className="text-xs truncate font-medium">
                          {item.label}
                        </span>

                        {typeof item.count === "number" && item.count > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ml-1.5 ${
                              isActive
                                ? "bg-[#e8702a] text-white"
                                : "bg-gray-200/80 text-gray-700"
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            );
          })}
      </nav>

      {/* Footer Active Operator Status */}
      <div className="p-3 border-t border-gray-100 shrink-0 bg-gray-50/50 overflow-hidden">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-700 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>

          <div
            className={`transition-all duration-200 min-w-0 text-[11px] ${
              isHovered
                ? "opacity-100 translate-x-0"
                : "opacity-0 -translate-x-3 pointer-events-none w-0"
            }`}
          >
            <div className="font-semibold text-gray-800 whitespace-nowrap">
              Operator Active
            </div>
            <div className="text-[10px] text-gray-400 truncate font-mono">
              Role: {currentRole}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
