import crypto from 'crypto';

// ---------------------------------------------------------------------------
// Types & Configurable Defaults (Phase 19 — Gemini API Limit Engine)
// ---------------------------------------------------------------------------

export type AiFeatureKey =
  | 'chat'
  | 'visual_lesson'
  | 'game_generation'
  | 'quiz_generation'
  | 'innovation_ai'
  | 'document_analysis'
  | 'companion_3d';

export interface QuotaConfig {
  perUserDaily: Record<AiFeatureKey, number>;
  combinedDailyPerUser: number;
  globalDailyLimit: number;
  monthlyBudgetUsd: number;
  generalApiPerMinute: number;
  failedLoginPer15Min: number;
  maxFileUploadBytes: number;
  maxConcurrentPerUser: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  estimatedCostPer1kRequestsUsd: number;
  disabledFeatures: AiFeatureKey[];
  emergencyKillSwitch: boolean;
}

export const DEFAULT_QUOTA_CONFIG: QuotaConfig = {
  perUserDaily: {
    chat: 50,
    visual_lesson: 10,
    game_generation: 10,
    quiz_generation: 20,
    innovation_ai: 10,
    document_analysis: 10,
    companion_3d: 50,
  },
  combinedDailyPerUser: 100,
  globalDailyLimit: 5000,
  monthlyBudgetUsd: 25,
  generalApiPerMinute: 60,
  failedLoginPer15Min: 5,
  maxFileUploadBytes: 20 * 1024 * 1024, // 20 MB
  maxConcurrentPerUser: 3,
  maxInputTokens: 4000,
  maxOutputTokens: 2048,
  estimatedCostPer1kRequestsUsd: 0.35, // conservative estimate for flash-tier usage
  disabledFeatures: [],
  emergencyKillSwitch: false,
};

export interface QuotaReservationResult {
  allowed: boolean;
  statusCode: 200 | 429 | 503;
  reason?: string;
  retryAfterSeconds?: number;
  reservationId?: string;
  remaining?: {
    featureRemaining: number;
    combinedRemaining: number;
    globalRemaining: number;
  };
}

interface UserDailyUsage {
  dayKey: string;
  byFeature: Record<AiFeatureKey, number>;
  combined: number;
  tokensUsed: number;
  lastUpdatedAt: string;
}

// ---------------------------------------------------------------------------
// State (Atomic synchronous reservation inside Node single-threaded event loop)
// ---------------------------------------------------------------------------

let activeConfig: QuotaConfig = structuredClone(DEFAULT_QUOTA_CONFIG);
const userUsage = new Map<string, UserDailyUsage>();
const userConcurrent = new Map<string, number>();
const globalDaily = new Map<string, number>();
const globalMonthlySpendUsd = new Map<string, number>();
const usageHistory: { id: string; userKeyHash: string; feature: AiFeatureKey; tokens: number; dayKey: string; at: string }[] = [];
const recentPromptHashes = new Map<string, number>();

function currentDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function currentMonthKey(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

function secondsUntilUtcMidnight(now = new Date()): number {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 1000));
}

function hashUser(uid: string): string {
  return crypto.createHash('sha256').update(`quota:${uid}`).digest('hex').slice(0, 12);
}

function getOrCreateUserUsage(uid: string, dayKey: string): UserDailyUsage {
  const k = `${uid}:${dayKey}`;
  let entry = userUsage.get(k);
  if (!entry) {
    entry = {
      dayKey,
      byFeature: {
        chat: 0,
        visual_lesson: 0,
        game_generation: 0,
        quiz_generation: 0,
        innovation_ai: 0,
        document_analysis: 0,
        companion_3d: 0,
      },
      combined: 0,
      tokensUsed: 0,
      lastUpdatedAt: new Date().toISOString(),
    };
    userUsage.set(k, entry);
  }
  return entry;
}

export function resetQuotaEngineForTests(): void {
  activeConfig = structuredClone(DEFAULT_QUOTA_CONFIG);
  userUsage.clear();
  userConcurrent.clear();
  globalDaily.clear();
  globalMonthlySpendUsd.clear();
  usageHistory.length = 0;
  recentPromptHashes.clear();
}

export function getQuotaConfig(): QuotaConfig {
  return structuredClone(activeConfig);
}

export function updateQuotaConfig(patch: Partial<QuotaConfig>): QuotaConfig {
  if (patch.perUserDaily) {
    for (const [k, v] of Object.entries(patch.perUserDaily)) {
      if (k in activeConfig.perUserDaily && typeof v === 'number' && v >= 0) {
        activeConfig.perUserDaily[k as AiFeatureKey] = Math.floor(v);
      }
    }
  }
  if (typeof patch.combinedDailyPerUser === 'number' && patch.combinedDailyPerUser >= 0) {
    activeConfig.combinedDailyPerUser = Math.floor(patch.combinedDailyPerUser);
  }
  if (typeof patch.globalDailyLimit === 'number' && patch.globalDailyLimit >= 0) {
    activeConfig.globalDailyLimit = Math.floor(patch.globalDailyLimit);
  }
  if (typeof patch.monthlyBudgetUsd === 'number' && patch.monthlyBudgetUsd >= 0) {
    activeConfig.monthlyBudgetUsd = Number(patch.monthlyBudgetUsd.toFixed(2));
  }
  if (typeof patch.maxConcurrentPerUser === 'number' && patch.maxConcurrentPerUser >= 1) {
    activeConfig.maxConcurrentPerUser = Math.floor(patch.maxConcurrentPerUser);
  }
  if (typeof patch.emergencyKillSwitch === 'boolean') {
    activeConfig.emergencyKillSwitch = patch.emergencyKillSwitch;
  }
  if (Array.isArray(patch.disabledFeatures)) {
    activeConfig.disabledFeatures = patch.disabledFeatures.filter((f) => f in activeConfig.perUserDaily);
  }
  return getQuotaConfig();
}

/**
 * Atomic quota reservation called BEFORE any actual Gemini provider call (including retries/background agents).
 */
export function reserveQuota(
  uid: string,
  feature: AiFeatureKey,
  opts?: { estimatedInputTokens?: number; requestedOutputTokens?: number; promptFingerprint?: string; now?: Date }
): QuotaReservationResult {
  const now = opts?.now ?? new Date();
  const day = currentDayKey(now);
  const month = currentMonthKey(now);

  // 1. Emergency Kill Switch
  if (activeConfig.emergencyKillSwitch) {
    return {
      allowed: false,
      statusCode: 503,
      reason: 'Emergency AI shutdown is currently active. Please try again later.',
      retryAfterSeconds: 300,
    };
  }

  // 2. Disabled individual feature
  if (activeConfig.disabledFeatures.includes(feature)) {
    return {
      allowed: false,
      statusCode: 503,
      reason: `The "${feature}" AI feature is temporarily disabled by the administrator.`,
      retryAfterSeconds: 300,
    };
  }

  // 3. Token limits
  const inTokens = opts?.estimatedInputTokens ?? 0;
  const outTokens = opts?.requestedOutputTokens ?? 0;
  if (inTokens > activeConfig.maxInputTokens || outTokens > activeConfig.maxOutputTokens) {
    return {
      allowed: false,
      statusCode: 429,
      reason: `Request exceeds token limits (max input ${activeConfig.maxInputTokens}, max output ${activeConfig.maxOutputTokens}).`,
      retryAfterSeconds: 10,
    };
  }

  // 4. Duplicate rapid request prevention (15s window)
  if (opts?.promptFingerprint) {
    const dupKey = `${uid}:${feature}:${opts.promptFingerprint}`;
    const last = recentPromptHashes.get(dupKey) ?? 0;
    if (now.getTime() - last < 15_000) {
      return {
        allowed: false,
        statusCode: 429,
        reason: 'Duplicate AI request detected. Please wait briefly before retrying.',
        retryAfterSeconds: 15,
      };
    }
    recentPromptHashes.set(dupKey, now.getTime());
  }

  // 5. Concurrent request limit per user
  const conc = userConcurrent.get(uid) ?? 0;
  if (conc >= activeConfig.maxConcurrentPerUser) {
    return {
      allowed: false,
      statusCode: 429,
      reason: `Too many concurrent AI requests (limit ${activeConfig.maxConcurrentPerUser}).`,
      retryAfterSeconds: 5,
    };
  }

  // 6. Monthly budget cap
  const spend = globalMonthlySpendUsd.get(month) ?? 0;
  const nextCost = activeConfig.estimatedCostPer1kRequestsUsd / 1000;
  if (spend + nextCost > activeConfig.monthlyBudgetUsd) {
    return {
      allowed: false,
      statusCode: 429,
      reason: 'Monthly global AI budget cap reached. Contact the academy owner.',
      retryAfterSeconds: 3600,
    };
  }

  // 7. Global daily provider-wide limit
  const gCount = globalDaily.get(day) ?? 0;
  if (gCount >= activeConfig.globalDailyLimit) {
    return {
      allowed: false,
      statusCode: 429,
      reason: 'Global daily AI quota reached.',
      retryAfterSeconds: secondsUntilUtcMidnight(now),
    };
  }

  // 8. Per-user combined daily limit (enforced EVEN if feature quota remains)
  const usage = getOrCreateUserUsage(uid, day);
  if (usage.combined >= activeConfig.combinedDailyPerUser) {
    return {
      allowed: false,
      statusCode: 429,
      reason: `Daily combined AI limit reached (${activeConfig.combinedDailyPerUser}/day).`,
      retryAfterSeconds: secondsUntilUtcMidnight(now),
    };
  }

  // 9. Per-user feature daily limit
  const featLimit = activeConfig.perUserDaily[feature];
  if (usage.byFeature[feature] >= featLimit) {
    return {
      allowed: false,
      statusCode: 429,
      reason: `Daily limit for "${feature}" reached (${featLimit}/day).`,
      retryAfterSeconds: secondsUntilUtcMidnight(now),
    };
  }

  // Commit atomic reservation
  usage.byFeature[feature] += 1;
  usage.combined += 1;
  usage.tokensUsed += inTokens + outTokens;
  usage.lastUpdatedAt = now.toISOString();
  globalDaily.set(day, gCount + 1);
  globalMonthlySpendUsd.set(month, Number((spend + nextCost).toFixed(6)));
  userConcurrent.set(uid, conc + 1);

  const reservationId = crypto.randomUUID();
  usageHistory.unshift({
    id: reservationId,
    userKeyHash: hashUser(uid),
    feature,
    tokens: inTokens + outTokens,
    dayKey: day,
    at: now.toISOString(),
  });
  if (usageHistory.length > 500) usageHistory.length = 500;

  return {
    allowed: true,
    statusCode: 200,
    reservationId,
    remaining: {
      featureRemaining: Math.max(0, featLimit - usage.byFeature[feature]),
      combinedRemaining: Math.max(0, activeConfig.combinedDailyPerUser - usage.combined),
      globalRemaining: Math.max(0, activeConfig.globalDailyLimit - (gCount + 1)),
    },
  };
}

export function releaseConcurrency(uid: string): void {
  const cur = userConcurrent.get(uid) ?? 0;
  if (cur <= 1) userConcurrent.delete(uid);
  else userConcurrent.set(uid, cur - 1);
}

export function getStudentQuotaStatus(uid: string, now = new Date()) {
  const day = currentDayKey(now);
  const usage = getOrCreateUserUsage(uid, day);
  const remainingByFeature: Record<AiFeatureKey, number> = {
    chat: Math.max(0, activeConfig.perUserDaily.chat - usage.byFeature.chat),
    visual_lesson: Math.max(0, activeConfig.perUserDaily.visual_lesson - usage.byFeature.visual_lesson),
    game_generation: Math.max(0, activeConfig.perUserDaily.game_generation - usage.byFeature.game_generation),
    quiz_generation: Math.max(0, activeConfig.perUserDaily.quiz_generation - usage.byFeature.quiz_generation),
    innovation_ai: Math.max(0, activeConfig.perUserDaily.innovation_ai - usage.byFeature.innovation_ai),
    document_analysis: Math.max(0, activeConfig.perUserDaily.document_analysis - usage.byFeature.document_analysis),
    companion_3d: Math.max(0, activeConfig.perUserDaily.companion_3d - usage.byFeature.companion_3d),
  };
  return {
    dayKey: day,
    emergencyKillSwitch: activeConfig.emergencyKillSwitch,
    disabledFeatures: activeConfig.disabledFeatures,
    combinedUsed: usage.combined,
    combinedLimit: activeConfig.combinedDailyPerUser,
    combinedRemaining: Math.max(0, activeConfig.combinedDailyPerUser - usage.combined),
    remainingByFeature,
    resetsInSeconds: secondsUntilUtcMidnight(now),
  };
}

export function getOwnerQuotaDashboard(now = new Date()) {
  const day = currentDayKey(now);
  const month = currentMonthKey(now);
  const usedToday = globalDaily.get(day) ?? 0;
  return {
    dayKey: day,
    monthKey: month,
    config: getQuotaConfig(),
    globalRequestsToday: usedToday,
    globalRemainingToday: Math.max(0, activeConfig.globalDailyLimit - usedToday),
    estimatedMonthlySpendUsd: Number((globalMonthlySpendUsd.get(month) ?? 0).toFixed(4)),
    recentUsageCount: usageHistory.length,
    recentUsageSample: usageHistory.slice(0, 20),
  };
}
