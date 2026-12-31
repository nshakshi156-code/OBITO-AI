import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

import { env } from '../config/env';
import {
  extractSessionToken,
  SESSION_COOKIE_NAME,
  type AuthenticatedRequest,
} from '../middleware/authMiddleware';
import {
  AuthServiceError,
  loginUser,
  logoutSession,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
} from '../services/authService';
import {
  checkUsernameAvailability,
  claimOrChangeUsername,
  UsernameServiceError,
} from '../services/usernameService';

const passwordSchema = z.string().min(1, 'Password is required.');

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  displayName: z.string().trim().min(1).max(80).optional(),
  username: z.string().trim().min(1).max(64),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: passwordSchema,
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must use YYYY-MM-DD format.')
    .optional()
    .or(z.literal('')),
  termsAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the Shinobi Academy Terms to register.' }),
  }),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(true),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'A valid reset token is required.'),
  newPassword: passwordSchema,
});

function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    expires: expiresAt,
    path: '/',
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}

export async function checkUsername(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawUsername = String(req.query.username || '');
    const result = await checkUsernameAvailability(rawUsername);
    res.status(result.valid ? 200 : 400).json({
      valid: result.valid,
      available: result.available,
      normalizedUsername: result.normalizedUsername,
      ...(result.reason ? { message: result.reason } : {}),
    });
  } catch (error) {
    next(error);
  }
}

export async function claimUsername(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const uid = req.auth?.firebaseUid || req.auth?.user.id;
    if (!uid) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const rawUsername = String(req.body?.username ?? '');
    const result = await claimOrChangeUsername({ uid, rawUsername });
    res.json(result);
  } catch (error) {
    if (error instanceof UsernameServiceError) {
      res.status(error.status).json({
        message: error.message,
        code: error.code,
        ...(error.nextAllowedAt ? { nextAllowedAt: error.nextAllowedAt } : {}),
      });
      return;
    }
    next(error);
  }
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Invalid registration data.',
      });
      return;
    }

    const session = await registerUser({
      fullName: parsed.data.fullName,
      username: parsed.data.username,
      email: parsed.data.email,
      password: parsed.data.password,
      dateOfBirth: parsed.data.dateOfBirth || undefined,
    });

    setSessionCookie(res, session.token, session.expiresAt);
    res.status(201).json({
      user: session.user,
      profile: session.profile,
      token: session.token,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Invalid login credentials.',
      });
      return;
    }

    const session = await loginUser(parsed.data);
    setSessionCookie(res, session.token, session.expiresAt);
    res.json({
      user: session.user,
      profile: session.profile,
      token: session.token,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractSessionToken(req);
    if (token) {
      await logoutSession(token);
    }
    clearSessionCookie(res);
    res.json({ message: 'Logged out successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function me(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ message: 'Authentication required.' });
    return;
  }
  res.json({
    user: req.auth.user,
    profile: req.auth.profile,
  });
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Valid email is required.',
      });
      return;
    }

    const result = await requestPasswordReset(parsed.data.email);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Invalid password reset request.',
      });
      return;
    }

    await resetPasswordWithToken(parsed.data.token, parsed.data.newPassword);
    clearSessionCookie(res);
    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}
