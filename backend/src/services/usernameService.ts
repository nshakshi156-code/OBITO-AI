import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { pool } from '../database/pool';
import { getFirebaseAdminStatus } from './firebaseAdminService';

export const USERNAME_MIN_LENGTH = 1;
export const USERNAME_MAX_LENGTH = 64;
export const USERNAME_RENAME_COOLDOWN_DAYS = 0;

export const RESERVED_USERNAMES = new Set<string>([
  'admin',
  'administrator',
  'obito',
  'obitoai',
  'shinobi',
  'hokage',
  'sharingan',
  'rinnegan',
  'kamui',
  'akatsuki',
  'support',
  'system',
  'root',
  'moderator',
  'mod',
  'staff',
  'official',
  'academy',
  'null',
  'undefined',
]);

export class UsernameServiceError extends Error {
  status: number;
  code: string;
  nextAllowedAt?: string;

  constructor(message: string, status = 400, code = 'USERNAME_ERROR', nextAllowedAt?: string) {
    super(message);
    this.name = 'UsernameServiceError';
    this.status = status;
    this.code = code;
    this.nextAllowedAt = nextAllowedAt;
  }
}

export interface UsernameMappingDoc {
  uid: string;
  createdAt: string;
}

export interface UserUsernameProfileDoc {
  uid: string;
  username?: string;
  normalizedUsername?: string;
  usernameUpdatedAt?: string;
  [key: string]: unknown;
}

export interface UsernameValidationResult {
  valid: boolean;
  trimmed: string;
  normalized: string;
  reason?: string;
}

export interface UsernameAvailabilityResult {
  valid: boolean;
  available: boolean;
  normalizedUsername: string;
  reason?: string;
}

export interface UsernameClaimResult {
  username: string;
  normalizedUsername: string;
  usernameUpdatedAt: string;
  changed: boolean;
}

export interface IUsernameTransactionContext {
  getUsernameMapping(normalizedUsername: string): Promise<UsernameMappingDoc | null>;
  setUsernameMapping(normalizedUsername: string, doc: UsernameMappingDoc): Promise<void>;
  deleteUsernameMapping(normalizedUsername: string): Promise<void>;
  getUserProfile(uid: string): Promise<UserUsernameProfileDoc | null>;
  updateUserUsername(
    uid: string,
    fields: { username: string; normalizedUsername: string; usernameUpdatedAt: string }
  ): Promise<void>;
}

export interface IUsernameStoreAdapter {
  isLive(): boolean;
  getUsernameMapping(normalizedUsername: string): Promise<UsernameMappingDoc | null>;
  runAtomicTransaction<T>(fn: (tx: IUsernameTransactionContext) => Promise<T>): Promise<T>;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().normalize('NFKC').toLowerCase();
}

export function validateUsername(raw: string): UsernameValidationResult {
  const trimmed = raw.trim().normalize('NFKC');
  const normalized = normalizeUsername(trimmed);

  if (Array.from(normalized).length < USERNAME_MIN_LENGTH || Array.from(normalized).length > USERNAME_MAX_LENGTH) {
    return {
      valid: false,
      trimmed,
      normalized,
      reason: `Username must be ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters.`,
    };
  }

  if (/[\u0000-\u001f\u007f-\u009f]/u.test(normalized)) {
    return {
      valid: false,
      trimmed,
      normalized,
      reason: 'Username cannot contain control characters.',
    };
  }

  if (normalized === '.' || normalized === '..' || normalized.includes('/') || normalized.includes('\\')) {
    return {
      valid: false,
      trimmed,
      normalized,
      reason: 'Username contains characters that cannot be used in an account identifier.',
    };
  }

  const impersonationKey = normalized.replace(/[^\p{Letter}\p{Number}]/gu, '');
  if (
    RESERVED_USERNAMES.has(normalized) ||
    RESERVED_USERNAMES.has(impersonationKey)
  ) {
    return {
      valid: false,
      trimmed,
      normalized,
      reason: 'This username is reserved by the Academy.',
    };
  }

  return { valid: true, trimmed, normalized };
}

const memoryUsernames = new Map<string, UsernameMappingDoc>();
const memoryUsers = new Map<string, UserUsernameProfileDoc>();
let memoryTxTail: Promise<unknown> = Promise.resolve();

const fallbackMemoryAdapter: IUsernameStoreAdapter = {
  isLive: () => false,
  async getUsernameMapping(normalizedUsername) {
    return memoryUsernames.get(normalizedUsername) ?? null;
  },
  async runAtomicTransaction<T>(fn: (tx: IUsernameTransactionContext) => Promise<T>): Promise<T> {
    const run = memoryTxTail.then(async () => {
      // Snapshot for rollback on error
      const usernamesSnapshot = new Map(memoryUsernames);
      const usersSnapshot = new Map(memoryUsers);

      const tx: IUsernameTransactionContext = {
        async getUsernameMapping(norm) {
          return memoryUsernames.get(norm) ?? null;
        },
        async setUsernameMapping(norm, doc) {
          memoryUsernames.set(norm, doc);
        },
        async deleteUsernameMapping(norm) {
          memoryUsernames.delete(norm);
        },
        async getUserProfile(uid) {
          return memoryUsers.get(uid) ?? null;
        },
        async updateUserUsername(uid, fields) {
          const existing = memoryUsers.get(uid) ?? { uid };
          memoryUsers.set(uid, { ...existing, ...fields });
        },
      };

      try {
        return await fn(tx);
      } catch (err) {
        memoryUsernames.clear();
        for (const [k, v] of usernamesSnapshot) memoryUsernames.set(k, v);
        memoryUsers.clear();
        for (const [k, v] of usersSnapshot) memoryUsers.set(k, v);
        throw err;
      }
    });

    memoryTxTail = run.catch(() => undefined);
    return run;
  },
};

function createLiveFirestoreAdapter(): IUsernameStoreAdapter | null {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !getApps().length) {
    return null;
  }

  const db = getFirestore();
  return {
    isLive: () => true,
    async getUsernameMapping(normalizedUsername) {
      const snap = await db.collection('usernames').doc(normalizedUsername).get();
      return snap.exists ? (snap.data() as UsernameMappingDoc) : null;
    },
    async runAtomicTransaction<T>(fn: (tx: IUsernameTransactionContext) => Promise<T>): Promise<T> {
      return db.runTransaction(async (firestoreTx) => {
        const tx: IUsernameTransactionContext = {
          async getUsernameMapping(norm) {
            const snap = await firestoreTx.get(db.collection('usernames').doc(norm));
            return snap.exists ? (snap.data() as UsernameMappingDoc) : null;
          },
          async setUsernameMapping(norm, doc) {
            firestoreTx.set(db.collection('usernames').doc(norm), {
              uid: doc.uid,
              createdAt: doc.createdAt,
            });
          },
          async deleteUsernameMapping(norm) {
            firestoreTx.delete(db.collection('usernames').doc(norm));
          },
          async getUserProfile(uid) {
            const snap = await firestoreTx.get(db.collection('users').doc(uid));
            return snap.exists ? (snap.data() as UserUsernameProfileDoc) : null;
          },
          async updateUserUsername(uid, fields) {
            firestoreTx.set(
              db.collection('users').doc(uid),
              {
                uid,
                username: fields.username,
                normalizedUsername: fields.normalizedUsername,
                usernameUpdatedAt: fields.usernameUpdatedAt,
              },
              { merge: true }
            );
          },
        };
        return fn(tx);
      });
    },
  };
}

let customStoreAdapter: IUsernameStoreAdapter | null = null;

export function setUsernameStoreAdapterForTests(adapter: IUsernameStoreAdapter | null): void {
  customStoreAdapter = adapter;
}

export function resetUsernameMemoryStoreForTests(): void {
  memoryUsernames.clear();
  memoryUsers.clear();
}

function getStoreAdapter(): IUsernameStoreAdapter {
  if (customStoreAdapter) return customStoreAdapter;
  const live = createLiveFirestoreAdapter();
  if (live) return live;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return fallbackMemoryAdapter;
  throw new UsernameServiceError('Profile storage is unavailable. Please retry later.', 503, 'PROFILE_STORAGE_UNAVAILABLE');
}

async function isTakenInPostgres(normalizedUsername: string, excludeUid?: string): Promise<boolean> {
  if (process.env.NODE_ENV === 'test') return false;
  try {
    const { rows } = await pool.query<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
      [normalizedUsername]
    );
    if (!rows.length) return false;
    return excludeUid ? rows[0].id !== excludeUid : true;
  } catch {
    return false;
  }
}

async function syncPostgresUsername(uid: string, username: string): Promise<void> {
  if (process.env.NODE_ENV === 'test') return;
  try {
    await pool.query('UPDATE users SET username = $1 WHERE id::text = $2', [username, uid]);
  } catch {
    // Non-fatal when PostgreSQL is offline or user has Firebase-only identity
  }
}

export async function checkUsernameAvailability(
  rawUsername: string
): Promise<UsernameAvailabilityResult> {
  const validation = validateUsername(rawUsername);
  if (!validation.valid) {
    return {
      valid: false,
      available: false,
      normalizedUsername: validation.normalized,
      reason: validation.reason,
    };
  }

  const adapter = getStoreAdapter();
  const mapping = await adapter.getUsernameMapping(validation.normalized);
  if (mapping) {
    return {
      valid: true,
      available: false,
      normalizedUsername: validation.normalized,
      reason: 'This username is already taken.',
    };
  }

  const pgTaken = await isTakenInPostgres(validation.normalized);
  if (pgTaken) {
    return {
      valid: true,
      available: false,
      normalizedUsername: validation.normalized,
      reason: 'This username is already taken.',
    };
  }

  return {
    valid: true,
    available: true,
    normalizedUsername: validation.normalized,
  };
}

export async function claimOrChangeUsername(params: {
  uid: string;
  rawUsername: string;
  now?: Date;
}): Promise<UsernameClaimResult> {
  const uid = params.uid.trim();
  if (!uid) {
    throw new UsernameServiceError('Authenticated user ID is required.', 401, 'UNAUTHORIZED');
  }

  const validation = validateUsername(params.rawUsername);
  if (!validation.valid) {
    throw new UsernameServiceError(
      validation.reason || 'Invalid username.',
      400,
      'INVALID_USERNAME'
    );
  }

  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  const adapter = getStoreAdapter();

  const pgTaken = await isTakenInPostgres(validation.normalized, uid);
  if (pgTaken) {
    throw new UsernameServiceError('This username is already taken.', 409, 'USERNAME_TAKEN');
  }

  const result = await adapter.runAtomicTransaction(async (tx) => {
    const userDoc = await tx.getUserProfile(uid);
    const oldNormalized = userDoc?.normalizedUsername
      ? normalizeUsername(String(userDoc.normalizedUsername))
      : undefined;

    if (oldNormalized === validation.normalized) {
      return {
        username: userDoc?.username || validation.trimmed,
        normalizedUsername: validation.normalized,
        usernameUpdatedAt: userDoc?.usernameUpdatedAt || nowIso,
        changed: false,
      };
    }

    const existingMapping = await tx.getUsernameMapping(validation.normalized);
    if (existingMapping && existingMapping.uid !== uid) {
      throw new UsernameServiceError('This username is already taken.', 409, 'USERNAME_TAKEN');
    }

    // Firestore transactions require all reads before the first write.
    const oldMapping = oldNormalized ? await tx.getUsernameMapping(oldNormalized) : null;
    await tx.setUsernameMapping(validation.normalized, {
      uid,
      createdAt: nowIso,
    });

    // Release old username mapping only when owned by the same uid
    if (oldNormalized && oldNormalized !== validation.normalized) {
      if (oldMapping && oldMapping.uid === uid) {
        await tx.deleteUsernameMapping(oldNormalized);
      }
    }

    await tx.updateUserUsername(uid, {
      username: validation.trimmed,
      normalizedUsername: validation.normalized,
      usernameUpdatedAt: nowIso,
    });

    return {
      username: validation.trimmed,
      normalizedUsername: validation.normalized,
      usernameUpdatedAt: nowIso,
      changed: true,
    };
  });

  await syncPostgresUsername(uid, result.username);
  return result;
}
