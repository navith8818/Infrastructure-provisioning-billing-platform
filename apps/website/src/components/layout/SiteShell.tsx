'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

interface SiteShellProps {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}

// Auth routes where the public header & footer must be hidden
const AUTH_ROUTES = ['/login', '/register', '/logout', '/forgot-password', '/reset-password'];

export function SiteShell({ header, footer, children }: SiteShellProps) {
  const pathname = usePathname();
  const isAuthPage = AUTH_ROUTES.some(
    (route) => pathname === route || pathname?.startsWith(`${route}/`)
  );

  // On Auth pages: render only the auth layout (no public Header or Footer)
  if (isAuthPage) {
    return <>{children}</>;
  }

  // On Public pages: render Header, main content, and Footer
  return (
    <>
      {header}
      <main className="flex-1 w-full">{children}</main>
      {footer}
    </>
  );
}