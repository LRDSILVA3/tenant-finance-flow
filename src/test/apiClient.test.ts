import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  api,
  ApiError,
  AUTH_TOKEN_STORAGE_KEY,
  ACTIVE_CLIENT_STORAGE_KEY,
  getWsUrl,
} from '@/services/api';

describe('Frontend Node API Client (api.ts)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('injects Authorization Bearer token and X-Client-Id headers automatically', async () => {
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'jwt-test-token');
    localStorage.setItem(
      ACTIVE_CLIENT_STORAGE_KEY,
      '22222222-2222-2222-2222-222222222222',
    );

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok' }),
    } as Response);

    const res = await api.get<{ status: string }>('/orders');
    expect(res.status).toBe('ok');

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledOpts] = vi.mocked(global.fetch).mock.calls[0];
    expect(String(calledUrl)).toContain('/api/orders');
    expect((calledOpts?.headers as Record<string, string>)['Authorization']).toBe(
      'Bearer jwt-test-token',
    );
    expect((calledOpts?.headers as Record<string, string>)['X-Client-Id']).toBe(
      '22222222-2222-2222-2222-222222222222',
    );
  });

  it('throws ApiError with HTTP status code on non-2xx responses', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ message: 'Access denied to tenant' }),
    } as Response);

    await expect(api.get('/transactions')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      message: 'Access denied to tenant',
    } satisfies Partial<ApiError>);
  });

  it('resolves WebSocket URL with optional query token', () => {
    const url = getWsUrl('abc-123');
    expect(url).toContain('/ws?token=abc-123');
  });
});
