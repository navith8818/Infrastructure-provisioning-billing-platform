// apps/customer-portal/src/middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // 1. Resolve public website URL (website runs on port 3002)
  let rawUrl =
    process.env.NEXT_PUBLIC_PUBLIC_WEB_URL ||
    process.env.NEXT_PUBLIC_WEBSITE_URL ||
    'http://localhost:3002';

  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    rawUrl = `http://${rawUrl}`;
  }

  let redirectUrl: URL;
  try {
    redirectUrl = new URL(rawUrl);
  } catch {
    redirectUrl = new URL('http://localhost:3002');
  }

  const hasSession =
    request.cookies.has('refreshToken') || request.cookies.has('ss_auth');

  // 2. If user is NOT logged in, redirect to public web home page
  if (!hasSession) {
    // CRITICAL LOOP GUARD: Never redirect to the portal itself
    if (redirectUrl.origin === request.nextUrl.origin) {
      console.warn(
        `[Customer Portal] Loop prevented: NEXT_PUBLIC_PUBLIC_WEB_URL (${rawUrl}) points to the portal itself instead of the public website (http://localhost:3002).`
      );
      return NextResponse.next();
    }

    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static asset bundles)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (public meta files)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};