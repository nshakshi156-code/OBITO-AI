import { Request, Response } from 'express';

import {
  AGE_TIER_POLICIES,
  AkatsukiSafetyError,
  deleteNotificationForUser,
  emitNotification,
  getPreferences,
  getSafetyControls,
  listMyAppeals,
  listNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
  ownerDecideQueueItem,
  ownerGetModerationDashboard,
  ownerResolveAppeal,
  registerAndroidPushToken,
  runAiAssistedModerationScan,
  submitModerationAppeal,
  submitModerationReport,
  updatePreferences,
  updateSafetyList,
} from '../services/akatsukiSafetyService';
import type { OwnerAuthenticatedRequest } from '../middleware/ownerAuthMiddleware';

function getOwnerKey(req: Request): string {
  const authReq = req as Request & { authUser?: { uid?: string } };
  if (authReq.authUser?.uid) return authReq.authUser.uid;
  const header = req.headers['x-shinobi-client'];
  if (typeof header === 'string' && header.trim()) return header.trim().slice(0, 128);
  return 'anonymous-student';
}

function handleError(res: Response, err: unknown): void {
  if (err instanceof AkatsukiSafetyError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Akatsuki safety request failed.';
  res.status(500).json({ error: msg });
}

export async function getNotificationsHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await listNotificationsForUser(getOwnerKey(req), {
      unreadOnly: req.query.unreadOnly === 'true',
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
    });
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function emitNotificationHandler(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body ?? {};
    const ownerKey = getOwnerKey(req);
    const result = await emitNotification({
      ownerKey,
      type: body.type ?? 'system_safety',
      title: String(body.title ?? 'Akatsuki Alert'),
      message: String(body.message ?? ''),
      actionRoute: typeof body.actionRoute === 'string' ? body.actionRoute : undefined,
      sourceId: typeof body.sourceId === 'string' ? body.sourceId : undefined,
    });
    res.status(result.delivered ? 201 : 200).json({
      delivered: result.delivered,
      suppressedByQuietHours: result.suppressedByQuietHours,
      notification: result.notification ? { ...result.notification, ownerKey: undefined } : null,
    });
  } catch (err) {
    handleError(res, err);
  }
}

export async function markReadHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await markNotificationRead(getOwnerKey(req), String(req.params.id));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function markAllReadHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await markAllNotificationsRead(getOwnerKey(req));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function deleteNotificationHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await deleteNotificationForUser(getOwnerKey(req), String(req.params.id));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function getPreferencesHandler(req: Request, res: Response): Promise<void> {
  try {
    const prefs = await getPreferences(getOwnerKey(req));
    const { ownerKey: _ok, ...safe } = prefs;
    res.json({ preferences: safe, agePolicies: AGE_TIER_POLICIES });
  } catch (err) {
    handleError(res, err);
  }
}

export async function updatePreferencesHandler(req: Request, res: Response): Promise<void> {
  try {
    const prefs = await updatePreferences(getOwnerKey(req), req.body ?? {});
    const { ownerKey: _ok, ...safe } = prefs;
    res.json({ preferences: safe, agePolicies: AGE_TIER_POLICIES });
  } catch (err) {
    handleError(res, err);
  }
}

export async function registerPushTokenHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await registerAndroidPushToken(getOwnerKey(req), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function getSafetyControlsHandler(req: Request, res: Response): Promise<void> {
  try {
    const controls = await getSafetyControls(getOwnerKey(req));
    const { ownerKey: _ok, blockedOwnerKeys: _bk, mutedOwnerKeys: _mk, ...safe } = controls;
    res.json({ controls: safe });
  } catch (err) {
    handleError(res, err);
  }
}

export async function updateSafetyListHandler(req: Request, res: Response): Promise<void> {
  try {
    const action = req.body?.action as 'block' | 'unblock' | 'mute' | 'unmute';
    if (!['block', 'unblock', 'mute', 'unmute'].includes(action)) {
      res.status(400).json({ error: 'Invalid safety action.' });
      return;
    }
    const data = await updateSafetyList(
      getOwnerKey(req),
      action,
      String(req.body?.targetAlias ?? ''),
      typeof req.body?.targetOwnerKey === 'string' ? req.body.targetOwnerKey : undefined
    );
    res.json({ controls: data });
  } catch (err) {
    handleError(res, err);
  }
}

export async function moderationScanHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await runAiAssistedModerationScan(getOwnerKey(req), req.body ?? {});
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function submitReportHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await submitModerationReport(getOwnerKey(req), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function submitAppealHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await submitModerationAppeal(getOwnerKey(req), String(req.body?.alias ?? 'Shinobi'), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function listMyAppealsHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await listMyAppeals(getOwnerKey(req));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

// Owner-only moderation dashboard handlers (protected by requireOwnerAuth)
export async function ownerDashboardHandler(_req: Request, res: Response): Promise<void> {
  try {
    const data = await ownerGetModerationDashboard();
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function ownerDecideHandler(req: Request, res: Response): Promise<void> {
  try {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'owner';
    const decision = req.body?.decision;
    if (!['approved', 'warned', 'removed', 'dismissed'].includes(decision)) {
      res.status(400).json({ error: 'Invalid moderation decision.' });
      return;
    }
    const data = await ownerDecideQueueItem(ownerUid, String(req.params.id), decision, String(req.body?.note ?? ''));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function ownerResolveAppealHandler(req: Request, res: Response): Promise<void> {
  try {
    const ownerUid = (req as OwnerAuthenticatedRequest).owner?.uid ?? 'owner';
    const status = req.body?.status;
    if (!['upheld', 'overturned'].includes(status)) {
      res.status(400).json({ error: 'Invalid appeal status.' });
      return;
    }
    const data = await ownerResolveAppeal(ownerUid, String(req.params.id), status, String(req.body?.note ?? ''));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}
