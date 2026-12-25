import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('customer-portal api (token refresh deduplication & 401 retry)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('deduplicates concurrent refreshAccessToken() calls into a single /auth/refresh request', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'tok-123' }), { status: 200 }),
    );

    const { refreshAccessToken } = await import('./api');
    const [t1, t2, t3] = await Promise.all([
      refreshAccessToken(),
      refreshAccessToken(),
      refreshAccessToken(),
    ]);

    expect(t1).toBe('tok-123');
    expect(t2).toBe('tok-123');
    expect(t3).toBe('tok-123');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries fetchHostingOverview once on 401 after forcing a token refresh', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'stale-tok' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'fresh-tok' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ hasService: true, websites: [] }), { status: 200 }),
      );

    const { fetchHostingOverview } = await import('./api');
    const overview = await fetchHostingOverview();

    expect(overview).toEqual({ hasService: true, websites: [] });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('throws AUTH_REDIRECT when refresh returns 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));

    const { fetchHostingOverview } = await import('./api');
    await expect(fetchHostingOverview()).rejects.toThrow(/AUTH_REDIRECT/);
  });
});