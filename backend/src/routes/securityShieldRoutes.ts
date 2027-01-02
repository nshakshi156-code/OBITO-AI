import { Router, type Request, type Response } from 'express';

import {
  getStudentQuotaStatus,
  reserveQuota,
  releaseConcurrency,
  type AiFeatureKey,
} from '../services/geminiApiLimitEngine';
import {
  inspectPromptSafety,
  validateFileUploadSecurity,
} from '../services/shinobiSentinelService';

const router = Router();

function getUid(req: Request): string {
  const authReq = req as Request & { authUser?: { uid?: string } };
  if (authReq.authUser?.uid) return authReq.authUser.uid;
  const header = req.headers['x-shinobi-client'];
  return typeof header === 'string' && header.trim() ? header.trim().slice(0, 128) : 'anonymous-student';
}

router.get('/my-quota', (req: Request, res: Response) => {
  res.json(getStudentQuotaStatus(getUid(req)));
});

router.post('/reserve-quota', (req: Request, res: Response) => {
  const uid = getUid(req);
  const feature = String(req.body?.feature ?? 'chat') as AiFeatureKey;
  const result = reserveQuota(uid, feature, {
    estimatedInputTokens: typeof req.body?.estimatedInputTokens === 'number' ? req.body.estimatedInputTokens : undefined,
    requestedOutputTokens: typeof req.body?.requestedOutputTokens === 'number' ? req.body.requestedOutputTokens : undefined,
    promptFingerprint: typeof req.body?.promptFingerprint === 'string' ? req.body.promptFingerprint : undefined,
  });
  if (!result.allowed) {
    if (result.retryAfterSeconds) res.setHeader('Retry-After', String(result.retryAfterSeconds));
    res.status(result.statusCode).json({ error: result.reason, retryAfterSeconds: result.retryAfterSeconds });
    return;
  }
  releaseConcurrency(uid);
  res.json(result);
});

router.post('/inspect-prompt', (req: Request, res: Response) => {
  const result = inspectPromptSafety(String(req.body?.prompt ?? ''), getUid(req));
  res.status(result.blocked ? 403 : 200).json(result);
});

router.post('/validate-upload', (req: Request, res: Response) => {
  const result = validateFileUploadSecurity({
    fileName: String(req.body?.fileName ?? ''),
    mimeType: String(req.body?.mimeType ?? ''),
    sizeBytes: Number(req.body?.sizeBytes ?? 0),
    headerHex: typeof req.body?.headerHex === 'string' ? req.body.headerHex : undefined,
    actor: getUid(req),
  });
  res.status(result.safe ? 200 : 400).json(result);
});

export default router;
