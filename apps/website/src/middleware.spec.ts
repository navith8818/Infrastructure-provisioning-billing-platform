import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from './middleware';

function makeRequest(pathname: string, hasSession: boolean) {
  const req = new NextRequest(`http://localhost:3002${pathname}`, {
    headers: hasSession ? { cookie: 'ss_auth=1' } : {},
  });
  return req;
}

describe('website auth middleware', () => {
  it('redirects authenticated users away from /login and /register to /', () => {
    const loginRes = middleware(makeRequest('/login', true));
    expect(loginRes.headers.get('location')).toBe('http://localhost:3002/');

    const regRes = middleware(makeRequest('/register', true));
    expect(regRes.headers.get('location')).toBe('http://localhost:3002/');
  });

  it('redirects unauthenticated users away from /logout to /login', () => {
    const res = middleware(makeRequest('/logout', false));
    expect(res.headers.get('location')).toBe('http://localhost:3002/login');
  });

  it('allows unauthenticated users to visit /login', () => {
    const res = middleware(makeRequest('/login', false));
    expect(res.headers.get('location')).toBeNull();
  });
});