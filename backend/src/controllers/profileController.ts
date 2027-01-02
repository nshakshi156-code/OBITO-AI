import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AuthServiceError, updateUserProfile } from '../services/authService';
import {
  completeStudentOnboarding,
  getStudentProfile,
  StudentProfileError,
  updateStudentProfile,
} from '../services/studentProfileService';
import { UsernameServiceError } from '../services/usernameService';

const photoUrlSchema = z
  .string()
  .trim()
  .max(1000, 'Photo URL is too long.')
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('https://') ||
      val.startsWith('http://') ||
      val.startsWith('data:image/'),
    'Photo URL must be an HTTP(S) URL or valid image data URI.'
  )
  .nullable()
  .optional();

const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120).optional(),
    displayName: z.string().trim().min(1).max(80).optional(),
    avatar: z.string().trim().max(500).optional(),
    classGrade: z.string().trim().min(1).max(60).optional(),
    preferredLanguage: z.string().trim().min(2).max(60).optional(),
    schoolName: z.string().trim().max(120).optional(),
    educationBoard: z.string().trim().max(120).optional(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must use YYYY-MM-DD format.')
      .optional()
      .or(z.literal('')),
    country: z.string().trim().max(80).optional(),
    favouriteSubjects: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    learningGoals: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    photoURL: photoUrlSchema,
  })
  .strict();

const completeOnboardingSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  displayName: z.string().trim().min(1).max(80).optional(),
  classGrade: z.string().trim().min(1, 'Class or grade is required.').max(60),
  preferredLanguage: z.string().trim().min(2, 'Preferred language is required.').max(60),
  username: z.string().trim().max(64).optional(),
  schoolName: z.string().trim().max(120).optional(),
  educationBoard: z.string().trim().max(120).optional(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must use YYYY-MM-DD format.')
    .optional()
    .or(z.literal('')),
  country: z.string().trim().max(80).optional(),
  favouriteSubjects: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  learningGoals: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  photoURL: photoUrlSchema,
});

export async function getProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const uid = req.auth.firebaseUid || req.auth.user.id;
    const studentProfile = await getStudentProfile(uid);

    res.json({
      user: req.auth.user,
      profile: req.auth.profile,
      studentProfile,
      onboardingCompleted: Boolean(studentProfile?.onboardingCompleted),
    });
  } catch (error) {
    if (error instanceof StudentProfileError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export async function patchProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Invalid profile update payload.',
      });
      return;
    }

    const uid = req.auth.firebaseUid || req.auth.user.id;
    const studentProfile = await updateStudentProfile(uid, {
      fullName: parsed.data.fullName,
      displayName: parsed.data.displayName,
      classGrade: parsed.data.classGrade,
      preferredLanguage: parsed.data.preferredLanguage,
      schoolName: parsed.data.schoolName,
      educationBoard: parsed.data.educationBoard,
      dateOfBirth: parsed.data.dateOfBirth,
      country: parsed.data.country,
      favouriteSubjects: parsed.data.favouriteSubjects,
      learningGoals: parsed.data.learningGoals,
      photoURL: parsed.data.photoURL ?? (parsed.data.avatar !== undefined ? parsed.data.avatar : undefined),
    });

    let legacyUser = req.auth.user;
    if (parsed.data.fullName !== undefined || parsed.data.avatar !== undefined) {
      try {
        const updatedLegacy = await updateUserProfile(req.auth.user.id, {
          fullName: parsed.data.fullName,
          avatar: parsed.data.avatar,
        });
        legacyUser = updatedLegacy.user;
      } catch {
        // Non-fatal if user exists only in Firebase/Firestore
      }
    }

    res.json({
      user: legacyUser,
      profile: req.auth.profile,
      studentProfile,
    });
  } catch (error) {
    if (error instanceof AuthServiceError || error instanceof StudentProfileError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export async function completeOnboardingProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const parsed = completeOnboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Invalid onboarding profile payload.',
      });
      return;
    }

    const uid = req.auth.firebaseUid || req.auth.user.id;
    const studentProfile = await completeStudentOnboarding(uid, parsed.data);

    res.json({
      studentProfile,
      onboardingCompleted: studentProfile.onboardingCompleted,
      nextRoute: '/dashboard',
    });
  } catch (error) {
    if (error instanceof StudentProfileError || error instanceof UsernameServiceError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}
