/**
 * Lightweight fetch wrapper that automatically attaches the terminal JWT
 * (`alpha_token`) when present in localStorage.
 */
export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  try {
    const token = localStorage.getItem('alpha_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {
    // ignore storage access errors
  }
  return headers;
}

export function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const mergedHeaders = new Headers(init.headers || {});
  try {
    const token = localStorage.getItem('alpha_token');
    if (token && !mergedHeaders.has('Authorization')) {
      mergedHeaders.set('Authorization', `Bearer ${token}`);
    }
  } catch {
    // ignore storage access errors
  }
  return fetch(input, { ...init, headers: mergedHeaders });
}
