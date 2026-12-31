import type { NextFunction, Request, Response } from 'express';

import { pool } from '../database/pool';
import { getSessionContext, type ProfileRecord, type UserRecord } from '../services/authService';
import { resolveOrLinkFirebaseUser, verifyFirebaseBearerToken } from '../services/firebaseAdminService';

export const SESSION_COOKIE_NAME = 'obito_session';

export type UserRole = 'student' | 'admin';

export interface AuthenticatedRequest extends Request {
  auth?: {
    user: UserRecord;
    profile: ProfileRecord;
    token: string;
    firebaseUid?: string;
    role?: UserRole;
  };
}

export function extractSessionToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }

  return null;
}

async function resolveAuthFromToken(
  token: string
): Promise<{
  user: UserRecord;
  profile: ProfileRecord;
  token: string;
  firebaseUid?: string;
  role?: UserRole;
} | null> {
  try {
    const firebaseDecoded = await verifyFirebaseBearerToken(token);
    if (firebaseDecoded) {
      const mapped = await resolveOrLinkFirebaseUser(firebaseDecoded);
      return {
        user: mapped.user,
        profile: mapped.profile,
        token,
        firebaseUid: mapped.firebaseUid,
        role: 'student',
      };
    }
  } catch {
    // Invalid/expired Firebase token: do not fall back to a forged session
    if (token.split('.').length === 3) {
      return null;
    }
  }

  try {
    const context = await getSessionContext(token);
    if (!context) return null;
    return { ...context, token, role: 'student' };
  } catch {
    // The PostgreSQL session store is optional in Firebase-only local/demo use.
    return null;
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const role: UserRole = req.auth.role ?? 'student';
    if (!allowedRoles.includes(role)) {
      res.status(403).json({ message: 'Forbidden: insufficient role permissions.' });
      return;
    }
    next();
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractSessionToken(req);
    if (!token) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const resolved = await resolveAuthFromToken(token);
    if (!resolved) {
      res.status(401).json({ message: 'Session is invalid or has expired.' });
      return;
    }

    req.auth = resolved;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireOwnership(paramKey = 'uid') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const targetUid = String(req.params?.[paramKey] || '').trim();
    const actorUid = req.auth.firebaseUid || req.auth.user.id;
    if (targetUid && targetUid !== actorUid && req.auth.role !== 'admin') {
      res.status(403).json({
        message: 'Forbidden: you do not have permission to access another student record.',
        code: 'FORBIDDEN_CROSS_USER_ACCESS',
      });
      return;
    }
    next();
  };
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractSessionToken(req);
    if (token) {
      const resolved = await resolveAuthFromToken(token);
      if (!resolved) {
        res.status(401).json({ message: 'Session is invalid or has expired.' });
        return;
      }
      req.auth = resolved;
    }
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Enforces strict authentication in production (or when REQUIRE_AUTH=true)
 * while permitting local development/test runs without a bearer token.
 */
export function moduleAuthGuard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const strict =
    process.env.NODE_ENV === 'production' || process.env.REQUIRE_AUTH === 'true';
  return strict ? requireAuth(req, res, next) : optionalAuth(req, res, next);
}

let cachedGuestUserId: string | null = null;

const GUEST_FALLBACK_ID = 'guest-local-shinobi';

export async function resolveUserId(req: AuthenticatedRequest): Promise<string> {
  if (req.auth?.user.id) {
    return req.auth.user.id;
  }
  if (cachedGuestUserId) {
    return cachedGuestUserId;
  }

  try {
    const existing = await pool.query<{ id: string }>(
      `SELECT id FROM users WHERE LOWER(username) = 'shinobi' LIMIT 1`
    );
    if (existing.rows[0]?.id) {
      cachedGuestUserId = existing.rows[0].id;
      await pool.query(
        `INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
        [cachedGuestUserId]
      );
      return cachedGuestUserId;
    }

    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO users (full_name, username, email, password_hash, account_status)
       VALUES ('Shinobi Student', 'shinobi', 'guest@obitoai.academy', 'guest-no-login', 'active')
       ON CONFLICT (username) DO UPDATE SET updated_at = NOW()
       RETURNING id`
    );
    cachedGuestUserId = inserted.rows[0].id;
    await pool.query(
      `INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [cachedGuestUserId]
    );
    return cachedGuestUserId;
  } catch {
    return GUEST_FALLBACK_ID;
  }
}
