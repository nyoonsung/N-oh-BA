/** Login state and the small JSON API client used for account saves. */

const TOKEN_KEY = 'nohba-token';

export interface AccountProfile {
  username: string;
  nickname: string;
}

let token: string | null = readToken();
let profile: AccountProfile | null = null;

function readToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function storeToken(value: string | null): void {
  token = value;
  try {
    if (value) window.localStorage.setItem(TOKEN_KEY, value);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Without storage the login simply lasts for this visit.
  }
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function isLoggedIn(): boolean {
  return !!token && !!profile;
}

export function getProfile(): AccountProfile | null {
  return profile;
}

export function hasStoredToken(): boolean {
  return !!token;
}

/** Returns the current account session token for the same-origin PVP room handshake. */
export function getSessionToken(): string | null {
  return token;
}

/** POSTs JSON when a body is given, otherwise GETs. Throws ApiError with a Korean message. */
export async function apiRequest<T = unknown>(path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.', 0);
  }
  let data: { ok?: boolean; error?: string } & Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    // Non-JSON answer (for example a static host without the API).
  }
  if (!response.ok || !data.ok) {
    if (response.status === 401 && token) {
      storeToken(null);
      profile = null;
    }
    throw new ApiError(data.error ?? '요청을 처리하지 못했습니다. (' + response.status + ')', response.status);
  }
  return data as T;
}

/** True when this site is served by the N-OH-BA server (not a static mirror). */
export async function serverAvailable(): Promise<boolean> {
  try {
    const response = await fetch('/api/health');
    if (!response.ok) return false;
    const data = await response.json() as { ok?: boolean };
    return data.ok === true;
  } catch {
    return false;
  }
}

export interface SessionData<S> {
  profile: AccountProfile;
  save: S;
}

export async function restoreSession<S>(): Promise<SessionData<S> | null> {
  if (!token) return null;
  try {
    const data = await apiRequest<SessionData<S>>('/api/me');
    profile = data.profile;
    return data;
  } catch {
    return null;
  }
}

export async function login<S>(username: string, password: string): Promise<SessionData<S>> {
  const data = await apiRequest<SessionData<S> & { token: string }>('/api/login', { username, password });
  storeToken(data.token);
  profile = data.profile;
  return data;
}

export async function register<S>(username: string, password: string, nickname: string): Promise<SessionData<S>> {
  const data = await apiRequest<SessionData<S> & { token: string }>('/api/register', { username, password, nickname });
  storeToken(data.token);
  profile = data.profile;
  return data;
}

export async function logout(): Promise<void> {
  try {
    if (token) await apiRequest('/api/logout', {});
  } catch {
    // Already invalid on the server; forget it locally either way.
  }
  storeToken(null);
  profile = null;
}
