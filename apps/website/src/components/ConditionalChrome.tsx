"use client";

import React from "react";
import { usePathname } from "next/navigation";

interface ConditionalChromeProps {
  children: React.ReactNode;
  hideOnPaths?: string[];
}

/**
 * Conditionally renders header/footer chrome based on route.
 * Defaults to hiding chrome on all /order workflow steps.
 */
export function ConditionalChrome({
  children,
  hideOnPaths = ["/order"],
}: ConditionalChromeProps) {
  const pathname = usePathname();

  const shouldHide = hideOnPaths.some((prefix) => pathname.startsWith(prefix));

  if (shouldHide) {
    return null;
  }

  return <>{children}</>;
}