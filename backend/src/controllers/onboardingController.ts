import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import { resolveUserId, type AuthenticatedRequest } from '../middleware/authMiddleware';
import { getOnboardingByUserId, upsertOnboarding } from '../services/onboardingService';

const saveOnboardingSchema = z.object({
  educationLevel: z.string().trim().min(1, 'Please select your education level.').max(60),
  educationBoard: z.string().trim().min(1, 'Please select your education board.').max(80),
  subjects: z.array(z.string().trim().min(1)).min(1, 'Select at least one subject.'),
  learningGoals: z.array(z.string().trim().min(1)).min(1, 'Select at least one learning goal.'),
  examInterests: z.array(z.string().trim().min(1)).min(1, 'Select at least one exam option.'),
  preferredLanguage: z.string().trim().min(1, 'Select your preferred language.').max(40),
  learningStyles: z.array(z.string().trim().min(1)).min(1, 'Select at least one learning style.'),
  studyReminder: z.string().trim().min(1, 'Select a study reminder preference.').max(60),
});

export async function getOnboarding(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = await resolveUserId(req);
    const onboarding = await getOnboardingByUserId(userId);
    res.json({
      onboarding,
      onboardingCompleted: Boolean(onboarding?.completed),
    });
  } catch (error) {
    next(error);
  }
}

export async function saveOnboarding(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = await resolveUserId(req);
    const parsed = saveOnboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Invalid onboarding data.',
      });
      return;
    }

    const onboarding = await upsertOnboarding(userId, parsed.data);
    res.json({
      onboarding,
      onboardingCompleted: true,
    });
  } catch (error) {
    next(error);
  }
}
