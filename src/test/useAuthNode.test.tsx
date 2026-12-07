import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  useAuth,
  clearAuthSession,
  getStoredAuthSession,
} from '@/hooks/useAuth';
import { AUTH_TOKEN_STORAGE_KEY } from '@/services/api';

describe('useAuth Hook (Node.js JWT Backend)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    clearAuthSession();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('performs signIn via POST /api/sessions and persists session in localStorage', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        token: 'jwt-node-123',
        user: {
          id: 'u-1',
          email: 'loja@previna.com',
          isAdmin: false,
          whatsappNumber: '45999998888',
        },
      }),
    } as Response);

    const { result } = renderHook(() => useAuth());

    let loginRes: Awaited<ReturnType<typeof result.current.signIn>> | undefined;
    await act(async () => {
      loginRes = await result.current.signIn('loja@previna.com', '123456');
    });

    expect(loginRes?.error).toBeNull();
    expect(result.current.user?.email).toBe('loja@previna.com');
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('jwt-node-123');
    expect(getStoredAuthSession()?.user.id).toBe('u-1');
  });

  it('performs signUp via POST /api/users and authenticates immediately', async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        token: 'jwt-signup-456',
        user: {
          id: 'u-2',
          email: 'nova@empresa.com',
          fullName: 'Nova Empresa',
          isAdmin: false,
        },
      }),
    } as Response);

    const { result } = renderHook(() => useAuth());

    await act(async () => {
      const res = await result.current.signUp({
        email: 'nova@empresa.com',
        password: 'password123',
        fullName: 'Nova Empresa',
        whatsappNumber: '11988887777',
      });
      expect(res.error).toBeNull();
    });

    expect(result.current.user?.id).toBe('u-2');
    expect(result.current.session?.access_token).toBe('jwt-signup-456');
  });
});
