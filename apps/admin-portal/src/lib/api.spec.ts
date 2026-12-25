import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiFetch, setApiAccessToken, getApiAccessToken } from './api';

const refreshAdminTokenMock = vi.fn();
vi.mock('./auth-api', () => ({
  refreshAdminToken: () => refreshAdminTokenMock(),
}));

describe('admin-portal apiFetch', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    refreshAdminTokenMock.mockReset();
    setApiAccessToken('old-token');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('attaches X-Portal-Scope: ADMIN_PORTAL, credentials: include, and Bearer token', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const data = await apiFetch<{ ok: boolean }>('/admin/servers');
    expect(data.ok).toBe(true);

    const [, init] = fetchMock.mock.calls[0];
    expect(init.credentials).toBe('include');
    expect((init.headers as Headers).get('X-Portal-Scope')).toBe('ADMIN_PORTAL');
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer old-token');
  });

  it('retries once with a fresh token after a 401 response', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Expired' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [1] }), { status: 200 }));
    refreshAdminTokenMock.mockResolvedValueOnce('fresh-token');

    const res = await apiFetch<{ items: number[] }>('/admin/servers');

    expect(res.items).toEqual([1]);
    expect(getApiAccessToken()).toBe('fresh-token');
    expect(refreshAdminTokenMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('clears in-memory token and throws when 401 refresh fails', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Revoked' }), { status: 401 }),
    );
    refreshAdminTokenMock.mockResolvedValueOnce(null);

    await expect(apiFetch('/admin/servers')).rejects.toThrow('Revoked');
    expect(getApiAccessToken()).toBeNull();
  });
});