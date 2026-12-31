import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import {
  hokageOrchestrator,
  type HokageOrchestrator,
} from './hokageOrchestratorService';
import { OBITO_18_MODULES } from './testEngineerService';

export interface UiFinding {
  findingId: string;
  fingerprint: string;
  module: string;
  file: string;
  category: 'accessibility' | 'responsiveness' | 'interaction' | 'navigation' | 'visual';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  summary: string;
  evidence: string;
  recommendedFix: string;
  verificationStatus: 'OPEN' | 'MITIGATED' | 'VERIFIED' | 'NOT_TESTED';
  relatedTaskId: string | null;
  detectedAt: string;
}

export interface UiInspectionRecord {
  inspectionId: string;
  timestamp: string;
  mode: 'static-source-audit';
  filesScanned: number;
  findingsCreated: number;
  visualRenderStatus: 'NOT TESTED';
  note: string;
}

export function scanTsxForUiIssues(source: string, file: string, moduleName = 'unknown'): Array<Omit<UiFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt'>> {
  const findings: Array<Omit<UiFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt'>> = [];
  const lines = source.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // No-op press handler
    if (/onPress=\{\s*\(\s*\)\s*=>\s*\{\s*\}\s*\}/.test(line)) {
      findings.push({
        module: moduleName,
        file,
        category: 'interaction',
        severity: 'MEDIUM',
        summary: 'Interactive control has an empty no-op onPress handler.',
        evidence: `Line ${i + 1}: ${line.trim().slice(0, 120)}`,
        recommendedFix: 'Connect the handler to real navigation/action logic or disable the button visibly.',
        verificationStatus: 'OPEN',
      });
    }

    // Large fixed numeric width that can overflow small phones
    const widthMatch = line.match(/\bwidth\s*:\s*(\d+)/);
    if (widthMatch && Number(widthMatch[1]) > 420) {
      findings.push({
        module: moduleName,
        file,
        category: 'responsiveness',
        severity: 'MEDIUM',
        summary: `Fixed width (${widthMatch[1]}px) may overflow narrow Android screens.`,
        evidence: `Line ${i + 1}: ${line.trim().slice(0, 120)}`,
        recommendedFix: 'Use percentage width, flex layout, or maxWidth with responsive padding.',
        verificationStatus: 'OPEN',
      });
    }
  }

  // Screen with TextInput but no KeyboardAvoidingView / KeyboardAwareScrollView
  if (/<TextInput\b/.test(source) && !/KeyboardAvoidingView/.test(source)) {
    findings.push({
      module: moduleName,
      file,
      category: 'responsiveness',
      severity: 'LOW',
      summary: 'Contains TextInput without KeyboardAvoidingView.',
      evidence: 'Detected <TextInput> without KeyboardAvoidingView import/usage in file.',
      recommendedFix: 'Wrap form content in KeyboardAvoidingView or ScrollView for Android keyboard comfort.',
      verificationStatus: 'OPEN',
    });
  }

  return findings;
}

const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../.autonomous-data/ui-inspector-state.json');

interface PersistedUiState {
  findings: UiFinding[];
  history: UiInspectionRecord[];
}

export class UiInspectorService {
  private findings = new Map<string, UiFinding>();
  private history: UiInspectionRecord[] = [];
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
      const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as PersistedUiState;
      if (Array.isArray(parsed.findings)) {
        this.findings.clear();
        for (const f of parsed.findings) {
          if (f?.findingId) this.findings.set(f.findingId, f);
        }
      }
      if (Array.isArray(parsed.history)) {
        this.history = parsed.history.slice(-100);
      }
    } catch {
      // Fail safe
    }
  }

  private persistToDisk(): void {
    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const tmp = `${this.storePath}.tmp`;
      const state: PersistedUiState = {
        findings: [...this.findings.values()],
        history: this.history.slice(-100),
      };
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, this.storePath);
    } catch {
      // Ignore write failures
    }
  }

  recordFinding(raw: Omit<UiFinding, 'findingId' | 'fingerprint' | 'relatedTaskId' | 'detectedAt'>): UiFinding {
    const fp = crypto
      .createHash('sha256')
      .update(`${raw.file}|${raw.category}|${raw.summary}`)
      .digest('hex')
      .slice(0, 16);
    const existing = [...this.findings.values()].find((f) => f.fingerprint === fp);
    if (existing) return existing;

    const finding: UiFinding = {
      findingId: `ui-${crypto.randomUUID().slice(0, 10)}`,
      fingerprint: fp,
      ...raw,
      relatedTaskId: null,
      detectedAt: new Date().toISOString(),
    };

    if (finding.severity === 'CRITICAL' || finding.severity === 'HIGH') {
      try {
        const { task } = this.orchestrator.createTask({
          source: `ui-inspector:${finding.category}:${finding.file}`,
          description: `[UI ${finding.severity}] (${finding.module}) ${finding.summary}`,
          relatedFiles: [finding.file],
        });
        finding.relatedTaskId = task.id;
      } catch {
        // Queue full
      }
    }

    this.findings.set(finding.findingId, finding);
    this.persistToDisk();
    return finding;
  }

  inspectFiles(entries: Array<{ file: string; module: string; source: string }>): UiInspectionRecord {
    let created = 0;
    for (const entry of entries) {
      const detected = scanTsxForUiIssues(entry.source, entry.file, entry.module);
      for (const d of detected) {
        const before = this.findings.size;
        this.recordFinding(d);
        if (this.findings.size > before) created += 1;
      }
    }
    const record: UiInspectionRecord = {
      inspectionId: `ui-run-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      mode: 'static-source-audit',
      filesScanned: entries.length,
      findingsCreated: created,
      visualRenderStatus: 'NOT TESTED',
      note: 'Static TSX audit completed. Live device/browser screenshot verification requires Playwright or Android emulator.',
    };
    this.history.unshift(record);
    if (this.history.length > 100) this.history.length = 100;
    this.persistToDisk();
    return record;
  }

  listFindings(): UiFinding[] {
    return [...this.findings.values()].sort(
      (a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt)
    );
  }

  getHistory(): UiInspectionRecord[] {
    return [...this.history];
  }

  getStatus() {
    return {
      agent: 'ui-inspector',
      operational: true,
      trackedModules: OBITO_18_MODULES.length,
      modules: OBITO_18_MODULES,
      totalFindings: this.findings.size,
      totalInspections: this.history.length,
      liveDeviceRenderingAvailable: false,
    };
  }
}

export const uiInspectorService = new UiInspectorService();
