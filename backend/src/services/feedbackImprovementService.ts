import crypto from 'crypto';
import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { getFirebaseAdminStatus } from './firebaseAdminService';

export type FeedbackCategory =
  | 'bug'
  | 'incorrect_ai_answer'
  | 'feature_request'
  | 'explanation_rating'
  | 'confusing_ui'
  | 'learning_improvement';

export type FeedbackSeverity = 'low' | 'medium' | 'high' | 'critical';
export type FeedbackStatus = 'new' | 'triaged' | 'in_progress' | 'resolved' | 'wont_fix';

export interface StudentFeedbackItem {
  id: string;
  anonReporterHash: string; // privacy-preserving one-way hash (no raw UID/email stored)
  category: FeedbackCategory;
  moduleKey: string;
  title: string;
  description: string; // PII-redacted
  rating?: number; // 1..5 for explanation_rating
  severity: FeedbackSeverity;
  status: FeedbackStatus;
  autonomousTriageNote: string;
  requiresOwnerApproval: boolean; // always true for prod deploys, security & destructive DB ops
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseHistoryEntry {
  version: string;
  date: string;
  summary: string;
  approvedByOwner: boolean;
}

const RELEASE_HISTORY: ReleaseHistoryEntry[] = [
  { version: '2.5.0-akatsuki', date: '2027-01-02', summary: 'Akatsuki Innovation Hub (Phase 5) & Safety/Notifications (Phase 7)', approvedByOwner: false },
  { version: '2.6.0-learning', date: '2027-01-02', summary: 'Advanced Sharingan Visual Studio, Kamui Offline Engine, AI Quality, Accessibility, Adaptive Learning & Smart Revision', approvedByOwner: false },
];

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /(\+?\d[\d\s-]{7,}\d)/g;

function redactPii(text: string): string {
  return text
    .replace(EMAIL_RE, '[redacted-email]')
    .replace(PHONE_RE, '[redacted-phone]');
}

function hashReporter(ownerKey: string): string {
  return crypto.createHash('sha256').update(`obito-fb:${ownerKey}`).digest('hex').slice(0, 16);
}

export function classifyFeedbackSeverity(category: FeedbackCategory, text: string): {
  severity: FeedbackSeverity;
  requiresOwnerApproval: boolean;
  triageNote: string;
} {
  const lower = text.toLowerCase();
  const isSecurityOrData = /\b(security|auth|login|password|token|database|delete|data loss|leak|credential)\b/.test(lower);
  const isCrash = /\b(crash|freeze|blank screen|black screen|stuck|fatal|cannot open)\b/.test(lower);

  if (isSecurityOrData) {
    return {
      severity: 'critical',
      requiresOwnerApproval: true,
      triageNote: 'Queued for SECURITY GUARD & HOKAGE analysis. Owner approval strictly required before any security, deployment, or database change.',
    };
  }
  if (category === 'bug' && isCrash) {
    return {
      severity: 'high',
      requiresOwnerApproval: true,
      triageNote: 'Queued for BUG HUNTER investigation & CODE FIXER branch proposal. Owner approval required before production release.',
    };
  }
  if (category === 'incorrect_ai_answer') {
    return {
      severity: 'high',
      requiresOwnerApproval: true,
      triageNote: 'Flagged for SHINOBI AI Quality Engine regression dataset review.',
    };
  }
  if (category === 'bug' || category === 'confusing_ui') {
    return {
      severity: 'medium',
      requiresOwnerApproval: false,
      triageNote: 'Queued for UI INSPECTOR / BUG HUNTER triage.',
    };
  }
  return {
    severity: 'low',
    requiresOwnerApproval: false,
    triageNote: 'Logged for product roadmap & continuous improvement review.',
  };
}

// ---------------------------------------------------------------------------
// Store (Firestore live + Test-only memory)
// ---------------------------------------------------------------------------

const memFeedback = new Map<string, StudentFeedbackItem>();

function isLiveFirestore(): boolean {
  const status = getFirebaseAdminStatus();
  return status.configured && getApps().length > 0;
}

export function resetFeedbackMemoryForTests(): void {
  memFeedback.clear();
}

export async function submitStudentFeedback(
  ownerKey: string,
  input: {
    category?: FeedbackCategory;
    moduleKey?: string;
    title?: string;
    description?: string;
    rating?: number;
  }
): Promise<StudentFeedbackItem> {
  const allowed: FeedbackCategory[] = [
    'bug',
    'incorrect_ai_answer',
    'feature_request',
    'explanation_rating',
    'confusing_ui',
    'learning_improvement',
  ];
  const category: FeedbackCategory =
    input.category && allowed.includes(input.category) ? input.category : 'bug';

  const rawTitle = (input.title ?? '').trim().slice(0, 120);
  const rawDesc = (input.description ?? '').trim().slice(0, 1500);
  if (rawTitle.length < 3 || rawDesc.length < 5) {
    throw new Error('Title (min 3 chars) and description (min 5 chars) are required.');
  }

  const title = redactPii(rawTitle);
  const description = redactPii(rawDesc);
  const triage = classifyFeedbackSeverity(category, `${rawTitle} ${rawDesc}`);
  const now = new Date().toISOString();

  const item: StudentFeedbackItem = {
    id: crypto.randomUUID(),
    anonReporterHash: hashReporter(ownerKey),
    category,
    moduleKey: (input.moduleKey ?? 'general').trim().slice(0, 60),
    title,
    description,
    ...(typeof input.rating === 'number'
      ? { rating: Math.max(1, Math.min(5, Math.round(input.rating))) }
      : {}),
    severity: triage.severity,
    status: 'new',
    autonomousTriageNote: triage.triageNote,
    requiresOwnerApproval: triage.requiresOwnerApproval,
    createdAt: now,
    updatedAt: now,
  };

  if (isLiveFirestore()) {
    await getFirestore().collection('shinobi_student_feedback').doc(item.id).set(item);
  } else if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    memFeedback.set(item.id, JSON.parse(JSON.stringify(item)) as StudentFeedbackItem);
  } else {
    throw new Error('Firestore is unavailable. Feedback storage cannot continue.');
  }
  return item;
}

export async function listAllFeedback(limit = 100): Promise<StudentFeedbackItem[]> {
  if (isLiveFirestore()) {
    const snap = await getFirestore().collection('shinobi_student_feedback').orderBy('createdAt', 'desc').limit(limit).get();
    return snap.docs.map((d) => d.data() as StudentFeedbackItem);
  }
  return Array.from(memFeedback.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export async function listMyFeedback(ownerKey: string): Promise<StudentFeedbackItem[]> {
  const hash = hashReporter(ownerKey);
  const all = await listAllFeedback(200);
  return all.filter((item) => item.anonReporterHash === hash);
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus): Promise<StudentFeedbackItem> {
  const allowed: FeedbackStatus[] = ['new', 'triaged', 'in_progress', 'resolved', 'wont_fix'];
  if (!allowed.includes(status)) throw new Error('Invalid status.');
  const all = await listAllFeedback(200);
  const found = all.find((i) => i.id === id);
  if (!found) throw new Error('Feedback item not found.');
  found.status = status;
  found.updatedAt = new Date().toISOString();
  if (isLiveFirestore()) {
    await getFirestore().collection('shinobi_student_feedback').doc(id).set(found, { merge: true });
  } else {
    memFeedback.set(id, JSON.parse(JSON.stringify(found)) as StudentFeedbackItem);
  }
  return found;
}

export async function getOwnerContinuousImprovementDashboard() {
  const items = await listAllFeedback(200);
  const byCategory: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  let crashCount = 0;
  let aiAccuracyReports = 0;

  for (const i of items) {
    byCategory[i.category] = (byCategory[i.category] ?? 0) + 1;
    bySeverity[i.severity] = (bySeverity[i.severity] ?? 0) + 1;
    byStatus[i.status] = (byStatus[i.status] ?? 0) + 1;
    if (i.category === 'bug' && (i.severity === 'high' || i.severity === 'critical')) crashCount += 1;
    if (i.category === 'incorrect_ai_answer') aiAccuracyReports += 1;
  }

  return {
    totalFeedback: items.length,
    openIssues: items.filter((i) => i.status !== 'resolved' && i.status !== 'wont_fix').length,
    awaitingOwnerApproval: items.filter((i) => i.requiresOwnerApproval && i.status !== 'resolved').length,
    byCategory,
    bySeverity,
    byStatus,
    crashSummaryCount: crashCount,
    aiAccuracyReportsCount: aiAccuracyReports,
    featureRequests: items.filter((i) => i.category === 'feature_request').slice(0, 20),
    performanceTrends: {
      uptimeSeconds: Math.round(process.uptime()),
      note: 'Connect hosted monitoring worker (Phase 18) for longitudinal 24/7 latency percentiles.',
    },
    releaseHistory: RELEASE_HISTORY,
    governancePolicy: 'Owner approval is strictly required for production deployments, security changes, and destructive database operations.',
    items,
  };
}
