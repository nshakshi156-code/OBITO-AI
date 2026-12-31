import { Router } from 'express';

import {
  getNotificationsHandler,
  markAllReadHandler,
  markReadHandler,
  triggerNotificationHandler,
  updatePreferencesHandler,
} from '../controllers/notificationController';

const router = Router();

router.get('/', getNotificationsHandler);
router.put('/preferences', updatePreferencesHandler);
router.post('/trigger', triggerNotificationHandler);
router.post('/read-all', markAllReadHandler);
router.post('/:id/read', markReadHandler);

export default router;
