import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  emitCentralNotification,
  getNotifications,
  markAllCentralNotificationsRead,
  markCentralNotificationRead,
  updateNotificationPreferences,
} from '../services/notificationService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return (
    req.auth?.user.id ??
    (typeof req.headers['x-shinobi-client'] === 'string' && req.headers['x-shinobi-client'].trim()
      ? req.headers['x-shinobi-client'].trim()
      : 'default')
  );
}

const prefsSchema = z.object({
  learning_reminder: z.boolean().optional(),
  mission_update: z.boolean().optional(),
  exam_alert: z.boolean().optional(),
  challenge_update: z.boolean().optional(),
  community: z.boolean().optional(),
  achievement: z.boolean().optional(),
  security: z.boolean().optional(),
});

const triggerSchema = z.object({
  category: z.enum([
    'learning_reminder',
    'mission_update',
    'exam_alert',
    'challenge_update',
    'community',
    'achievement',
    'security',
  ]),
  title: z.string().trim().min(2).max(180),
  message: z.string().trim().min(2).max(600),
  sourceModule: z.string().trim().min(2).max(60).default('academy'),
  dedupeKey: z.string().trim().max(120).optional(),
});

export function getNotificationsHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.json(getNotifications(resolveOwnerKey(req)));
  } catch (err) {
    next(err);
  }
}

export function updatePreferencesHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = prefsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid notification preferences.' });
      return;
    }
    res.json({ preferences: updateNotificationPreferences(resolveOwnerKey(req), parsed.data) });
  } catch (err) {
    next(err);
  }
}

export function triggerNotificationHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = triggerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid notification payload.' });
      return;
    }
    const created = emitCentralNotification(resolveOwnerKey(req), parsed.data);
    res.status(created ? 201 : 200).json({
      created: Boolean(created),
      notification: created,
    });
  } catch (err) {
    next(err);
  }
}

export function markReadHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const ok = markCentralNotificationRead(resolveOwnerKey(req), String(req.params.id));
    if (!ok) {
      res.status(404).json({ message: 'Notification not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export function markAllReadHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const marked = markAllCentralNotificationsRead(resolveOwnerKey(req));
    res.json({ marked });
  } catch (err) {
    next(err);
  }
}
