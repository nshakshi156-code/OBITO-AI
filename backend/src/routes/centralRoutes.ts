import { Router } from 'express';

import {
  deleteFirestoreDocHandler,
  getAuditHandler,
  getDashboardSummaryHandler,
  getDomainSummaryHandler,
  getFirebaseOverviewHandler,
  getFirestoreDocHandler,
  getFirestoreStatusHandler,
  getModuleFirebaseStateHandler,
  getModulesFirebaseAuditHandler,
  listFirestoreDocsHandler,
  listFocusSessionsHandler,
  recommendationToMissionHandler,
  recordModuleScoreHandler,
  saveFocusSessionHandler,
  saveModuleFirebaseStateHandler,
  upsertFirestoreDocHandler,
  verifyFocusBreakUnlockHandler,
} from '../controllers/centralController';
import { requireAuth, requireRole } from '../middleware/authMiddleware';

const router = Router();

router.get('/audit', getAuditHandler);
router.get('/dashboard-summary', getDashboardSummaryHandler);
router.post('/recommendations-to-mission', recommendationToMissionHandler);

router.get('/firebase/overview', getFirebaseOverviewHandler);
router.get('/domain/summary', requireAuth, requireRole('student', 'admin'), getDomainSummaryHandler);
router.get('/modules/audit', getModulesFirebaseAuditHandler);
router.get('/modules/:moduleKey/state', requireAuth, getModuleFirebaseStateHandler);
router.put('/modules/:moduleKey/state', requireAuth, saveModuleFirebaseStateHandler);
router.post('/modules/:moduleKey/record-score', requireAuth, recordModuleScoreHandler);
router.get('/focus-guard/sessions', requireAuth, listFocusSessionsHandler);
router.post('/focus-guard/sessions', requireAuth, saveFocusSessionHandler);
router.post('/focus-guard/verify-break-unlock', requireAuth, verifyFocusBreakUnlockHandler);

router.get('/firestore/status', getFirestoreStatusHandler);
router.get('/firestore/:collection', requireAuth, listFirestoreDocsHandler);
router.get('/firestore/:collection/:docId', requireAuth, getFirestoreDocHandler);
router.put('/firestore/:collection/:docId', requireAuth, upsertFirestoreDocHandler);
router.delete('/firestore/:collection/:docId', requireAuth, deleteFirestoreDocHandler);

export default router;
