import { Router } from 'express';
import multer from 'multer';

import {
  aiStatus,
  getConversations,
  getMessages,
  patchConversation,
  postChat,
  postConversation,
  postVisualLesson,
  removeConversation,
  uploadDocument,
} from '../controllers/aiController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get('/status', aiStatus);
router.get('/conversations', getConversations);
router.post('/conversations', postConversation);
router.patch('/conversations/:id', patchConversation);
router.delete('/conversations/:id', removeConversation);
router.get('/conversations/:id/messages', getMessages);
router.post('/upload-document', aiRateLimiter, upload.single('file'), uploadDocument);
router.post('/visual-lesson', aiRateLimiter, postVisualLesson);
router.post('/chat', aiRateLimiter, postChat);

export default router;
