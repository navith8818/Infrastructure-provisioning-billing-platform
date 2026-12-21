import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.get('ss_auth')?.value === '1';

  // 1. If already logged in, redirect away from /login and /register BEFORE HTML is sent
  if (hasSession && (pathname === '/login' || pathname === '/register')) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // 2. If NOT logged in, redirect away from /logout to /login immediately
  if (!hasSession && pathname === '/logout') {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/login', '/register', '/logout'],
};