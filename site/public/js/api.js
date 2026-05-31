const AUTH_KEY = 'prorepetitorov_user';

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY));
  } catch {
    return null;
  }
}

function setStoredUser(user) {
  if (user) localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  else localStorage.removeItem(AUTH_KEY);
}

async function apiFetch(url, options = {}) {
  const useLoader = options.loader !== false && typeof setPageLoading === 'function';
  if (useLoader) setPageLoading(true);
  try {
    const res = await fetch(url, {
      credentials: 'include',
      ...options,
      headers: {
        ...(options.headers || {}),
        ...(options.body && !(options.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {})
      }
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  } finally {
    if (useLoader) setPageLoading(false);
  }
}

async function apiJson(url, options = {}) {
  const { res, data } = await apiFetch(url, options);
  if (!res.ok) throw new Error(data.error || 'Ошибка запроса');
  return data;
}
