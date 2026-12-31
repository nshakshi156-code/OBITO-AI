import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

import { env } from '../config/env';
import { verifyFirebaseBearerToken } from '../services/firebaseAdminService';
import { extractSessionToken } from './authMiddleware';

export interface OwnerAuditEntry {
  eventId: string;
  timestampIso: string;
  action: 'access_granted' | 'access_denied' | 'missing_token' | 'invalid_token' | 'logout' | 'grok_config_updated' | 'bug_hunter_action' | 'code_fixer_action' | 'test_engineer_action' | 'security_guard_action' | 'perf_master_action' | 'firebase_spec_action' | 'backend_monitor_action' | 'ui_inspector_action' | 'build_master_action' | 'repair_workflow_action' | 'command_centre_action' | 'release_action' | 'persistence_action' | 'worker_action';
  route: string;
  method: string;
  reason?: string;
}

export interface OwnerAuthenticatedRequest extends Request {
  owner?: {
    uid: string;
    verifiedAt: string;
  };
}

const MAX_AUDIT_ENTRIES = 200;
const auditLog: OwnerAuditEntry[] = [];

export function appendOwnerAudit(entry: Omit<OwnerAuditEntry, 'eventId' | 'timestampIso'>): void {
  auditLog.unshift({
    eventId: crypto.randomUUID(),
    timestampIso: new Date().toISOString(),
    ...entry,
  });
  if (auditLog.length > MAX_AUDIT_ENTRIES) {
    auditLog.length = MAX_AUDIT_ENTRIES;
  }
}

export function getOwnerAuditLog(): OwnerAuditEntry[] {
  return [...auditLog];
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Fail-closed check: returns true ONLY when allowlist is non-empty AND uid matches an entry.
 * Never trusts client-supplied roles, headers, or request body fields.
 */
export function isOwnerUid(uid: string, allowlist: string[] = env.ownerFirebaseUids): boolean {
  const cleanUid = uid.trim();
  if (!cleanUid || allowlist.length === 0) return false;
  return allowlist.some((allowed) => constantTimeEquals(cleanUid, allowed.trim()));
}

export type TokenVerifierFn = (token: string) => Promise<{ uid: string } | null>;

const defaultVerifier: TokenVerifierFn = async (token: string) => {
  const decoded = await verifyFirebaseBearerToken(token);
  return decoded?.uid ? { uid: decoded.uid } : null;
};

export function createOwnerAuthMiddleware(options?: {
  verifyToken?: TokenVerifierFn;
  allowlist?: () => string[];
}) {
  const verifyToken = options?.verifyToken ?? defaultVerifier;
  const getAllowlist = options?.allowlist ?? (() => env.ownerFirebaseUids);

  return async function requireOwnerAuth(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const token = extractSessionToken(req);
    if (!token) {
      appendOwnerAudit({
        action: 'missing_token',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: 'Missing authentication token',
      });
      res.status(401).json({
        error: 'Authentication required.',
        code: 'OWNER_AUTH_REQUIRED',
      });
      return;
    }

    let verified: { uid: string } | null = null;
    try {
      verified = await verifyToken(token);
    } catch {
      verified = null;
    }

    if (!verified?.uid) {
      appendOwnerAudit({
        action: 'invalid_token',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: 'Invalid or expired token',
      });
      res.status(401).json({
        error: 'Invalid or expired authentication token.',
        code: 'OWNER_TOKEN_INVALID',
      });
      return;
    }

    const allowlist = getAllowlist();
    if (!isOwnerUid(verified.uid, allowlist)) {
      appendOwnerAudit({
        action: 'access_denied',
        route: req.originalUrl || req.path,
        method: req.method,
        reason: allowlist.length === 0 ? 'Owner allowlist not configured' : 'UID not in owner allowlist',
      });
      res.status(403).json({
        error: 'Forbidden: owner authorization required.',
        code: 'OWNER_FORBIDDEN',
      });
      return;
    }

    (req as OwnerAuthenticatedRequest).owner = {
      uid: verified.uid,
      verifiedAt: new Date().toISOString(),
    };
    appendOwnerAudit({
      action: 'access_granted',
      route: req.originalUrl || req.path,
      method: req.method,
    });
    next();
  };
}

export const requireOwnerAuth = createOwnerAuthMiddleware();
