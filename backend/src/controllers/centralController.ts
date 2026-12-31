import crypto from 'crypto';
import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  convertRecommendationToMission,
  getCentralAuditReport,
  getCentralDashboardSummary,
} from '../services/centralIntegrationService';
import { getFirebaseAdminStatus } from '../services/firebaseAdminService';
import { firestoreDomainService } from '../services/firestoreDomainService';
import { getFirebaseStorageStatus } from '../services/firebaseStorageService';
import {
  authorizeFocusBreakUnlock,
  listAuthenticatedFocusSessions,
  saveAuthenticatedFocusSession,
} from '../services/focusGuardBackendService';
import {
  getAllModulesFirebaseAudit,
  getModuleFirebaseState,
  OBITO_16_MODULES,
  type ObitoModuleKey,
  recordModuleValidatedScore,
  saveModuleFirebaseState,
} from '../services/moduleFirebaseBridge';
import {
  deleteOwnedFirestoreDoc,
  FIRESTORE_COLLECTIONS,
  type FirestoreCollectionName,
  getFirestoreBackendStatus,
  getOwnedFirestoreDoc,
  listOwnedFirestoreDocs,
  upsertOwnedFirestoreDoc,
} from '../services/firestoreRepository';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return (
    req.auth?.user.id ??
    (typeof req.headers['x-shinobi-client'] === 'string' && req.headers['x-shinobi-client'].trim()
      ? req.headers['x-shinobi-client'].trim()
      : 'default')
  );
}

const recToMissionSchema = z.object({
  title: z.string().trim().min(2).max(200),
  subject: z.string().max(80).optional(),
  topic: z.string().max(120).optional(),
  description: z.string().max(500).optional(),
});

export async function getAuditHandler(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    res.json(await getCentralAuditReport());
  } catch (err) {
    next(err);
  }
}

export function getDashboardSummaryHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    res.json(getCentralDashboardSummary(resolveOwnerKey(req)));
  } catch (err) {
    next(err);
  }
}

export function recommendationToMissionHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = recToMissionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid recommendation payload.' });
      return;
    }
    const mission = convertRecommendationToMission(resolveOwnerKey(req), parsed.data);
    res.status(201).json({ mission });
  } catch (err) {
    next(err);
  }
}

const collectionEnum = z.enum(FIRESTORE_COLLECTIONS);

export function getFirestoreStatusHandler(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    res.json(getFirestoreBackendStatus());
  } catch (err) {
    next(err);
  }
}

export async function listFirestoreDocsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsedCol = collectionEnum.safeParse(req.params.collection);
    if (!parsedCol.success) {
      res.status(400).json({ message: 'Invalid Firestore collection.' });
      return;
    }
    const limitCount = Number(req.query.limit ?? 20);
    const offset = Number(req.query.offset ?? 0);
    const docs = await listOwnedFirestoreDocs(
      parsedCol.data as FirestoreCollectionName,
      req.auth.user.id,
      limitCount,
      offset
    );
    res.json({ docs });
  } catch (err) {
    next(err);
  }
}

export async function getFirestoreDocHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsedCol = collectionEnum.safeParse(req.params.collection);
    if (!parsedCol.success) {
      res.status(400).json({ message: 'Invalid Firestore collection.' });
      return;
    }
    const doc = await getOwnedFirestoreDoc(
      parsedCol.data as FirestoreCollectionName,
      String(req.params.docId),
      req.auth.user.id
    );
    if (!doc) {
      res.status(404).json({ message: 'Document not found.' });
      return;
    }
    res.json({ doc });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Forbidden')) {
      res.status(403).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function upsertFirestoreDocHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsedCol = collectionEnum.safeParse(req.params.collection);
    if (!parsedCol.success) {
      res.status(400).json({ message: 'Invalid Firestore collection.' });
      return;
    }
    if (
      parsedCol.data === 'userRanks' ||
      parsedCol.data === 'achievements' ||
      parsedCol.data === 'examResults'
    ) {
      res.status(403).json({
        message: 'Forbidden: rank, achievement, and examResult records are server-authoritative.',
      });
      return;
    }
    const payload =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const doc = await upsertOwnedFirestoreDoc(
      parsedCol.data as FirestoreCollectionName,
      String(req.params.docId),
      req.auth.user.id,
      payload
    );
    res.json({ doc });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Forbidden')) {
      res.status(403).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function deleteFirestoreDocHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsedCol = collectionEnum.safeParse(req.params.collection);
    if (!parsedCol.success) {
      res.status(400).json({ message: 'Invalid Firestore collection.' });
      return;
    }
    const deleted = await deleteOwnedFirestoreDoc(
      parsedCol.data as FirestoreCollectionName,
      String(req.params.docId),
      req.auth.user.id
    );
    if (!deleted) {
      res.status(404).json({ message: 'Document not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Forbidden')) {
      res.status(403).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export function getFirebaseOverviewHandler(_req: AuthenticatedRequest, res: Response) {
  res.json({
    admin: getFirebaseAdminStatus(),
    firestore: getFirestoreBackendStatus(),
    storage: getFirebaseStorageStatus(),
    postgresRetainedForRollback: true,
  });
}

export async function getDomainSummaryHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const uid = req.auth.user.id;
    const [profile, missions, rank, settings] = await Promise.all([
      firestoreDomainService.getUserProfile(uid),
      firestoreDomainService.listMissions(uid, 10, 0),
      firestoreDomainService.getUserRank(uid),
      firestoreDomainService.getUserSettings(uid),
    ]);
    res.json({
      uid,
      firebaseUid: req.auth.firebaseUid ?? null,
      role: req.auth.role ?? 'student',
      profile,
      missionsCount: missions.length,
      rank,
      settings,
    });
  } catch (err) {
    next(err);
  }
}

const moduleKeyEnum = z.enum(OBITO_16_MODULES);

const recordScoreSchema = z.object({
  activityId: z.string().trim().min(1).max(120),
  score: z.number().min(0),
  maxScore: z.number().positive(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

export function getModulesFirebaseAuditHandler(_req: AuthenticatedRequest, res: Response) {
  res.json({ modules: getAllModulesFirebaseAudit() });
}

export async function getModuleFirebaseStateHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsedKey = moduleKeyEnum.safeParse(req.params.moduleKey);
    if (!parsedKey.success) {
      res.status(400).json({ message: 'Unknown module key.' });
      return;
    }
    const result = await getModuleFirebaseState(parsedKey.data as ObitoModuleKey, req.auth.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function saveModuleFirebaseStateHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsedKey = moduleKeyEnum.safeParse(req.params.moduleKey);
    if (!parsedKey.success) {
      res.status(400).json({ message: 'Unknown module key.' });
      return;
    }
    const payload =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const doc = await saveModuleFirebaseState(
      parsedKey.data as ObitoModuleKey,
      req.auth.user.id,
      payload
    );
    res.json({ doc });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Forbidden')) {
      res.status(403).json({ message: err.message });
      return;
    }
    next(err);
  }
}

export async function recordModuleScoreHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsedKey = moduleKeyEnum.safeParse(req.params.moduleKey);
    if (!parsedKey.success) {
      res.status(400).json({ message: 'Unknown module key.' });
      return;
    }
    const parsed = recordScoreSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid score payload.' });
      return;
    }
    const result = await recordModuleValidatedScore(
      parsedKey.data as ObitoModuleKey,
      req.auth.user.id,
      parsed.data
    );
    res.status(result.duplicate ? 200 : 201).json(result);
  } catch (err) {
    if (err instanceof Error && err.message.includes('Invalid score')) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  }
}

const verifyBreakUnlockSchema = z.object({
  sessionId: z.string().trim().min(1).max(120),
  plannedBreakMinutes: z.number().int().min(1).max(60),
  questionsCount: z.number().int(),
  answeredCount: z.number().int().min(0),
  earnedPoints: z.number().min(0),
  maxPoints: z.number().positive(),
  accessibilityAccommodationUsed: z.boolean().optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

const focusSessionSyncSchema = z.object({
  id: z.string().trim().min(1).max(120),
  subjectName: z.string().trim().min(1).max(120),
  chapterTitle: z.string().trim().min(1).max(160),
  lessonTitle: z.string().trim().min(1).max(160),
  studyDurationMinutes: z.number().int().min(1).max(240),
  plannedBreakMinutes: z.number().int().min(1).max(60),
  accumulatedSeconds: z.number().int().min(0),
  status: z.string().trim().min(1).max(40),
  startedAt: z.string().nullable().optional(),
  endedAt: z.string().nullable().optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

export async function saveFocusSessionHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const parsed = focusSessionSyncSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid session payload.' });
      return;
    }
    const result = await saveAuthenticatedFocusSession(req.auth.user.id, parsed.data);
    res.status(result.duplicate ? 200 : 201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listFocusSessionsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    const sessions = await listAuthenticatedFocusSessions(req.auth.user.id);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
}

export async function verifyFocusBreakUnlockHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      res.status(401).json({ breakUnlocked: false, message: 'Authentication required.' });
      return;
    }
    const parsed = verifyBreakUnlockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        breakUnlocked: false,
        message: parsed.error.issues[0]?.message || 'Invalid break unlock request.',
      });
      return;
    }
    const result = await authorizeFocusBreakUnlock(req.auth.user.id, parsed.data);
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Forbidden')) {
      res.status(403).json({ breakUnlocked: false, message: err.message });
      return;
    }
    next(err);
  }
}
