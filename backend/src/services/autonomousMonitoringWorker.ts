import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { autonomousBackupService } from './autonomousBackupService';
import { backendMonitorService } from './backendMonitorService';
import { bugHunterService } from './bugHunterService';
import { firebaseSpecialistService } from './firebaseSpecialistService';
import { geminiIntelligenceService } from './geminiIntelligenceService';
import { performanceMasterService } from './performanceMasterService';
import { securityGuardService } from './securityGuardService';

export interface WorkerCycleRecord {
  cycleId: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  status: 'ok' | 'partial' | 'error';
  backendState: string;
  firebaseState: string;
  geminiStatus: string;
  bugHunterStatus: string;
  backupCount: number;
  error?: string;
}

export interface MonitoringWorkerState {
  workerId: string;
  running: boolean;
  paused: boolean;
  inFlight: boolean;
  intervalMs: number;
  hosted24x7Verified: false; // Never claimed without verified cloud hosting
  lastHeartbeatAt: string | null;
  lastCycleAt: string | null;
  totalCycles: number;
  failedCycles: number;
  consecutiveFailures: number;
  smtpConfigured: boolean;
  history: WorkerCycleRecord[];
}

const DEFAULT_STATE_PATH = path.resolve(__dirname, '../../.autonomous-data/monitoring-worker-state.json');
const MAX_HISTORY = 50;

export class AutonomousMonitoringWorker {
  readonly workerId: string;
  private readonly storePath: string;
  private readonly intervalMs: number;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private paused = false;
  private inFlight = false;
  private lastHeartbeatAt: string | null = null;
  private lastCycleAt: string | null = null;
  private totalCycles = 0;
  private failedCycles = 0;
  private consecutiveFailures = 0;
  private history: WorkerCycleRecord[] = [];
  private readonly cycleFn?: () => Promise<Partial<WorkerCycleRecord>>;

  constructor(options?: {
    storePath?: string;
    intervalMs?: number;
    cycleFn?: () => Promise<Partial<WorkerCycleRecord>>;
  }) {
    this.workerId = `worker-${os.hostname()}-${process.pid}-${crypto.randomUUID().slice(0, 6)}`;
    this.storePath = options?.storePath ?? DEFAULT_STATE_PATH;
    this.intervalMs = options?.intervalMs ?? 60_000;
    this.cycleFn = options?.cycleFn;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as Partial<MonitoringWorkerState>;
      this.lastHeartbeatAt = parsed.lastHeartbeatAt ?? null;
      this.lastCycleAt = parsed.lastCycleAt ?? null;
      this.totalCycles = Number(parsed.totalCycles ?? 0);
      this.failedCycles = Number(parsed.failedCycles ?? 0);
      this.consecutiveFailures = Number(parsed.consecutiveFailures ?? 0);
      if (Array.isArray(parsed.history)) {
        this.history = parsed.history.slice(0, MAX_HISTORY);
      }
    } catch {
      // Fail safe
    }
  }

  private persistToDisk(): void {
    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.getStatus(), null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Ignore write failures
    }
  }

  start(): MonitoringWorkerState {
    if (this.running) return this.getStatus();
    this.running = true;
    this.paused = false;
    this.lastHeartbeatAt = new Date().toISOString();
    this.timer = setInterval(() => {
      if (!this.paused) {
        void this.runCycle();
      }
    }, this.intervalMs);
    if (this.timer.unref) this.timer.unref();
    this.persistToDisk();
    return this.getStatus();
  }

  pause(): MonitoringWorkerState {
    this.paused = true;
    this.lastHeartbeatAt = new Date().toISOString();
    this.persistToDisk();
    return this.getStatus();
  }

  resume(): MonitoringWorkerState {
    this.paused = false;
    this.lastHeartbeatAt = new Date().toISOString();
    this.persistToDisk();
    return this.getStatus();
  }

  stop(): MonitoringWorkerState {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
    this.paused = false;
    this.lastHeartbeatAt = new Date().toISOString();
    this.persistToDisk();
    return this.getStatus();
  }

  async runCycle(): Promise<{ skipped: boolean; reason?: string; record?: WorkerCycleRecord }> {
    if (this.inFlight) {
      return { skipped: true, reason: 'PREVIOUS_CYCLE_IN_FLIGHT' };
    }

    this.inFlight = true;
    const cycleId = `cyc-${crypto.randomUUID().slice(0, 8)}`;
    const startMs = Date.now();
    const startedAt = new Date(startMs).toISOString();
    this.lastHeartbeatAt = startedAt;

    try {
      let record: WorkerCycleRecord;
      if (this.cycleFn) {
        const custom = await this.cycleFn();
        record = {
          cycleId,
          startedAt,
          completedAt: new Date().toISOString(),
          durationMs: Date.now() - startMs,
          status: custom.status ?? 'ok',
          backendState: custom.backendState ?? 'HEALTHY',
          firebaseState: custom.firebaseState ?? 'NOT CONFIGURED',
          geminiStatus: custom.geminiStatus ?? 'CONFIGURATION_ERROR',
          bugHunterStatus: custom.bugHunterStatus ?? 'ok',
          backupCount: custom.backupCount ?? 0,
          error: custom.error,
        };
      } else {
        // Deterministic monitoring runs even if Gemini is unavailable/unconfigured
        performanceMasterService.sampleProcessMemory();
        const backendHealth = backendMonitorService.getHealth();
        const firebaseHealth = firebaseSpecialistService.getHealth();
        const geminiStatus = geminiIntelligenceService.getStatus().healthStatus;
        securityGuardService.auditAuthAndApiConfig();
        const bh = await bugHunterService.runMonitoringCycle();
        const backups = autonomousBackupService.listBackups().length;

        record = {
          cycleId,
          startedAt,
          completedAt: new Date().toISOString(),
          durationMs: Date.now() - startMs,
          status: bh.status === 'ok' ? 'ok' : 'partial',
          backendState: backendHealth.services.backend,
          firebaseState: firebaseHealth.overallStatus,
          geminiStatus,
          bugHunterStatus: bh.status,
          backupCount: backups,
          error: bh.error,
        };
      }

      this.totalCycles += 1;
      if (record.status === 'error') {
        this.failedCycles += 1;
        this.consecutiveFailures += 1;
      } else {
        this.consecutiveFailures = 0;
      }
      this.lastCycleAt = record.completedAt;
      this.lastHeartbeatAt = record.completedAt;
      this.history.unshift(record);
      if (this.history.length > MAX_HISTORY) this.history.length = MAX_HISTORY;
      this.persistToDisk();
      return { skipped: false, record };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Monitoring cycle failed.';
      const record: WorkerCycleRecord = {
        cycleId,
        startedAt,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - startMs,
        status: 'error',
        backendState: 'UNKNOWN',
        firebaseState: 'UNKNOWN',
        geminiStatus: geminiIntelligenceService.getStatus().healthStatus,
        bugHunterStatus: 'error',
        backupCount: 0,
        error: errorMsg,
      };
      this.totalCycles += 1;
      this.failedCycles += 1;
      this.consecutiveFailures += 1;
      this.lastCycleAt = record.completedAt;
      this.lastHeartbeatAt = record.completedAt;
      this.history.unshift(record);
      if (this.history.length > MAX_HISTORY) this.history.length = MAX_HISTORY;
      this.persistToDisk();
      return { skipped: false, record };
    } finally {
      this.inFlight = false;
    }
  }

  getStatus(): MonitoringWorkerState {
    return {
      workerId: this.workerId,
      running: this.running,
      paused: this.paused,
      inFlight: this.inFlight,
      intervalMs: this.intervalMs,
      hosted24x7Verified: false,
      lastHeartbeatAt: this.lastHeartbeatAt,
      lastCycleAt: this.lastCycleAt,
      totalCycles: this.totalCycles,
      failedCycles: this.failedCycles,
      consecutiveFailures: this.consecutiveFailures,
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
      history: [...this.history],
    };
  }
}

export const autonomousMonitoringWorker = new AutonomousMonitoringWorker();
