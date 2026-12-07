// Native Node.js Backend Client (HTTP + WebSockets + Uploads)
// Replaces @supabase/supabase-js with 100% FarmFlow-standard Node/Express communication.

import {
  api,
  getWsUrl,
  getBackendOrigin,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
} from '@/services/api';
import {
  getStoredAuthSession,
  persistAuthSession,
  clearAuthSession,
  AUTH_CHANGE_EVENT,
} from '@/hooks/useAuth';

interface QueryFilter {
  op: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'ilike' | 'in' | 'is' | 'or';
  column?: string;
  value?: unknown;
  orExpression?: string;
}

class NodeQueryBuilder<T = any> implements PromiseLike<{ data: T; error: any }> {
  private table: string;
  private action: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private selectStr = '*';
  private filters: QueryFilter[] = [];
  private orders: Array<{ column: string; ascending?: boolean }> = [];
  private limitVal?: number;
  private valuesPayload?: unknown;
  private onConflictCol?: string;
  private isSingle = false;
  private isMaybeSingle = false;

  constructor(table: string) {
    this.table = table;
  }

  public select(columns = '*') {
    if (this.action === 'select') {
      this.selectStr = columns;
    } else {
      this.selectStr = columns;
    }
    return this;
  }

  public insert(values: unknown) {
    this.action = 'insert';
    this.valuesPayload = values;
    return this;
  }

  public update(values: unknown) {
    this.action = 'update';
    this.valuesPayload = values;
    return this;
  }

  public upsert(values: unknown, opts?: { onConflict?: string }) {
    this.action = 'upsert';
    this.valuesPayload = values;
    this.onConflictCol = opts?.onConflict;
    return this;
  }

  public delete() {
    this.action = 'delete';
    return this;
  }

  public eq(column: string, value: unknown) {
    this.filters.push({ op: 'eq', column, value });
    return this;
  }

  public neq(column: string, value: unknown) {
    this.filters.push({ op: 'neq', column, value });
    return this;
  }

  public gt(column: string, value: unknown) {
    this.filters.push({ op: 'gt', column, value });
    return this;
  }

  public gte(column: string, value: unknown) {
    this.filters.push({ op: 'gte', column, value });
    return this;
  }

  public lt(column: string, value: unknown) {
    this.filters.push({ op: 'lt', column, value });
    return this;
  }

  public lte(column: string, value: unknown) {
    this.filters.push({ op: 'lte', column, value });
    return this;
  }

  public ilike(column: string, pattern: string) {
    this.filters.push({ op: 'ilike', column, value: pattern });
    return this;
  }

  public in(column: string, values: unknown[]) {
    this.filters.push({ op: 'in', column, value: values });
    return this;
  }

  public is(column: string, value: unknown) {
    this.filters.push({ op: 'is', column, value });
    return this;
  }

  public or(expression: string) {
    this.filters.push({ op: 'or', orExpression: expression });
    return this;
  }

  public order(column: string, opts?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: opts?.ascending ?? true });
    return this;
  }

  public limit(count: number) {
    this.limitVal = count;
    return this;
  }

  public single() {
    this.isSingle = true;
    return this.execute();
  }

  public maybeSingle() {
    this.isMaybeSingle = true;
    return this.execute();
  }

  private async execute(): Promise<{ data: T; error: any }> {
    try {
      const res = await api.post<{ data: T; error: any }>('/data/query', {
        table: this.table,
        action: this.action,
        select: this.selectStr,
        filters: this.filters,
        orders: this.orders,
        limit: this.limitVal,
        values: this.valuesPayload,
        onConflict: this.onConflictCol,
        single: this.isSingle,
        maybeSingle: this.isMaybeSingle,
      });
      return {
        data: (res?.data ?? null) as T,
        error: res?.error ?? null,
      };
    } catch (err: any) {
      return {
        data: null as unknown as T,
        error: { message: err?.message || 'Node API request failed', status: err?.status },
      };
    }
  }

  public then<TResult1 = { data: T; error: any }, TResult2 = never>(
    onfulfilled?: ((value: { data: T; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export class NodeRealtimeChannel {
  public readonly name: string;
  private ws: WebSocket | null = null;
  private broadcastHandlers = new Map<string, Array<(msg: { payload: any }) => void>>();
  private postgresHandlers: Array<(payload: any) => void> = [];
  private selfBroadcast: boolean;

  constructor(name: string, opts?: { config?: { broadcast?: { self?: boolean } } }) {
    this.name = name;
    this.selfBroadcast = Boolean(opts?.config?.broadcast?.self);
  }

  public on(
    type: 'broadcast' | 'postgres_changes' | string,
    filter: { event?: string; [k: string]: any },
    callback: (payload: any) => void,
  ) {
    if (type === 'broadcast') {
      const ev = filter?.event || '*';
      if (!this.broadcastHandlers.has(ev)) {
        this.broadcastHandlers.set(ev, []);
      }
      this.broadcastHandlers.get(ev)!.push(callback);
    } else if (type === 'postgres_changes') {
      this.postgresHandlers.push(callback);
    }
    return this;
  }

  public subscribe(statusCb?: (status: string) => void) {
    if (typeof WebSocket === 'undefined') {
      statusCb?.('SUBSCRIBED');
      return this;
    }

    try {
      const token =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
          : null;
      this.ws = new WebSocket(getWsUrl(token));

      this.ws.onopen = () => {
        this.ws?.send(JSON.stringify({ type: 'join', channel: this.name }));
        statusCb?.('SUBSCRIBED');
      };

      this.ws.onmessage = ev => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === 'event' && msg.channel === this.name) {
            if (msg.event === 'postgres_changes') {
              this.postgresHandlers.forEach(cb => cb(msg.payload));
            } else {
              const handlers = [
                ...(this.broadcastHandlers.get(msg.event) || []),
                ...(this.broadcastHandlers.get('*') || []),
              ];
              handlers.forEach(cb => cb({ payload: msg.payload }));
            }
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      this.ws.onerror = () => {
        statusCb?.('CHANNEL_ERROR');
      };
    } catch {
      statusCb?.('CHANNEL_ERROR');
    }

    return this;
  }

  public async send(envelope: { type?: string; event: string; payload?: any }) {
    if (this.selfBroadcast) {
      const handlers = this.broadcastHandlers.get(envelope.event) || [];
      handlers.forEach(cb => cb({ payload: envelope.payload }));
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'broadcast',
          channel: this.name,
          event: envelope.event,
          payload: envelope.payload,
        }),
      );
      return 'ok';
    }
    return 'error';
  }

  public unsubscribe() {
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'leave', channel: this.name }));
        }
        this.ws.close();
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }
  }
}

export const supabase = {
  from: <T = any>(table: string) => new NodeQueryBuilder<T>(table),

  rpc: async <T = any>(fn: string, args?: Record<string, unknown>) => {
    try {
      return await api.post<{ data: T; error: any }>(`/data/rpc/${encodeURIComponent(fn)}`, args || {});
    } catch (err: any) {
      return { data: null as unknown as T, error: { message: err?.message || 'RPC error' } };
    }
  },

  channel: (name: string, opts?: { config?: { broadcast?: { self?: boolean } } }) =>
    new NodeRealtimeChannel(name, opts),

  removeChannel: (channel: NodeRealtimeChannel | null | undefined) => {
    channel?.unsubscribe?.();
  },

  storage: {
    from: (_bucket: string) => ({
      upload: async (filePath: string, blob: Blob) => {
        try {
          const formData = new FormData();
          const filename = filePath.split('/').pop() || `${Date.now()}.webp`;
          formData.append('file', blob, filename);
          const res = await api.post<{ publicUrl: string; path: string }>(
            '/uploads/products',
            formData,
          );
          return { data: { path: res.publicUrl || res.path }, error: null };
        } catch (err: any) {
          return { data: null, error: { message: err?.message || 'Upload error' } };
        }
      },
      getPublicUrl: (pathOrUrl: string) => {
        const origin = getBackendOrigin();
        const publicUrl =
          pathOrUrl.startsWith('http') || pathOrUrl.startsWith('data:')
            ? pathOrUrl
            : pathOrUrl.startsWith('/')
              ? `${origin}${pathOrUrl}`
              : `${origin}/uploads/products/${pathOrUrl}`;
        return { data: { publicUrl } };
      },
    }),
  },

  auth: {
    getSession: async () => ({
      data: { session: getStoredAuthSession() },
      error: null,
    }),
    getUser: async () => ({
      data: { user: getStoredAuthSession()?.user || null },
      error: null,
    }),
    setSession: async ({ access_token }: { access_token: string; refresh_token?: string }) => {
      if (!access_token) return { data: { session: null }, error: new Error('Missing token') };
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, access_token);
      try {
        const me = await api.get<{ user: any }>('/sessions/me', { skipTenantHeader: true });
        if (me?.user) {
          const session = persistAuthSession(access_token, me.user);
          return { data: { session }, error: null };
        }
      } catch {
        const fallbackUser = JSON.parse(localStorage.getItem(AUTH_USER_STORAGE_KEY) || 'null');
        if (fallbackUser) {
          return { data: { session: { access_token, user: fallbackUser } }, error: null };
        }
      }
      return { data: { session: getStoredAuthSession() }, error: null };
    },
    onAuthStateChange: (callback: (event: string, session: any) => void) => {
      const handler = () => {
        const current = getStoredAuthSession();
        callback(current ? 'SIGNED_IN' : 'SIGNED_OUT', current);
      };
      if (typeof window !== 'undefined') {
        window.addEventListener(AUTH_CHANGE_EVENT, handler);
      }
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              if (typeof window !== 'undefined') {
                window.removeEventListener(AUTH_CHANGE_EVENT, handler);
              }
            },
          },
        },
      };
    },
    signOut: async () => {
      clearAuthSession();
      return { error: null };
    },
    updateUser: async ({ password }: { password?: string }) => {
      if (password) {
        try {
          await api.put('/users/me/password', { password }, { skipTenantHeader: true });
          return { data: { user: getStoredAuthSession()?.user || null }, error: null };
        } catch (err: any) {
          return { data: { user: null }, error: err };
        }
      }
      return { data: { user: getStoredAuthSession()?.user || null }, error: null };
    },
  },
};
