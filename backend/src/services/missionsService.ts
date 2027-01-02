import crypto from 'crypto';

import { AiProviderError, generateAiResponse, getAiStatus } from './aiProviderService';
import { emitCentralNotification } from './notificationService';
import { awardProgressionEvent } from './rankEngineService';
import { getWorkspace as getScrollsWorkspace } from './scrollsService';

export type MissionDifficulty = 'easy' | 'medium' | 'hard';
export type MissionPriority = 'low' | 'medium' | 'high';
export type MissionStatus = 'pending' | 'in_progress' | 'completed';

export interface StudyMission {
  id: string;
  ownerKey: string;
  planId: string | null;
  title: string;
  subject: string;
  chapter: string;
  topic: string;
  description: string;
  durationMinutes: number;
  difficulty: MissionDifficulty;
  priority: MissionPriority;
  dueDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  status: MissionStatus;
  xpReward: number;
  xpAwarded: boolean;
  sourceModule: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlan {
  id: string;
  ownerKey: string;
  title: string;
  grade: string;
  board: string;
  subjects: string[];
  topics: string[];
  goals: string;
  availableDailyMinutes: number;
  preferredDays: string[];
  examDates: string;
  revisionNeeds: string;
  aiSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSessionRecord {
  id: string;
  ownerKey: string;
  missionId: string | null;
  missionTitle: string;
  durationMinutes: number;
  actualSeconds: number;
  completed: boolean;
  startedAt: string;
  endedAt: string;
}

export interface MissionPreferences {
  breakIntervalMinutes: number;
  breakDurationMinutes: number;
  dailyLimitMinutes: number;
}

export interface AdaptiveInsights {
  unfinishedCount: number;
  missedCount: number;
  difficultTopics: string[];
  masteredTopics: string[];
  recommendation: string;
}

export interface SubjectProgressItem {
  subject: string;
  completed: number;
  total: number;
  percent: number;
}

export interface ProgressOverview {
  totalXp: number;
  level: number;
  shinobiRank: string;
  missionsCompleted: number;
  totalMissions: number;
  focusSessionsCompleted: number;
  totalFocusMinutes: number;
  weeklyConsistencyDays: number;
  subjectProgress: SubjectProgressItem[];
}

export class MissionOverlapError extends Error {
  status = 409;
  constructor(message: string) {
    super(message);
    this.name = 'MissionOverlapError';
  }
}

const missionsStore = new Map<string, StudyMission[]>();
const plansStore = new Map<string, StudyPlan[]>();
const focusStore = new Map<string, FocusSessionRecord[]>();
const prefsStore = new Map<string, MissionPreferences>();
const xpStore = new Map<string, number>();

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseDate: string, offsetDays: number): string {
  const d = new Date(`${baseDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return 16 * 60;
  }
  return h * 60 + m;
}

function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getOwnerMissions(ownerKey: string): StudyMission[] {
  let list = missionsStore.get(ownerKey);
  if (!list) {
    list = [];
    missionsStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerPlans(ownerKey: string): StudyPlan[] {
  let list = plansStore.get(ownerKey);
  if (!list) {
    list = [];
    plansStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerFocusSessions(ownerKey: string): FocusSessionRecord[] {
  let list = focusStore.get(ownerKey);
  if (!list) {
    list = [];
    focusStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerPreferences(ownerKey: string): MissionPreferences {
  let prefs = prefsStore.get(ownerKey);
  if (!prefs) {
    prefs = {
      breakIntervalMinutes: 25,
      breakDurationMinutes: 5,
      dailyLimitMinutes: 180,
    };
    prefsStore.set(ownerKey, prefs);
  }
  return prefs;
}

function findOverlap(
  missions: StudyMission[],
  dueDate: string,
  startMin: number,
  endMin: number,
  ignoreId?: string
): StudyMission | null {
  for (const m of missions) {
    if (ignoreId && m.id === ignoreId) continue;
    if (m.dueDate !== dueDate) continue;
    const mStart = parseTimeToMinutes(m.startTime);
    const mEnd = parseTimeToMinutes(m.endTime);
    if (startMin < mEnd && endMin > mStart) {
      return m;
    }
  }
  return null;
}

function findNextAvailableSlot(
  missions: StudyMission[],
  dueDate: string,
  durationMinutes: number,
  preferredStartMin = 16 * 60
): { startTime: string; endTime: string } | null {
  const safeDuration = Math.max(10, Math.min(240, durationMinutes));
  for (let start = preferredStartMin; start + safeDuration <= 22 * 60; start += 15) {
    const end = start + safeDuration;
    if (!findOverlap(missions, dueDate, start, end)) {
      return { startTime: minutesToTime(start), endTime: minutesToTime(end) };
    }
  }
  for (let start = 7 * 60; start + safeDuration <= preferredStartMin; start += 15) {
    const end = start + safeDuration;
    if (!findOverlap(missions, dueDate, start, end)) {
      return { startTime: minutesToTime(start), endTime: minutesToTime(end) };
    }
  }
  return null;
}

function computeShinobiRank(xp: number): { level: number; shinobiRank: string } {
  const level = Math.max(1, Math.floor(xp / 500) + 1);
  if (xp >= 2500) return { level, shinobiRank: 'Kage Scholar' };
  if (xp >= 1500) return { level, shinobiRank: 'Jonin Tactician' };
  if (xp >= 750) return { level, shinobiRank: 'Chunin Strategist' };
  if (xp >= 250) return { level, shinobiRank: 'Genin Shinobi' };
  return { level, shinobiRank: 'Academy Student' };
}

export interface CreateMissionInput {
  planId?: string | null;
  title: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  description?: string;
  durationMinutes?: number;
  difficulty?: MissionDifficulty;
  priority?: MissionPriority;
  dueDate?: string;
  startTime?: string;
  xpReward?: number;
  sourceModule?: string;
}

export function createMission(ownerKey: string, input: CreateMissionInput): StudyMission {
  const missions = getOwnerMissions(ownerKey);
  const dueDate = input.dueDate || todayIsoDate();
  const durationMinutes = Math.max(10, Math.min(240, input.durationMinutes ?? 30));
  const startTime = input.startTime || '16:00';
  const startMin = parseTimeToMinutes(startTime);
  const endMin = Math.min(23 * 60 + 59, startMin + durationMinutes);
  const endTime = minutesToTime(endMin);

  const conflict = findOverlap(missions, dueDate, startMin, endMin);
  if (conflict) {
    throw new MissionOverlapError(
      `Time slot ${startTime}-${endTime} on ${dueDate} overlaps with "${conflict.title}" (${conflict.startTime}-${conflict.endTime}).`
    );
  }

  const now = new Date().toISOString();
  const difficulty = input.difficulty ?? 'medium';
  const defaultXp = difficulty === 'hard' ? 90 : difficulty === 'medium' ? 60 : 40;

  const mission: StudyMission = {
    id: crypto.randomUUID(),
    ownerKey,
    planId: input.planId ?? null,
    title: input.title.trim(),
    subject: input.subject?.trim() || 'General',
    chapter: input.chapter?.trim() || '',
    topic: input.topic?.trim() || '',
    description: input.description?.trim() || '',
    durationMinutes,
    difficulty,
    priority: input.priority ?? 'medium',
    dueDate,
    startTime,
    endTime,
    status: 'pending',
    xpReward: Math.max(10, Math.min(500, input.xpReward ?? defaultXp)),
    xpAwarded: false,
    sourceModule: input.sourceModule?.trim() || 'shinobi-missions',
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  missions.unshift(mission);
  return mission;
}

export function updateMission(
  ownerKey: string,
  missionId: string,
  patch: Partial<CreateMissionInput> & { status?: MissionStatus }
): StudyMission | null {
  const missions = getOwnerMissions(ownerKey);
  const target = missions.find((m) => m.id === missionId);
  if (!target) return null;

  const nextDueDate = patch.dueDate ?? target.dueDate;
  const nextDuration = Math.max(10, Math.min(240, patch.durationMinutes ?? target.durationMinutes));
  const nextStartTime = patch.startTime ?? target.startTime;
  const startMin = parseTimeToMinutes(nextStartTime);
  const endMin = Math.min(23 * 60 + 59, startMin + nextDuration);
  const nextEndTime = minutesToTime(endMin);

  const conflict = findOverlap(missions, nextDueDate, startMin, endMin, target.id);
  if (conflict) {
    throw new MissionOverlapError(
      `Time slot ${nextStartTime}-${nextEndTime} on ${nextDueDate} overlaps with "${conflict.title}" (${conflict.startTime}-${conflict.endTime}).`
    );
  }

  target.title = patch.title?.trim() || target.title;
  target.subject = patch.subject?.trim() ?? target.subject;
  target.chapter = patch.chapter?.trim() ?? target.chapter;
  target.topic = patch.topic?.trim() ?? target.topic;
  target.description = patch.description?.trim() ?? target.description;
  target.durationMinutes = nextDuration;
  target.difficulty = patch.difficulty ?? target.difficulty;
  target.priority = patch.priority ?? target.priority;
  target.dueDate = nextDueDate;
  target.startTime = nextStartTime;
  target.endTime = nextEndTime;
  if (patch.status && patch.status !== 'completed') {
    target.status = patch.status;
  }
  if (typeof patch.xpReward === 'number') {
    target.xpReward = Math.max(10, Math.min(500, patch.xpReward));
  }
  target.updatedAt = new Date().toISOString();
  return target;
}

export function rescheduleMission(
  ownerKey: string,
  missionId: string,
  dueDate: string,
  startTime: string
): StudyMission | null {
  return updateMission(ownerKey, missionId, { dueDate, startTime });
}

export function deleteMission(ownerKey: string, missionId: string): boolean {
  const missions = getOwnerMissions(ownerKey);
  const idx = missions.findIndex((m) => m.id === missionId);
  if (idx === -1) return false;
  missions.splice(idx, 1);
  return true;
}

export async function completeMission(
  ownerKey: string,
  missionId: string,
  authUserId?: string
): Promise<{ mission: StudyMission; xpAwardedNow: number; totalXp: number } | null> {
  const missions = getOwnerMissions(ownerKey);
  const target = missions.find((m) => m.id === missionId);
  if (!target) return null;

  let xpAwardedNow = 0;
  if (!target.xpAwarded) {
    xpAwardedNow = target.xpReward;
    target.xpAwarded = true;
    const prevXp = xpStore.get(ownerKey) ?? 0;
    xpStore.set(ownerKey, prevXp + xpAwardedNow);

    await awardProgressionEvent(ownerKey, {
      idempotencyKey: `mission:${missionId}`,
      sourceModule: 'shinobi-missions',
      activityType: 'mission_complete',
      xpAmount: xpAwardedNow,
      description: `Completed mission: ${target.title}`,
      authUserId,
    });

    emitCentralNotification(ownerKey, {
      category: 'mission_update',
      title: 'Mission Completed!',
      message: `Completed "${target.title}" (+${xpAwardedNow} XP).`,
      sourceModule: 'shinobi-missions',
      dedupeKey: `mission-complete-${missionId}`,
    });
  }

  target.status = 'completed';
  target.completedAt = target.completedAt ?? new Date().toISOString();
  target.updatedAt = new Date().toISOString();

  return {
    mission: target,
    xpAwardedNow,
    totalXp: xpStore.get(ownerKey) ?? 0,
  };
}

export function recordFocusSession(
  ownerKey: string,
  input: {
    missionId?: string | null;
    missionTitle: string;
    durationMinutes: number;
    actualSeconds: number;
    completed: boolean;
  }
): FocusSessionRecord {
  const sessions = getOwnerFocusSessions(ownerKey);
  const now = new Date().toISOString();
  const record: FocusSessionRecord = {
    id: crypto.randomUUID(),
    ownerKey,
    missionId: input.missionId ?? null,
    missionTitle: input.missionTitle.trim() || 'Focused Study Session',
    durationMinutes: Math.max(1, Math.min(240, input.durationMinutes)),
    actualSeconds: Math.max(0, input.actualSeconds),
    completed: input.completed,
    startedAt: now,
    endedAt: now,
  };
  sessions.unshift(record);
  return record;
}

export function updatePreferences(
  ownerKey: string,
  patch: Partial<MissionPreferences>
): MissionPreferences {
  const current = getOwnerPreferences(ownerKey);
  const next: MissionPreferences = {
    breakIntervalMinutes: Math.max(10, Math.min(90, patch.breakIntervalMinutes ?? current.breakIntervalMinutes)),
    breakDurationMinutes: Math.max(3, Math.min(30, patch.breakDurationMinutes ?? current.breakDurationMinutes)),
    dailyLimitMinutes: Math.max(30, Math.min(480, patch.dailyLimitMinutes ?? current.dailyLimitMinutes)),
  };
  prefsStore.set(ownerKey, next);
  return next;
}

export interface GenerateStudyPlanInput {
  grade: string;
  board: string;
  subjects: string[];
  topics: string[];
  goals: string;
  availableDailyMinutes: number;
  preferredDays: string[];
  examDates?: string;
  revisionNeeds?: string;
}

interface AiGeneratedMissionRaw {
  title?: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  description?: string;
  durationMinutes?: number;
  difficulty?: MissionDifficulty;
  priority?: MissionPriority;
  dayOffset?: number;
}

export async function generateAiStudyPlan(
  ownerKey: string,
  input: GenerateStudyPlanInput
): Promise<{ plan: StudyPlan; missions: StudyMission[] }> {
  const existingMissions = getOwnerMissions(ownerKey);
  const scrolls = getScrollsWorkspace(ownerKey);
  const difficultTopics = scrolls.flashcards
    .filter((c) => c.status === 'needs_revision' || c.difficulty === 'difficult')
    .slice(0, 4)
    .map((c) => `${c.subject}: ${c.chapter}`);

  const dailyMinutes = Math.max(30, Math.min(300, input.availableDailyMinutes));
  const prompt = [
    `Create a realistic 5-day personalized study plan in JSON format for a ${input.grade} (${input.board}) student.`,
    `Subjects: ${input.subjects.join(', ')}.`,
    `Topics to cover: ${input.topics.join(', ')}.`,
    `Learning goals: ${input.goals}.`,
    `Available daily study time: ${dailyMinutes} minutes (must leave room for short breaks; never overload).`,
    `Preferred study days: ${input.preferredDays.join(', ') || 'Mon-Fri'}.`,
    input.examDates ? `Upcoming exam dates: ${input.examDates}.` : '',
    input.revisionNeeds ? `Revision requirements: ${input.revisionNeeds}.` : '',
    difficultTopics.length > 0 ? `Prioritize revision for difficult topics: ${difficultTopics.join('; ')}.` : '',
    `Return ONLY valid JSON with shape: {"summary":"short encouragement and break advice","missions":[{"title":"...","subject":"...","chapter":"...","topic":"...","description":"...","durationMinutes":30,"difficulty":"easy|medium|hard","priority":"low|medium|high","dayOffset":0}]} with 5 to 7 concise missions.`,
  ]
    .filter(Boolean)
    .join('\n');

  const aiResultText = !getAiStatus().configured ? JSON.stringify({
    summary: 'Five-day study template (AI unavailable). Take a five-minute break after each session.',
    missions: ['Recall key ideas', 'Work an example', 'Solve practice questions', 'Review mistakes', 'Take a timed quiz'].map((task, dayOffset) => {
      const subject = input.subjects[dayOffset % input.subjects.length] || 'General';
      const topic = input.topics[dayOffset % input.topics.length] || subject;
      return { title: `${task} — ${topic}`, subject, chapter: topic, topic, description: `${task} and check your notes. Goal: ${input.goals}`,
        durationMinutes: Math.min(45, dailyMinutes - 5), dayOffset, priority: 'medium', difficulty: 'medium' };
    }),
  }) : await generateAiResponse({
    message: prompt,
    mode: 'detailed',
    language: 'English',
    subject: input.subjects[0],
    student: {
      educationLevel: input.grade,
      educationBoard: input.board,
      subjects: input.subjects,
      learningGoals: [input.goals],
    },
  });

  let parsedSummary = 'Balanced Shinobi study schedule with built-in 5-minute recovery breaks.';
  let rawMissions: AiGeneratedMissionRaw[] = [];

  try {
    const cleaned = aiResultText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const jsonStart = cleaned.indexOf('{');
    const jsonEnd = cleaned.lastIndexOf('}');
    if (jsonStart !== -1 && jsonEnd > jsonStart) {
      const obj = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1)) as {
        summary?: string;
        missions?: AiGeneratedMissionRaw[];
      };
      if (obj.summary) parsedSummary = obj.summary;
      if (Array.isArray(obj.missions)) rawMissions = obj.missions;
    }
  } catch {
    throw new AiProviderError(
      'AI returned an unreadable study plan format. Please retry.',
      502,
      'AI_PARSE_ERROR'
    );
  }

  if (rawMissions.length === 0) {
    throw new AiProviderError(
      'AI did not generate any study missions. Please add more topic details and try again.',
      502,
      'AI_EMPTY_PLAN'
    );
  }

  const now = new Date().toISOString();
  const plan: StudyPlan = {
    id: crypto.randomUUID(),
    ownerKey,
    title: `${input.grade} ${input.subjects[0] || 'Shinobi'} Study Plan`,
    grade: input.grade,
    board: input.board,
    subjects: input.subjects,
    topics: input.topics,
    goals: input.goals,
    availableDailyMinutes: dailyMinutes,
    preferredDays: input.preferredDays,
    examDates: input.examDates ?? '',
    revisionNeeds: input.revisionNeeds ?? '',
    aiSummary: parsedSummary,
    createdAt: now,
    updatedAt: now,
  };

  getOwnerPlans(ownerKey).unshift(plan);

  const today = todayIsoDate();
  const createdMissions: StudyMission[] = [];

  for (const item of rawMissions.slice(0, 7)) {
    const dayOffset = Math.max(0, Math.min(6, Number(item.dayOffset ?? 0)));
    const targetDate = addDaysIso(today, dayOffset);
    const duration = Math.max(15, Math.min(Math.min(90, dailyMinutes), Number(item.durationMinutes ?? 30)));
    const slot = findNextAvailableSlot(existingMissions, targetDate, duration);
    if (!slot) continue;

    const difficulty: MissionDifficulty =
      item.difficulty === 'easy' || item.difficulty === 'hard' ? item.difficulty : 'medium';
    const priority: MissionPriority =
      item.priority === 'low' || item.priority === 'high' ? item.priority : 'medium';

    const created = createMission(ownerKey, {
      planId: plan.id,
      title: item.title?.trim() || `${item.subject || input.subjects[0] || 'Study'} Session`,
      subject: item.subject?.trim() || input.subjects[0] || 'General',
      chapter: item.chapter?.trim() || '',
      topic: item.topic?.trim() || input.topics[0] || '',
      description: item.description?.trim() || 'Follow your AI study plan with a 5-minute break afterward.',
      durationMinutes: duration,
      difficulty,
      priority,
      dueDate: targetDate,
      startTime: slot.startTime,
      sourceModule: 'ai-study-planner',
    });
    createdMissions.push(created);
  }

  return { plan, missions: createdMissions };
}

export function applyAdaptiveReplan(ownerKey: string): {
  rescheduled: StudyMission[];
  addedRevision: StudyMission | null;
} {
  const missions = getOwnerMissions(ownerKey);
  const today = todayIsoDate();
  const missed = missions.filter((m) => m.status !== 'completed' && m.dueDate < today);
  const rescheduled: StudyMission[] = [];

  for (let i = 0; i < missed.length; i++) {
    const mission = missed[i];
    const targetDate = addDaysIso(today, i % 3);
    const slot = findNextAvailableSlot(missions, targetDate, mission.durationMinutes);
    if (slot) {
      mission.dueDate = targetDate;
      mission.startTime = slot.startTime;
      mission.endTime = slot.endTime;
      mission.updatedAt = new Date().toISOString();
      rescheduled.push(mission);
    }
  }

  let addedRevision: StudyMission | null = null;
  const scrolls = getScrollsWorkspace(ownerKey);
  const hardCard = scrolls.flashcards.find(
    (c) => c.status === 'needs_revision' || c.difficulty === 'difficult'
  );
  if (hardCard) {
    const hasRevisionAlready = missions.some(
      (m) => m.status !== 'completed' && m.title.toLowerCase().includes(hardCard.chapter.toLowerCase())
    );
    if (!hasRevisionAlready) {
      const slot = findNextAvailableSlot(missions, today, 25);
      if (slot) {
        addedRevision = createMission(ownerKey, {
          title: `Revise ${hardCard.chapter || hardCard.subject}`,
          subject: hardCard.subject,
          chapter: hardCard.chapter,
          topic: hardCard.question.slice(0, 60),
          description: 'Adaptive revision mission scheduled for a topic flagged in Scrolls of Knowledge.',
          durationMinutes: 25,
          difficulty: 'medium',
          priority: 'high',
          dueDate: today,
          startTime: slot.startTime,
          sourceModule: 'adaptive-planner',
        });
      }
    }
  }

  return { rescheduled, addedRevision };
}

export function getMissionsWorkspace(ownerKey: string) {
  const missions = getOwnerMissions(ownerKey);
  const plans = getOwnerPlans(ownerKey);
  const focusSessions = getOwnerFocusSessions(ownerKey);
  const preferences = getOwnerPreferences(ownerKey);
  const scrolls = getScrollsWorkspace(ownerKey);
  const today = todayIsoDate();

  const todayMissions = missions
    .filter((m) => m.dueDate === today && m.status !== 'completed')
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const upcomingMissions = missions
    .filter((m) => m.dueDate > today && m.status !== 'completed')
    .sort((a, b) => (a.dueDate === b.dueDate ? a.startTime.localeCompare(b.startTime) : a.dueDate.localeCompare(b.dueDate)));

  const missedMissions = missions
    .filter((m) => m.dueDate < today && m.status !== 'completed')
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  const completedMissions = missions
    .filter((m) => m.status === 'completed')
    .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));

  const difficultTopics = Array.from(
    new Set([
      ...scrolls.flashcards
        .filter((c) => c.status === 'needs_revision' || c.difficulty === 'difficult')
        .map((c) => `${c.subject}: ${c.chapter || 'Core Concept'}`),
      ...missedMissions.map((m) => `${m.subject}: ${m.chapter || m.title}`),
    ])
  ).slice(0, 6);

  const masteredTopics = Array.from(
    new Set(
      scrolls.flashcards
        .filter((c) => c.status === 'understood')
        .map((c) => `${c.subject}: ${c.chapter || 'Core Concept'}`)
    )
  ).slice(0, 6);

  const unfinishedCount = todayMissions.length + missedMissions.length;
  let recommendation =
    'Your Shinobi schedule is balanced. Stay hydrated and take a 5-minute break after each focus block.';
  if (missedMissions.length > 0) {
    recommendation = `You have ${missedMissions.length} unfinished mission(s) from earlier days. No penalty — use Adaptive Replan to move them into open slots.`;
  } else if (difficultTopics.length > 0) {
    recommendation = `Adaptive Planner noticed "${difficultTopics[0]}" needs extra review. Consider adding a 25-minute revision mission.`;
  }

  const subjectMap = new Map<string, { completed: number; total: number }>();
  for (const m of missions) {
    const entry = subjectMap.get(m.subject) ?? { completed: 0, total: 0 };
    entry.total += 1;
    if (m.status === 'completed') entry.completed += 1;
    subjectMap.set(m.subject, entry);
  }

  const subjectProgress: SubjectProgressItem[] = Array.from(subjectMap.entries()).map(
    ([subject, stats]) => ({
      subject,
      completed: stats.completed,
      total: stats.total,
      percent: Math.round((stats.completed / Math.max(1, stats.total)) * 100),
    })
  );

  const consistencyDates = new Set(
    completedMissions.map((m) => (m.completedAt ?? m.updatedAt).slice(0, 10))
  );

  const totalXp = xpStore.get(ownerKey) ?? 0;
  const { level, shinobiRank } = computeShinobiRank(totalXp);

  const progressOverview: ProgressOverview = {
    totalXp,
    level,
    shinobiRank,
    missionsCompleted: completedMissions.length,
    totalMissions: missions.length,
    focusSessionsCompleted: focusSessions.filter((s) => s.completed).length,
    totalFocusMinutes: Math.round(
      focusSessions.reduce((acc, s) => acc + s.actualSeconds, 0) / 60
    ),
    weeklyConsistencyDays: consistencyDates.size,
    subjectProgress,
  };

  return {
    missions,
    todayMissions,
    upcomingMissions,
    missedMissions,
    completedMissions,
    studyPlans: plans,
    focusSessions,
    preferences,
    adaptiveInsights: {
      unfinishedCount,
      missedCount: missedMissions.length,
      difficultTopics,
      masteredTopics,
      recommendation,
    } satisfies AdaptiveInsights,
    progressOverview,
  };
}
