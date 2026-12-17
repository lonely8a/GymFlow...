const BASE = import.meta.env.VITE_API_URL || '/api';

export const session = {
  get token() { try { return localStorage.getItem('gf_token'); } catch { return null; } },
  get user() { try { return JSON.parse(localStorage.getItem('gf_user') || 'null'); } catch { return null; } },
  save(token, user) { try { localStorage.setItem('gf_token', token); localStorage.setItem('gf_user', JSON.stringify(user)); } catch { /* modo privado */ } },
  clear() { try { localStorage.removeItem('gf_token'); localStorage.removeItem('gf_user'); } catch { /* */ } },
};

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export async function api(path, { method = 'GET', body, params } = {}) {
  const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString() : '';
  const res = await fetch(`${BASE}${path}${qs}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && session.token) { session.clear(); window.dispatchEvent(new Event('gf:logout')); }
    const det = Array.isArray(data.details) ? ' — ' + data.details.map((d) => d.mensaje).join('; ') : '';
    throw new ApiError(res.status, (data.error || 'Error de red') + det, data.details);
  }
  return data;
}
