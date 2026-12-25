import { describe, it, expect, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from './middleware';

describe('customer-portal middleware', () => {
  const origPublicUrl = process.env.NEXT_PUBLIC_PUBLIC_WEB_URL;

  afterEach(() => {
    process.env.NEXT_PUBLIC_PUBLIC_WEB_URL = origPublicUrl;
  });

  it('redirects unauthenticated requests to the public website', () => {
    process.env.NEXT_PUBLIC_PUBLIC_WEB_URL = 'http://localhost:3002';
    const req = new NextRequest('http://localhost:3000/dashboard');

    const res = middleware(req);
    expect(res.headers.get('location')).toBe('http://localhost:3002/');
  });

  it('allows requests carrying a refreshToken or ss_auth cookie', () => {
    const req = new NextRequest('http://localhost:3000/dashboard', {
      headers: { cookie: 'ss_auth=1' },
    });

    const res = middleware(req);
    expect(res.headers.get('location')).toBeNull();
  });

  it('prevents infinite redirect loops when NEXT_PUBLIC_PUBLIC_WEB_URL matches portal origin', () => {
    process.env.NEXT_PUBLIC_PUBLIC_WEB_URL = 'http://localhost:3000';
    const req = new NextRequest('http://localhost:3000/dashboard');

    const res = middleware(req);
    expect(res.headers.get('location')).toBeNull();
  });
});