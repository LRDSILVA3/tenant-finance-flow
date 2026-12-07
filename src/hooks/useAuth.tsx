// Authentication Hook (Node.js JWT Backend — FarmFlow Server Standard)

import { useState, useEffect, useCallback } from 'react';
import {
  api,
  ApiError,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
  ACTIVE_CLIENT_STORAGE_KEY,
} from '@/services/api';

export const AUTH_CHANGE_EVENT = '@Previna:authChange';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string | null;
  isAdmin?: boolean;
  whatsappNumber?: string | null;
  createdAt?: string;
  settings?: {
    enablePaymentMethods: boolean;
    enableCommission: boolean;
  };
  user_metadata?: Record<string, unknown>;
}

export interface AuthSession {
  access_token: string;
  user: AuthUser;
}

export interface SignUpPayload {
  email: string;
  password: string;
  fullName?: string;
  whatsappNumber?: string;
}

export interface UseAuthReturn {
  user: AuthUser | null;
  session: AuthSession | null;
  loading: boolean;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ data: { user: AuthUser; session: AuthSession } | null; error: Error | null }>;
  signUp: (
    payload: SignUpPayload,
  ) => Promise<{ data: { user: AuthUser; session: AuthSession } | null; error: Error | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

let syncedToken: string | null = null;
let inFlightMePromise: Promise<{ user: AuthUser }> | null = null;

export const clearAuthSession = (): void => {
  try {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_CLIENT_STORAGE_KEY);
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('sb-') || key.includes('supabase.auth')) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // ignore storage errors
  }
  syncedToken = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
  }
};

export const persistAuthSession = (token: string, user: AuthUser): AuthSession => {
  syncedToken = token;
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
  const session: AuthSession = { access_token: token, user };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
  }
  return session;
};

export const getStoredAuthSession = (): AuthSession | null => {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!token || !rawUser) return null;
    const user = JSON.parse(rawUser) as AuthUser;
    if (!user?.id) return null;
    return { access_token: token, user };
  } catch {
    return null;
  }
};

export const useAuth = (): UseAuthReturn => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  const syncFromStorage = useCallback(() => {
    const stored = getStoredAuthSession();
    if (stored) {
      setUser(stored.user);
      setSession(stored);
    } else {
      setUser(null);
      setSession(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    syncFromStorage();

    const localToken = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (localToken && syncedToken !== localToken) {
      syncedToken = localToken;
      if (!inFlightMePromise) {
        inFlightMePromise = api
          .get<{ user: AuthUser }>('/sessions/me', { skipTenantHeader: true })
          .finally(() => {
            inFlightMePromise = null;
          });
      }

      inFlightMePromise
        .then(res => {
          if (res?.user && localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) === localToken) {
            const currentRaw = localStorage.getItem(AUTH_USER_STORAGE_KEY);
            const nextRaw = JSON.stringify(res.user);
            if (currentRaw !== nextRaw) {
              localStorage.setItem(AUTH_USER_STORAGE_KEY, nextRaw);
              window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
            }
          }
        })
        .catch(err => {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            clearAuthSession();
          }
        });
    }

    const handleAuthChange = () => {
      syncFromStorage();
    };

    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    };
  }, [syncFromStorage]);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const res = await api.post<{ token: string; user: AuthUser }>(
        '/sessions',
        { email: email.trim(), password },
        { skipTenantHeader: true },
      );

      const newSession = persistAuthSession(res.token, res.user);
      setUser(res.user);
      setSession(newSession);
      return { data: { user: res.user, session: newSession }, error: null };
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Erro ao fazer login');
      return { data: null, error };
    }
  }, []);

  const signUp = useCallback(async (payload: SignUpPayload) => {
    try {
      const res = await api.post<{ token: string; user: AuthUser }>(
        '/users',
        {
          email: payload.email.trim(),
          password: payload.password,
          fullName: payload.fullName,
          whatsappNumber: payload.whatsappNumber,
        },
        { skipTenantHeader: true },
      );

      const newSession = persistAuthSession(res.token, res.user);
      setUser(res.user);
      setSession(newSession);
      return { data: { user: res.user, session: newSession }, error: null };
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Erro ao criar conta');
      return { data: null, error };
    }
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    try {
      await api.put(
        '/users/me/password',
        { password: newPassword },
        { skipTenantHeader: true },
      );
      return { error: null };
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error('Erro ao atualizar senha');
      return { error };
    }
  }, []);

  const signOut = useCallback(async () => {
    clearAuthSession();
    window.location.href = '/';
  }, []);

  return {
    user,
    session,
    loading,
    signIn,
    signUp,
    updatePassword,
    signOut,
  };
};
