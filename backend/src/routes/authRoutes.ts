import { Router } from 'express';

import {
  checkUsername,
  claimUsername,
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetPassword,
} from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';
import {
  loginRateLimiter,
  resetRateLimiter,
  usernameCheckRateLimiter,
  usernameClaimRateLimiter,
} from '../middleware/rateLimiters';
import { passwordResetOtpService } from '../services/passwordResetOtpService';

const router = Router();

router.get('/check-username', usernameCheckRateLimiter, checkUsername);
router.post('/username/claim', requireAuth, usernameClaimRateLimiter, claimUsername);
router.patch('/username', requireAuth, usernameClaimRateLimiter, claimUsername);
router.post('/register', register);
router.post('/login', loginRateLimiter, login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
router.post('/forgot-password', resetRateLimiter, forgotPassword);
router.post('/reset-password', resetRateLimiter, resetPassword);

// Custom 6-digit Email OTP Password Reset Flow
router.post('/password-reset/request-otp', resetRateLimiter, async (req, res, next) => {
  try {
    const result = await passwordResetOtpService.requestOtp(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/password-reset/verify-otp', resetRateLimiter, (req, res, next) => {
  try {
    const result = passwordResetOtpService.verifyOtp(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/password-reset/confirm', resetRateLimiter, async (req, res, next) => {
  try {
    const result = await passwordResetOtpService.confirmPasswordReset(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
