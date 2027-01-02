import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import helmet from 'helmet';

import { env } from './config/env';
import { moduleAuthGuard } from './middleware/authMiddleware';
import { centralizedErrorHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiters';
import { requestLogger } from './middleware/requestLogger';
import { getFirebaseAdminStatus } from './services/firebaseAdminService';
import { bugHunterService } from './services/bugHunterService';
import aiRoutes from './routes/aiRoutes';
import akatsukiRoutes from './routes/akatsukiRoutes';
import aiQualityRoutes from './routes/aiQualityRoutes';
import adaptiveLearningRoutes from './routes/adaptiveLearningRoutes';
import smartRevisionRoutes from './routes/smartRevisionRoutes';
import feedbackRoutes from './routes/feedbackRoutes';
import securityShieldRoutes from './routes/securityShieldRoutes';
import arcadeRoutes from './routes/shinobiArcadeRoutes';
import authRoutes from './routes/authRoutes';
import centralRoutes from './routes/centralRoutes';
import curriculumRoutes from './routes/curriculumRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import gameForgeRoutes from './routes/gameForgeRoutes';
import hokageExamRoutes from './routes/hokageExamRoutes';
import leaderboardRoutes from './routes/leaderboardRoutes';
import libraryRoutes from './routes/libraryRoutes';
import missionsRoutes from './routes/missionsRoutes';
import notificationRoutes from './routes/notificationRoutes';
import onboardingRoutes from './routes/onboardingRoutes';
import ownerRoutes from './routes/ownerRoutes';
import profileRoutes from './routes/profileRoutes';
import rankEngineRoutes from './routes/rankEngineRoutes';
import rinneganRoutes from './routes/rinneganRoutes';
import scrollsRoutes from './routes/scrollsRoutes';
import shinobiQuestRoutes from './routes/shinobiQuestRoutes';
import socratesRoutes from './routes/socratesRoutes';
import storageRoutes from './routes/storageRoutes';
import trainingGroundRoutes from './routes/trainingGroundRoutes';
import tsukuyomiRoutes from './routes/tsukuyomiRoutes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestLogger);
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'obito-ai-auth',
      firebase: getFirebaseAdminStatus(),
    });
  });

  // Write-only, rate-limited frontend error ingestion (zero read access; never leaks internal logs/tasks)
  app.post('/api/telemetry/errors', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = bugHunterService.ingestError({
        category: 'frontend',
        affectedService: 'frontend',
        affectedModule: typeof body.affectedModule === 'string' ? body.affectedModule : 'app',
        errorSummary: typeof body.errorSummary === 'string' ? body.errorSummary : '',
        evidence: Array.isArray(body.evidence) ? body.evidence.map(String).slice(0, 5) : [],
        route: typeof body.route === 'string' ? body.route : undefined,
      });
      res.status(202).json({ accepted: true, issueId: result.issue.issueId });
    } catch (err) {
      res.status(400).json({
        accepted: false,
        error: err instanceof Error ? err.message : 'Invalid telemetry payload.',
      });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/ai', moduleAuthGuard, aiRoutes);
  app.use('/api/akatsuki', moduleAuthGuard, akatsukiRoutes);
  app.use('/api/ai-quality', moduleAuthGuard, aiQualityRoutes);
  app.use('/api/adaptive-learning', moduleAuthGuard, adaptiveLearningRoutes);
  app.use('/api/smart-revision', moduleAuthGuard, smartRevisionRoutes);
  app.use('/api/feedback', moduleAuthGuard, feedbackRoutes);
  app.use('/api/security-shield', moduleAuthGuard, securityShieldRoutes);
  app.use('/api/arcade', moduleAuthGuard, arcadeRoutes);
  app.use('/api/central', centralRoutes);
  app.use('/api/curriculum', moduleAuthGuard, curriculumRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/game-forge', moduleAuthGuard, gameForgeRoutes);
  app.use('/api/hokage', moduleAuthGuard, hokageExamRoutes);
  app.use('/api/leaderboards', moduleAuthGuard, leaderboardRoutes);
  app.use('/api/library', moduleAuthGuard, libraryRoutes);
  app.use('/api/missions', moduleAuthGuard, missionsRoutes);
  app.use('/api/notifications', moduleAuthGuard, notificationRoutes);
  app.use('/api/onboarding', onboardingRoutes);
  app.use('/api/owner', ownerRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/ranks', moduleAuthGuard, rankEngineRoutes);
  app.use('/api/rinnegan', moduleAuthGuard, rinneganRoutes);
  app.use('/api/scrolls', moduleAuthGuard, scrollsRoutes);
  app.use('/api/quest', moduleAuthGuard, shinobiQuestRoutes);
  app.use('/api/socrates', moduleAuthGuard, socratesRoutes);
  app.use('/api/storage', storageRoutes);
  app.use('/api/labs', moduleAuthGuard, trainingGroundRoutes);
  app.use('/api/tsukuyomi', moduleAuthGuard, tsukuyomiRoutes);

  app.use(centralizedErrorHandler);

  return app;
}
