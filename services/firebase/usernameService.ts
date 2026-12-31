import { validateUsernameFormat } from './identityContracts';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:4000/api';

export interface UsernameAvailabilityResponse {
  valid: boolean;
  available: boolean;
  normalizedUsername: string;
  message?: string;
}

export interface UsernameClaimResponse {
  username: string;
  normalizedUsername: string;
  usernameUpdatedAt: string;
  changed: boolean;
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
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
    const message =
      (typeof data?.message === 'string' && data.message) ||
      (typeof data?.error === 'string' && data.error) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return (data ?? {}) as T;
}

export async function checkUsernameAvailability(
  rawUsername: string
): Promise<UsernameAvailabilityResponse> {
  const localCheck = validateUsernameFormat(rawUsername);
  if (!localCheck.valid) {
    return {
      valid: false,
      available: false,
      normalizedUsername: localCheck.normalized,
      message: localCheck.reason,
    };
  }

  const response = await fetch(
    `${API_BASE_URL}/auth/check-username?username=${encodeURIComponent(localCheck.normalized)}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    }
  );
  return parseJsonOrThrow<UsernameAvailabilityResponse>(response);
}

export async function claimOrChangeUsername(
  rawUsername: string,
  token?: string
): Promise<UsernameClaimResponse> {
  const localCheck = validateUsernameFormat(rawUsername);
  if (!localCheck.valid) {
    throw new Error(localCheck.reason || 'Invalid username.');
  }

  let authToken = token;
  if (!authToken) {
    const { getFirebaseIdToken } = await import('./firebaseAuth');
    authToken = (await getFirebaseIdToken()) ?? undefined;
  }

  const response = await fetch(`${API_BASE_URL}/auth/username/claim`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify({ username: rawUsername.trim() }),
  });

  return parseJsonOrThrow<UsernameClaimResponse>(response);
}
