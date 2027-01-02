import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  createGameForgeDocument,
  deleteGameForgeDocument,
  extractDocumentText,
  getGameForgeDocument,
  listGameForgeDocuments,
} from '../services/gameForgeService';
import {
  deleteSavedGame,
  generateGameFromDocument,
  listSavedGames,
  saveGeneratedGame,
  type GeneratedGame,
} from '../services/gameForgeGeneratorService';
import {
  createBattleRoom,
  getBattleRoom,
  joinBattleRoom,
  listUserBattleHistory,
  rematchBattleRoom,
  startBattleRoom,
  submitBattleAnswer,
  toPublicBattleView,
} from '../services/gameForgeBattleService';

const router = Router();
function storage(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response) => {
    void handler(req, res).catch(() => {
      if (!res.headersSent) res.status(503).json({ error: 'Game Forge storage unavailable. Retry shortly.' });
    });
  };
}
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB cap
});

const pasteSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  text: z.string().trim().min(10, 'Please paste at least 10 characters of study notes.').max(200_000),
});

function resolveUserId(req: Request): string {
  const authReq = req as AuthenticatedRequest;
  return authReq.auth?.firebaseUid || authReq.auth?.user?.id || 'local-student';
}

router.post('/upload', upload.single('file'), storage(async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file uploaded. Attach PDF, DOCX, PPTX, or TXT.' });
      return;
    }
    const { fileType, text } = await extractDocumentText(file.originalname, file.buffer);
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : file.originalname.replace(/\.[^.]+$/, '');
    const doc = await createGameForgeDocument({
      userId: resolveUserId(req),
      title,
      fileName: file.originalname,
      fileType,
      byteSize: file.size,
      rawText: text,
    });
    res.status(201).json({ document: doc });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to extract study material.',
    });
  }
}));

router.post('/paste', storage(async (req, res) => {
  const parsed = pasteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid notes payload.' });
    return;
  }
  try {
    const doc = await createGameForgeDocument({
      userId: resolveUserId(req),
      title: parsed.data.title ?? 'Pasted Study Notes',
      fileName: 'pasted-notes.txt',
      fileType: 'paste',
      byteSize: Buffer.byteLength(parsed.data.text, 'utf8'),
      rawText: parsed.data.text,
    });
    res.status(201).json({ document: doc });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to process pasted notes.',
    });
  }
}));

router.get('/documents', storage(async (req, res) => {
  const docs = await listGameForgeDocuments(resolveUserId(req));
  res.json({ documents: docs });
}));

router.get('/documents/:id', storage(async (req, res) => {
  const doc = await getGameForgeDocument(resolveUserId(req), req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'Study document not found.' });
    return;
  }
  res.json({ document: doc });
}));

router.delete('/documents/:id', storage(async (req, res) => {
  const removed = await deleteGameForgeDocument(resolveUserId(req), req.params.id);
  if (!removed) {
    res.status(404).json({ error: 'Study document not found.' });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
}));

const generateSchema = z.object({
  documentId: z.string().min(1),
  chapterIds: z.array(z.string()).optional(),
  subject: z.string().trim().min(1).max(60).default('General'),
  gameType: z.enum([
    'mcq',
    'true_false',
    'fill_blank',
    'match',
    'flashcards',
    'memory_match',
    'formula',
    'arrange_steps',
  ]),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  questionCount: z.number().int().min(1).max(20).default(5),
});

router.post('/generate', storage(async (req, res) => {
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid generation request.' });
    return;
  }
  const userId = resolveUserId(req);
  const doc = await getGameForgeDocument(userId, parsed.data.documentId);
  if (!doc) {
    res.status(404).json({ error: 'Source document not found. Upload it first.' });
    return;
  }
  try {
    const game = await generateGameFromDocument({
      userId,
      document: doc,
      chapterIds: parsed.data.chapterIds,
      subject: parsed.data.subject,
      gameType: parsed.data.gameType,
      difficulty: parsed.data.difficulty,
      questionCount: parsed.data.questionCount,
    });
    res.status(201).json({ game });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Game generation failed.',
    });
  }
}));

router.get('/games', storage(async (req, res) => {
  res.json({ games: await listSavedGames(resolveUserId(req)) });
}));

router.post('/games', storage(async (req, res) => {
  const body = req.body as { game?: GeneratedGame };
  if (typeof body?.game?.id !== 'string' || !body.game.id || !Array.isArray(body.game.questions)) {
    res.status(400).json({ error: 'Invalid game payload.' });
    return;
  }
  const saved = await saveGeneratedGame({ ...body.game, createdAt: new Date().toISOString(), userId: resolveUserId(req) });
  res.status(201).json({ game: saved });
}));

router.delete('/games/:id', storage(async (req, res) => {
  const deleted = await deleteSavedGame(resolveUserId(req), req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Saved game not found.' });
    return;
  }
  res.json({ deleted: true, id: req.params.id });
}));

const createBattleSchema = z.object({
  documentId: z.string().min(1),
  mode: z.enum(['1v1', 'group', 'chapter', 'revision']).default('1v1'),
  displayName: z.string().trim().min(1).max(40).default('Shinobi'),
  questionCount: z.number().int().min(1).max(10).default(5),
});

router.post('/battles', storage(async (req, res) => {
  const parsed = createBattleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid battle payload.' });
    return;
  }
  const userId = resolveUserId(req);
  const doc = await getGameForgeDocument(userId, parsed.data.documentId);
  if (!doc) {
    res.status(404).json({ error: 'Upload a study document first to create a battle.' });
    return;
  }
  try {
    const game = await generateGameFromDocument({
      userId,
      document: doc,
      subject: doc.title,
      gameType: 'mcq',
      difficulty: 'medium',
      questionCount: parsed.data.questionCount,
    });
    const room = createBattleRoom({
      hostUserId: userId,
      hostDisplayName: parsed.data.displayName,
      mode: parsed.data.mode,
      title: `${doc.title} Battle`,
      documentId: doc.id,
      questions: game.questions,
    });
    res.status(201).json({ battle: toPublicBattleView(room, userId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create battle.' });
  }
}));

router.post('/battles/join', (req: Request, res: Response) => {
  const { roomCode, displayName } = req.body as { roomCode?: string; displayName?: string };
  if (!roomCode) {
    res.status(400).json({ error: 'Room code is required.' });
    return;
  }
  const userId = resolveUserId(req);
  try {
    const room = joinBattleRoom({
      roomCode,
      userId,
      displayName: displayName?.trim() || 'Shinobi Challenger',
    });
    res.json({ battle: toPublicBattleView(room, userId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to join room.' });
  }
});

router.get('/battles/history', (req: Request, res: Response) => {
  res.json({ battles: listUserBattleHistory(resolveUserId(req)) });
});

router.get('/battles/:code', (req: Request, res: Response) => {
  const room = getBattleRoom(req.params.code);
  if (!room) {
    res.status(404).json({ error: 'Battle room not found.' });
    return;
  }
  try {
    res.json({ battle: toPublicBattleView(room, resolveUserId(req)) });
  } catch (err) {
    res.status(403).json({ error: err instanceof Error ? err.message : 'Access denied.' });
  }
});

router.post('/battles/:code/start', (req: Request, res: Response) => {
  const userId = resolveUserId(req);
  try {
    const room = startBattleRoom(req.params.code, userId);
    res.json({ battle: toPublicBattleView(room, userId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to start battle.' });
  }
});

router.post('/battles/:code/answer', (req: Request, res: Response) => {
  const { questionId, answer } = req.body as { questionId?: string; answer?: string };
  if (!questionId || typeof answer !== 'string') {
    res.status(400).json({ error: 'questionId and answer are required.' });
    return;
  }
  const userId = resolveUserId(req);
  try {
    const outcome = submitBattleAnswer({
      roomCode: req.params.code,
      userId,
      questionId,
      answer,
    });
    const room = getBattleRoom(req.params.code)!;
    res.json({ outcome, battle: toPublicBattleView(room, userId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit answer.' });
  }
});

router.post('/battles/:code/rematch', (req: Request, res: Response) => {
  const userId = resolveUserId(req);
  try {
    const room = rematchBattleRoom(req.params.code, userId);
    res.json({ battle: toPublicBattleView(room, userId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to rematch.' });
  }
});

export default router;
