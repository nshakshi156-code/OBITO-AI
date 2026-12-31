import { Router } from 'express';

import {
  getScrollsWorkspace,
  postCreateNote,
  postFlashcardStatus,
  postGenerateFlashcards,
  postGenerateSummary,
  postSaveMindMap,
  putUpdateNote,
  removeMindMap,
  removeNote,
} from '../controllers/scrollsController';
import { aiRateLimiter } from '../middleware/rateLimiters';

const router = Router();

router.get('/workspace', getScrollsWorkspace);
router.post('/notes', postCreateNote);
router.put('/notes/:id', putUpdateNote);
router.delete('/notes/:id', removeNote);
router.post('/summaries/generate', aiRateLimiter, postGenerateSummary);
router.post('/flashcards/generate', aiRateLimiter, postGenerateFlashcards);
router.post('/flashcards/:id/status', postFlashcardStatus);
router.post('/mindmaps', postSaveMindMap);
router.delete('/mindmaps/:id', removeMindMap);

export default router;
