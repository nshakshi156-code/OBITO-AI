import { firebaseAuthService } from '../firebase/authService';
import { tokenStorage } from '../storage/tokenStorage';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:4000/api';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 0, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
  timeoutMs?: number;
}

/**
 * Typed HTTP client for the custom OBITO AI Node.js + PostgreSQL backend.
 * Sends HttpOnly cookies on web (`credentials: 'include'`) and Bearer tokens on native.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, token, timeoutMs = 10000 } = options;
  const maxAttempts = method === 'GET' ? 2 : 1;
  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const firebaseToken = await firebaseAuthService.getIdToken();
      const authToken = token ?? firebaseToken ?? (await tokenStorage.getToken());

      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      let data: Record<string, unknown> | null = null;
      if (text) {
        try {
          data = JSON.parse(text) as Record<string, unknown>;
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        const defaultMsg =
          response.status === 401
            ? 'Your Shinobi session has expired. Please sign in again.'
            : response.status === 403
            ? 'You do not have permission to access this resource.'
            : `Request failed with status ${response.status}`;
        const serverMessage =
          (typeof data?.message === 'string' && data.message) ||
          (typeof data?.error === 'string' && data.error) ||
          defaultMsg;
        const code =
          typeof data?.code === 'string'
            ? data.code
            : response.status === 401
            ? 'SESSION_EXPIRED'
            : response.status === 403
            ? 'FORBIDDEN'
            : undefined;
        throw new ApiError(serverMessage, response.status, code);
      }

      return (data ?? {}) as T;
    } catch (error) {
      if (error instanceof ApiError) {
        lastError = error;
      } else if (error instanceof Error && error.name === 'AbortError') {
        lastError = new ApiError('Authentication server timed out. Please try again.', 408);
      } else {
        lastError = new ApiError(
          'Unable to reach the OBITO AI authentication server. Ensure the backend service is running.',
          0
        );
      }

      const isTransient =
        lastError.status === 0 ||
        lastError.status === 408 ||
        lastError.status === 502 ||
        lastError.status === 503;
      if (!isTransient || attempt + 1 >= maxAttempts) {
        throw lastError;
      }
      await new Promise((r) => setTimeout(r, 350));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new ApiError('Request failed.', 0);
}
