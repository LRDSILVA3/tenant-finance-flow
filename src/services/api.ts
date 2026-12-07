export const AUTH_TOKEN_STORAGE_KEY = '@Previna:token';
export const AUTH_USER_STORAGE_KEY = '@Previna:user';
export const ACTIVE_CLIENT_STORAGE_KEY = 'selectedClientId';

export const getBackendOrigin = (): string => {
  const configured = import.meta.env.VITE_API_URL;
  if (configured && typeof configured === 'string' && configured.trim() !== '') {
    return configured.replace(/\/+$/, '');
  }

  // Local Vite dev server (ports 5173 / 8080) connects directly to Express on :3334
  if (
    typeof window !== 'undefined' &&
    (import.meta.env.DEV ||
      window.location.port === '5173' ||
      window.location.port === '8080')
  ) {
    return 'http://localhost:3334';
  }

  // Production (Docker + Nginx reverse proxy / Coolify): relative origin
  return '';
};

export const getWsUrl = (token?: string | null): string => {
  const origin = getBackendOrigin();
  let wsBase: string;

  if (origin) {
    wsBase = origin.replace(/^http/, 'ws') + '/ws';
  } else if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsBase = `${protocol}//${window.location.host}/ws`;
  } else {
    wsBase = 'ws://localhost:3334/ws';
  }

  return token ? `${wsBase}?token=${encodeURIComponent(token)}` : wsBase;
};

export class ApiError extends Error {
  public status: number;
  public data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export interface ApiRequestOptions extends RequestInit {
  clientId?: string | null;
  skipTenantHeader?: boolean;
  skipAuth?: boolean;
}

async function request<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { clientId, skipTenantHeader, skipAuth, ...fetchOptions } = options;

  const token =
    !skipAuth && typeof localStorage !== 'undefined'
      ? localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
      : null;

  const resolvedClientId =
    clientId !== undefined
      ? clientId
      : !skipTenantHeader && !skipAuth && typeof localStorage !== 'undefined'
        ? localStorage.getItem(ACTIVE_CLIENT_STORAGE_KEY)
        : null;

  const isFormData =
    typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (resolvedClientId && !headers['X-Client-Id']) {
    headers['X-Client-Id'] = resolvedClientId;
  }

  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const fullPath = normalizedPath.startsWith('/api/') || normalizedPath === '/health'
    ? normalizedPath
    : `/api${normalizedPath}`;

  const url = endpoint.startsWith('http')
    ? endpoint
    : `${getBackendOrigin()}${fullPath}`;

  const response = await fetch(url, {
    ...fetchOptions,
    headers,
  });

  if (response.status === 204) {
    return {} as T;
  }

  const responseData = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg =
      responseData?.message ||
      responseData?.error ||
      `Request failed with status ${response.status}`;
    throw new ApiError(errorMsg, response.status, responseData);
  }

  return responseData as T;
}

export const api = {
  get: <T>(endpoint: string, options?: ApiRequestOptions) =>
    request<T>(endpoint, { method: 'GET', ...options }),

  post: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>(endpoint, {
      method: 'POST',
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
      ...options,
    }),

  put: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>(endpoint, {
      method: 'PUT',
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
      ...options,
    }),

  patch: <T>(endpoint: string, body?: unknown, options?: ApiRequestOptions) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
      ...options,
    }),

  delete: <T>(endpoint: string, options?: ApiRequestOptions) =>
    request<T>(endpoint, { method: 'DELETE', ...options }),
};

export default api;
