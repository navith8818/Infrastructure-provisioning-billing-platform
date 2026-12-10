'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

interface SiteShellProps {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}

// Routes where the public Header, Footer, and outer <main> should NOT render
const EXCLUDED_ROUTES = [
  '/login',
  '/register',
  '/logout',
  '/forgot-password',
  '/reset-password',
  '/order',
];

export function SiteShell({ header, footer, children }: SiteShellProps) {
  const pathname = usePathname();
  const isExcluded = EXCLUDED_ROUTES.some(
    (route) => pathname === route || pathname?.startsWith(`${route}/`)
  );

  // Auth & Order pages: render ONLY children (avoids duplicate Header, Footer, and nested <main>)
  if (isExcluded) {
    return <>{children}</>;
  }

  // Public marketing pages: render full Header, main content, and Footer
  return (
    <>
      {header}
      <main className="flex-1 w-full">{children}</main>
      {footer}
    </>
  );
}