const BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the API running?');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.details?.map((d) => d.message).join(', ');
    throw new Error(detail || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  list: () => request('/endpoints'),
  create: (body) => request('/endpoints', { method: 'POST', body: JSON.stringify(body) }),
  remove: (id) => request(`/endpoints/${id}`, { method: 'DELETE' }),
  ping: (id) => request(`/endpoints/${id}/ping`, { method: 'POST' }),
  history: (id, limit = 50) => request(`/endpoints/${id}/pings?limit=${limit}`),
};
