export type AppEnvironment = 'development' | 'testing' | 'staging' | 'production';

const LOCAL_DEV_HOST_RE = /\b(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.0\.2\.2|192\.168\.\d+\.\d+)\b/i;

export interface EnvValidationResult {
  environment: AppEnvironment;
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function resolveAppEnvironment(raw?: string): AppEnvironment {
  const v = (raw ?? process.env.NODE_ENV ?? 'development').trim().toLowerCase();
  if (v === 'production' || v === 'prod') return 'production';
  if (v === 'staging') return 'staging';
  if (v === 'test' || v === 'testing') return 'testing';
  return 'development';
}

/**
 * Validates required environment variables (names only — never logs secret values).
 * Blocks production builds from pointing at localhost, LAN IPs, or plain HTTP origins.
 */
export function validateRuntimeEnvironment(
  envMap: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const environment = resolveAppEnvironment(envMap.NODE_ENV);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (environment === 'production') {
    const required = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'OWNER_FIREBASE_UIDS', 'GEMINI_API_KEY'];
    for (const key of required) {
      if (!envMap[key]?.trim()) {
        errors.push(`Missing required production environment variable: ${key}`);
      }
    }

    const corsOrigin = envMap.CORS_ORIGIN ?? '';
    if (corsOrigin && LOCAL_DEV_HOST_RE.test(corsOrigin)) {
      errors.push('Production CORS_ORIGIN must not reference localhost or local LAN IP addresses.');
    }

    const publicApiUrl = envMap.EXPO_PUBLIC_API_URL ?? '';
    if (publicApiUrl) {
      if (LOCAL_DEV_HOST_RE.test(publicApiUrl)) {
        errors.push('Production EXPO_PUBLIC_API_URL must not reference localhost or local LAN IP addresses.');
      }
      if (!publicApiUrl.startsWith('https://')) {
        errors.push('Production EXPO_PUBLIC_API_URL must use HTTPS.');
      }
    }

    if (envMap.COOKIE_SECURE !== 'true') {
      warnings.push('COOKIE_SECURE should be set to "true" in production.');
    }
  } else if (environment === 'staging') {
    if (!envMap.GEMINI_API_KEY?.trim()) {
      warnings.push('GEMINI_API_KEY is unset in staging; AI features will return 503.');
    }
  }

  return {
    environment,
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
