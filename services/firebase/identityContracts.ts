/**
 * SHINOBI IDENTITY SYSTEM — PHASE A1 ARCHITECTURE CONTRACTS
 * Audit & foundation types only. Does not replace or remove existing auth.
 */

export type AuthProviderType = 'password' | 'google.com';

export interface ShinobiStudentProfile {
  uid: string;
  username: string; // normalized lowercase unique handle
  fullName: string;
  email: string;
  classGrade: string;
  schoolName?: string; // optional — never compulsory
  educationBoard?: string; // optional
  dateOfBirth?: string; // optional — only if required for age-appropriate settings
  country?: string; // optional
  preferredLanguage: string;
  favouriteSubjects: string[];
  learningGoals: string[];
  profileCreatedAt: string;
  profileUpdatedAt: string;
}

export interface UsernameReservationRecord {
  uid: string;
  createdAt: string;
}

export const USERNAME_MIN_LENGTH = 1;
export const USERNAME_MAX_LENGTH = 64;
export const DISPLAY_NAME_MAX_LENGTH = 80;

export const RESERVED_USERNAMES = new Set<string>([
  'admin',
  'administrator',
  'obito',
  'obitoai',
  'shinobi',
  'hokage',
  'sharingan',
  'rinnegan',
  'kamui',
  'akatsuki',
  'support',
  'system',
  'root',
  'moderator',
  'mod',
  'staff',
  'official',
  'academy',
  'null',
  'undefined',
]);

export function normalizeUsername(raw: string): string {
  return raw.trim().normalize('NFKC').toLowerCase();
}

export function validateUsernameFormat(raw: string): { valid: boolean; normalized: string; reason?: string } {
  const trimmed = raw.trim().normalize('NFKC');
  const normalized = normalizeUsername(trimmed);
  const length = Array.from(normalized).length;
  if (length < USERNAME_MIN_LENGTH || length > USERNAME_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      reason: `Username must be ${USERNAME_MIN_LENGTH} to ${USERNAME_MAX_LENGTH} characters.`,
    };
  }
  if (/[\u0000-\u001f\u007f-\u009f]/u.test(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'Username cannot contain control characters.',
    };
  }
  if (normalized === '.' || normalized === '..' || normalized.includes('/') || normalized.includes('\\')) {
    return {
      valid: false,
      normalized,
      reason: 'Username contains characters that cannot be used in an account identifier.',
    };
  }
  const impersonationKey = normalized.replace(/[^\p{Letter}\p{Number}]/gu, '');
  if (RESERVED_USERNAMES.has(normalized) || RESERVED_USERNAMES.has(impersonationKey)) {
    return { valid: false, normalized, reason: 'This username is reserved by the Academy.' };
  }
  return { valid: true, normalized };
}

export function validateDisplayName(raw: string): { valid: boolean; value: string; reason?: string } {
  const value = raw.trim().normalize('NFKC');
  if (!value) return { valid: false, value, reason: 'Display name cannot be empty.' };
  if (Array.from(value).length > DISPLAY_NAME_MAX_LENGTH) {
    return { valid: false, value, reason: `Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer.` };
  }
  if (/[\u0000-\u001f\u007f-\u009f]/u.test(value)) {
    return { valid: false, value, reason: 'Display name cannot contain control characters.' };
  }
  return { valid: true, value };
}
