import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { ARCADE_GAMES } from '../data/shinobiArcadeCatalog';
import { drawPractice } from '../services/practiceEngine';
import { Router } from 'express';

import {
  getArcadeWorkspaceHandler,
  postSubmitArcadeRunHandler,
} from '../controllers/shinobiArcadeController';

const router = Router();

router.get('/workspace', getArcadeWorkspaceHandler);
router.post('/runs', postSubmitArcadeRunHandler);

router.post('/round', (req: AuthenticatedRequest, res) => {
  const game = ARCADE_GAMES.find(g => g.id === req.body?.gameId && g.engine === 'challenge');
  if (!game) {
    res.status(400).json({message: 'Unknown quiz game.'});
    return;
  }
  const count = req.body?.count === 50 ? 50 : 10;
  const owner = req.auth?.user.id ?? 'default';
  const items = drawPractice(owner, game.id, game.title + ' — ' + game.description, count);
  res.json({items});
});

export default router;
