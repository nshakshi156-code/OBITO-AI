import { Router } from 'express';

import {
  deleteFileHandler,
  downloadFileHandler,
  firebaseDeleteFileHandler,
  firebaseDownloadFileHandler,
  firebaseListFilesHandler,
  firebaseStorageStatusHandler,
  firebaseUploadHandler,
  listFilesHandler,
  uploadFileHandler,
} from '../controllers/storageController';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();

// Existing Phase 21 local storage endpoints (preserved for backward compatibility)
router.get('/', listFilesHandler);
router.post('/upload', uploadFileHandler);
router.get('/:id/download', downloadFileHandler);
router.delete('/:id', deleteFileHandler);

// Stage 4 Firebase Cloud Storage endpoints (authenticated & UID-isolated)
router.get('/firebase/status', firebaseStorageStatusHandler);
router.post('/firebase/upload', requireAuth, firebaseUploadHandler);
router.get('/firebase/files', requireAuth, firebaseListFilesHandler);
router.get('/firebase/files/:id/download', requireAuth, firebaseDownloadFileHandler);
router.delete('/firebase/files/:id', requireAuth, firebaseDeleteFileHandler);

export default router;
