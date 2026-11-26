import { Platform } from 'react-native';

const defaultOrigin =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || defaultOrigin).replace(/\/+$/, '');
export const API_BASE = `${API_ORIGIN}/api/v1`;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: any,
  ) {
    super(message);
  }
}

export interface AuthHooks {
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  getLanguage: () => 'en' | 'sw';
  onTokensRefreshed: (accessToken: string, refreshToken: string) => Promise<void>;
  onAuthFailed: () => Promise<void>;
}

let hooks: AuthHooks = {
  getAccessToken: () => null,
  getRefreshToken: () => null,
  getLanguage: () => 'en',
  onTokensRefreshed: async () => {},
  onAuthFailed: async () => {},
};

export function registerApiAuthHooks(next: AuthHooks) {
  hooks = next;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const rt = hooks.getRefreshToken();
    if (!rt) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (!res.ok) {
        await hooks.onAuthFailed();
        return null;
      }
      const data = await res.json();
      await hooks.onTokensRefreshed(data.accessToken, data.refreshToken);
      return data.accessToken as string;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

type Query = Record<string, string | number | boolean | null | undefined>;

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${API_BASE}${path}`);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    });
  }
  return url.toString();
}

async function rawRequest(
  method: string,
  path: string,
  opts: { query?: Query; body?: unknown; headers?: Record<string, string>; retryAuth?: boolean } = {},
): Promise<any> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': hooks.getLanguage(),
    ...(opts.headers ?? {}),
  };
  const token = hooks.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Could not connect. Please check your internet connection.');
  }

  if (res.status === 401 && opts.retryAuth !== false && !path.startsWith('/auth/')) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return rawRequest(method, path, { ...opts, retryAuth: false });
    }
  }

  const text = await res.text();
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const err = json?.error;
    throw new ApiError(
      res.status,
      err?.code || 'SERVER_ERROR',
      err?.message || 'Something went wrong. Please try again.',
      err?.details,
    );
  }
  return json;
}

export const api = {
  get: async <T>(path: string, query?: Query): Promise<T> => {
    const body = await rawRequest('GET', path, { query });
    return body && typeof body === 'object' && 'data' in body ? (body.data as T) : (body as T);
  },
  list: async <T>(path: string, query?: Query): Promise<{ data: T[]; meta?: { page: number; limit: number; total: number; unread?: number } }> => {
    return rawRequest('GET', path, { query });
  },
  post: async <T>(path: string, body?: unknown, headers?: Record<string, string>): Promise<T> => {
    const res = await rawRequest('POST', path, { body: body ?? {}, headers });
    return res && typeof res === 'object' && 'data' in res ? (res.data as T) : (res as T);
  },
  patch: async <T>(path: string, body?: unknown): Promise<T> => {
    const res = await rawRequest('PATCH', path, { body });
    return res && typeof res === 'object' && 'data' in res ? (res.data as T) : (res as T);
  },
  put: async <T>(path: string, body?: unknown): Promise<T> => {
    const res = await rawRequest('PUT', path, { body });
    return res && typeof res === 'object' && 'data' in res ? (res.data as T) : (res as T);
  },
  del: async <T = { ok: boolean }>(path: string): Promise<T> => {
    return rawRequest('DELETE', path);
  },
};
