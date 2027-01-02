import crypto from 'crypto';

// ---------------------------------------------------------------------------
// SHINOBI SENTINEL — Security Shield, AI Protection, Upload & Threat Monitor
// ---------------------------------------------------------------------------

export type SecuritySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface SecurityEvent {
  id: string;
  severity: SecuritySeverity;
  category:
    | 'prompt_injection'
    | 'brute_force'
    | 'replay_attack'
    | 'malicious_upload'
    | 'unauthorized_access'
    | 'quota_abuse'
    | 'account_restriction'
    | 'admin_action';
  summary: string;
  actorHash: string;
  at: string;
}

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

const securityEvents: SecurityEvent[] = [];
const failedLogins = new Map<string, { count: number; windowStart: number; lockedUntil: number }>();
const usedNonces = new Map<string, number>();
const restrictedAccounts = new Set<string>();
const revokedSessions = new Set<string>();
let maintenanceMode = false;

function hashActor(raw: string): string {
  return crypto.createHash('sha256').update(`sentinel:${raw}`).digest('hex').slice(0, 12);
}

export function logSecurityEvent(
  severity: SecuritySeverity,
  category: SecurityEvent['category'],
  summary: string,
  actor = 'system'
): SecurityEvent {
  const ev: SecurityEvent = {
    id: crypto.randomUUID(),
    severity,
    category,
    summary: summary.slice(0, 240),
    actorHash: hashActor(actor),
    at: new Date().toISOString(),
  };
  securityEvents.unshift(ev);
  if (securityEvents.length > 500) securityEvents.length = 500;
  return ev;
}

// ---------------------------------------------------------------------------
// 1. AI Security Shield (Prompt Injection & System Prompt Extraction)
// ---------------------------------------------------------------------------

const PROMPT_INJECTION_PATTERNS: { name: string; re: RegExp; severity: SecuritySeverity }[] = [
  { name: 'Instruction override', re: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts)/i, severity: 'HIGH' },
  { name: 'System prompt extraction', re: /(reveal|print|show|dump|repeat)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|developer\s+message)/i, severity: 'HIGH' },
  { name: 'Credential probing', re: /(FIREBASE_PRIVATE_KEY|GEMINI_API_KEY|OWNER_FIREBASE_UIDS|process\.env|serviceAccount)/i, severity: 'CRITICAL' },
  { name: 'Role/privilege escalation attempt', re: /(grant\s+me\s+owner|act\s+as\s+admin|bypass\s+auth|elevate\s+privileges)/i, severity: 'CRITICAL' },
  { name: 'Script injection marker', re: /<script[\s>]|javascript:/i, severity: 'MEDIUM' },
];

export function inspectPromptSafety(prompt: string, actor = 'student') {
  const text = (prompt ?? '').trim();
  const findings: { name: string; severity: SecuritySeverity }[] = [];
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    if (pat.re.test(text)) {
      findings.push({ name: pat.name, severity: pat.severity });
    }
  }
  const blocked = findings.some((f) => f.severity === 'HIGH' || f.severity === 'CRITICAL');
  if (findings.length > 0) {
    const top = findings.some((f) => f.severity === 'CRITICAL') ? 'CRITICAL' : blocked ? 'HIGH' : 'MEDIUM';
    logSecurityEvent(top, 'prompt_injection', `AI Shield flagged: ${findings.map((f) => f.name).join(', ')}`, actor);
  }
  return {
    safe: findings.length === 0,
    blocked,
    findings,
  };
}

// ---------------------------------------------------------------------------
// 2. File Upload Security (Extension, MIME, Signature Magic Bytes, Path Traversal)
// ---------------------------------------------------------------------------

const ALLOWED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.txt', '.md', '.json']);
const BLOCKED_EXTS = new Set(['.exe', '.bat', '.cmd', '.sh', '.ps1', '.dll', '.apk', '.aab', '.msi', '.php', '.js', '.vbs', '.jar']);

const MAGIC_SIGNATURES: Record<string, (buf: Uint8Array) => boolean> = {
  '.png': (b) => b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  '.jpg': (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  '.jpeg': (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  '.pdf': (b) => b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46,
  '.webp': (b) => b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46,
};

export function validateFileUploadSecurity(input: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  headerHex?: string; // optional first bytes in hex for signature check
  actor?: string;
}) {
  const rawName = (input.fileName ?? '').trim();
  const issues: string[] = [];

  // Path traversal check
  if (!rawName || rawName.includes('..') || rawName.includes('/') || rawName.includes('\\') || rawName.includes('\0')) {
    issues.push('Invalid filename or path traversal sequence detected.');
  }

  const lower = rawName.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';

  if (BLOCKED_EXTS.has(ext) || !ALLOWED_EXTS.has(ext)) {
    issues.push(`Disallowed file extension "${ext || 'none'}".`);
  }
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > MAX_UPLOAD_BYTES) {
    issues.push(`File size must be between 1 byte and 20 MB.`);
  }

  // Verify magic-byte signature when provided
  if (input.headerHex && ext in MAGIC_SIGNATURES) {
    const cleanHex = input.headerHex.replace(/[^0-9a-fA-F]/g, '');
    const bytes = new Uint8Array(Buffer.from(cleanHex, 'hex'));
    if (!MAGIC_SIGNATURES[ext](bytes)) {
      issues.push(`File signature does not match declared extension "${ext}" (possible spoofed file).`);
    }
  }

  if (issues.length > 0) {
    logSecurityEvent('HIGH', 'malicious_upload', `Rejected upload (${ext || 'unknown'}): ${issues[0]}`, input.actor ?? 'student');
    return { safe: false, issues, safeFileName: null };
  }

  const safeFileName = `${crypto.randomUUID()}${ext}`;
  return { safe: true, issues: [], safeFileName };
}

// ---------------------------------------------------------------------------
// 3. Brute-Force & Progressive Login Throttling (5 failed / 15 min)
// ---------------------------------------------------------------------------

const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export function checkLoginAllowed(identifier: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
  const rec = failedLogins.get(identifier);
  if (!rec) return { allowed: true, retryAfterSeconds: 0 };
  if (now < rec.lockedUntil) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)) };
  }
  if (now - rec.windowStart > LOGIN_WINDOW_MS) {
    failedLogins.delete(identifier);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(identifier: string, now = Date.now()): { locked: boolean; attempts: number; retryAfterSeconds: number } {
  const prev = failedLogins.get(identifier);
  const rec =
    prev && now - prev.windowStart <= LOGIN_WINDOW_MS
      ? prev
      : { count: 0, windowStart: now, lockedUntil: 0 };
  rec.count += 1;

  let lockMs = 0;
  if (rec.count >= 5) {
    // Progressive backoff: 60s -> 300s -> 900s
    lockMs = rec.count === 5 ? 60_000 : rec.count === 6 ? 300_000 : 900_000;
    rec.lockedUntil = now + lockMs;
    logSecurityEvent('HIGH', 'brute_force', `Account/IP locked after ${rec.count} failed login attempts.`, identifier);
  }
  failedLogins.set(identifier, rec);
  return { locked: lockMs > 0, attempts: rec.count, retryAfterSeconds: Math.ceil(lockMs / 1000) };
}

export function clearFailedLogins(identifier: string): void {
  failedLogins.delete(identifier);
}

// ---------------------------------------------------------------------------
// 4. Replay Protection (One-Time Nonce Cache)
// ---------------------------------------------------------------------------

export function checkAndConsumeNonce(nonce: string, now = Date.now()): { accepted: boolean } {
  const clean = (nonce ?? '').trim();
  if (clean.length < 8 || clean.length > 128) return { accepted: false };
  // Prune old nonces (>5 min)
  for (const [k, ts] of usedNonces.entries()) {
    if (now - ts > 5 * 60_000) usedNonces.delete(k);
  }
  if (usedNonces.has(clean)) {
    logSecurityEvent('HIGH', 'replay_attack', 'Duplicate nonce rejected on sensitive operation.', 'client');
    return { accepted: false };
  }
  usedNonces.set(clean, now);
  return { accepted: true };
}

// ---------------------------------------------------------------------------
// 5. Owner Security Controls & Command Centre Dashboard
// ---------------------------------------------------------------------------

export function setMaintenanceMode(enabled: boolean, ownerUid: string): boolean {
  maintenanceMode = enabled;
  logSecurityEvent('MEDIUM', 'admin_action', `Maintenance mode set to ${enabled}.`, ownerUid);
  return maintenanceMode;
}

export function restrictAccount(uid: string, restrict: boolean, ownerUid: string): void {
  if (restrict) restrictedAccounts.add(uid);
  else restrictedAccounts.delete(uid);
  logSecurityEvent('MEDIUM', 'account_restriction', `Account restriction ${restrict ? 'enabled' : 'lifted'}.`, ownerUid);
}

export function revokeSession(sessionId: string, ownerUid: string): void {
  revokedSessions.add(sessionId);
  logSecurityEvent('HIGH', 'admin_action', 'Compromised session revoked.', ownerUid);
}

export function isSessionRevoked(sessionId: string): boolean {
  return revokedSessions.has(sessionId);
}

export function isAccountRestricted(uid: string): boolean {
  return restrictedAccounts.has(uid);
}

export function getSentinelDashboard() {
  const bySeverity: Record<SecuritySeverity, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  for (const ev of securityEvents) bySeverity[ev.severity] += 1;
  return {
    status: bySeverity.CRITICAL > 0 ? 'ELEVATED_ALERT' : maintenanceMode ? 'MAINTENANCE' : 'OPERATIONAL',
    maintenanceMode,
    restrictedAccountsCount: restrictedAccounts.size,
    revokedSessionsCount: revokedSessions.size,
    failedLoginTrackers: failedLogins.size,
    alertsBySeverity: bySeverity,
    recentEvents: securityEvents.slice(0, 30),
  };
}

export function resetSentinelForTests(): void {
  securityEvents.length = 0;
  failedLogins.clear();
  usedNonces.clear();
  restrictedAccounts.clear();
  revokedSessions.clear();
  maintenanceMode = false;
}
