import { shuffle } from '../data/practiceBank';
import crypto from 'crypto';

import { VERIFIED_CURRICULUM_ENTRIES } from '../data/curriculumCatalog';
import {
  AnswerValue,
  QuestionDifficulty,
  QuestionType,
  TsukuyomiQuestion,
  validateQuestionBank,
  VERIFIED_QUESTION_BANK,
} from '../data/tsukuyomiQuestionBank';
import { pool } from '../database/pool';
import { AiProviderError, generateAiResponse, getAiStatus } from './aiProviderService';

export type TestCategory =
  | 'quick_practice'
  | 'chapter'
  | 'subject'
  | 'mock'
  | 'pyq'
  | 'daily_challenge'
  | 'custom';

export type ExamMode = 'practice' | 'exam' | 'revision' | 'adaptive';

export interface TsukuyomiTestSession {
  id: string;
  ownerKey: string;
  title: string;
  category: TestCategory;
  mode: ExamMode;
  grade: string;
  board: string;
  subject: string;
  chapter: string;
  difficulty: QuestionDifficulty | 'mixed';
  timeLimitMinutes: number;
  questionIds: string[];
  answers: Record<string, AnswerValue>;
  markedForReview: string[];
  status: 'in_progress' | 'submitted';
  elapsedSeconds: number;
  score: number;
  maxScore: number;
  xpAwarded: boolean;
  xpEarned: number;
  startedAt: string;
  submittedAt: string | null;
  updatedAt: string;
}

export interface BreakdownStat {
  label: string;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export interface QuestionResultDetail {
  questionId: string;
  prompt: string;
  questionType: QuestionType;
  subject: string;
  topic: string;
  difficulty: QuestionDifficulty;
  userAnswer: AnswerValue | null;
  correctAnswer: AnswerValue;
  isCorrect: boolean;
  isUnanswered: boolean;
  explanation: string;
}

export interface TestAnalyticsReport {
  testId: string;
  title: string;
  mode: ExamMode;
  totalScore: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercent: number;
  timeTakenSeconds: number;
  xpEarned: number;
  subjectBreakdown: BreakdownStat[];
  topicBreakdown: BreakdownStat[];
  difficultyBreakdown: BreakdownStat[];
  questionResults: QuestionResultDetail[];
}

interface OwnerStats {
  totalXp: number;
  bestScorePercent: number;
  achievements: string[];
  difficultTopics: string[];
  dailyChallengeDates: string[];
}

const { validQuestions } = validateQuestionBank(VERIFIED_QUESTION_BANK);
const questionStore: TsukuyomiQuestion[] = [...validQuestions];
const testsStore = new Map<string, TsukuyomiTestSession[]>();
const statsStore = new Map<string, OwnerStats>();

function getOwnerTests(ownerKey: string): TsukuyomiTestSession[] {
  let list = testsStore.get(ownerKey);
  if (!list) {
    list = [];
    testsStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerStats(ownerKey: string): OwnerStats {
  let stats = statsStore.get(ownerKey);
  if (!stats) {
    stats = {
      totalXp: 0,
      bestScorePercent: 0,
      achievements: [],
      difficultTopics: [],
      dailyChallengeDates: [],
    };
    statsStore.set(ownerKey, stats);
  }
  return stats;
}

function isAnswerProvided(val: AnswerValue | undefined | null): boolean {
  if (val === undefined || val === null) return false;
  if (typeof val === 'number') return Number.isFinite(val);
  if (typeof val === 'string') return val.trim().length > 0;
  if (Array.isArray(val)) return val.length > 0;
  return Object.keys(val).length > 0;
}

export function evaluateAnswer(question: TsukuyomiQuestion, userAnswer: AnswerValue | undefined | null): boolean {
  if (!isAnswerProvided(userAnswer)) return false;

  const expected = question.correctAnswer;
  switch (question.questionType) {
    case 'numerical': {
      const numUser = Number(String(userAnswer).trim());
      const numExp = Number(expected);
      return Number.isFinite(numUser) && Number.isFinite(numExp) && Math.abs(numUser - numExp) <= 0.01;
    }
    case 'multiple_select': {
      if (!Array.isArray(userAnswer) || !Array.isArray(expected)) return false;
      const a = [...userAnswer].map((x) => x.trim().toLowerCase()).sort();
      const b = [...expected].map((x) => x.trim().toLowerCase()).sort();
      return a.length === b.length && a.every((v, idx) => v === b[idx]);
    }
    case 'match': {
      if (
        typeof userAnswer !== 'object' ||
        Array.isArray(userAnswer) ||
        typeof expected !== 'object' ||
        Array.isArray(expected) ||
        userAnswer === null ||
        expected === null
      ) {
        return false;
      }
      const expEntries = Object.entries(expected);
      return expEntries.every(
        ([k, v]) => String((userAnswer as Record<string, string>)[k] ?? '').trim().toLowerCase() === String(v).trim().toLowerCase()
      );
    }
    case 'fill_blank':
    default:
      return String(userAnswer).trim().toLowerCase() === String(expected).trim().toLowerCase();
  }
}

export function sanitizeQuestionForExam(q: TsukuyomiQuestion, includeSolution: boolean) {
  if (includeSolution) return q;
  return {
    id: q.id,
    grade: q.grade,
    board: q.board,
    subject: q.subject,
    chapter: q.chapter,
    topic: q.topic,
    difficulty: q.difficulty,
    questionType: q.questionType,
    prompt: q.prompt,
    passage: q.passage,
    imageDiagramKey: q.imageDiagramKey,
    imageCaption: q.imageCaption,
    options: q.options,
    matchPairs: q.matchPairs
      ? q.matchPairs.map((p) => ({ left: p.left, right: p.right }))
      : undefined,
    source: q.source,
    isPreviousYear: q.isPreviousYear,
    verificationStatus: q.verificationStatus,
  };
}

export function listQuestionBank(filters?: {
  grade?: string;
  board?: string;
  subject?: string;
  difficulty?: string;
  questionType?: string;
  onlyPyq?: boolean;
}) {
  return questionStore.filter((q) => {
    if (filters?.grade && filters.grade !== 'All' && q.grade !== filters.grade) return false;
    if (filters?.board && filters.board !== 'All' && q.board !== filters.board) return false;
    if (filters?.subject && filters.subject !== 'All' && q.subject !== filters.subject) return false;
    if (
      filters?.difficulty &&
      filters.difficulty !== 'mixed' &&
      filters.difficulty !== 'All' &&
      q.difficulty !== filters.difficulty
    ) {
      return false;
    }
    if (
      filters?.questionType &&
      filters.questionType !== 'All' &&
      q.questionType !== filters.questionType
    ) {
      return false;
    }
    if (filters?.onlyPyq && !q.isPreviousYear) return false;
    return true;
  });
}

export function addQuestionToBank(input: Omit<TsukuyomiQuestion, 'id' | 'verificationStatus'>): TsukuyomiQuestion {
  const normPrompt = input.prompt.trim().toLowerCase();
  if (questionStore.some((q) => q.prompt.trim().toLowerCase() === normPrompt)) {
    throw new Error('Duplicate question detected in question bank.');
  }
  if (!isAnswerProvided(input.correctAnswer) || !input.explanation.trim()) {
    throw new Error('Question must have a valid answer key and explanation.');
  }

  const created: TsukuyomiQuestion = {
    ...input,
    id: `tq-custom-${crypto.randomUUID().slice(0, 8)}`,
    verificationStatus: 'verified',
  };
  questionStore.unshift(created);
  return created;
}

export interface CreateTestInput {
  title?: string;
  category: TestCategory;
  mode: ExamMode;
  grade?: string;
  board?: string;
  subject?: string;
  chapter?: string;
  difficulty?: QuestionDifficulty | 'mixed';
  questionTypes?: QuestionType[];
  questionCount?: number;
  timeLimitMinutes?: number;
  includeAiQuestions?: boolean;
}

// Keep generated boss answers private to the exam, never in the public question bank.
const examCards = new WeakMap<TsukuyomiTestSession, TsukuyomiQuestion[]>();
function cardsFor(test: TsukuyomiTestSession) {
  return examCards.get(test) ?? questionStore;
}

export async function createTestSession(ownerKey: string, input: CreateTestInput, bossCards?: TsukuyomiQuestion[]) {
  const stats = getOwnerStats(ownerKey);
  const gradeFilter = input.grade && input.grade !== 'All' ? input.grade : undefined;
  const boardFilter = input.board && input.board !== 'All' ? input.board : undefined;
  const subjectFilter = input.subject && input.subject !== 'All' ? input.subject : undefined;
  const diffFilter = input.difficulty && input.difficulty !== 'mixed' ? input.difficulty : undefined;

  let poolQuestions = questionStore.filter((q) => {
    if (input.category === 'pyq' && !q.isPreviousYear) return false;
    if (gradeFilter && q.grade !== gradeFilter) return false;
    if (boardFilter && q.board !== boardFilter) return false;
    if (subjectFilter && q.subject !== subjectFilter) return false;
    if (input.chapter && q.chapter.toLowerCase() !== input.chapter.toLowerCase()) return false;
    if (diffFilter && q.difficulty !== diffFilter) return false;
    if (input.questionTypes && input.questionTypes.length > 0 && !input.questionTypes.includes(q.questionType)) {
      return false;
    }
    if (input.mode === 'revision' && stats.difficultTopics.length > 0) {
      return stats.difficultTopics.some(
        (dt) =>
          q.topic.toLowerCase().includes(dt.toLowerCase()) ||
          q.subject.toLowerCase().includes(dt.toLowerCase())
      );
    }
    return true;
  });

  // Fallback broadening if strict filters match too few items
  if (poolQuestions.length === 0) {
    poolQuestions = questionStore.filter((q) => {
      if (subjectFilter && q.subject !== subjectFilter) return false;
      if (input.category === 'pyq' && !q.isPreviousYear) return false;
      return true;
    });
  }
  if (poolQuestions.length === 0) {
    poolQuestions = [...questionStore];
  }

  const desiredCount = Math.max(1, Math.min(25, input.questionCount ?? 6));

  if (input.includeAiQuestions) {
    const refEntry =
      VERIFIED_CURRICULUM_ENTRIES.find(
        (e) =>
          (!subjectFilter || e.subject === subjectFilter) &&
          (!gradeFilter || e.grade === gradeFilter)
      ) ?? VERIFIED_CURRICULUM_ENTRIES[0];

    const aiPrompt = [
      `Generate 2 high-accuracy academic MCQ questions grounded ONLY in this verified topic:`,
      `Grade: ${refEntry.grade}, Subject: ${refEntry.subject}, Chapter: ${refEntry.chapter}, Topic: ${refEntry.topic}.`,
      `Summary: ${refEntry.simpleExplanation}`,
      `Concepts: ${refEntry.importantConcepts.join('; ')}`,
      `Return ONLY valid JSON array: [{"prompt":"...","difficulty":"easy|medium|hard","options":["A","B","C","D"],"correctAnswer":"exact option string","explanation":"..."}]`,
    ].join('\n');

    try {
      const aiText = await generateAiResponse({
        message: aiPrompt,
        mode: 'exam',
        language: 'English',
        subject: refEntry.subject,
      });
      const cleaned = aiText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const s = cleaned.indexOf('[');
      const e = cleaned.lastIndexOf(']');
      if (s !== -1 && e > s) {
        const arr = JSON.parse(cleaned.slice(s, e + 1)) as {
          prompt?: string;
          difficulty?: QuestionDifficulty;
          options?: string[];
          correctAnswer?: string;
          explanation?: string;
        }[];
        for (const item of arr) {
          if (
            item.prompt &&
            Array.isArray(item.options) &&
            item.options.length >= 2 &&
            item.correctAnswer &&
            item.options.includes(item.correctAnswer) &&
            item.explanation
          ) {
            const norm = item.prompt.trim().toLowerCase();
            if (!questionStore.some((q) => q.prompt.trim().toLowerCase() === norm)) {
              const aiQ: TsukuyomiQuestion = {
                id: `tq-ai-${crypto.randomUUID().slice(0, 8)}`,
                grade: refEntry.grade,
                board: refEntry.board,
                subject: refEntry.subject,
                chapter: refEntry.chapter,
                topic: refEntry.topic,
                difficulty:
                  item.difficulty === 'easy' || item.difficulty === 'hard'
                    ? item.difficulty
                    : 'medium',
                questionType: 'mcq',
                prompt: item.prompt.trim(),
                options: item.options,
                correctAnswer: item.correctAnswer,
                explanation: item.explanation.trim(),
                source: `Sharingan AI (Grounded in ${refEntry.source})`,
                verificationStatus: 'verified',
              };
              questionStore.unshift(aiQ);
              poolQuestions.unshift(aiQ);
            }
          }
        }
      }
    } catch {
      // Keep verified question bank test functional even if AI generation hits rate limit.
    }
  }

  const recent = new Set(getOwnerTests(ownerKey).slice(0, 5).flatMap(t => t.questionIds));
  const selected = bossCards ?? shuffle(poolQuestions)
    .sort((a,b) => Number(recent.has(a.id)) - Number(recent.has(b.id)))
    .slice(0, desiredCount);
  const now = new Date().toISOString();
  const test: TsukuyomiTestSession = {
    id: crypto.randomUUID(),
    ownerKey,
    title:
      input.title?.trim() ||
      `${subjectFilter || 'Multi-Subject'} ${input.category.replace('_', ' ').toUpperCase()}`,
    category: input.category,
    mode: input.mode,
    grade: gradeFilter || 'All Grades',
    board: boardFilter || 'CBSE',
    subject: subjectFilter || 'Mixed',
    chapter: input.chapter?.trim() || '',
    difficulty: input.difficulty ?? 'mixed',
    timeLimitMinutes: Math.max(3, Math.min(180, input.timeLimitMinutes ?? selected.length * 2)),
    questionIds: selected.map((q) => q.id),
    answers: {},
    markedForReview: [],
    status: 'in_progress',
    elapsedSeconds: 0,
    score: 0,
    maxScore: selected.length,
    xpAwarded: false,
    xpEarned: 0,
    startedAt: now,
    submittedAt: null,
    updatedAt: now,
  };

  if (bossCards) examCards.set(test, bossCards);
  getOwnerTests(ownerKey).unshift(test);

  return {
    test,
    questions: selected.map((q) => sanitizeQuestionForExam(q, false)),
  };
}

export function getTestSession(ownerKey: string, testId: string) {
  const test = getOwnerTests(ownerKey).find((t) => t.id === testId);
  if (!test) return null;
  const questions = test.questionIds
    .map((id) => cardsFor(test).find((q) => q.id === id))
    .filter((q): q is TsukuyomiQuestion => Boolean(q));

  const includeSolution = test.status === 'submitted';
  return {
    test,
    questions: questions.map((q) => sanitizeQuestionForExam(q, includeSolution)),
  };
}

export function saveTestProgress(
  ownerKey: string,
  testId: string,
  patch: {
    answers?: Record<string, AnswerValue>;
    markedForReview?: string[];
    elapsedSeconds?: number;
    checkQuestionId?: string;
  }
) {
  const test = getOwnerTests(ownerKey).find((t) => t.id === testId);
  if (!test) return null;

  if (test.status === 'in_progress') {
    if (patch.answers) {
      test.answers = { ...test.answers, ...patch.answers };
    }
    if (patch.markedForReview) {
      test.markedForReview = patch.markedForReview;
    }
    if (typeof patch.elapsedSeconds === 'number') {
      test.elapsedSeconds = Math.max(0, patch.elapsedSeconds);
    }
    test.updatedAt = new Date().toISOString();
  }

  let instantFeedback: {
    questionId: string;
    isCorrect: boolean;
    correctAnswer: AnswerValue;
    explanation: string;
  } | null = null;

  if (test.mode === 'practice' && patch.checkQuestionId) {
    const q = cardsFor(test).find((item) => item.id === patch.checkQuestionId);
    if (q) {
      const userAns = test.answers[q.id];
      instantFeedback = {
        questionId: q.id,
        isCorrect: evaluateAnswer(q, userAns),
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
      };
    }
  }

  let adaptiveHint: string | null = null;
  if (test.mode === 'adaptive') {
    const answeredIds = Object.keys(test.answers).filter((id) => isAnswerProvided(test.answers[id]));
    if (answeredIds.length > 0) {
      let correctSoFar = 0;
      for (const id of answeredIds) {
        const q = cardsFor(test).find((item) => item.id === id);
        if (q && evaluateAnswer(q, test.answers[id])) correctSoFar += 1;
      }
      const pct = Math.round((correctSoFar / answeredIds.length) * 100);
      adaptiveHint =
        pct >= 75
          ? `Adaptive Mode (${pct}% accuracy): Scaling up toward Hard challenges.`
          : pct >= 45
            ? `Adaptive Mode (${pct}% accuracy): Maintaining balanced Medium questions.`
            : `Adaptive Mode (${pct}% accuracy): Focusing on foundational Easy concepts.`;
    }
  }

  return { test, instantFeedback, adaptiveHint };
}

export function buildAnalyticsReport(test: TsukuyomiTestSession): TestAnalyticsReport {
  const questions = test.questionIds
    .map((id) => cardsFor(test).find((q) => q.id === id))
    .filter((q): q is TsukuyomiQuestion => Boolean(q));

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const subjectMap = new Map<string, { correct: number; total: number }>();
  const topicMap = new Map<string, { correct: number; total: number }>();
  const diffMap = new Map<string, { correct: number; total: number }>();

  const questionResults: QuestionResultDetail[] = questions.map((q) => {
    const userAnswer = test.answers[q.id] ?? null;
    const unanswered = !isAnswerProvided(userAnswer);
    const isCorrect = !unanswered && evaluateAnswer(q, userAnswer);

    if (unanswered) unansweredCount += 1;
    else if (isCorrect) correctCount += 1;
    else incorrectCount += 1;

    for (const [map, key] of [
      [subjectMap, q.subject],
      [topicMap, q.topic],
      [diffMap, q.difficulty.toUpperCase()],
    ] as const) {
      const entry = map.get(key) ?? { correct: 0, total: 0 };
      entry.total += 1;
      if (isCorrect) entry.correct += 1;
      map.set(key, entry);
    }

    return {
      questionId: q.id,
      prompt: q.prompt,
      questionType: q.questionType,
      subject: q.subject,
      topic: q.topic,
      difficulty: q.difficulty,
      userAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
      isUnanswered: unanswered,
      explanation: q.explanation,
    };
  });

  const toBreakdown = (map: Map<string, { correct: number; total: number }>): BreakdownStat[] =>
    Array.from(map.entries()).map(([label, st]) => ({
      label,
      correct: st.correct,
      total: st.total,
      accuracyPercent: Math.round((st.correct / Math.max(1, st.total)) * 100),
    }));

  const maxScore = questions.length;
  const accuracyPercent = Math.round((correctCount / Math.max(1, maxScore)) * 100);

  return {
    testId: test.id,
    title: test.title,
    mode: test.mode,
    totalScore: correctCount,
    maxScore,
    correctCount,
    incorrectCount,
    unansweredCount,
    accuracyPercent,
    timeTakenSeconds: test.elapsedSeconds,
    xpEarned: test.xpEarned,
    subjectBreakdown: toBreakdown(subjectMap),
    topicBreakdown: toBreakdown(topicMap),
    difficultyBreakdown: toBreakdown(diffMap),
    questionResults,
  };
}

export async function submitTestSession(
  ownerKey: string,
  testId: string,
  patch: {
    answers?: Record<string, AnswerValue>;
    markedForReview?: string[];
    elapsedSeconds?: number;
  },
  authUserId?: string
): Promise<{ test: TsukuyomiTestSession; report: TestAnalyticsReport; newAchievements: string[] } | null> {
  const test = getOwnerTests(ownerKey).find((t) => t.id === testId);
  if (!test) return null;

  if (test.status === 'submitted') {
    return {
      test,
      report: buildAnalyticsReport(test),
      newAchievements: [],
    };
  }

  if (patch.answers) test.answers = { ...test.answers, ...patch.answers };
  if (patch.markedForReview) test.markedForReview = patch.markedForReview;
  if (typeof patch.elapsedSeconds === 'number') test.elapsedSeconds = Math.max(0, patch.elapsedSeconds);

  test.status = 'submitted';
  test.submittedAt = new Date().toISOString();
  test.updatedAt = test.submittedAt;

  const report = buildAnalyticsReport(test);
  test.score = report.totalScore;
  test.maxScore = report.maxScore;

  const stats = getOwnerStats(ownerKey);
  const newAchievements: string[] = [];

  if (!test.xpAwarded) {
    const earned = Math.max(10, report.correctCount * 20 + (report.accuracyPercent >= 80 ? 30 : 0));
    test.xpAwarded = true;
    test.xpEarned = earned;
    report.xpEarned = earned;
    stats.totalXp += earned;

    if (report.accuracyPercent > stats.bestScorePercent) {
      stats.bestScorePercent = report.accuracyPercent;
    }

    if (!stats.achievements.includes('First Tsukuyomi Clear')) {
      stats.achievements.push('First Tsukuyomi Clear');
      newAchievements.push('First Tsukuyomi Clear');
    }
    if (report.accuracyPercent >= 85 && !stats.achievements.includes('Genjutsu Precision (85%+)')) {
      stats.achievements.push('Genjutsu Precision (85%+)');
      newAchievements.push('Genjutsu Precision (85%+)');
    }

    if (test.category === 'daily_challenge') {
      const today = new Date().toISOString().slice(0, 10);
      if (!stats.dailyChallengeDates.includes(today)) {
        stats.dailyChallengeDates.push(today);
      }
    }

    const wrongTopics = report.questionResults
      .filter((r) => !r.isCorrect && !r.isUnanswered)
      .map((r) => r.topic);
    stats.difficultTopics = Array.from(new Set([...wrongTopics, ...stats.difficultTopics])).slice(0, 10);

    if (authUserId) {
      try {
        await pool.query(`UPDATE profiles SET xp = xp + $1, updated_at = NOW() WHERE user_id = $2`, [
          earned,
          authUserId,
        ]);
      } catch {
        // Ignore when local DB is offline.
      }
    }
  }

  return { test, report, newAchievements };
}

export async function analyzeTestPerformance(ownerKey: string, testId: string) {
  const test = getOwnerTests(ownerKey).find((t) => t.id === testId);
  if (!test) return null;

  const report = buildAnalyticsReport(test);
  const wrongOnes = report.questionResults.filter((r) => !r.isCorrect);

  const prompt = [
    `Analyze this student's Infinite Tsukuyomi exam performance:`,
    `Test: ${report.title} (${report.mode} mode), Score: ${report.totalScore}/${report.maxScore} (${report.accuracyPercent}%).`,
    `Weak/Incorrect Items (${wrongOnes.length}):`,
    ...wrongOnes
      .slice(0, 6)
      .map((w) => `- [${w.subject} / ${w.topic}] ${w.prompt} | Correct: ${JSON.stringify(w.correctAnswer)}`),
    `Provide:`,
    `1. Concepts misunderstood`,
    `2. Priority revision topics`,
    `3. Recommended Shinobi Missions`,
    `4. 2 short follow-up practice questions with answers.`,
  ].join('\n');

  try {
    const analysis = !getAiStatus().configured ? [
      `Score review (AI unavailable) — ${report.totalScore}/${report.maxScore}. ${wrongOnes.length} questions to review.`,
      ...wrongOnes.slice(0, 5).map(w => `${w.topic}: retry “${w.prompt}” before checking the answer ${JSON.stringify(w.correctAnswer)}.`),
    ].join('\n') : await generateAiResponse({
      message: prompt,
      mode: 'exam',
      language: 'English',
      subject: test.subject === 'Mixed' ? undefined : test.subject,
    });
    return { analysis, recommendedTopics: wrongOnes.map((w) => w.topic) };
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to analyze test performance.', 502, 'AI_ANALYST_ERROR');
  }
}

export function getTsukuyomiWorkspace(ownerKey: string) {
  const tests = getOwnerTests(ownerKey);
  const stats = getOwnerStats(ownerKey);
  const today = new Date().toISOString().slice(0, 10);

  const inProgressTests = tests.filter((t) => t.status === 'in_progress');
  const testHistory = tests
    .filter((t) => t.status === 'submitted')
    .map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      mode: t.mode,
      subject: t.subject,
      score: t.score,
      maxScore: t.maxScore,
      accuracyPercent: Math.round((t.score / Math.max(1, t.maxScore)) * 100),
      xpEarned: t.xpEarned,
      submittedAt: t.submittedAt,
    }));

  const subjects = Array.from(new Set(questionStore.map((q) => q.subject)));
  const grades = Array.from(new Set(questionStore.map((q) => q.grade)));
  const chaptersBySubject: Record<string, string[]> = {};
  for (const q of questionStore) {
    chaptersBySubject[q.subject] = chaptersBySubject[q.subject] ?? [];
    if (!chaptersBySubject[q.subject].includes(q.chapter)) {
      chaptersBySubject[q.subject].push(q.chapter);
    }
  }

  return {
    inProgressTests,
    testHistory,
    stats: {
      totalXp: stats.totalXp,
      bestScorePercent: stats.bestScorePercent,
      achievements: stats.achievements,
      difficultTopics: stats.difficultTopics,
      dailyChallengeCompletedToday: stats.dailyChallengeDates.includes(today),
    },
    questionBankSummary: {
      totalQuestions: questionStore.length,
      previousYearCount: questionStore.filter((q) => q.isPreviousYear).length,
      subjects,
      grades,
      chaptersBySubject,
    },
  };
}
