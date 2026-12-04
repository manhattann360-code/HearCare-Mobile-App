import { Platform } from 'react-native';
import Constants from 'expo-constants';
import i18n from '@/i18n';

function resolveApiOrigin(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';
  const candidate = raw.replace(/^EXPO_PUBLIC_API_URL=/i, '').trim();

  if (candidate) {
    try {
      if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
        new URL(candidate);
        return candidate.replace(/\/+$/, '');
      }
    } catch {
      // Invalid URL handled below
    }
    if (__DEV__) {
      console.warn('[HearCare API] Ignoring invalid EXPO_PUBLIC_API_URL:', raw);
    }
  }

  if (__DEV__) {
    const hostUri = Constants.expoConfig?.hostUri;
    const metroHost = hostUri?.split(':')[0]?.trim();
    if (metroHost && metroHost !== 'localhost' && metroHost !== '127.0.0.1') {
      return `http://${metroHost}:4000`;
    }
  }

  const defaultOrigin =
    Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
  return defaultOrigin;
}

export const API_ORIGIN = resolveApiOrigin();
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
export const DEFAULT_TIMEOUT_MS = 25_000;
export const UPLOAD_TIMEOUT_MS = 45_000;
const REFRESH_TIMEOUT_MS = 15_000;
const NETWORK_WARN_THROTTLE_MS = 8000;
const lastNetworkWarnByEndpoint = new Map<string, number>();

/** True when a fetch failure was caused by our AbortController timeout (not by being offline). */
export function isTimeoutError(err: unknown): boolean {
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : String(err);
  return name === 'AbortError' || /abort|timed?\s*out/i.test(message);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const rt = hooks.getRefreshToken();
    if (!rt) return null;
    try {
      const res = await fetchWithTimeout(
        `${API_BASE}/auth/refresh`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refreshToken: rt }),
        },
        REFRESH_TIMEOUT_MS,
      );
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
  opts: {
    query?: Query;
    body?: unknown;
    formData?: FormData;
    headers?: Record<string, string>;
    retryAuth?: boolean;
    retriedNetwork?: boolean;
    timeoutMs?: number;
  } = {},
): Promise<any> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': hooks.getLanguage(),
    ...(opts.headers ?? {}),
  };
  const token = hooks.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined && !opts.formData) headers['Content-Type'] = 'application/json';

  let res: Response;
  let url = `${API_BASE}${path}`;
  const timeoutMs = opts.timeoutMs ?? (opts.formData ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);
  try {
    url = buildUrl(path, opts.query);
    res = await fetchWithTimeout(
      url,
      {
        method,
        headers,
        body: opts.formData ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      },
      timeoutMs,
    );
  } catch (err) {
    const timedOut = isTimeoutError(err);
    if (method === 'GET' && !opts.retriedNetwork) {
      // Safe to retry once: GET requests have no side effects.
      return rawRequest(method, path, { ...opts, retriedNetwork: true });
    }
    if (__DEV__) {
      const warnKey = `${method} ${path}`;
      const now = Date.now();
      const lastWarnAt = lastNetworkWarnByEndpoint.get(warnKey) ?? 0;
      if (now - lastWarnAt > NETWORK_WARN_THROTTLE_MS) {
        lastNetworkWarnByEndpoint.set(warnKey, now);
        const errName = err instanceof Error ? err.name : typeof err;
        const errMessage = err instanceof Error ? err.message : String(err);
        const reason = timedOut ? `Timeout after ${timeoutMs}ms` : 'Connection failure';
        console.warn(
          `[HearCare API] ${reason} on ${method} ${path} (${url}) — ${errName}: ${errMessage}`,
        );
      }
    }
    if (timedOut) {
      throw new ApiError(0, 'TIMEOUT', i18n.t('common.timeoutError'));
    }
    throw new ApiError(0, 'NETWORK', i18n.t('common.networkError'));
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
      err?.message || i18n.t('common.errorBody'),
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
  post: async <T>(path: string, body?: unknown, headers?: Record<string, string>, timeoutMs?: number): Promise<T> => {
    const res = await rawRequest('POST', path, { body: body ?? {}, headers, timeoutMs });
    return res && typeof res === 'object' && 'data' in res ? (res.data as T) : (res as T);
  },
  postForm: async <T>(path: string, formData: FormData, headers?: Record<string, string>): Promise<T> => {
    const res = await rawRequest('POST', path, { formData, headers });
    return res && typeof res === 'object' && 'data' in res ? (res.data as T) : (res as T);
  },
  patch: async <T>(path: string, body?: unknown): Promise<T> => {
    const res = await rawRequest('PATCH', path, { body });
    return res && typeof res === 'object' && 'data' in res ? (res.data as T) : (res as T);
  },
  patchForm: async <T>(path: string, formData: FormData, headers?: Record<string, string>): Promise<T> => {
    const res = await rawRequest('PATCH', path, { formData, headers });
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
