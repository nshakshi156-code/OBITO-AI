import { Router } from 'express';

import {
  getTopic,
  listChapters,
  listGrades,
  listSubjects,
  postToggleTopicComplete,
} from '../controllers/curriculumController';

const router = Router();

router.get('/grades', listGrades);
router.get('/subjects', listSubjects);
router.get('/chapters', listChapters);
router.get('/topics/:id', getTopic);
router.post('/topics/:id/complete', postToggleTopicComplete);

export default router;
