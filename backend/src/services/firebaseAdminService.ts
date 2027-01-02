import crypto from 'crypto';
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import { env } from '../config/env';
import { pool } from '../database/pool';
import type { ProfileRecord, UserRecord } from './authService';

export interface FirebaseDecodedToken {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
}

export interface IFirebaseTokenVerifier {
  verifyIdToken(idToken: string): Promise<FirebaseDecodedToken>;
}

export interface FirebaseAdminStatus {
  configured: boolean;
  projectId: string | null;
  storageBucket: string | null;
  adapterReady: boolean;
}

export interface FirebaseAdminStartupReport {
  configured: boolean;
  missingKeys: string[];
  warnings: string[];
}

// ADC is opt-in for local development. Never auto-discover credentials in tests.
function hasDefaultCredentials(): boolean {
  return process.env.NODE_ENV !== 'test' &&
    (process.env.FIREBASE_USE_ADC === 'true' || Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS));
}

export function validateFirebaseAdminStartup(): FirebaseAdminStartupReport {
  const missingKeys: string[] = [];
  if (!env.firebase.projectId) missingKeys.push('FIREBASE_PROJECT_ID');
  if (!hasDefaultCredentials() && !env.firebase.clientEmail) missingKeys.push('FIREBASE_CLIENT_EMAIL');
  if (!hasDefaultCredentials() && !env.firebase.privateKeyConfigured) missingKeys.push('FIREBASE_PRIVATE_KEY');

  const warnings: string[] = [];
  if (!env.firebase.storageBucket) {
    warnings.push('FIREBASE_STORAGE_BUCKET is unset; Cloud Storage defaults may be unavailable.');
  }
  if (missingKeys.length > 0) {
    warnings.push(
      `Firebase Admin SDK is not fully configured (missing: ${missingKeys.join(', ')}). Persistent profile storage unavailable.`
    );
  }

  if (!missingKeys.length && !tokenVerifier) {
    warnings.push('Firebase Admin initialization failed. Check backend credentials.');
  }
  return {
    configured: missingKeys.length === 0 && Boolean(tokenVerifier),
    missingKeys,
    warnings,
  };
}

let tokenVerifier: IFirebaseTokenVerifier | null = null;
const memoryUidMap = new Map<
  string,
  { user: UserRecord; profile: ProfileRecord; firebaseUid: string }
>();

function initFirebaseAdminIfConfigured() {
  if (tokenVerifier) return;
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY || '';
  if (!env.firebase.projectId || (!hasDefaultCredentials() && (!env.firebase.clientEmail || !privateKeyRaw))) {
    return;
  }

  try {
    if (!getApps().length) {
      initializeApp({
        projectId: env.firebase.projectId,
        credential: hasDefaultCredentials() ? applicationDefault() : cert({
          projectId: env.firebase.projectId,
          clientEmail: env.firebase.clientEmail,
          privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
        }),
        storageBucket: env.firebase.storageBucket || undefined,
      });
    }

    tokenVerifier = {
      async verifyIdToken(idToken: string): Promise<FirebaseDecodedToken> {
        const decoded = await getAuth().verifyIdToken(idToken, true);
        return {
          uid: decoded.uid,
          email: decoded.email,
          emailVerified: decoded.email_verified,
          name: typeof decoded.name === 'string' ? decoded.name : undefined,
        };
      },
    };
  } catch {
    console.error('Firebase Admin initialization failed. Check backend configuration.');
  }
}

initFirebaseAdminIfConfigured();

export function registerFirebaseTokenVerifier(verifier: IFirebaseTokenVerifier | null): void {
  tokenVerifier = verifier;
}

export function getFirebaseAdminStatus(): FirebaseAdminStatus {
  const configured = Boolean(
    env.firebase.projectId &&
      (hasDefaultCredentials() || (env.firebase.clientEmail && env.firebase.privateKeyConfigured))
  );
  return {
    configured,
    projectId: env.firebase.projectId || null,
    storageBucket: env.firebase.storageBucket || null,
    adapterReady: Boolean(tokenVerifier),
  };
}

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'obito-ai--the-shinobi-academy';

let cachedCerts: Record<string, string> = {};
let cachedCertsExpiresAt = 0;

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && Date.now() < cachedCertsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Unable to fetch Firebase public keys (${res.status}).`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  cachedCertsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const json = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(json) as T;
}

async function verifyFirebaseJwtViaGoogleCerts(idToken: string): Promise<FirebaseDecodedToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid Firebase token header.');
  }

  let certs = await getGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Unknown Firebase signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (!verifier.verify(certPem, signature)) {
    throw new Error('Invalid Firebase token signature.');
  }

  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  }>(payloadB64);

  const projectId = env.firebase.projectId || DEFAULT_FIREBASE_PROJECT_ID;
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) {
    throw new Error('Firebase token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Firebase token missing subject.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Firebase token issued-at is invalid.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    emailVerified: typeof payload.email_verified === 'boolean' ? payload.email_verified : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}

export async function verifyFirebaseBearerToken(
  idToken: string
): Promise<FirebaseDecodedToken | null> {
  initFirebaseAdminIfConfigured();
  if (tokenVerifier) {
    return tokenVerifier.verifyIdToken(idToken);
  }
  if (idToken.split('.').length === 3) {
    return verifyFirebaseJwtViaGoogleCerts(idToken);
  }
  return null;
}

function deterministicUuidFromUid(uid: string): string {
  const hex = crypto.createHash('sha256').update(`firebase:${uid}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Resolves a verified Firebase token to a consistent OBITO AI UserRecord + ProfileRecord.
 * Preserves existing PostgreSQL user IDs via `firebase_uid_mappings` without duplicating accounts
 * or copying Argon2id password hashes.
 */
export async function resolveOrLinkFirebaseUser(
  decoded: FirebaseDecodedToken
): Promise<{ user: UserRecord; profile: ProfileRecord; firebaseUid: string }> {
  const cached = memoryUidMap.get(decoded.uid);
  if (cached) {
    return cached;
  }

  const email = (decoded.email || `${decoded.uid}@firebase.obitoai.local`).toLowerCase();
  const displayName = decoded.name?.trim() || email.split('@')[0] || 'Shinobi Student';
  const now = new Date().toISOString();

  try {
    // 1. Check explicit mapping
    const mapRes = await pool.query<{ legacy_user_id: string }>(
      `SELECT legacy_user_id FROM firebase_uid_mappings WHERE firebase_uid = $1 LIMIT 1`,
      [decoded.uid]
    );
    let userId = mapRes.rows[0]?.legacy_user_id;

    // 2. Link by verified email to preserve legacy PostgreSQL account if one exists
    if (!userId && decoded.email && decoded.emailVerified !== false) {
      const legacyRes = await pool.query<{ id: string }>(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
        [decoded.email]
      );
      if (legacyRes.rows[0]?.id) {
        userId = legacyRes.rows[0].id;
        await pool.query(
          `INSERT INTO firebase_uid_mappings (firebase_uid, legacy_user_id, email, display_name)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (firebase_uid) DO NOTHING`,
          [decoded.uid, userId, email, displayName]
        );
      }
    }

    // 3. Create new mapped user + profile if none existed
    if (!userId) {
      userId = deterministicUuidFromUid(decoded.uid);
      const username = `fb_${decoded.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18).toLowerCase()}`;
      await pool.query(
        `INSERT INTO users (id, full_name, username, email, password_hash, account_status)
         VALUES ($1, $2, $3, $4, 'firebase-auth-managed', 'active')
         ON CONFLICT (id) DO NOTHING`,
        [userId, displayName, username, email]
      );
      await pool.query(
        `INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
        [userId]
      );
      await pool.query(
        `INSERT INTO firebase_uid_mappings (firebase_uid, legacy_user_id, email, display_name)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (firebase_uid) DO NOTHING`,
        [decoded.uid, userId, email, displayName]
      );
    }

    const rowRes = await pool.query(
      `SELECT u.id, u.full_name, u.username, u.email, u.date_of_birth, u.avatar, u.account_status, u.created_at,
              p.shinobi_rank, p.xp, p.learning_streak
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );
    const row = rowRes.rows[0];
    if (row) {
      const resolved = {
        firebaseUid: decoded.uid,
        user: {
          id: String(row.id),
          fullName: String(row.full_name),
          username: String(row.username),
          email: String(row.email),
          dateOfBirth: row.date_of_birth ? String(row.date_of_birth) : null,
          avatar: row.avatar ? String(row.avatar) : null,
          accountStatus: String(row.account_status),
          createdAt: new Date(String(row.created_at)).toISOString(),
        },
        profile: {
          userId: String(row.id),
          shinobiRank: String(row.shinobi_rank),
          xp: Number(row.xp ?? 0),
          learningStreak: Number(row.learning_streak ?? 0),
          onboardingCompleted: false,
          createdAt: new Date(String(row.created_at)).toISOString(),
        },
      };
      memoryUidMap.set(decoded.uid, resolved);
      return resolved;
    }
  } catch {
    // Fallback when local PostgreSQL is unconfigured/offline
  }

  const fallbackId = deterministicUuidFromUid(decoded.uid);
  const fallback = {
    firebaseUid: decoded.uid,
    user: {
      id: fallbackId,
      fullName: displayName,
      username: `fb_${decoded.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16).toLowerCase()}`,
      email,
      dateOfBirth: null,
      avatar: null,
      accountStatus: 'active',
      createdAt: now,
    },
    profile: {
      userId: fallbackId,
      shinobiRank: 'Academy Student',
      xp: 0,
      learningStreak: 0,
      onboardingCompleted: false,
      createdAt: now,
    },
  };
  memoryUidMap.set(decoded.uid, fallback);
  return fallback;
}
