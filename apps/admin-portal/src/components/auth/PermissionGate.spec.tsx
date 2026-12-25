import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { PermissionGate } from './PermissionGate';

const mockUseAuth = vi.fn();
vi.mock('@/context/AdminAuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('PermissionGate', () => {
  afterEach(() => cleanup());

  it('hides children and renders fallback when role check fails', () => {
    mockUseAuth.mockReturnValue({
      hasRole: () => false,
      hasPermission: () => true,
    });

    render(
      <PermissionGate roles={['ADMIN']} fallback={<span>Denied</span>}>
        <button>Delete Server</button>
      </PermissionGate>,
    );

    expect(screen.queryByText('Delete Server')).toBeNull();
    expect(screen.getByText('Denied')).toBeTruthy();
  });

  it('hides children when permission check fails even if role passes', () => {
    mockUseAuth.mockReturnValue({
      hasRole: () => true,
      hasPermission: () => false,
    });

    render(
      <PermissionGate roles={['OPERATIONAL_STAFF']} permissions={['servers.delete']}>
        <button>Delete Server</button>
      </PermissionGate>,
    );

    expect(screen.queryByText('Delete Server')).toBeNull();
  });

  it('renders children when both role and permission checks pass', () => {
    mockUseAuth.mockReturnValue({
      hasRole: () => true,
      hasPermission: () => true,
    });

    render(
      <PermissionGate roles={['ADMIN']} permissions={['servers.delete']}>
        <button>Delete Server</button>
      </PermissionGate>,
    );

    expect(screen.getByText('Delete Server')).toBeTruthy();
  });
});