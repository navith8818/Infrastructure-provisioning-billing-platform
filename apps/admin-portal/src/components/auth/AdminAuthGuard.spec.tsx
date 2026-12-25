import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { AdminAuthGuard } from './AdminAuthGuard';

const replaceMock = vi.fn();
let currentPathname = '/servers';
const mockUseAdminAuth = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => currentPathname,
}));

vi.mock('@/context/AdminAuthContext', () => ({
  useAdminAuth: () => mockUseAdminAuth(),
}));

describe('AdminAuthGuard', () => {
  beforeEach(() => {
    replaceMock.mockReset();
    currentPathname = '/servers';
  });

  afterEach(() => cleanup());

  it('never leaks protected children while verifying session', () => {
    mockUseAdminAuth.mockReturnValue({ user: null, isLoading: true });

    render(
      <AdminAuthGuard>
        <div>Secret Admin Data</div>
      </AdminAuthGuard>,
    );

    expect(screen.queryByText('Secret Admin Data')).toBeNull();
    expect(screen.getByText(/Verifying security credentials/i)).toBeTruthy();
  });

  it('redirects unauthenticated users to /login and renders nothing', () => {
    mockUseAdminAuth.mockReturnValue({ user: null, isLoading: false });

    render(
      <AdminAuthGuard>
        <div>Secret Admin Data</div>
      </AdminAuthGuard>,
    );

    expect(screen.queryByText('Secret Admin Data')).toBeNull();
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });

  it('redirects already-authenticated staff away from /login to /', () => {
    currentPathname = '/login';
    mockUseAdminAuth.mockReturnValue({
      user: { id: 'a1', role: 'ADMIN' },
      isLoading: false,
    });

    render(
      <AdminAuthGuard>
        <div>Login Form</div>
      </AdminAuthGuard>,
    );

    expect(replaceMock).toHaveBeenCalledWith('/');
  });
});