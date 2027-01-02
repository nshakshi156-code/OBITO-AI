import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { getFirebaseAdminStatus } from './firebaseAdminService';

// ---------------------------------------------------------------------------
// Types & Constructive Growth Stages (NO negative student labels)
// ---------------------------------------------------------------------------

export type MasteryStage = 'exploring' | 'building' | 'practicing' | 'proficient' | 'mastered';
export type AdaptiveDifficulty = 'foundations' | 'core' | 'challenge';
export type MistakeCategory =
  | 'concept_gap'
  | 'calculation_slip'
  | 'misread_question'
  | 'unit_error'
  | 'time_pressure';

export interface TopicMastery {
  topicId: string;
  subject: string;
  label: string;
  masteryScore: number; // 0..100
  stage: MasteryStage;
  attempts: number;
  correctCount: number;
  recommendedDifficulty: AdaptiveDifficulty;
  unlocked: boolean;
  lastPracticedAt: string;
}

export interface MistakeRecord {
  topicId: string;
  category: MistakeCategory;
  note: string;
  recordedAt: string;
}

export interface LearningGoals {
  dailyMinutes: number;
  weeklySessionsTarget: number;
  focusSubjects: string[];
  recommendationsEnabled: boolean;
}

export interface AdaptiveLearnerProfile {
  ownerKey: string;
  assessmentCompleted: boolean;
  goals: LearningGoals;
  topics: Record<string, TopicMastery>;
  recentMistakes: MistakeRecord[];
  weeklyMinutes: number;
  weeklySessionsCompleted: number;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Prerequisite Concept Graph & Supportive Stage Helpers
// ---------------------------------------------------------------------------

export const TOPIC_PREREQUISITES: Record<string, { subject: string; label: string; requires: string[] }> = {
  arithmetic_ops: { subject: 'Mathematics', label: 'Arithmetic Operations', requires: [] },
  linear_equations: { subject: 'Mathematics', label: 'Linear Equations', requires: ['arithmetic_ops'] },
  quadratic_equations: { subject: 'Mathematics', label: 'Quadratic Equations', requires: ['linear_equations'] },
  basic_circuits: { subject: 'Physics', label: 'Basic Circuits', requires: [] },
  ohms_law: { subject: 'Physics', label: 'Ohm’s Law', requires: ['basic_circuits'] },
  atomic_structure: { subject: 'Chemistry', label: 'Atomic Structure', requires: [] },
  chemical_equations: { subject: 'Chemistry', label: 'Balancing Chemical Equations', requires: ['atomic_structure'] },
  cell_biology: { subject: 'Biology', label: 'Cell Biology', requires: [] },
  genetics: { subject: 'Biology', label: 'Genetics Fundamentals', requires: ['cell_biology'] },
  loops_functions: { subject: 'Computer Science', label: 'Loops & Functions', requires: [] },
  recursion: { subject: 'Computer Science', label: 'Recursion & Trees', requires: ['loops_functions'] },
};

export const STAGE_LABELS: Record<MasteryStage, string> = {
  exploring: 'Exploring',
  building: 'Building Foundations',
  practicing: 'Actively Practicing',
  proficient: 'Proficient',
  mastered: 'Mastered',
};

export function masteryToStage(score: number): MasteryStage {
  if (score >= 85) return 'mastered';
  if (score >= 70) return 'proficient';
  if (score >= 50) return 'practicing';
  if (score >= 25) return 'building';
  return 'exploring';
}

export function computeAdaptiveDifficulty(score: number): AdaptiveDifficulty {
  if (score < 45) return 'foundations';
  if (score <= 75) return 'core';
  return 'challenge';
}

// ---------------------------------------------------------------------------
// Store (Firestore live + Test-only memory)
// ---------------------------------------------------------------------------

const memProfiles = new Map<string, AdaptiveLearnerProfile>();

function isLiveFirestore(): boolean {
  const status = getFirebaseAdminStatus();
  return status.configured && getApps().length > 0;
}

function defaultProfile(ownerKey: string): AdaptiveLearnerProfile {
  return {
    ownerKey,
    assessmentCompleted: false,
    goals: {
      dailyMinutes: 30,
      weeklySessionsTarget: 5,
      focusSubjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science'],
      recommendationsEnabled: true,
    },
    topics: {},
    recentMistakes: [],
    weeklyMinutes: 0,
    weeklySessionsCompleted: 0,
    updatedAt: new Date().toISOString(),
  };
}

export async function getAdaptiveProfile(ownerKey: string): Promise<AdaptiveLearnerProfile> {
  if (isLiveFirestore()) {
    const snap = await getFirestore().collection('shinobi_adaptive_profiles').doc(ownerKey).get();
    if (snap.exists) return snap.data() as AdaptiveLearnerProfile;
    const fresh = defaultProfile(ownerKey);
    await getFirestore().collection('shinobi_adaptive_profiles').doc(ownerKey).set(fresh);
    return fresh;
  }
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    const existing = memProfiles.get(ownerKey);
    if (existing) return JSON.parse(JSON.stringify(existing)) as AdaptiveLearnerProfile;
    const fresh = defaultProfile(ownerKey);
    memProfiles.set(ownerKey, JSON.parse(JSON.stringify(fresh)) as AdaptiveLearnerProfile);
    return fresh;
  }
  throw new Error('Firestore is unavailable. Adaptive Learning storage cannot continue.');
}

async function saveAdaptiveProfile(profile: AdaptiveLearnerProfile): Promise<void> {
  profile.updatedAt = new Date().toISOString();
  if (isLiveFirestore()) {
    await getFirestore().collection('shinobi_adaptive_profiles').doc(profile.ownerKey).set(profile, { merge: true });
    return;
  }
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    memProfiles.set(profile.ownerKey, JSON.parse(JSON.stringify(profile)) as AdaptiveLearnerProfile);
    return;
  }
  throw new Error('Firestore is unavailable. Adaptive Learning storage cannot continue.');
}

export function resetAdaptiveMemoryForTests(): void {
  memProfiles.clear();
}

// ---------------------------------------------------------------------------
// Core Adaptive Engine Operations
// ---------------------------------------------------------------------------

export async function recordSkillAssessment(
  ownerKey: string,
  results: { topicId: string; scorePercent: number }[]
) {
  const profile = await getAdaptiveProfile(ownerKey);
  const now = new Date().toISOString();

  for (const r of results) {
    const meta = TOPIC_PREREQUISITES[r.topicId];
    if (!meta) continue;
    const score = Math.max(0, Math.min(100, Math.round(r.scorePercent)));
    profile.topics[r.topicId] = {
      topicId: r.topicId,
      subject: meta.subject,
      label: meta.label,
      masteryScore: score,
      stage: masteryToStage(score),
      attempts: 1,
      correctCount: score >= 60 ? 1 : 0,
      recommendedDifficulty: computeAdaptiveDifficulty(score),
      unlocked: true,
      lastPracticedAt: now,
    };
  }
  profile.assessmentCompleted = true;
  await saveAdaptiveProfile(profile);
  return {
    profile,
    dailyPlan: buildDailyPlan(profile),
  };
}

export async function recordPracticeAttempt(
  ownerKey: string,
  input: {
    topicId: string;
    correct: boolean;
    minutesSpent?: number;
    mistakeCategory?: MistakeCategory;
    note?: string;
  }
) {
  const meta = TOPIC_PREREQUISITES[input.topicId];
  if (!meta) throw new Error(`Unknown topicId: ${input.topicId}.`);
  const profile = await getAdaptiveProfile(ownerKey);
  const now = new Date().toISOString();

  const existing: TopicMastery = profile.topics[input.topicId] ?? {
    topicId: input.topicId,
    subject: meta.subject,
    label: meta.label,
    masteryScore: 40,
    stage: 'building',
    attempts: 0,
    correctCount: 0,
    recommendedDifficulty: 'foundations',
    unlocked: true,
    lastPracticedAt: now,
  };

  existing.attempts += 1;
  if (input.correct) {
    existing.correctCount += 1;
    existing.masteryScore = Math.min(100, existing.masteryScore + 12);
  } else {
    existing.masteryScore = Math.max(0, existing.masteryScore - 6);
    profile.recentMistakes.unshift({
      topicId: input.topicId,
      category: input.mistakeCategory ?? 'concept_gap',
      note: (input.note ?? 'Review worked step-by-step example.').slice(0, 200),
      recordedAt: now,
    });
    profile.recentMistakes = profile.recentMistakes.slice(0, 20);
  }
  existing.stage = masteryToStage(existing.masteryScore);
  existing.recommendedDifficulty = computeAdaptiveDifficulty(existing.masteryScore);
  existing.lastPracticedAt = now;
  profile.topics[input.topicId] = existing;

  // Unlock dependent topics once mastery reaches >= 75%
  const newlyUnlocked: string[] = [];
  if (existing.masteryScore >= 75) {
    for (const [depId, depMeta] of Object.entries(TOPIC_PREREQUISITES)) {
      if (depMeta.requires.includes(input.topicId) && !profile.topics[depId]) {
        profile.topics[depId] = {
          topicId: depId,
          subject: depMeta.subject,
          label: depMeta.label,
          masteryScore: 0,
          stage: 'exploring',
          attempts: 0,
          correctCount: 0,
          recommendedDifficulty: 'foundations',
          unlocked: true,
          lastPracticedAt: now,
        };
        newlyUnlocked.push(depId);
      }
    }
  }

  profile.weeklyMinutes += Math.max(1, Math.min(180, Math.round(input.minutesSpent ?? 10)));
  profile.weeklySessionsCompleted += 1;
  await saveAdaptiveProfile(profile);

  return {
    topic: existing,
    newlyUnlocked,
    stageLabel: STAGE_LABELS[existing.stage],
    encouragement: input.correct
      ? 'Great progress! Keep building your momentum.'
      : 'Good attempt! Reviewing this concept step by step will make it much clearer.',
  };
}

export async function updateLearningGoals(
  ownerKey: string,
  patch: Partial<LearningGoals>
) {
  const profile = await getAdaptiveProfile(ownerKey);
  profile.goals = {
    dailyMinutes:
      typeof patch.dailyMinutes === 'number'
        ? Math.max(10, Math.min(240, Math.round(patch.dailyMinutes)))
        : profile.goals.dailyMinutes,
    weeklySessionsTarget:
      typeof patch.weeklySessionsTarget === 'number'
        ? Math.max(1, Math.min(21, Math.round(patch.weeklySessionsTarget)))
        : profile.goals.weeklySessionsTarget,
    focusSubjects: Array.isArray(patch.focusSubjects)
      ? patch.focusSubjects.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : profile.goals.focusSubjects,
    recommendationsEnabled:
      typeof patch.recommendationsEnabled === 'boolean'
        ? patch.recommendationsEnabled
        : profile.goals.recommendationsEnabled,
  };
  await saveAdaptiveProfile(profile);
  return { goals: profile.goals };
}

export function buildDailyPlan(profile: AdaptiveLearnerProfile) {
  if (!profile.goals.recommendationsEnabled) {
    return {
      recommendationsEnabled: false,
      lessons: [],
      message: 'Personalized recommendations are turned off. You can re-enable them anytime in your learning goals.',
    };
  }

  const allTopics = Object.values(profile.topics).filter((t) =>
    profile.goals.focusSubjects.length === 0 || profile.goals.focusSubjects.includes(t.subject)
  );
  const priorityTopics = [...allTopics]
    .filter((t) => t.masteryScore < 65)
    .sort((a, b) => a.masteryScore - b.masteryScore);

  const lessons: {
    topicId: string;
    label: string;
    subject: string;
    difficulty: AdaptiveDifficulty;
    recommendedTool: 'sharingan-ai' | 'shinobi-quest' | 'study-planner';
    reason: string;
    prerequisiteHint?: string;
  }[] = [];

  for (const topic of priorityTopics.slice(0, 4)) {
    const meta = TOPIC_PREREQUISITES[topic.topicId];
    let prerequisiteHint: string | undefined;
    if (meta?.requires.length) {
      for (const reqId of meta.requires) {
        const reqTopic = profile.topics[reqId];
        if (!reqTopic || reqTopic.masteryScore < 65) {
          prerequisiteHint = `Start with a quick refresher on ${TOPIC_PREREQUISITES[reqId]?.label ?? reqId} first.`;
          break;
        }
      }
    }
    lessons.push({
      topicId: topic.topicId,
      label: topic.label,
      subject: topic.subject,
      difficulty: topic.recommendedDifficulty,
      recommendedTool: topic.masteryScore < 45 ? 'sharingan-ai' : 'shinobi-quest',
      reason: `Currently ${STAGE_LABELS[topic.stage]} (${topic.masteryScore}%). Short ${topic.recommendedDifficulty} practice builds confidence.`,
      ...(prerequisiteHint ? { prerequisiteHint } : {}),
    });
  }

  return {
    recommendationsEnabled: true,
    dailyMinutesGoal: profile.goals.dailyMinutes,
    lessons,
    message:
      lessons.length > 0
        ? `Personalized path ready (${lessons.length} focus topic${lessons.length > 1 ? 's' : ''}).`
        : 'Strong mastery across your assessed topics! Try a challenge quest or explore a new subject.',
  };
}

export async function getWeeklySummary(ownerKey: string) {
  const profile = await getAdaptiveProfile(ownerKey);
  const topics = Object.values(profile.topics);
  const masteredCount = topics.filter((t) => t.stage === 'mastered').length;
  const averageMastery =
    topics.length > 0
      ? Math.round(topics.reduce((sum, t) => sum + t.masteryScore, 0) / topics.length)
      : 0;

  const mistakeCounts: Record<string, number> = {};
  for (const m of profile.recentMistakes) {
    mistakeCounts[m.category] = (mistakeCounts[m.category] ?? 0) + 1;
  }

  return {
    weeklyMinutes: profile.weeklyMinutes,
    weeklySessionsCompleted: profile.weeklySessionsCompleted,
    weeklySessionsTarget: profile.goals.weeklySessionsTarget,
    averageMastery,
    masteredCount,
    totalTrackedTopics: topics.length,
    mistakeBreakdown: mistakeCounts,
    summaryMessage:
      profile.weeklySessionsCompleted >= profile.goals.weeklySessionsTarget
        ? 'Goal achieved this week! Wonderful consistency and growth.'
        : `You completed ${profile.weeklySessionsCompleted}/${profile.goals.weeklySessionsTarget} sessions this week. Every small session counts.`,
  };
}
