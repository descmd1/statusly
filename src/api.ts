/**
 * Base URL of the API. In production the backend is on another domain, set with
 * VITE_API_URL (e.g. https://statusly-api.onrender.com). Locally it's empty and
 * Vite's dev server proxies /api to the backend.
 */
const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '') + '/api';

const TOKEN_KEY = 'statusly.token';
const REFRESH_KEY = 'statusly.refresh';

/** Tokens returned by login, register and refresh. */
export type Session = { token: string; refreshToken: string };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return read(TOKEN_KEY);
}

export function setSession(session: Session | null) {
  try {
    if (session) {
      localStorage.setItem(TOKEN_KEY, session.token);
      localStorage.setItem(REFRESH_KEY, session.refreshToken);
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_KEY);
    }
  } catch {
    // storage unavailable (private mode): session lasts until reload
  }
}

/** Signs out this device: forgets the tokens and tells the server to revoke the refresh token. */
export function revokeSession() {
  const refreshToken = read(REFRESH_KEY);
  setSession(null);
  if (refreshToken) {
    fetch(API + '/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => {});
  }
}

function endSession() {
  setSession(null);
  window.dispatchEvent(new Event('statusly:logout'));
}

type RefreshResult = 'ok' | 'failed' | 'offline';
let refreshing: Promise<RefreshResult> | null = null;

/** Runs `fn` while holding a lock shared by all open tabs, so only one tab refreshes at a time. */
async function withTabLock<T>(fn: () => Promise<T>): Promise<T> {
  if (navigator.locks) return await navigator.locks.request('statusly.refresh', fn);
  return fn();
}

/**
 * Gets a new access token using the refresh token. `stale` is the access token
 * that was just rejected; if another tab has already replaced it, that new one is used.
 */
function refreshSession(stale: string | null): Promise<RefreshResult> {
  refreshing ??= withTabLock(async (): Promise<RefreshResult> => {
    const current = getToken();
    if (current && current !== stale) return 'ok';
    const refreshToken = read(REFRESH_KEY);
    if (!refreshToken) return 'failed';
    let res: Response;
    try {
      res = await fetch(API + '/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      return 'offline';
    }
    if (!res.ok) return 'failed';
    setSession((await res.json()) as Session);
    return 'ok';
  }).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

const NO_REFRESH = new Set(['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']);

/**
 * Handles a 401 on an authenticated request. Returns true if the request
 * should be retried with a new access token; otherwise ends the session.
 */
async function recoverFrom401(path: string, sentToken: string | null, retried: boolean): Promise<boolean> {
  if (NO_REFRESH.has(path)) return false;
  if (!retried) {
    const result = await refreshSession(sentToken);
    if (result === 'ok') return true;
    if (result === 'offline') throw new ApiError('No connection. Check your internet and try again.', 0);
  }
  endSession();
  return false;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function messageOf(data: unknown, fallback: string): string {
  const m = (data as { message?: unknown } | null)?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string') return m;
  return fallback;
}

export function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  return request<T>(path, opts, false);
}

async function request<T>(path: string, opts: { method?: string; body?: unknown }, retried: boolean): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: string | undefined;
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(API + path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body });
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0);
  }
  if (res.status === 401 && (await recoverFrom401(path, token, retried))) return request<T>(path, opts, true);
  if (res.status === 402) window.dispatchEvent(new Event('statusly:paywall'));
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) throw new ApiError(messageOf(data, res.statusText || 'Something went wrong'), res.status);
  return data as T;
}

/** Multipart upload with progress (0–1), so slow connections show something happening. */
export async function uploadFiles<T>(path: string, files: File[], onProgress?: (p: number) => void): Promise<T> {
  for (let retried = false; ; retried = true) {
    const token = getToken();
    const { status, data } = await sendUpload(path, files, token, onProgress);
    if (status === 401 && (await recoverFrom401(path, token, retried))) continue;
    if (status === 402) window.dispatchEvent(new Event('statusly:paywall'));
    if (status >= 200 && status < 300) return data as T;
    if (status === 413) throw new ApiError('A file is larger than 20 MB.', 413);
    throw new ApiError(messageOf(data, 'Upload failed'), status);
  }
}

function sendUpload(
  path: string,
  files: File[],
  token: string | null,
  onProgress?: (p: number) => void,
): Promise<{ status: number; data: unknown }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f, f.name));
    const xhr = new XMLHttpRequest();
    xhr.open('POST', API + path);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection and try again.', 0));
    xhr.onload = () => {
      let data: unknown = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }
      resolve({ status: xhr.status, data });
    };
    xhr.send(form);
  });
}
