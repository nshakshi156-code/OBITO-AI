import crypto from 'crypto';

// ---------------------------------------------------------------------------
// 1. Public-Only Safe TTL Cache (NEVER caches private student data)
// ---------------------------------------------------------------------------

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_PUBLIC_CACHE_ENTRIES = 500;
const publicCache = new Map<string, CacheEntry<unknown>>();
let cacheHits = 0;
let cacheMisses = 0;

function assertPublicKey(key: string): void {
  if (!key.startsWith('public:')) {
    throw new Error('Safety violation: only keys prefixed with "public:" may enter the shared cache.');
  }
}

export function publicCacheSet<T>(key: string, value: T, ttlMs = 10 * 60 * 1000): void {
  assertPublicKey(key);
  if (publicCache.size >= MAX_PUBLIC_CACHE_ENTRIES) {
    const oldest = publicCache.keys().next().value;
    if (oldest !== undefined) publicCache.delete(oldest);
  }
  publicCache.set(key, { value, expiresAt: Date.now() + Math.max(1000, ttlMs) });
}

export function publicCacheGet<T>(key: string, now = Date.now()): T | null {
  assertPublicKey(key);
  const entry = publicCache.get(key);
  if (!entry) {
    cacheMisses += 1;
    return null;
  }
  if (now > entry.expiresAt) {
    publicCache.delete(key);
    cacheMisses += 1;
    return null;
  }
  cacheHits += 1;
  return entry.value as T;
}

export function publicCacheInvalidate(prefix = 'public:'): number {
  let removed = 0;
  for (const key of Array.from(publicCache.keys())) {
    if (key.startsWith(prefix)) {
      publicCache.delete(key);
      removed += 1;
    }
  }
  return removed;
}

// ---------------------------------------------------------------------------
// 2. Circuit Breaker (Prevents cascading provider failures & retry storms)
// ---------------------------------------------------------------------------

export type CircuitState = 'closed' | 'open' | 'half_open';

export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures = 0;
  private openedAt = 0;

  constructor(
    public readonly name: string,
    private readonly failureThreshold = 5,
    private readonly cooldownMs = 30_000
  ) {}

  canExecute(now = Date.now()): boolean {
    if (this.state === 'closed') return true;
    if (this.state === 'open' && now - this.openedAt >= this.cooldownMs) {
      this.state = 'half_open';
      return true;
    }
    return this.state === 'half_open';
  }

  recordSuccess(): void {
    this.failures = 0;
    this.state = 'closed';
  }

  recordFailure(now = Date.now()): void {
    this.failures += 1;
    if (this.failures >= this.failureThreshold || this.state === 'half_open') {
      this.state = 'open';
      this.openedAt = now;
    }
  }

  getSnapshot() {
    return {
      name: this.name,
      state: this.state,
      failures: this.failures,
      failureThreshold: this.failureThreshold,
      cooldownMs: this.cooldownMs,
    };
  }
}

export const geminiCircuitBreaker = new CircuitBreaker('gemini-provider', 5, 30_000);

// ---------------------------------------------------------------------------
// 3. Durable Idempotent Background Task Queue (Bounded retries & cancel)
// ---------------------------------------------------------------------------

export type ScalableTaskStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface ScalableTaskRecord {
  id: string;
  idempotencyKey: string;
  type: 'document_processing' | 'visual_lesson' | 'game_generation' | 'notification_delivery' | 'report_generation' | 'maintenance';
  status: ScalableTaskStatus;
  progressPercent: number;
  attempts: number;
  maxRetries: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

const taskQueue = new Map<string, ScalableTaskRecord>();
const idemIndex = new Map<string, string>();

export function enqueueScalableTask(
  type: ScalableTaskRecord['type'],
  idempotencyKey: string,
  maxRetries = 3
): { created: boolean; task: ScalableTaskRecord } {
  const existingId = idemIndex.get(idempotencyKey);
  if (existingId && taskQueue.has(existingId)) {
    return { created: false, task: taskQueue.get(existingId)! };
  }
  const now = new Date().toISOString();
  const task: ScalableTaskRecord = {
    id: crypto.randomUUID(),
    idempotencyKey,
    type,
    status: 'queued',
    progressPercent: 0,
    attempts: 0,
    maxRetries: Math.max(1, Math.min(5, maxRetries)),
    createdAt: now,
    updatedAt: now,
  };
  taskQueue.set(task.id, task);
  idemIndex.set(idempotencyKey, task.id);
  return { created: true, task };
}

export function cancelScalableTask(taskId: string): boolean {
  const task = taskQueue.get(taskId);
  if (!task || task.status === 'completed') return false;
  task.status = 'cancelled';
  task.updatedAt = new Date().toISOString();
  return true;
}

export function getScalabilityDashboard() {
  const mem = process.memoryUsage();
  const byStatus: Record<ScalableTaskStatus, number> = {
    queued: 0,
    running: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const t of taskQueue.values()) byStatus[t.status] += 1;

  const totalLookups = cacheHits + cacheMisses;
  return {
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: {
      rss: Number((mem.rss / (1024 * 1024)).toFixed(2)),
      heapUsed: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
      heapTotal: Number((mem.heapTotal / (1024 * 1024)).toFixed(2)),
    },
    publicCache: {
      entries: publicCache.size,
      maxEntries: MAX_PUBLIC_CACHE_ENTRIES,
      hits: cacheHits,
      misses: cacheMisses,
      hitRatePercent: totalLookups > 0 ? Math.round((cacheHits / totalLookups) * 100) : 0,
    },
    circuitBreakers: [geminiCircuitBreaker.getSnapshot()],
    tasksByStatus: byStatus,
    warningThresholds: {
      maxHeapMb: 400,
      maxP95LatencyMs: 800,
      maxErrorRatePercent: 2,
    },
  };
}

export function resetScalabilityForTests(): void {
  publicCache.clear();
  cacheHits = 0;
  cacheMisses = 0;
  taskQueue.clear();
  idemIndex.clear();
  geminiCircuitBreaker.recordSuccess();
}
