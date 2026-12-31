import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { bugHunterService } from './bugHunterService';
import {
  firebaseSpecialistService,
  type InfraHealthState,
} from './firebaseSpecialistService';
import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';
import { performanceMasterService } from './performanceMasterService';

export interface BackendAlert {
  alertId: string;
  fingerprint: string;
  service: 'backend' | 'api' | 'database' | 'firebase' | 'worker';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  summary: string;
  state: InfraHealthState;
  frequency: number;
  relatedTaskId: string | null;
  firstDetectedAt: string;
  lastDetectedAt: string;
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/backend-monitor-state.json');

export class BackendMonitorService {
  private alerts = new Map<string, BackendAlert>();
  private lastSuccessfulCheckAt: string | null = null;
  private readonly storePath: string;
  private readonly orchestrator: HokageOrchestrator;

  constructor(options?: {
    storePath?: string;
    orchestrator?: HokageOrchestrator;
  }) {
    this.storePath = options?.storePath ?? DEFAULT_STORE_PATH;
    this.orchestrator = options?.orchestrator ?? hokageOrchestrator;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as {
        alerts: BackendAlert[];
        lastSuccessfulCheckAt: string | null;
      };
      if (Array.isArray(parsed.alerts)) {
        this.alerts.clear();
        for (const a of parsed.alerts) {
          if (a?.alertId) this.alerts.set(a.alertId, a);
        }
      }
      this.lastSuccessfulCheckAt = parsed.lastSuccessfulCheckAt ?? null;
    } catch {
      // Fail safe
    }
  }

  private persistToDisk(): void {
    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      fs.writeFileSync(
        tmp,
        JSON.stringify(
          {
            alerts: [...this.alerts.values()],
            lastSuccessfulCheckAt: this.lastSuccessfulCheckAt,
          },
          null,
          2
        ),
        'utf8'
      );
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Ignore write failures
    }
  }

  recordAlert(params: {
    service: BackendAlert['service'];
    severity: BackendAlert['severity'];
    summary: string;
    state: InfraHealthState;
  }): BackendAlert {
    const fp = crypto
      .createHash('sha256')
      .update(`${params.service}|${params.summary.toLowerCase()}`)
      .digest('hex')
      .slice(0, 16);
    const now = new Date().toISOString();

    const existing = [...this.alerts.values()].find((a) => a.fingerprint === fp);
    if (existing) {
      existing.frequency += 1;
      existing.lastDetectedAt = now;
      this.persistToDisk();
      return existing;
    }

    const alert: BackendAlert = {
      alertId: `bm-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint: fp,
      ...params,
      frequency: 1,
      relatedTaskId: null,
      firstDetectedAt: now,
      lastDetectedAt: now,
    };

    if (alert.severity === 'CRITICAL' || alert.severity === 'HIGH') {
      try {
        const { task } = this.orchestrator.createTask({
          source: `backend-monitor:${alert.service}`,
          description: `[BACKEND ${alert.severity}] ${alert.summary}`,
          relatedFiles: [],
        });
        alert.relatedTaskId = task.id;
      } catch {
        // Queue full
      }
    }

    this.alerts.set(alert.alertId, alert);
    this.persistToDisk();
    return alert;
  }

  getHealth() {
    const now = new Date().toISOString();
    const fb = firebaseSpecialistService.getHealth();
    const perf = performanceMasterService.getMetricsSummary();
    const worker = bugHunterService.getSchedulerStatus();

    const backendState: InfraHealthState =
      perf.errorRatePercent >= 20 && perf.totalRecordedRequests >= 10 ? 'DEGRADED' : 'HEALTHY';
    const apiState: InfraHealthState =
      perf.totalRecordedRequests === 0
        ? 'UNKNOWN'
        : perf.errorRatePercent >= 20
        ? 'DEGRADED'
        : 'HEALTHY';
    const workerState: InfraHealthState =
      worker.continuousMonitoringActive
        ? worker.lastStatus === 'error' || worker.lastStatus === 'timeout'
          ? 'DEGRADED'
          : 'HEALTHY'
        : 'NOT CONFIGURED';
    const databaseState: InfraHealthState = 'NOT CONFIGURED';

    this.lastSuccessfulCheckAt = now;
    this.persistToDisk();

    return {
      checkedAt: now,
      lastSuccessfulCheckAt: this.lastSuccessfulCheckAt,
      uptimeSeconds: Math.round(process.uptime()),
      services: {
        backend: backendState,
        api: apiState,
        firebase: fb.overallStatus,
        database: databaseState,
        worker: workerState,
      },
      databaseNote: 'Local PostgreSQL obito_ai is not active in this environment; never reported as HEALTHY without verification.',
      workerNote: 'Reuses the existing BUG HUNTER scheduler; no duplicate scheduler created.',
      recentAlerts: this.listAlerts().slice(0, 10),
    };
  }

  getMetrics() {
    return performanceMasterService.getMetricsSummary();
  }

  listAlerts(): BackendAlert[] {
    return [...this.alerts.values()].sort(
      (a, b) => Date.parse(b.lastDetectedAt) - Date.parse(a.lastDetectedAt)
    );
  }

  getStatus() {
    return {
      agent: 'backend-monitor',
      operational: true,
      reusesBugHunterScheduler: true,
      totalAlerts: this.alerts.size,
      lastSuccessfulCheckAt: this.lastSuccessfulCheckAt,
    };
  }
}

export const backendMonitorService = new BackendMonitorService();
