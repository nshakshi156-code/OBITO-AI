import crypto from 'crypto';
import { getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { z } from 'zod';

import {
  isEmailConfigured as defaultIsEmailConfigured,
  sendPasswordResetOtpEmail as defaultSendOtpEmail,
  type EmailDeliveryResult,
} from './emailService';
import { AppError } from '../middleware/errorHandler';

export const requestOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(200),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(200),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be exactly 6 digits.'),
});

export const confirmResetSchema = z.object({
  resetToken: z.string().trim().min(20, 'Invalid password reset authorization.').max(200),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password is too long.'),
});

interface OtpRecord {
  email: string;
  otpHash: string;
  expiresAtMs: number;
  attempts: number;
  used: boolean;
  lastSentAtMs: number;
}

interface ResetAuthRecord {
  tokenHash: string;
  email: string;
  expiresAtMs: number;
  used: boolean;
}

export interface FirebasePasswordUpdater {
  isConfigured(): boolean;
  updatePasswordByEmail(email: string, newPassword: string): Promise<'updated' | 'not_found'>;
}

const defaultFirebaseUpdater: FirebasePasswordUpdater = {
  isConfigured: () => getApps().length > 0,
  async updatePasswordByEmail(email: string, newPassword: string) {
    const auth = getAuth();
    try {
      const user = await auth.getUserByEmail(email);
      await auth.updateUser(user.uid, { password: newPassword });
      await auth.revokeRefreshTokens(user.uid);
      return 'updated';
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/user-not-found') return 'not_found';
      throw err;
    }
  },
};

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_VERIFY_ATTEMPTS = 5;

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class PasswordResetOtpService {
  private readonly otpStore = new Map<string, OtpRecord>();
  private readonly resetTokenStore = new Map<string, ResetAuthRecord>();
  private readonly pendingLocks = new Set<string>();
  private readonly hmacPepper: string;
  private readonly isEmailReady: () => boolean;
  private readonly sendOtpEmail: (toEmail: string, otpCode: string) => Promise<EmailDeliveryResult>;
  private readonly firebaseUpdater: FirebasePasswordUpdater;
  private readonly nowFn: () => number;

  constructor(options?: {
    hmacPepper?: string;
    isEmailConfigured?: () => boolean;
    sendOtpEmail?: (toEmail: string, otpCode: string) => Promise<EmailDeliveryResult>;
    firebaseUpdater?: FirebasePasswordUpdater;
    now?: () => number;
  }) {
    this.hmacPepper = options?.hmacPepper ?? crypto.randomBytes(32).toString('hex');
    this.isEmailReady = options?.isEmailConfigured ?? defaultIsEmailConfigured;
    this.sendOtpEmail = options?.sendOtpEmail ?? defaultSendOtpEmail;
    this.firebaseUpdater = options?.firebaseUpdater ?? defaultFirebaseUpdater;
    this.nowFn = options?.now ?? (() => Date.now());
  }

  private hashOtp(email: string, otp: string): string {
    return crypto
      .createHmac('sha256', this.hmacPepper)
      .update(`${email.toLowerCase()}:${otp}`)
      .digest('hex');
  }

  private hashToken(token: string): string {
    return crypto.createHmac('sha256', this.hmacPepper).update(token).digest('hex');
  }

  async requestOtp(rawInput: unknown): Promise<{
    message: string;
    expiresInSeconds: number;
    resendAfterSeconds: number;
  }> {
    const parsed = requestOtpSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid email address.', 400, 'INVALID_EMAIL');
    }

    const email = parsed.data.email;
    const now = this.nowFn();

    if (!this.isEmailReady()) {
      throw new AppError(
        'Email verification service is not configured on the server yet. Please contact the administrator.',
        503,
        'EMAIL_SERVICE_UNAVAILABLE'
      );
    }

    if (this.pendingLocks.has(email)) {
      throw new AppError('An OTP request is already in progress. Please wait.', 429, 'OTP_REQUEST_IN_PROGRESS');
    }

    const existing = this.otpStore.get(email);
    if (existing && now - existing.lastSentAtMs < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAtMs)) / 1000);
      throw new AppError(
        `Please wait ${waitSec} seconds before requesting a new verification code.`,
        429,
        'OTP_RESEND_COOLDOWN'
      );
    }

    this.pendingLocks.add(email);
    try {
      const otpCode = crypto.randomInt(100000, 1000000).toString();
      const otpHash = this.hashOtp(email, otpCode);

      // Invalidate any previous OTP for this email before storing the new one
      const record: OtpRecord = {
        email,
        otpHash,
        expiresAtMs: now + OTP_TTL_MS,
        attempts: 0,
        used: false,
        lastSentAtMs: now,
      };
      this.otpStore.set(email, record);

      const delivery = await this.sendOtpEmail(email, otpCode);
      if (!delivery.configured || !delivery.sent) {
        this.otpStore.delete(email);
        throw new AppError(
          'Unable to send verification email right now. Please try again later.',
          503,
          'EMAIL_DELIVERY_FAILED'
        );
      }

      // Generic anti-enumeration response (never reveals whether email is registered)
      return {
        message: 'If an account matches that email, a 6-digit verification code has been sent.',
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        resendAfterSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      this.otpStore.delete(email);
      throw new AppError(
        'Failed to deliver the verification code email. Please try again later.',
        503,
        'EMAIL_DELIVERY_FAILED'
      );
    } finally {
      this.pendingLocks.delete(email);
    }
  }

  verifyOtp(rawInput: unknown): {
    verified: true;
    resetToken: string;
    expiresInSeconds: number;
  } {
    const parsed = verifyOtpSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid verification code.', 400, 'INVALID_OTP_FORMAT');
    }

    const { email, otp } = parsed.data;
    const now = this.nowFn();
    const record = this.otpStore.get(email);

    if (!record || record.used) {
      throw new AppError('Invalid or already used verification code.', 400, 'OTP_INVALID_OR_USED');
    }
    if (now > record.expiresAtMs) {
      record.used = true;
      throw new AppError('Verification code has expired. Please request a new code.', 400, 'OTP_EXPIRED');
    }
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      record.used = true;
      throw new AppError('Too many incorrect attempts. Please request a new verification code.', 429, 'OTP_MAX_ATTEMPTS');
    }

    const candidateHash = this.hashOtp(email, otp);
    if (!timingSafeHexEqual(candidateHash, record.otpHash)) {
      record.attempts += 1;
      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - record.attempts);
      if (remaining === 0) record.used = true;
      throw new AppError(
        remaining > 0
          ? `Incorrect verification code. ${remaining} attempt(s) remaining.`
          : 'Too many incorrect attempts. Please request a new verification code.',
        400,
        'OTP_INCORRECT'
      );
    }

    // Mark OTP single-use immediately
    record.used = true;

    // Issue short-lived, single-use password reset authorization token
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    this.resetTokenStore.set(tokenHash, {
      tokenHash,
      email: record.email,
      expiresAtMs: now + RESET_TOKEN_TTL_MS,
      used: false,
    });

    return {
      verified: true,
      resetToken: rawToken,
      expiresInSeconds: Math.floor(RESET_TOKEN_TTL_MS / 1000),
    };
  }

  async confirmPasswordReset(rawInput: unknown): Promise<{
    updated: true;
    message: string;
  }> {
    const parsed = confirmResetSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid password reset request.', 400, 'INVALID_RESET_PAYLOAD');
    }

    const { resetToken, newPassword } = parsed.data;
    const now = this.nowFn();
    const tokenHash = this.hashToken(resetToken);
    const authRecord = this.resetTokenStore.get(tokenHash);

    if (!authRecord || authRecord.used) {
      throw new AppError('Password reset authorization is invalid or has already been used.', 401, 'RESET_TOKEN_INVALID');
    }
    if (now > authRecord.expiresAtMs) {
      authRecord.used = true;
      throw new AppError('Password reset session expired. Please request a new OTP.', 401, 'RESET_TOKEN_EXPIRED');
    }

    if (!this.firebaseUpdater.isConfigured()) {
      throw new AppError(
        'Firebase Admin SDK is not configured on the backend to update passwords.',
        503,
        'FIREBASE_ADMIN_UNCONFIGURED'
      );
    }

    // Consume single-use token before calling Firebase Admin
    authRecord.used = true;
    const result = await this.firebaseUpdater.updatePasswordByEmail(authRecord.email, newPassword);
    if (result === 'not_found') {
      // Do not enumerate accounts; return safe generic failure
      throw new AppError(
        'Unable to update password for this verification session. Please verify your email and try again.',
        400,
        'PASSWORD_UPDATE_FAILED'
      );
    }

    return {
      updated: true,
      message: 'Password updated successfully.',
    };
  }
}

export const passwordResetOtpService = new PasswordResetOtpService();
