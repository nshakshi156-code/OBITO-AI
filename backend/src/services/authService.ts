import argon2 from 'argon2';
import crypto from 'crypto';

import { pool, withTransaction } from '../database/pool';
import { sendPasswordResetEmail } from './emailService';
import { getOnboardingByUserId } from './onboardingService';

export class AuthServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = 'AUTH_ERROR') {
    super(message);
    this.name = 'AuthServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface UserRecord {
  id: string;
  fullName: string;
  username: string;
  email: string;
  dateOfBirth: string | null;
  avatar: string | null;
  accountStatus: string;
  createdAt: string;
}

export interface ProfileRecord {
  userId: string;
  shinobiRank: string;
  xp: number;
  learningStreak: number;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface AuthSessionResult {
  user: UserRecord;
  profile: ProfileRecord;
  token: string;
  expiresAt: Date;
}

export interface RegisterInput {
  fullName: string;
  username: string;
  email: string;
  password: string;
  dateOfBirth?: string;
}

export interface LoginInput {
  email: string;
  password: string;
  rememberMe: boolean;
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    username: String(row.username),
    email: String(row.email),
    dateOfBirth: row.date_of_birth ? String(row.date_of_birth) : null,
    avatar: row.avatar ? String(row.avatar) : null,
    accountStatus: String(row.account_status),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function mapProfileRow(row: Record<string, unknown>, onboardingCompleted = false): ProfileRecord {
  return {
    userId: String(row.user_id),
    shinobiRank: String(row.shinobi_rank),
    xp: Number(row.xp),
    learningStreak: Number(row.learning_streak),
    onboardingCompleted,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  return argon2.verify(hash, plainPassword);
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { rows } = await pool.query<{ exists: boolean }>(
    'SELECT EXISTS (SELECT 1 FROM users WHERE LOWER(username) = LOWER($1)) AS exists',
    [username.trim()]
  );
  return !rows[0]?.exists;
}

export async function registerUser(input: RegisterInput): Promise<AuthSessionResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = input.username.trim();
  const passwordHash = await hashPassword(input.password);
  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  return withTransaction(async (client) => {
    const existingEmail = await client.query(
      'SELECT 1 FROM users WHERE LOWER(email) = LOWER($1)',
      [normalizedEmail]
    );
    if (existingEmail.rowCount && existingEmail.rowCount > 0) {
      throw new AuthServiceError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const existingUsername = await client.query(
      'SELECT 1 FROM users WHERE LOWER(username) = LOWER($1)',
      [normalizedUsername]
    );
    if (existingUsername.rowCount && existingUsername.rowCount > 0) {
      throw new AuthServiceError('This username is already taken.', 409, 'USERNAME_EXISTS');
    }

    const userRes = await client.query(
      `INSERT INTO users (full_name, username, email, date_of_birth, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, username, email, date_of_birth, avatar, account_status, created_at`,
      [
        input.fullName.trim(),
        normalizedUsername,
        normalizedEmail,
        input.dateOfBirth || null,
        passwordHash,
      ]
    );
    const user = mapUserRow(userRes.rows[0]);

    const profileRes = await client.query(
      `INSERT INTO profiles (user_id, shinobi_rank, xp, learning_streak)
       VALUES ($1, 'Academy Student', 0, 0)
       RETURNING user_id, shinobi_rank, xp, learning_streak, created_at`,
      [user.id]
    );
    const profile = mapProfileRow(profileRes.rows[0]);

    await client.query(
      `INSERT INTO sessions (user_id, token_hash, remember_me, expires_at)
       VALUES ($1, $2, TRUE, $3)`,
      [user.id, tokenHash, expiresAt.toISOString()]
    );

    return { user, profile, token: rawToken, expiresAt };
  });
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const { rows } = await pool.query(
    `SELECT u.id, u.full_name, u.username, u.email, u.date_of_birth, u.password_hash,
            u.avatar, u.account_status, u.created_at,
            p.user_id, p.shinobi_rank, p.xp, p.learning_streak, p.created_at AS profile_created_at
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE LOWER(u.email) = LOWER($1)`,
    [normalizedEmail]
  );

  const row = rows[0];
  if (!row) {
    throw new AuthServiceError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (row.account_status !== 'active') {
    throw new AuthServiceError('This account is currently not active.', 403, 'ACCOUNT_INACTIVE');
  }

  const valid = await verifyPassword(String(row.password_hash), input.password);
  if (!valid) {
    throw new AuthServiceError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const ttlMs = input.rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  await pool.query(
    `INSERT INTO sessions (user_id, token_hash, remember_me, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [row.id, tokenHash, input.rememberMe, expiresAt.toISOString()]
  );

  const user = mapUserRow(row);
  const onboarding = await getOnboardingByUserId(user.id);
  const onboardingCompleted = Boolean(onboarding?.completed);

  const profile: ProfileRecord = row.user_id
    ? {
        userId: String(row.user_id),
        shinobiRank: String(row.shinobi_rank),
        xp: Number(row.xp),
        learningStreak: Number(row.learning_streak),
        onboardingCompleted,
        createdAt: new Date(String(row.profile_created_at)).toISOString(),
      }
    : {
        userId: user.id,
        shinobiRank: 'Academy Student',
        xp: 0,
        learningStreak: 0,
        onboardingCompleted,
        createdAt: user.createdAt,
      };

  return { user, profile, token: rawToken, expiresAt };
}

export async function logoutSession(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
}

export async function getSessionContext(
  rawToken: string
): Promise<{ user: UserRecord; profile: ProfileRecord } | null> {
  const tokenHash = hashToken(rawToken);
  const { rows } = await pool.query(
    `SELECT u.id, u.full_name, u.username, u.email, u.date_of_birth, u.avatar,
            u.account_status, u.created_at,
            p.user_id, p.shinobi_rank, p.xp, p.learning_streak, p.created_at AS profile_created_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE s.token_hash = $1
       AND s.expires_at > NOW()
       AND u.account_status = 'active'`,
    [tokenHash]
  );

  const row = rows[0];
  if (!row) return null;

  const user = mapUserRow(row);
  const onboarding = await getOnboardingByUserId(user.id);
  const onboardingCompleted = Boolean(onboarding?.completed);

  const profile: ProfileRecord = row.user_id
    ? {
        userId: String(row.user_id),
        shinobiRank: String(row.shinobi_rank),
        xp: Number(row.xp),
        learningStreak: Number(row.learning_streak),
        onboardingCompleted,
        createdAt: new Date(String(row.profile_created_at)).toISOString(),
      }
    : {
        userId: user.id,
        shinobiRank: 'Academy Student',
        xp: 0,
        learningStreak: 0,
        onboardingCompleted,
        createdAt: user.createdAt,
      };

  return { user, profile };
}

export async function requestPasswordReset(email: string): Promise<{
  emailConfigured: boolean;
  message: string;
}> {
  const normalizedEmail = email.trim().toLowerCase();
  const { rows } = await pool.query<{ id: string; email: string }>(
    'SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)',
    [normalizedEmail]
  );

  const user = rows[0];
  if (!user) {
    return {
      emailConfigured: true,
      message: 'If an account with that email exists, password recovery instructions apply.',
    };
  }

  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await pool.query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [user.id, tokenHash, expiresAt.toISOString()]
  );

  const delivery = await sendPasswordResetEmail(user.email, rawToken);

  if (!delivery.configured) {
    return {
      emailConfigured: false,
      message:
        'Password recovery token generated, but email delivery (SMTP) is not configured on the server yet. Configure SMTP_* in backend/.env to send reset emails.',
    };
  }

  return {
    emailConfigured: true,
    message: 'Password reset link has been sent to your registered email address.',
  };
}

export async function resetPasswordWithToken(
  rawToken: string,
  newPassword: string
): Promise<void> {
  const tokenHash = hashToken(rawToken.trim());
  const newPasswordHash = await hashPassword(newPassword);

  await withTransaction(async (client) => {
    const tokenRes = await client.query<{
      id: string;
      user_id: string;
      expires_at: string;
      used_at: string | null;
    }>(
      `SELECT id, user_id, expires_at, used_at
       FROM password_reset_tokens
       WHERE token_hash = $1
       FOR UPDATE`,
      [tokenHash]
    );

    const record = tokenRes.rows[0];
    if (!record) {
      throw new AuthServiceError('Invalid password reset token.', 400, 'INVALID_RESET_TOKEN');
    }
    if (record.used_at) {
      throw new AuthServiceError('This reset token has already been used.', 400, 'TOKEN_USED');
    }
    if (new Date(record.expires_at).getTime() <= Date.now()) {
      throw new AuthServiceError('This password reset token has expired.', 400, 'TOKEN_EXPIRED');
    }

    await client.query(
      'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [newPasswordHash, record.user_id]
    );

    await client.query(
      'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1',
      [record.id]
    );

    // Revoke all existing sessions after password reset
    await client.query('DELETE FROM sessions WHERE user_id = $1', [record.user_id]);
  });
}

export async function updateUserProfile(
  userId: string,
  updates: { fullName?: string; avatar?: string }
): Promise<{ user: UserRecord; profile: ProfileRecord }> {
  if (updates.fullName !== undefined || updates.avatar !== undefined) {
    await pool.query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           avatar = COALESCE($2, avatar),
           updated_at = NOW()
       WHERE id = $3`,
      [updates.fullName?.trim() ?? null, updates.avatar ?? null, userId]
    );
  }

  const { rows } = await pool.query(
    `SELECT u.id, u.full_name, u.username, u.email, u.date_of_birth, u.avatar,
            u.account_status, u.created_at,
            p.user_id, p.shinobi_rank, p.xp, p.learning_streak, p.created_at AS profile_created_at
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );

  const row = rows[0];
  if (!row) {
    throw new AuthServiceError('Profile not found.', 404, 'PROFILE_NOT_FOUND');
  }

  const onboarding = await getOnboardingByUserId(userId);
  return {
    user: mapUserRow(row),
    profile: {
      userId: String(row.user_id),
      shinobiRank: String(row.shinobi_rank),
      xp: Number(row.xp),
      learningStreak: Number(row.learning_streak),
      onboardingCompleted: Boolean(onboarding?.completed),
      createdAt: new Date(String(row.profile_created_at)).toISOString(),
    },
  };
}
