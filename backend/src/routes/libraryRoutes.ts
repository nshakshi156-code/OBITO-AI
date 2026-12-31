import { Router } from 'express';

import {
  getResource,
  getUserLibrary,
  listResources,
  postAnnotation,
  postBookmark,
  postDownload,
  postLibraryAi,
  postProgress,
  postToggleSave,
  removeAnnotation,
  removeBookmark,
} from '../controllers/libraryController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/resources', listResources);
router.get('/resources/:id', getResource);
router.get('/my-library', getUserLibrary);
router.post('/resources/:id/save', postToggleSave);
router.post('/resources/:id/progress', postProgress);
router.post('/resources/:id/download', postDownload);
router.post('/resources/:id/bookmarks', postBookmark);
router.delete('/bookmarks/:bookmarkId', removeBookmark);
router.post('/resources/:id/annotations', postAnnotation);
router.delete('/annotations/:annotationId', removeAnnotation);
router.post('/resources/:id/ai', aiRateLimiter, postLibraryAi);

export default router;
