import { Router } from 'express';

import {
  deleteNotificationHandler,
  emitNotificationHandler,
  getNotificationsHandler,
  getPreferencesHandler,
  getSafetyControlsHandler,
  listMyAppealsHandler,
  markAllReadHandler,
  markReadHandler,
  moderationScanHandler,
  registerPushTokenHandler,
  submitAppealHandler,
  submitReportHandler,
  updatePreferencesHandler,
  updateSafetyListHandler,
} from '../controllers/akatsukiSafetyController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/notifications', getNotificationsHandler);
router.post('/notifications/emit', emitNotificationHandler);
router.post('/notifications/read-all', markAllReadHandler);
router.post('/notifications/:id/read', markReadHandler);
router.delete('/notifications/:id', deleteNotificationHandler);

router.get('/preferences', getPreferencesHandler);
router.put('/preferences', updatePreferencesHandler);
router.post('/push-token', registerPushTokenHandler);

router.get('/controls', getSafetyControlsHandler);
router.post('/controls', updateSafetyListHandler);

router.post('/moderation/scan', aiRateLimiter, moderationScanHandler);
router.post('/reports', submitReportHandler);

router.get('/appeals', listMyAppealsHandler);
router.post('/appeals', submitAppealHandler);

export default router;
