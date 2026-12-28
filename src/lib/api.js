import { trackApi } from './analytics.js';

// One place that knows where the server is. Empty VITE_API_URL = same origin (dev proxy or server serving the app).
export const SERVER_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const TOKEN_KEY = 'auction.token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

/**
 * request('GET', '/auctions/mine')
 * request('POST', '/auctions', { name })
 * request('POST', '/files', formData)   // FormData is sent as multipart
 */
export async function request(method, path, body, { signal } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`${SERVER_URL}/api${path}`, { method, headers, body: payload, signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
  }
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    const err = data?.error || {};
    throw new ApiError(res.status, err.code || 'HTTP_' + res.status, err.message || 'Something went wrong. Please try again.', err.details);
  }
  trackApi(method, path, data);
  return data;
}

export const api = {
  get: (p, o) => request('GET', p, undefined, o),
  post: (p, b, o) => request('POST', p, b, o),
  put: (p, b, o) => request('PUT', p, b, o),
  patch: (p, b, o) => request('PATCH', p, b, o),
  del: (p, o) => request('DELETE', p, undefined, o),
};

/** Server-stored pictures come as /api/files/<id>; give them the server's host when the app runs elsewhere. */
export const mediaUrl = (src) => (src && src.startsWith('/api/') ? `${SERVER_URL}${src}` : src || null);
export const fileUrl = (fileId) => (fileId ? `${SERVER_URL}/api/files/${fileId}` : null);
