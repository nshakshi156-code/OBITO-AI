import crypto from 'crypto';

import {
  ENTRANCE_EXAM_CATALOG,
  EXAM_CATEGORIES,
  VERIFIED_PYQ_BANK,
} from '../data/hokageExamCatalog';
import { AiProviderError, generateAiResponse, getAiStatus } from './aiProviderService';
import { createTestSession, getTsukuyomiWorkspace } from './tsukuyomiService';

export interface HokageRoadmapTask {
  title: string;
  subject: string;
  durationMinutes: number;
}

export interface HokageRoadmap {
  id: string;
  ownerKey: string;
  examId: string;
  examName: string;
  grade: string;
  availableHoursPerWeek: number;
  targetDate: string;
  roadmapText: string;
  tasks: HokageRoadmapTask[];
  createdAt: string;
}

interface HokageOwnerProfile {
  targetExamIds: string[];
  customExamDates: Record<string, string>; // examId -> YYYY-MM-DD
  completedSyllabusTopics: string[];
}

const profileStore = new Map<string, HokageOwnerProfile>();
const roadmapStore = new Map<string, HokageRoadmap[]>();

function getOwnerProfile(ownerKey: string): HokageOwnerProfile {
  let profile = profileStore.get(ownerKey);
  if (!profile) {
    profile = {
      targetExamIds: ['jee-main'],
      customExamDates: {},
      completedSyllabusTopics: [],
    };
    profileStore.set(ownerKey, profile);
  }
  return profile;
}

function getOwnerRoadmaps(ownerKey: string): HokageRoadmap[] {
  let list = roadmapStore.get(ownerKey);
  if (!list) {
    list = [];
    roadmapStore.set(ownerKey, list);
  }
  return list;
}

function daysUntil(dateIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;
  const target = new Date(`${dateIso}T00:00:00Z`).getTime();
  const now = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`).getTime();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function getHokageWorkspace(ownerKey: string) {
  const profile = getOwnerProfile(ownerKey);
  const roadmaps = getOwnerRoadmaps(ownerKey);
  const tsukuyomi = getTsukuyomiWorkspace(ownerKey);

  const targetExams = ENTRANCE_EXAM_CATALOG.filter((e) => profile.targetExamIds.includes(e.id));

  const syllabusProgressByExam: Record<
    string,
    { completed: number; total: number; percent: number }
  > = {};
  for (const exam of ENTRANCE_EXAM_CATALOG) {
    const allTopicIds = exam.syllabus.flatMap((s) =>
      s.chapters.flatMap((c) => c.topics.map((t) => t.id))
    );
    const done = allTopicIds.filter((id) => profile.completedSyllabusTopics.includes(id)).length;
    syllabusProgressByExam[exam.id] = {
      completed: done,
      total: allTopicIds.length,
      percent: Math.round((done / Math.max(1, allTopicIds.length)) * 100),
    };
  }

  const examTracker = targetExams.map((exam) => {
    const customDate = profile.customExamDates[exam.id] || '';
    const daysRemaining = customDate ? daysUntil(customDate) : null;
    return {
      examId: exam.id,
      examName: exam.shortName,
      targetDate: customDate,
      daysRemaining,
      syllabusProgress: syllabusProgressByExam[exam.id],
      officialWebsite: exam.officialWebsite,
      lastVerifiedDate: exam.lastVerifiedDate,
      verificationStatus: exam.verificationStatus,
    };
  });

  const notifications = targetExams.map((exam) => ({
    id: `notif-${exam.id}`,
    examName: exam.shortName,
    message: `${exam.shortName}: ${exam.importantDatesNote}`,
    source: exam.officialSource,
    officialWebsite: exam.officialWebsite,
    lastVerifiedDate: exam.lastVerifiedDate,
  }));

  return {
    categories: EXAM_CATEGORIES,
    exams: ENTRANCE_EXAM_CATALOG,
    targetExamIds: profile.targetExamIds,
    customExamDates: profile.customExamDates,
    completedSyllabusTopics: profile.completedSyllabusTopics,
    syllabusProgressByExam,
    examTracker,
    pyqBank: VERIFIED_PYQ_BANK,
    roadmaps,
    mockHistory: tsukuyomi.testHistory,
    difficultTopics: tsukuyomi.stats.difficultTopics,
    notifications,
  };
}

export function toggleTargetExam(ownerKey: string, examId: string) {
  const examExists = ENTRANCE_EXAM_CATALOG.some((e) => e.id === examId);
  if (!examExists) return null;
  const profile = getOwnerProfile(ownerKey);
  if (profile.targetExamIds.includes(examId)) {
    profile.targetExamIds = profile.targetExamIds.filter((id) => id !== examId);
  } else {
    profile.targetExamIds = [...profile.targetExamIds, examId];
  }
  return profile.targetExamIds;
}

export function setCustomExamDate(ownerKey: string, examId: string, examDate: string) {
  const examExists = ENTRANCE_EXAM_CATALOG.some((e) => e.id === examId);
  if (!examExists) return null;
  const profile = getOwnerProfile(ownerKey);
  profile.customExamDates = { ...profile.customExamDates, [examId]: examDate };
  return profile.customExamDates;
}

export function toggleSyllabusTopic(ownerKey: string, topicId: string) {
  const profile = getOwnerProfile(ownerKey);
  if (profile.completedSyllabusTopics.includes(topicId)) {
    profile.completedSyllabusTopics = profile.completedSyllabusTopics.filter((id) => id !== topicId);
  } else {
    profile.completedSyllabusTopics = [...profile.completedSyllabusTopics, topicId];
  }
  return profile.completedSyllabusTopics;
}

export async function generatePreparationRoadmap(
  ownerKey: string,
  input: {
    examId: string;
    grade: string;
    availableHoursPerWeek: number;
    targetDate?: string;
  }
): Promise<HokageRoadmap> {
  const exam = ENTRANCE_EXAM_CATALOG.find((e) => e.id === input.examId);
  if (!exam) {
    throw new AiProviderError('Selected examination not found.', 404, 'EXAM_NOT_FOUND');
  }
  const profile = getOwnerProfile(ownerKey);
  const tsukuyomi = getTsukuyomiWorkspace(ownerKey);

  const allTopics = exam.syllabus.flatMap((s) =>
    s.chapters.flatMap((c) => c.topics.map((t) => ({ id: t.id, name: t.name, subject: s.subject })))
  );
  const remainingTopics = allTopics.filter((t) => !profile.completedSyllabusTopics.includes(t.id));

  const prompt = [
    `Create a realistic entrance exam preparation roadmap for ${exam.name} (${exam.shortName}).`,
    `Student Grade: ${input.grade}. Available study time: ${input.availableHoursPerWeek} hours/week.`,
    input.targetDate ? `Student's target exam date: ${input.targetDate}.` : '',
    `Remaining syllabus topics: ${remainingTopics.map((t) => `${t.subject}: ${t.name}`).join('; ') || 'Full syllabus revision'}.`,
    tsukuyomi.stats.difficultTopics.length > 0
      ? `Difficult topics from mock tests: ${tsukuyomi.stats.difficultTopics.join(', ')}.`
      : '',
    `Never guarantee rank/selection or invent official exam dates.`,
    `Return ONLY valid JSON: {"roadmapText":"clear phase-by-phase strategy","tasks":[{"title":"...","subject":"...","durationMinutes":45}]} with 4-6 actionable study tasks.`,
  ]
    .filter(Boolean)
    .join('\n');

  let aiText = '';
  try {
    aiText = !getAiStatus().configured ? JSON.stringify({
      roadmapText: `Study guide (AI unavailable) — ${exam.name}. Use your ${input.availableHoursPerWeek} weekly hours to alternate syllabus review with timed practice. Revisit missed questions the next day.`,
      tasks: (remainingTopics.length ? remainingTopics : allTopics).slice(0, 4).map(t => ({
        title: `Review ${t.name} and solve three practice questions`, subject: t.subject,
        durationMinutes: Math.min(60, Math.floor(input.availableHoursPerWeek * 15)),
      })),
    }) : await generateAiResponse({
      message: prompt,
      mode: 'detailed',
      language: 'English',
    });
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to reach AI provider for roadmap generation.', 502, 'AI_NETWORK_ERROR');
  }

  let roadmapText = `Structured preparation roadmap for ${exam.shortName} (${input.availableHoursPerWeek} hrs/week).`;
  let tasks: HokageRoadmapTask[] = [];

  try {
    const cleaned = aiText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const s = cleaned.indexOf('{');
    const e = cleaned.lastIndexOf('}');
    if (s !== -1 && e > s) {
      const obj = JSON.parse(cleaned.slice(s, e + 1)) as {
        roadmapText?: string;
        tasks?: HokageRoadmapTask[];
      };
      if (obj.roadmapText) roadmapText = obj.roadmapText;
      if (Array.isArray(obj.tasks)) {
        tasks = obj.tasks
          .filter((t) => t.title)
          .slice(0, 6)
          .map((t) => ({
            title: String(t.title),
            subject: String(t.subject || exam.subjects[0] || 'General'),
            durationMinutes: Math.max(15, Math.min(120, Number(t.durationMinutes) || 45)),
          }));
      }
    }
  } catch {
    roadmapText = aiText;
  }

  if (tasks.length === 0) {
    tasks = remainingTopics.slice(0, 4).map((t) => ({
      title: `Master ${t.name}`,
      subject: t.subject,
      durationMinutes: 45,
    }));
  }

  const roadmap: HokageRoadmap = {
    id: crypto.randomUUID(),
    ownerKey,
    examId: exam.id,
    examName: exam.shortName,
    grade: input.grade,
    availableHoursPerWeek: input.availableHoursPerWeek,
    targetDate: input.targetDate || profile.customExamDates[exam.id] || '',
    roadmapText,
    tasks,
    createdAt: new Date().toISOString(),
  };

  getOwnerRoadmaps(ownerKey).unshift(roadmap);
  return roadmap;
}

export async function launchExamMockTest(
  ownerKey: string,
  input: {
    examId: string;
    testType: 'subject' | 'chapter' | 'full_mock' | 'pyq';
    subject?: string;
    chapter?: string;
  }
) {
  const exam = ENTRANCE_EXAM_CATALOG.find((e) => e.id === input.examId);
  if (!exam) return null;

  return createTestSession(ownerKey, {
    title: `${exam.shortName} ${input.testType.replace('_', ' ').toUpperCase()}${
      input.subject ? ` (${input.subject})` : ''
    }`,
    category:
      input.testType === 'full_mock'
        ? 'mock'
        : input.testType === 'pyq'
          ? 'pyq'
          : input.testType === 'chapter'
            ? 'chapter'
            : 'subject',
    mode: input.testType === 'pyq' ? 'practice' : 'exam',
    subject: input.subject,
    chapter: input.chapter,
    difficulty: 'mixed',
    questionCount: input.testType === 'full_mock' ? 10 : 6,
    timeLimitMinutes: input.testType === 'full_mock' ? 20 : 12,
  });
}

export async function askAiExamCoach(
  ownerKey: string,
  input: {
    examId: string;
    coachMode:
      | 'concepts'
      | 'mistakes'
      | 'weak_chapters'
      | 'revision_schedule'
      | 'progress_report';
    customQuestion?: string;
  }
) {
  const exam = ENTRANCE_EXAM_CATALOG.find((e) => e.id === input.examId);
  if (!exam) {
    throw new AiProviderError('Selected examination not found.', 404, 'EXAM_NOT_FOUND');
  }
  const profile = getOwnerProfile(ownerKey);
  const tsukuyomi = getTsukuyomiWorkspace(ownerKey);
  const doneCount = exam.syllabus
    .flatMap((s) => s.chapters.flatMap((c) => c.topics))
    .filter((t) => profile.completedSyllabusTopics.includes(t.id)).length;
  const totalCount = exam.syllabus.flatMap((s) => s.chapters.flatMap((c) => c.topics)).length;

  const prompt = [
    `You are Hokage AI Exam Coach advising a student preparing for ${exam.name} (${exam.shortName}).`,
    `Official Source: ${exam.officialSource} (${exam.officialWebsite}).`,
    `Syllabus Progress: ${doneCount}/${totalCount} topics completed.`,
    `Recent Mock Tests: ${tsukuyomi.testHistory.length} completed, Best Accuracy: ${tsukuyomi.stats.bestScorePercent}%.`,
    tsukuyomi.stats.difficultTopics.length > 0
      ? `Weak/Difficult Topics: ${tsukuyomi.stats.difficultTopics.join(', ')}.`
      : '',
    `Coaching Focus: ${input.coachMode.replace('_', ' ')}.`,
    input.customQuestion ? `Student Question: ${input.customQuestion}` : '',
    `Provide clear, accurate, step-by-step guidance. Never guarantee exam rank/selection or fabricate official exam dates.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = !getAiStatus().configured ? [
      `Progress review (AI unavailable) — ${doneCount} of ${totalCount} ${exam.shortName} topics complete.`,
      `Practice ${tsukuyomi.stats.difficultTopics[0] || 'an unfinished syllabus topic'} for 20 minutes. Check each mistake against your notes and retry it tomorrow.`,
    ].join(' ') : await generateAiResponse({
      message: prompt,
      mode: 'detailed',
      language: 'English',
    });

    return { response };
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to reach AI provider for exam coaching.', 502, 'AI_NETWORK_ERROR');
  }
}
