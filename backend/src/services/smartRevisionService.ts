import crypto from 'crypto';
import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { validateQuizQuestion } from './aiQualityEngine';
import { getFirebaseAdminStatus } from './firebaseAdminService';

export type ExamCategory = 'school' | 'board' | 'competitive' | 'entrance' | 'subject_specific';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

export interface SyllabusChapter {
  id: string;
  subject: string;
  title: string;
  completed: boolean;
  confidencePercent: number; // 0..100
  lastReviewedAt?: string;
}

export interface FlashcardItem {
  id: string;
  subject: string;
  chapter: string;
  front: string;
  back: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: string;
}

export interface MistakeNotebookEntry {
  id: string;
  subject: string;
  chapter: string;
  question: string;
  studentAnswer: string;
  correctAnswer: string;
  explanation: string;
  reviewed: boolean;
  createdAt: string;
}

export interface RevisionQuestion {
  id: string;
  fingerprint: string;
  subject: string;
  chapter: string;
  difficulty: QuestionDifficulty;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceLabel: string; // e.g. "Academy Practice" or verified licensed PYQ source
  isLicensedPyq: boolean;
}

export interface ExamPlan {
  id: string;
  title: string;
  category: ExamCategory;
  examDateIso: string;
  targetSubjects: string[];
  chapters: SyllabusChapter[];
}

export interface MockAttemptSummary {
  id: string;
  examTitle: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  completedAt: string;
}

export interface SmartRevisionProfile {
  ownerKey: string;
  examPlans: ExamPlan[];
  flashcards: FlashcardItem[];
  mistakes: MistakeNotebookEntry[];
  seenQuestionFingerprints: string[];
  mockHistory: MockAttemptSummary[];
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// SM-2 Inspired Spaced Repetition Scheduler (Pure & Deterministic)
// ---------------------------------------------------------------------------

export function computeNextSm2Review(
  card: Pick<FlashcardItem, 'repetitions' | 'intervalDays' | 'easeFactor'>,
  quality: number, // 1..5
  now = new Date()
) {
  const q = Math.max(1, Math.min(5, Math.round(quality)));
  let { repetitions, intervalDays, easeFactor } = card;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 6;
    else intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
  }
  easeFactor = Math.max(1.3, Number((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)));
  const nextReviewAt = new Date(now.getTime() + intervalDays * 86_400_000).toISOString();
  return { repetitions, intervalDays, easeFactor, nextReviewAt };
}

export function daysUntilExam(examDateIso: string, now = new Date()): number {
  const target = Date.parse(examDateIso);
  if (!Number.isFinite(target)) return 0;
  return Math.max(0, Math.ceil((target - now.getTime()) / 86_400_000));
}

export function fingerprintQuestion(question: string): string {
  return crypto
    .createHash('sha256')
    .update(question.trim().toLowerCase().replace(/\s+/g, ' '))
    .digest('hex')
    .slice(0, 20);
}

// ---------------------------------------------------------------------------
// Firestore Store (Isolated Memory Only in Tests, Fail-Closed in Production)
// ---------------------------------------------------------------------------

const memProfiles = new Map<string, SmartRevisionProfile>();

function isLiveFirestore(): boolean {
  const status = getFirebaseAdminStatus();
  return status.configured && getApps().length > 0;
}

function defaultProfile(ownerKey: string): SmartRevisionProfile {
  return {
    ownerKey,
    examPlans: [],
    flashcards: [],
    mistakes: [],
    seenQuestionFingerprints: [],
    mockHistory: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function getRevisionProfile(ownerKey: string): Promise<SmartRevisionProfile> {
  if (isLiveFirestore()) {
    const snap = await getFirestore().collection('shinobi_smart_revision_profiles').doc(ownerKey).get();
    if (snap.exists) return snap.data() as SmartRevisionProfile;
    const fresh = defaultProfile(ownerKey);
    await getFirestore().collection('shinobi_smart_revision_profiles').doc(ownerKey).set(fresh);
    return fresh;
  }
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    const existing = memProfiles.get(ownerKey);
    if (existing) return JSON.parse(JSON.stringify(existing)) as SmartRevisionProfile;
    const fresh = defaultProfile(ownerKey);
    memProfiles.set(ownerKey, JSON.parse(JSON.stringify(fresh)) as SmartRevisionProfile);
    return fresh;
  }
  throw new Error('Firestore is unavailable. Smart Revision storage cannot continue.');
}

async function saveRevisionProfile(profile: SmartRevisionProfile): Promise<void> {
  profile.updatedAt = new Date().toISOString();
  if (isLiveFirestore()) {
    await getFirestore().collection('shinobi_smart_revision_profiles').doc(profile.ownerKey).set(profile, { merge: true });
    return;
  }
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    memProfiles.set(profile.ownerKey, JSON.parse(JSON.stringify(profile)) as SmartRevisionProfile);
    return;
  }
  throw new Error('Firestore is unavailable. Smart Revision storage cannot continue.');
}

export function resetSmartRevisionMemoryForTests(): void {
  memProfiles.clear();
}

// ---------------------------------------------------------------------------
// Core Operations
// ---------------------------------------------------------------------------

export async function createExamPlan(
  ownerKey: string,
  input: {
    title: string;
    category: ExamCategory;
    examDateIso: string;
    targetSubjects?: string[];
    chapters?: { subject: string; title: string }[];
  }
) {
  const title = (input.title ?? '').trim().slice(0, 120);
  if (title.length < 3) throw new Error('Exam title must be at least 3 characters.');
  if (!Number.isFinite(Date.parse(input.examDateIso))) {
    throw new Error('Valid examDateIso is required.');
  }
  const profile = await getRevisionProfile(ownerKey);
  const plan: ExamPlan = {
    id: crypto.randomUUID(),
    title,
    category: input.category ?? 'school',
    examDateIso: input.examDateIso,
    targetSubjects: Array.isArray(input.targetSubjects) ? input.targetSubjects.slice(0, 10) : [],
    chapters: (input.chapters ?? []).slice(0, 50).map((c) => ({
      id: crypto.randomUUID(),
      subject: c.subject.trim().slice(0, 60),
      title: c.title.trim().slice(0, 120),
      completed: false,
      confidencePercent: 30,
    })),
  };
  profile.examPlans.unshift(plan);
  await saveRevisionProfile(profile);
  return { plan, daysRemaining: daysUntilExam(plan.examDateIso) };
}

export async function updateChapterStatus(
  ownerKey: string,
  planId: string,
  chapterId: string,
  patch: { completed?: boolean; confidencePercent?: number }
) {
  const profile = await getRevisionProfile(ownerKey);
  const plan = profile.examPlans.find((p) => p.id === planId);
  if (!plan) throw new Error('Exam plan not found.');
  const ch = plan.chapters.find((c) => c.id === chapterId);
  if (!ch) throw new Error('Chapter not found.');
  if (typeof patch.completed === 'boolean') ch.completed = patch.completed;
  if (typeof patch.confidencePercent === 'number') {
    ch.confidencePercent = Math.max(0, Math.min(100, Math.round(patch.confidencePercent)));
  }
  ch.lastReviewedAt = new Date().toISOString();
  await saveRevisionProfile(profile);
  const completedCount = plan.chapters.filter((c) => c.completed).length;
  const completionPercent = plan.chapters.length ? Math.round((completedCount / plan.chapters.length) * 100) : 0;
  return { chapter: ch, completionPercent };
}

export async function addFlashcard(
  ownerKey: string,
  input: { subject: string; chapter: string; front: string; back: string }
) {
  const front = (input.front ?? '').trim();
  const back = (input.back ?? '').trim();
  if (!front || !back) throw new Error('Flashcard front and back text are required.');
  const profile = await getRevisionProfile(ownerKey);
  const card: FlashcardItem = {
    id: crypto.randomUUID(),
    subject: input.subject.trim().slice(0, 60),
    chapter: input.chapter.trim().slice(0, 120),
    front: front.slice(0, 400),
    back: back.slice(0, 600),
    repetitions: 0,
    intervalDays: 1,
    easeFactor: 2.5,
    nextReviewAt: new Date().toISOString(),
  };
  profile.flashcards.unshift(card);
  await saveRevisionProfile(profile);
  return { card };
}

export async function reviewFlashcard(ownerKey: string, cardId: string, quality: number) {
  const profile = await getRevisionProfile(ownerKey);
  const card = profile.flashcards.find((c) => c.id === cardId);
  if (!card) throw new Error('Flashcard not found.');
  const next = computeNextSm2Review(card, quality);
  Object.assign(card, next);
  await saveRevisionProfile(profile);
  return { card };
}

export async function addMistakeEntry(
  ownerKey: string,
  input: {
    subject: string;
    chapter: string;
    question: string;
    studentAnswer: string;
    correctAnswer: string;
    explanation: string;
  }
) {
  const profile = await getRevisionProfile(ownerKey);
  const entry: MistakeNotebookEntry = {
    id: crypto.randomUUID(),
    subject: input.subject.trim().slice(0, 60),
    chapter: input.chapter.trim().slice(0, 120),
    question: input.question.trim().slice(0, 400),
    studentAnswer: input.studentAnswer.trim().slice(0, 200),
    correctAnswer: input.correctAnswer.trim().slice(0, 200),
    explanation: input.explanation.trim().slice(0, 500),
    reviewed: false,
    createdAt: new Date().toISOString(),
  };
  profile.mistakes.unshift(entry);
  profile.mistakes = profile.mistakes.slice(0, 100);
  await saveRevisionProfile(profile);
  return { entry };
}

export async function validateAndRegisterPracticeQuestions(
  ownerKey: string,
  questions: {
    subject: string;
    chapter: string;
    difficulty: QuestionDifficulty;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    licensedPyqSource?: string;
  }[]
) {
  const profile = await getRevisionProfile(ownerKey);
  const seen = new Set(profile.seenQuestionFingerprints);
  const accepted: RevisionQuestion[] = [];
  const rejected: { question: string; reasons: string[] }[] = [];

  for (const q of questions) {
    const check = validateQuizQuestion({
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    });
    if (!check.valid) {
      rejected.push({ question: q.question, reasons: check.issues });
      continue;
    }
    const fp = fingerprintQuestion(q.question);
    if (seen.has(fp)) {
      rejected.push({ question: q.question, reasons: ['Duplicate question skipped.'] });
      continue;
    }
    seen.add(fp);
    const isLicensed = Boolean(q.licensedPyqSource && q.licensedPyqSource.trim());
    accepted.push({
      id: crypto.randomUUID(),
      fingerprint: fp,
      subject: q.subject,
      chapter: q.chapter,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      sourceLabel: isLicensed
        ? `Licensed PYQ: ${q.licensedPyqSource!.trim()}`
        : 'Academy Practice (not an official exam paper question)',
      isLicensedPyq: isLicensed,
    });
  }

  profile.seenQuestionFingerprints = Array.from(seen).slice(-500);
  await saveRevisionProfile(profile);
  return { accepted, rejected };
}

export async function recordMockExamAttempt(
  ownerKey: string,
  input: { examTitle: string; totalQuestions: number; correctCount: number; durationSeconds: number }
) {
  const total = Math.max(1, Math.round(input.totalQuestions));
  const correct = Math.max(0, Math.min(total, Math.round(input.correctCount)));
  const summary: MockAttemptSummary = {
    id: crypto.randomUUID(),
    examTitle: input.examTitle.trim().slice(0, 120),
    totalQuestions: total,
    correctCount: correct,
    scorePercent: Math.round((correct / total) * 100),
    durationSeconds: Math.max(0, Math.round(input.durationSeconds)),
    completedAt: new Date().toISOString(),
  };
  const profile = await getRevisionProfile(ownerKey);
  profile.mockHistory.unshift(summary);
  profile.mockHistory = profile.mockHistory.slice(0, 50);
  await saveRevisionProfile(profile);
  return { summary };
}

export async function buildRevisionTimetable(ownerKey: string, now = new Date()) {
  const profile = await getRevisionProfile(ownerKey);
  const dueCards = profile.flashcards.filter((c) => Date.parse(c.nextReviewAt) <= now.getTime());
  const priorityChapters = profile.examPlans
    .flatMap((p) => p.chapters.map((c) => ({ ...c, examTitle: p.title, daysLeft: daysUntilExam(p.examDateIso, now) })))
    .filter((c) => !c.completed || c.confidencePercent < 70)
    .sort((a, b) => a.confidencePercent - b.confidencePercent || a.daysLeft - b.daysLeft);

  const avgMockScore =
    profile.mockHistory.length > 0
      ? Math.round(profile.mockHistory.reduce((s, m) => s + m.scorePercent, 0) / profile.mockHistory.length)
      : 0;

  return {
    examCountdowns: profile.examPlans.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      daysRemaining: daysUntilExam(p.examDateIso, now),
    })),
    dueFlashcardsCount: dueCards.length,
    dueFlashcards: dueCards.slice(0, 10),
    priorityChapters: priorityChapters.slice(0, 6),
    mistakeNotebookCount: profile.mistakes.filter((m) => !m.reviewed).length,
    averageMockScore: avgMockScore,
  };
}
