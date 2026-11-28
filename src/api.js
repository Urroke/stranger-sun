const rawUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
export const API_URL = /^https?:\/\//.test(rawUrl) ? rawUrl : `https://${rawUrl}`;

let token = null;
try { token = localStorage.getItem('ss_token'); } catch { /* storage unavailable */ }

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };
export const hasToken = () => !!token;

export function setToken(t) {
  token = t;
  try {
    if (t) localStorage.setItem('ss_token', t);
    else localStorage.removeItem('ss_token');
  } catch { /* ignore */ }
}

export async function api(method, path, body) {
  let r;
  try {
    r = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Сервер недоступен. Проверьте интернет.');
  }
  const j = await r.json().catch(() => null);
  if (r.status === 401 && token) {
    setToken(null);
    onUnauthorized();
  }
  if (!r.ok) throw new Error(j?.error || `Ошибка ${r.status}`);
  return j;
}

export async function downloadBackup() {
  const r = await fetch(API_URL + '/backup', { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error('Не удалось скачать');
  const blob = await r.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (r.headers.get('Content-Disposition') || '').match(/filename="(.+)"/)?.[1] || 'backup.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
