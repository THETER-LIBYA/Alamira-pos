/* ============================================================================
 * Authenticated Fetch & Session Token Helper for POS / Admin Endpoints
 * - Keeps POS session token in memory + sessionStorage (isolated from customer shop cookie)
 * - Injects Authorization: Bearer <token> and X-Requested-With: AlamiraPos
 * - Notifies listener on HTTP 401 so expired/revoked POS sessions lock cleanly
 * ============================================================================ */

const POS_TOKEN_STORAGE_KEY = 'alamira_pos_session_token_v1';

let inMemoryPosToken: string | null = null;
const unauthorizedListeners = new Set<() => void>();

export function getPosAuthToken(): string | null {
  if (inMemoryPosToken) return inMemoryPosToken;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const stored = window.sessionStorage.getItem(POS_TOKEN_STORAGE_KEY);
      if (stored && stored.trim()) {
        inMemoryPosToken = stored.trim();
        return inMemoryPosToken;
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setPosAuthToken(token: string | null): void {
  const clean = token && token.trim() ? token.trim() : null;
  inMemoryPosToken = clean;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (clean) {
        window.sessionStorage.setItem(POS_TOKEN_STORAGE_KEY, clean);
      } else {
        window.sessionStorage.removeItem(POS_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function onPosUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyPosUnauthorized(): void {
  setPosAuthToken(null);
  unauthorizedListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export async function posFetch(
  input: RequestInfo | URL,
  init?: RequestInit & { skipUnauthorizedNotify?: boolean }
): Promise<Response> {
  const headers = new Headers(init?.headers || undefined);
  const token = getPosAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'AlamiraPos');
  }

  const { skipUnauthorizedNotify, ...restInit } = init || {};
  const response = await fetch(input, {
    credentials: 'include',
    ...restInit,
    headers,
  });

  if (response.status === 401 && !skipUnauthorizedNotify) {
    notifyPosUnauthorized();
  }

  return response;
}
