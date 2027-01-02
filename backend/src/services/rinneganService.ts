import crypto from 'crypto';

import { AiProviderError, generateAiResponse, getAiStatus } from './aiProviderService';
import { getHokageWorkspace } from './hokageExamService';
import { getMissionsWorkspace } from './missionsService';
import { getRankWorkspace } from './rankEngineService';
import { getWorkspace as getScrollsWorkspace } from './scrollsService';
import { getArcadeWorkspace } from './shinobiArcadeService';
import { getQuestWorkspace } from './shinobiQuestService';
import { getTrainingGroundWorkspace } from './trainingGroundService';
import { getTsukuyomiWorkspace } from './tsukuyomiService';

export type DateRangeOption = '7d' | '30d' | '90d';
export type ReportType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'subject'
  | 'exam_prep'
  | 'achievements';

export interface PersonalLearningGoal {
  id: string;
  ownerKey: string;
  title: string;
  subject: string;
  category: string;
  targetCount: number;
  currentProgress: number;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsPrivacy {
  analyticsPrivate: boolean;
  aiAnalysisEnabled: boolean;
}

export interface LearningReportRecord {
  id: string;
  reportType: ReportType;
  title: string;
  contentText: string;
  createdAt: string;
}

export interface SubjectMasteryDetail {
  subject: string;
  masteryPercent: number;
  completedChapters: string[];
  strongTopics: string[];
  topicsNeedingRevision: string[];
  topicsInProgress: string[];
  recentAccuracyPercent: number | null;
  calculationBasis: string;
}

const goalsStore = new Map<string, PersonalLearningGoal[]>();
const privacyStore = new Map<string, AnalyticsPrivacy>();
const reportsStore = new Map<string, LearningReportRecord[]>();

function getOwnerGoals(ownerKey: string): PersonalLearningGoal[] {
  let list = goalsStore.get(ownerKey);
  if (!list) {
    list = [];
    goalsStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerPrivacy(ownerKey: string): AnalyticsPrivacy {
  let p = privacyStore.get(ownerKey);
  if (!p) {
    p = { analyticsPrivate: true, aiAnalysisEnabled: true };
    privacyStore.set(ownerKey, p);
  }
  return p;
}

function getOwnerReports(ownerKey: string): LearningReportRecord[] {
  let list = reportsStore.get(ownerKey);
  if (!list) {
    list = [];
    reportsStore.set(ownerKey, list);
  }
  return list;
}

export function getRinneganWorkspace(ownerKey: string, range: DateRangeOption = '30d') {
  const rankWs = getRankWorkspace(ownerKey);
  const tsukuyomi = getTsukuyomiWorkspace(ownerKey);
  const hokage = getHokageWorkspace(ownerKey);
  const quest = getQuestWorkspace(ownerKey);
  const arcade = getArcadeWorkspace(ownerKey);
  const labs = getTrainingGroundWorkspace(ownerKey);
  const missions = getMissionsWorkspace(ownerKey);
  const scrolls = getScrollsWorkspace(ownerKey);
  const goals = getOwnerGoals(ownerKey);
  const privacy = getOwnerPrivacy(ownerKey);
  const reports = getOwnerReports(ownerKey);

  // 1. Overall & Module Performance Tracking
  const codingRuns = labs.history.filter((h) => h.labType === 'coding').length;
  const roboticsRuns = labs.history.filter((h) => h.labType === 'robotics').length;
  const quizAvgAccuracy =
    tsukuyomi.testHistory.length > 0
      ? Math.round(
          tsukuyomi.testHistory.reduce((acc, t) => acc + t.accuracyPercent, 0) /
            tsukuyomi.testHistory.length
        )
      : 0;

  const masteredFlashcards = scrolls.flashcards.filter((c) => c.status === 'understood').length;
  const revisionPercent =
    scrolls.flashcards.length > 0
      ? Math.round((masteredFlashcards / scrolls.flashcards.length) * 100)
      : 0;

  const modulePerformance = [
    {
      module: 'Infinite Tsukuyomi',
      metric: `${tsukuyomi.testHistory.length} Tests • ${quizAvgAccuracy}% Avg Accuracy`,
      activeCount: tsukuyomi.testHistory.length,
    },
    {
      module: 'Hokage Exam Hall',
      metric: `${hokage.targetExamIds.length} Target Exam(s) • ${hokage.completedSyllabusTopics.length} Syllabus Topics`,
      activeCount: hokage.completedSyllabusTopics.length,
    },
    {
      module: 'Shinobi Quest',
      metric: `${quest.progress.lessonsCompleted}/${quest.progress.totalNodes} Stages • ${quest.progress.worldsUnlocked}/${quest.progress.totalWorlds} Worlds`,
      activeCount: quest.progress.lessonsCompleted,
    },
    {
      module: 'Shinobi Arcade',
      metric: `${arcade.history.length} Games Played • ${arcade.profile.badges.length} Badges`,
      activeCount: arcade.history.length,
    },
    {
      module: 'Training Ground',
      metric: `${labs.history.length} Lab Runs (${codingRuns} Coding, ${roboticsRuns} Robotics) • ${labs.projects.length} Saved Projects`,
      activeCount: labs.history.length,
    },
    {
      module: 'Shinobi Missions',
      metric: `${missions.progressOverview.missionsCompleted}/${missions.progressOverview.totalMissions} Missions • ${missions.progressOverview.focusSessionsCompleted} Focus Sessions`,
      activeCount: missions.progressOverview.missionsCompleted,
    },
    {
      module: 'Scrolls of Knowledge',
      metric: `${scrolls.notes.length} Notes • ${masteredFlashcards}/${scrolls.flashcards.length} Cards Mastered`,
      activeCount: scrolls.notes.length + masteredFlashcards,
    },
    {
      module: 'Sharingan AI & Obito Socrates',
      metric: `${rankWs.xpTransactions.filter((t) => t.sourceModule === 'sharingan-ai' || t.sourceModule === 'obito-socrates').length} Verified AI Study Events`,
      activeCount: rankWs.xpTransactions.filter(
        (t) => t.sourceModule === 'sharingan-ai' || t.sourceModule === 'obito-socrates'
      ).length,
    },
    {
      module: 'Kamui Library',
      metric: `${rankWs.xpTransactions.filter((t) => t.sourceModule === 'kamui-library').length} Verified Reading Events`,
      activeCount: rankWs.xpTransactions.filter((t) => t.sourceModule === 'kamui-library').length,
    },
  ];

  // 2. Subject Mastery Analysis (based strictly on assessment & learning evidence, NOT raw time)
  const subjectNames = Array.from(
    new Set([
      ...quest.progress.subjectMastery.map((s) => s.subject),
      ...missions.progressOverview.subjectProgress.map((s) => s.subject),
      ...tsukuyomi.testHistory.map((t) => t.subject).filter((s) => s !== 'Mixed'),
      ...scrolls.flashcards.map((c) => c.subject),
    ])
  );

  const subjectMastery: SubjectMasteryDetail[] = subjectNames.map((sub) => {
    const qSub = quest.progress.subjectMastery.find((s) => s.subject === sub);
    const mSub = missions.progressOverview.subjectProgress.find((s) => s.subject === sub);
    const subTests = tsukuyomi.testHistory.filter((t) => t.subject === sub);
    const recentAcc =
      subTests.length > 0
        ? Math.round(subTests.reduce((a, b) => a + b.accuracyPercent, 0) / subTests.length)
        : null;

    const subCards = scrolls.flashcards.filter((c) => c.subject === sub);
    const strongTopics = Array.from(
      new Set(subCards.filter((c) => c.status === 'understood').map((c) => c.chapter || sub))
    );
    const topicsNeedingRevision = Array.from(
      new Set([
        ...subCards
          .filter((c) => c.status === 'needs_revision' || c.difficulty === 'difficult')
          .map((c) => c.chapter || sub),
        ...tsukuyomi.stats.difficultTopics.filter((dt) =>
          dt.toLowerCase().includes(sub.toLowerCase())
        ),
      ])
    );

    const evidenceScores: number[] = [];
    if (qSub && qSub.total > 0) evidenceScores.push(qSub.percent);
    if (mSub && mSub.total > 0) evidenceScores.push(mSub.percent);
    if (recentAcc !== null) evidenceScores.push(recentAcc);
    if (subCards.length > 0) {
      const cardMastery = Math.round(
        (subCards.filter((c) => c.status === 'understood').length / subCards.length) * 100
      );
      evidenceScores.push(cardMastery);
    }

    const masteryPercent =
      evidenceScores.length > 0
        ? Math.round(evidenceScores.reduce((a, b) => a + b, 0) / evidenceScores.length)
        : 0;

    return {
      subject: sub,
      masteryPercent,
      completedChapters: strongTopics,
      strongTopics,
      topicsNeedingRevision,
      topicsInProgress: mSub && mSub.completed < mSub.total ? [`${sub} Active Missions`] : [],
      recentAccuracyPercent: recentAcc,
      calculationBasis:
        'Calculated from verified quiz accuracy, quest stages, flashcard mastery, and completed subject missions (not raw study hours).',
    };
  });

  // 3. Date-filtered Trends
  const daysWindow = range === '7d' ? 7 : range === '90d' ? 90 : 30;
  const cutoffIso = new Date(Date.now() - daysWindow * 24 * 60 * 60 * 1000).toISOString();
  const filteredTx = rankWs.xpTransactions.filter((t) => t.createdAt >= cutoffIso);

  const dailyBuckets = new Map<string, number>();
  for (const tx of filteredTx) {
    const day = tx.createdAt.slice(0, 10);
    dailyBuckets.set(day, (dailyBuckets.get(day) ?? 0) + tx.xpAmount);
  }
  const xpTrend = Array.from(dailyBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, xp]) => ({ date, xp }));

  const quizAccuracyTrend = tsukuyomi.testHistory.slice(0, 10).map((t) => ({
    label: t.title.slice(0, 16),
    accuracyPercent: t.accuracyPercent,
  }));

  // 4. Exam Readiness Analysis (honest, never guarantees passing)
  const examReadiness = hokage.examTracker.map((tr) => ({
    examId: tr.examId,
    examName: tr.examName,
    syllabusCompletionPercent: tr.syllabusProgress.percent,
    daysRemaining: tr.daysRemaining,
    mockCount: tsukuyomi.testHistory.length,
    averageMockAccuracy: quizAvgAccuracy,
    weakAreas: tsukuyomi.stats.difficultTopics.slice(0, 4),
    note: 'Readiness indicators reflect recorded syllabus and mock-test performance only.',
  }));

  // 5. Personalized Recommendations (capped at 4 concise items)
  const recommendations: {
    id: string;
    title: string;
    subject: string;
    reason: string;
    targetModule: string;
  }[] = [];

  for (const topic of tsukuyomi.stats.difficultTopics.slice(0, 2)) {
    recommendations.push({
      id: `rec-rev-${topic}`,
      title: `Revise ${topic}`,
      subject: 'Revision',
      reason: 'Flagged from recent quiz/exam mistakes.',
      targetModule: 'scrolls',
    });
  }
  if (missions.missedMissions.length > 0) {
    const m = missions.missedMissions[0];
    recommendations.push({
      id: `rec-mis-${m.id}`,
      title: `Reschedule "${m.title}"`,
      subject: m.subject,
      reason: 'Unfinished mission ready for a new slot.',
      targetModule: 'shinobi-missions',
    });
  }
  if (codingRuns === 0 && recommendations.length < 4) {
    recommendations.push({
      id: 'rec-code-lab',
      title: 'Try an introductory Python or JS lab',
      subject: 'Computer Science',
      reason: 'No Coding Lab runs recorded yet.',
      targetModule: 'training-ground',
    });
  }

  const overallProgressPercent =
    subjectMastery.length > 0
      ? Math.round(
          subjectMastery.reduce((a, b) => a + b.masteryPercent, 0) / subjectMastery.length
        )
      : quest.progress.lessonsCompleted > 0
        ? Math.round((quest.progress.lessonsCompleted / quest.progress.totalNodes) * 100)
        : 0;

  // 6. Real Learning Time, Chapters, Daily/Weekly Progress & Monthly Trends
  const todayIso = new Date().toISOString().slice(0, 10);
  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const dailyProgressCount = rankWs.xpTransactions.filter((t) => t.createdAt.startsWith(todayIso)).length;
  const weeklyProgressCount = rankWs.xpTransactions.filter((t) => t.createdAt >= sevenDaysAgoIso).length;

  const focusMinutes = (missions.progressOverview.focusSessionsCompleted ?? 0) * 25;
  const activityMinutes =
    quest.progress.lessonsCompleted * 15 +
    labs.history.length * 10 +
    tsukuyomi.testHistory.length * 15;
  const totalLearningMinutes = focusMinutes + activityMinutes;

  const chaptersCompleted =
    hokage.completedSyllabusTopics.length +
    subjectMastery.reduce((acc, s) => acc + s.completedChapters.length, 0);

  const dailyTimeBuckets = new Map<string, number>();
  const monthlyXpBuckets = new Map<string, number>();
  for (const tx of filteredTx) {
    const day = tx.createdAt.slice(0, 10);
    dailyTimeBuckets.set(day, (dailyTimeBuckets.get(day) ?? 0) + 15);
  }
  for (const tx of rankWs.xpTransactions) {
    const month = tx.createdAt.slice(0, 7);
    monthlyXpBuckets.set(month, (monthlyXpBuckets.get(month) ?? 0) + tx.xpAmount);
  }

  const learningTimeTrend = Array.from(dailyTimeBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, minutes]) => ({ date, minutes }));

  const monthlyXpTrend = Array.from(monthlyXpBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, xp]) => ({ month, xp }));

  const completedGoalsCount = goals.filter((g) => g.completed).length;
  const goalCompletion = {
    total: goals.length,
    completed: completedGoalsCount,
    percent: goals.length > 0 ? Math.round((completedGoalsCount / goals.length) * 100) : 0,
  };

  return {
    summary: {
      overallProgressPercent,
      totalXp: rankWs.profile.totalXp,
      level: rankWs.profile.level,
      shinobiRank: rankWs.profile.currentRank.name,
      currentStreak: rankWs.profile.currentStreak,
      missionsCompleted: missions.progressOverview.missionsCompleted,
      questLessonsCompleted: quest.progress.lessonsCompleted,
      lessonsCompleted: quest.progress.lessonsCompleted,
      chaptersCompleted,
      totalLearningMinutes,
      dailyProgressCount,
      weeklyProgressCount,
      codingRuns,
      roboticsRuns,
      labRunsTotal: labs.history.length,
      revisionMasteryPercent: revisionPercent,
      achievementsUnlocked: rankWs.achievements.filter((a) => a.completed).length,
      totalAchievements: rankWs.achievements.length,
      quizAverageAccuracy: quizAvgAccuracy,
      goalCompletion,
    },
    modulePerformance,
    subjectMastery,
    trends: {
      range,
      xpTrend,
      learningTimeTrend,
      monthlyXpTrend,
      quizAccuracyTrend,
      metricFormulaNote:
        'XP Trend sums verified XP transactions per date; Learning Time aggregates recorded focus sessions, quests, labs & tests; Quiz Accuracy plots recorded Infinite Tsukuyomi submissions.',
    },
    examReadiness,
    recommendations: recommendations.slice(0, 4),
    goals,
    privacy,
    reports,
  };
}

export function createGoal(
  ownerKey: string,
  input: { title: string; subject?: string; category?: string; targetCount?: number }
): PersonalLearningGoal {
  const now = new Date().toISOString();
  const goal: PersonalLearningGoal = {
    id: crypto.randomUUID(),
    ownerKey,
    title: input.title.trim(),
    subject: input.subject?.trim() || 'General',
    category: input.category?.trim() || 'chapter',
    targetCount: Math.max(1, Math.min(50, input.targetCount ?? 1)),
    currentProgress: 0,
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
  getOwnerGoals(ownerKey).unshift(goal);
  return goal;
}

export function incrementGoalProgress(ownerKey: string, goalId: string): PersonalLearningGoal | null {
  const goal = getOwnerGoals(ownerKey).find((g) => g.id === goalId);
  if (!goal) return null;
  goal.currentProgress = Math.min(goal.targetCount, goal.currentProgress + 1);
  goal.completed = goal.currentProgress >= goal.targetCount;
  goal.updatedAt = new Date().toISOString();
  return goal;
}

export function updateAnalyticsPrivacy(
  ownerKey: string,
  patch: Partial<AnalyticsPrivacy>
): AnalyticsPrivacy {
  const p = getOwnerPrivacy(ownerKey);
  if (typeof patch.analyticsPrivate === 'boolean') p.analyticsPrivate = patch.analyticsPrivate;
  if (typeof patch.aiAnalysisEnabled === 'boolean') p.aiAnalysisEnabled = patch.aiAnalysisEnabled;
  return p;
}

export function generateLearningReport(
  ownerKey: string,
  reportType: ReportType,
  subjectFilter?: string
): LearningReportRecord {
  const ws = getRinneganWorkspace(ownerKey, '30d');
  const lines: string[] = [
    `OBITO AI — ${reportType.replace('_', ' ').toUpperCase()} LEARNING REPORT`,
    `Generated: ${new Date().toISOString()}`,
    `Rank: ${ws.summary.shinobiRank} (Lv.${ws.summary.level}) | Total XP: ${ws.summary.totalXp} | Streak: ${ws.summary.currentStreak} day(s)`,
    `Overall Progress: ${ws.summary.overallProgressPercent}% | Quiz Avg: ${ws.summary.quizAverageAccuracy}%`,
    `Missions Completed: ${ws.summary.missionsCompleted} | Quest Stages: ${ws.summary.questLessonsCompleted} | Lab Runs: ${ws.summary.labRunsTotal}`,
    `Achievements Unlocked: ${ws.summary.achievementsUnlocked}/${ws.summary.totalAchievements}`,
  ];

  if (reportType === 'subject' && subjectFilter) {
    const sub = ws.subjectMastery.find((s) => s.subject.toLowerCase() === subjectFilter.toLowerCase());
    if (sub) {
      lines.push(
        `Subject Focus (${sub.subject}): Mastery ${sub.masteryPercent}% | Strong: ${sub.strongTopics.join(', ') || 'None yet'} | Needs Revision: ${sub.topicsNeedingRevision.join(', ') || 'None flagged'}`
      );
    }
  }

  if (reportType === 'exam_prep') {
    for (const er of ws.examReadiness) {
      lines.push(
        `Exam (${er.examName}): Syllabus ${er.syllabusCompletionPercent}% | Avg Mock Accuracy ${er.averageMockAccuracy}%`
      );
    }
  }

  const record: LearningReportRecord = {
    id: crypto.randomUUID(),
    reportType,
    title: `${reportType.replace('_', ' ').toUpperCase()} Report (${new Date().toISOString().slice(0, 10)})`,
    contentText: lines.join('\n'),
    createdAt: new Date().toISOString(),
  };

  getOwnerReports(ownerKey).unshift(record);
  return record;
}

export async function runAiLearningAnalysis(ownerKey: string, question?: string) {
  const privacy = getOwnerPrivacy(ownerKey);
  if (!privacy.aiAnalysisEnabled) {
    throw new AiProviderError(
      'AI Analysis is currently disabled in your Rinnegan Privacy settings.',
      403,
      'AI_DISABLED_BY_USER'
    );
  }

  const ws = getRinneganWorkspace(ownerKey, '30d');
  const prompt = [
    `You are Rinnegan AI Learning Analyst for OBITO AI.`,
    `Analyze ONLY the following real recorded student metrics (never invent completed activities or scores):`,
    JSON.stringify({
      summary: ws.summary,
      subjectMastery: ws.subjectMastery,
      examReadiness: ws.examReadiness,
      recommendations: ws.recommendations,
    }),
    question ? `Student Question: ${question}` : '',
    `Provide:`,
    `1. Observed strengths & knowledge gaps`,
    `2. Priority revision topics (if records exist; otherwise guide the student on getting started)`,
    `3. 2 tailored practice suggestions`,
    `4. Encouraging weekly focus summary.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const analysis = !getAiStatus().configured ? [
      `Recorded progress (AI unavailable) — ${ws.summary.missionsCompleted} missions completed, ${ws.summary.totalLearningMinutes} minutes studied.`,
      ...ws.recommendations.slice(0, 2).map(r => r.title + '. ' + r.reason),
      'Complete a short practice set and compare your next result.',
    ].join('\n') : await generateAiResponse({
      message: prompt,
      mode: 'detailed',
      language: 'English',
    });
    return { analysis };
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to reach Rinnegan AI Analyst.', 502, 'AI_ANALYST_ERROR');
  }
}
