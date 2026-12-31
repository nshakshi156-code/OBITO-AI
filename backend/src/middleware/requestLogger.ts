import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

import { performanceMasterService } from '../services/performanceMasterService';

/**
 * Structured request logging & correlation ID middleware.
 * Avoids logging request bodies, passwords, tokens, or API keys.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  const requestId =
    typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id'].trim()
      ? req.headers['x-request-id'].trim()
      : crypto.randomUUID();

  res.setHeader('x-request-id', requestId);

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    try {
      performanceMasterService.recordRequestMetric({
        method: req.method,
        route: req.originalUrl || req.path,
        statusCode: res.statusCode,
        durationMs,
      });
    } catch {
      // Never break request lifecycle if metric recording fails
    }
    if (process.env.NODE_ENV === 'test') return;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms) [${requestId}]`
    );
  });

  next();
}
