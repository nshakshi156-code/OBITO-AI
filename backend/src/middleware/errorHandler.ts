import type { NextFunction, Request, Response } from 'express';

import { bugHunterService } from '../services/bugHunterService';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const FIREBASE_ERROR_MAP: Record<string, { status: number; message: string }> = {
  'auth/id-token-expired': { status: 401, message: 'Firebase ID token has expired.' },
  'auth/id-token-revoked': { status: 401, message: 'Firebase ID token has been revoked.' },
  'auth/invalid-id-token': { status: 401, message: 'Invalid Firebase ID token.' },
  'auth/argument-error': { status: 401, message: 'Malformed authentication token.' },
  'permission-denied': { status: 403, message: 'Permission denied.' },
  'not-found': { status: 404, message: 'Requested resource was not found.' },
  'already-exists': { status: 409, message: 'Resource already exists.' },
  'resource-exhausted': { status: 429, message: 'Rate limit or quota exceeded.' },
  unavailable: { status: 503, message: 'Service temporarily unavailable. Please retry.' },
};

export function mapFirebaseError(err: unknown): { status: number; code: string; message: string } | null {
  if (!err || typeof err !== 'object') return null;
  const code = (err as { code?: unknown }).code;
  if (typeof code === 'string' && FIREBASE_ERROR_MAP[code]) {
    const mapped = FIREBASE_ERROR_MAP[code];
    return { status: mapped.status, code, message: mapped.message };
  }
  return null;
}

export function centralizedErrorHandler(
  err: Error & { statusCode?: number; code?: string },
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const firebaseMapped = mapFirebaseError(err);
  if (firebaseMapped) {
    console.error(`[API Error] ${firebaseMapped.code}: ${firebaseMapped.message}`);
    try {
      bugHunterService.ingestError({
        category: 'firebase',
        affectedService: 'backend',
        affectedModule: req.baseUrl || req.path || 'firebase',
        errorSummary: `${firebaseMapped.code}: ${firebaseMapped.message}`,
        statusCode: firebaseMapped.status,
        route: req.originalUrl || req.path,
      });
    } catch {
      // Never break error responses if telemetry fails
    }
    res.status(firebaseMapped.status).json({
      message: firebaseMapped.message,
      code: firebaseMapped.code,
    });
    return;
  }

  if (err instanceof AppError) {
    console.error(`[API Error] ${err.code} (${err.statusCode}): ${err.message}`);
    if (err.statusCode >= 500) {
      try {
        bugHunterService.ingestError({
          category: 'api',
          affectedService: 'backend',
          affectedModule: req.baseUrl || req.path || 'api',
          errorSummary: `${err.code}: ${err.message}`,
          statusCode: err.statusCode,
          route: req.originalUrl || req.path,
        });
      } catch {
        // Ignore telemetry failures
      }
    }
    res.status(err.statusCode).json({
      message: err.message,
      code: err.code,
    });
    return;
  }

  const status = typeof err.statusCode === 'number' && err.statusCode >= 400 ? err.statusCode : 500;
  const safeMessage =
    status >= 500 ? 'Internal server error.' : err.message || 'Request failed.';

  if (status >= 500) {
    try {
      bugHunterService.ingestError({
        category: 'backend',
        affectedService: 'backend',
        affectedModule: req.baseUrl || req.path || 'express',
        errorSummary: err.message || 'Unhandled backend server error.',
        statusCode: status,
        route: req.originalUrl || req.path,
      });
    } catch {
      // Ignore telemetry failures
    }
  }

  // Log only safe message/status without leaking secrets or env vars
  console.error(`[API Error] (${status}):`, err.message);
  res.status(status).json({ message: safeMessage });
}
