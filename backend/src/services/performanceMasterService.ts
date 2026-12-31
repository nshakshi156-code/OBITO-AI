import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { geminiIntelligenceService } from './geminiIntelligenceService';
import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';

export interface RequestMetric {
  timestamp: string;
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
}

export interface ProcessSnapshot {
  timestamp: string;
  rssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  uptimeSeconds: number;
}

export interface PerformanceAnomaly {
  anomalyId: string;
  fingerprint: string;
  type: 'SLOW_ENDPOINT' | 'HIGH_MEMORY' | 'HIGH_ERROR_RATE';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  component: string;
  summary: string;
  observedValue: number;
  thresholdValue: number;
  frequency: number;
  relatedTaskId: string | null;
  firstDetectedAt: string;
  lastDetectedAt: string;
}

export interface PerformanceThresholds {
  slowRequestMs: number;
  repeatedSlowCount: number;
  highMemoryRssMb: number;
  highErrorRatePercent: number;
  minRequestsForErrorRate: number;
}

const DEFAULT_THRESHOLDS: PerformanceThresholds = {
  slowRequestMs: 1500,
  repeatedSlowCount: 3,
  highMemoryRssMb: 1024,
  highErrorRatePercent: 20,
  minRequestsForErrorRate: 10,
};

const MAX_METRICS = 500;
const MAX_SNAPSHOTS = 200;
const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/performance-master-state.json');

interface PersistedPerformanceState {
  metrics: RequestMetric[];
  snapshots: ProcessSnapshot[];
  anomalies: PerformanceAnomaly[];
}

export class PerformanceMasterService {
  private metrics: RequestMetric[] = [];
  private snapshots: ProcessSnapshot[] = [];
  private anomalies = new Map<string, PerformanceAnomaly>();
  private slowCounters = new Map<string, number>();
  private readonly storePath: string;
  private readonly thresholds: PerformanceThresholds;
  private readonly orchestrator: HokageOrchestrator;

  constructor(options?: {
    storePath?: string;
    thresholds?: Partial<PerformanceThresholds>;
    orchestrator?: HokageOrchestrator;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...(options?.thresholds ?? {}) };
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as PersistedPerformanceState;
      if (Array.isArray(parsed.metrics)) this.metrics = parsed.metrics.slice(-MAX_METRICS);
      if (Array.isArray(parsed.snapshots)) this.snapshots = parsed.snapshots.slice(-MAX_SNAPSHOTS);
      if (Array.isArray(parsed.anomalies)) {
        this.anomalies.clear();
        for (const a of parsed.anomalies) {
          if (a?.anomalyId) this.anomalies.set(a.anomalyId, a);
        }
      }
    } catch {
      // Fail safe
    }
  }

  private persistToDisk(): void {
    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      const state: PersistedPerformanceState = {
        metrics: this.metrics.slice(-MAX_METRICS),
        snapshots: this.snapshots.slice(-MAX_SNAPSHOTS),
        anomalies: [...this.anomalies.values()],
      };
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Never crash request handling on persistence failure
    }
  }

  private recordAnomaly(params: {
    type: PerformanceAnomaly['type'];
    severity: PerformanceAnomaly['severity'];
    component: string;
    summary: string;
    observedValue: number;
    thresholdValue: number;
  }): PerformanceAnomaly {
    const fp = crypto
      .createHash('sha256')
      .update(`${params.type}|${params.component}`)
      .digest('hex')
      .slice(0, 16);
    const now = new Date().toISOString();
    const existing = [...this.anomalies.values()].find((a) => a.fingerprint === fp);
    if (existing) {
      existing.frequency += 1;
      existing.observedValue = params.observedValue;
      existing.lastDetectedAt = now;
      this.persistToDisk();
      return existing;
    }

    const anomaly: PerformanceAnomaly = {
      anomalyId: `pm-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint: fp,
      ...params,
      frequency: 1,
      relatedTaskId: null,
      firstDetectedAt: now,
      lastDetectedAt: now,
    };

    try {
      const { task } = this.orchestrator.createTask({
        source: `perf-master:${params.type}:${params.component}`,
        description: `[PERF ${params.severity}] ${params.summary}`,
        relatedFiles: [],
      });
      anomaly.relatedTaskId = task.id;
    } catch {
      // Ignore if queue is full
    }

    this.anomalies.set(anomaly.anomalyId, anomaly);
    this.persistToDisk();
    return anomaly;
  }

  recordRequestMetric(input: Omit<RequestMetric, 'timestamp'>): PerformanceAnomaly | null {
    const route = input.route.split('?')[0].slice(0, 160);
    const metric: RequestMetric = {
      timestamp: new Date().toISOString(),
      method: input.method,
      route,
      statusCode: input.statusCode,
      durationMs: Math.round(input.durationMs),
    };
    this.metrics.push(metric);
    if (this.metrics.length > MAX_METRICS) this.metrics.shift();

    let triggered: PerformanceAnomaly | null = null;
    if (metric.durationMs >= this.thresholds.slowRequestMs) {
      const key = `${metric.method} ${route}`;
      const count = (this.slowCounters.get(key) ?? 0) + 1;
      this.slowCounters.set(key, count);
      if (count >= this.thresholds.repeatedSlowCount) {
        triggered = this.recordAnomaly({
          type: 'SLOW_ENDPOINT',
          severity: metric.durationMs >= this.thresholds.slowRequestMs * 2 ? 'HIGH' : 'MEDIUM',
          component: key,
          summary: `Repeated slow responses on ${key} (${count}x >= ${this.thresholds.slowRequestMs}ms, latest=${metric.durationMs}ms).`,
          observedValue: metric.durationMs,
          thresholdValue: this.thresholds.slowRequestMs,
        });
      }
    }

    if (this.metrics.length >= this.thresholds.minRequestsForErrorRate) {
      const recent = this.metrics.slice(-50);
      const errors = recent.filter((m) => m.statusCode >= 500).length;
      const pct = Math.round((errors / recent.length) * 100);
      if (pct >= this.thresholds.highErrorRatePercent) {
        triggered = this.recordAnomaly({
          type: 'HIGH_ERROR_RATE',
          severity: 'HIGH',
          component: 'backend-api',
          summary: `Backend 5xx error rate reached ${pct}% (${errors}/${recent.length} recent requests).`,
          observedValue: pct,
          thresholdValue: this.thresholds.highErrorRatePercent,
        });
      }
    }

    return triggered;
  }

  sampleProcessMemory(overrideRssMb?: number): { snapshot: ProcessSnapshot; anomaly: PerformanceAnomaly | null } {
    const mem = process.memoryUsage();
    const snapshot: ProcessSnapshot = {
      timestamp: new Date().toISOString(),
      rssMb: overrideRssMb ?? Math.round(mem.rss / (1024 * 1024)),
      heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
      heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
      uptimeSeconds: Math.round(process.uptime()),
    };
    this.snapshots.push(snapshot);
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();

    let anomaly: PerformanceAnomaly | null = null;
    if (snapshot.rssMb >= this.thresholds.highMemoryRssMb) {
      anomaly = this.recordAnomaly({
        type: 'HIGH_MEMORY',
        severity: 'HIGH',
        component: 'node-process',
        summary: `Process RSS memory reached ${snapshot.rssMb} MB (threshold=${this.thresholds.highMemoryRssMb} MB).`,
        observedValue: snapshot.rssMb,
        thresholdValue: this.thresholds.highMemoryRssMb,
      });
    } else {
      this.persistToDisk();
    }
    return { snapshot, anomaly };
  }

  getMetricsSummary() {
    const total = this.metrics.length;
    const avgLatencyMs =
      total > 0 ? Math.round(this.metrics.reduce((acc, m) => acc + m.durationMs, 0) / total) : 0;
    const maxLatencyMs =
      total > 0 ? Math.max(...this.metrics.map((m) => m.durationMs)) : 0;
    const errorCount5xx = this.metrics.filter((m) => m.statusCode >= 500).length;
    return {
      totalRecordedRequests: total,
      avgLatencyMs,
      maxLatencyMs,
      errorCount5xx,
      errorRatePercent: total > 0 ? Math.round((errorCount5xx / total) * 100) : 0,
      thresholds: this.thresholds,
      latestProcessSnapshot: this.snapshots[this.snapshots.length - 1] ?? null,
      geminiUsage: geminiIntelligenceService.getUsageSummary(),
      grokUsage: geminiIntelligenceService.getUsageSummary(),
    };
  }

  getHistory() {
    return {
      metrics: this.metrics.slice(-100),
      snapshots: this.snapshots.slice(-100),
    };
  }

  listAnomalies(): PerformanceAnomaly[] {
    return [...this.anomalies.values()].sort(
      (a, b) => Date.parse(b.lastDetectedAt) - Date.parse(a.lastDetectedAt)
    );
  }

  getStatus() {
    return {
      agent: 'perf-master',
      operational: true,
      totalMetrics: this.metrics.length,
      totalSnapshots: this.snapshots.length,
      totalAnomalies: this.anomalies.size,
      thresholds: this.thresholds,
    };
  }
}

export const performanceMasterService = new PerformanceMasterService();
