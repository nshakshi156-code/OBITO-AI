import crypto from 'crypto';

import { awardProgressionEvent, getRankWorkspace } from './rankEngineService';
import { getTsukuyomiWorkspace } from './tsukuyomiService';

export type LeaderboardCategory =
  | 'weekly_learning'
  | 'monthly_achievement'
  | 'subject_mastery'
  | 'quiz_performance'
  | 'coding_challenge'
  | 'robotics_challenge'
  | 'personal_improvement'
  | 'personal_best';

export type ChallengeCategory =
  | 'Daily Knowledge'
  | 'Weekly Shinobi'
  | 'Mathematics'
  | 'Science'
  | 'Coding'
  | 'Robotics'
  | 'General Knowledge'
  | 'Subject Mastery'
  | 'Revision';

export interface ShinobiChallengeDef {
  id: string;
  category: ChallengeCategory;
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  subject: string;
  instructions: string;
  startDate: string;
  endDate: string;
  targetCount: number;
  xpReward: number;
  coinsReward: number;
}

export interface CompetitionTeam {
  id: string;
  name: string;
  inviteCode: string;
  moderatorKey: string;
  memberAliases: string[];
  groupMissionTitle: string;
  groupProgress: number;
  groupTarget: number;
  badges: string[];
  createdAt: string;
}

export interface ModerationReport {
  id: string;
  reporterKey: string;
  targetAlias: string;
  reason: string;
  status: 'pending' | 'reviewed';
  createdAt: string;
}

interface PrivacySettings {
  optedIn: boolean;
  leaderboardEnabled: boolean;
  pseudonymousAlias: string;
  blockedAliases: string[];
}

interface PersonalGoals {
  dailyTarget: number;
  dailyCompleted: number;
  weeklyTarget: number;
  weeklyCompleted: number;
  subjectGoal: string;
}

const ADJECTIVES = ['Crimson', 'Shadow', 'Astral', 'Cobalt', 'Obsidian', 'Silent', 'Swift'];
const NOUNS = ['Owl', 'Falcon', 'Fox', 'Wolf', 'Crane', 'Tiger', 'Lynx'];

export const SHINOBI_CHALLENGES: ShinobiChallengeDef[] = [
  { id: 'ch-daily-knowledge', category: 'Daily Knowledge', title: 'Daily Knowledge Spark', description: 'Complete 1 verified quiz or curriculum activity today.', difficulty: 'beginner', subject: 'General', instructions: 'Submit a practice quiz or lesson activity and log completion.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 1, xpReward: 50, coinsReward: 20 },
  { id: 'ch-weekly-shinobi', category: 'Weekly Shinobi', title: 'Weekly Shinobi Consistency', description: 'Complete 3 focused study or challenge steps this week.', difficulty: 'intermediate', subject: 'Multi-Subject', instructions: 'Stay consistent across 3 sessions without cramming.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 3, xpReward: 140, coinsReward: 55 },
  { id: 'ch-math', category: 'Mathematics', title: 'Quadratic & Algebra Mastery', description: 'Solve 2 Mathematics problem sets with >= 70% accuracy.', difficulty: 'intermediate', subject: 'Mathematics', instructions: 'Use Infinite Tsukuyomi or Equation Master, then verify.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 2, xpReward: 110, coinsReward: 45 },
  { id: 'ch-science', category: 'Science', title: 'Physics & Chemistry Explorer', description: 'Run 2 virtual experiments in Training Ground.', difficulty: 'beginner', subject: 'Science', instructions: 'Observe simulation outputs in Physics or Chemistry Lab.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 2, xpReward: 100, coinsReward: 40 },
  { id: 'ch-coding', category: 'Coding', title: 'Isolated Sandbox Sprint', description: 'Write and execute 2 Python or JavaScript programs.', difficulty: 'intermediate', subject: 'Computer Science', instructions: 'Test your code in Training Ground Coding Lab.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 2, xpReward: 120, coinsReward: 50 },
  { id: 'ch-robotics', category: 'Robotics', title: 'Autonomous Sensor Trial', description: 'Complete a Robotics Lab obstacle-avoidance simulation.', difficulty: 'advanced', subject: 'Robotics', instructions: 'Test ultrasonic & line-following logic in Robotics Lab.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 1, xpReward: 130, coinsReward: 55 },
  { id: 'ch-gk', category: 'General Knowledge', title: 'Academy Trivia Challenge', description: 'Score >= 60% in Academy General Knowledge.', difficulty: 'beginner', subject: 'General Knowledge', instructions: 'Play GK Trivia in Shinobi Arcade.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 1, xpReward: 70, coinsReward: 30 },
  { id: 'ch-mastery', category: 'Subject Mastery', title: 'Deep Subject Milestone', description: 'Complete 3 topic checkpoints in your target subject.', difficulty: 'advanced', subject: 'Core Subjects', instructions: 'Progress through School Curriculum or Shinobi Quest.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 3, xpReward: 160, coinsReward: 65 },
  { id: 'ch-revision', category: 'Revision', title: 'Flashcard & Scroll Recall', description: 'Revise 2 sets of notes or flashcards.', difficulty: 'beginner', subject: 'Revision', instructions: 'Use Scrolls of Knowledge Quick Revision mode.', startDate: '2026-01-01', endDate: '2027-12-31', targetCount: 2, xpReward: 85, coinsReward: 35 },
];

export const SEASONAL_EVENTS = [
  {
    id: 'season-1',
    name: 'Season 1: Awakening of Knowledge',
    theme: 'Crimson & Kamui Foundations',
    startDate: '2026-12-01',
    endDate: '2027-03-31',
    isActive: true,
    badgeReward: 'Season 1 Awakening Crest',
    missions: [
      { id: 'sm-1', title: 'Complete 2 Shinobi Challenges', target: 2 },
      { id: 'sm-2', title: 'Earn 200+ Seasonal XP', target: 200 },
    ],
  },
  {
    id: 'season-0',
    name: 'Pre-Season: Academy Founding',
    theme: 'Origins of the Shinobi Academy',
    startDate: '2026-09-01',
    endDate: '2026-11-30',
    isActive: false,
    badgeReward: 'Founding Initiate Seal',
    missions: [],
  },
];

const privacyStore = new Map<string, PrivacySettings>();
const challengeProgressStore = new Map<string, Record<string, { progress: number; completed: boolean; completedAt: string | null }>>();
const processedEventIds = new Map<string, Set<string>>();
const teamsStore: CompetitionTeam[] = [];
const reportsStore: ModerationReport[] = [];
const personalGoalsStore = new Map<string, PersonalGoals>();

function getPrivacy(ownerKey: string): PrivacySettings {
  let p = privacyStore.get(ownerKey);
  if (!p) {
    const hash = crypto.createHash('sha256').update(ownerKey).digest();
    const adj = ADJECTIVES[hash[0] % ADJECTIVES.length];
    const noun = NOUNS[hash[1] % NOUNS.length];
    const code = hash.toString('hex').slice(0, 4).toUpperCase();
    p = {
      optedIn: false, // Mandatory opt-in privacy default
      leaderboardEnabled: true,
      pseudonymousAlias: `${adj}${noun}-${code}`,
      blockedAliases: [],
    };
    privacyStore.set(ownerKey, p);
  }
  return p;
}

function getPersonalGoals(ownerKey: string): PersonalGoals {
  let g = personalGoalsStore.get(ownerKey);
  if (!g) {
    g = {
      dailyTarget: 2,
      dailyCompleted: 0,
      weeklyTarget: 8,
      weeklyCompleted: 0,
      subjectGoal: 'Mathematics',
    };
    personalGoalsStore.set(ownerKey, g);
  }
  return g;
}

function computeCategoryScore(ownerKey: string, category: LeaderboardCategory): number {
  const rankWs = getRankWorkspace(ownerKey);
  const tsukuyomi = getTsukuyomiWorkspace(ownerKey);
  const completedChallenges = Object.values(challengeProgressStore.get(ownerKey) ?? {}).filter(
    (c) => c.completed
  ).length;

  switch (category) {
    case 'weekly_learning':
      return rankWs.profile.totalXp;
    case 'monthly_achievement':
      return rankWs.achievements.filter((a) => a.completed).length * 100 + completedChallenges * 50;
    case 'subject_mastery':
      return rankWs.achievements.filter((a) => a.category === 'Learning' && a.completed).length * 120 + completedChallenges * 40;
    case 'quiz_performance':
      return tsukuyomi.stats.bestScorePercent;
    case 'coding_challenge':
      return rankWs.xpTransactions
        .filter((t) => t.sourceModule === 'training-ground' && t.activityType.includes('coding'))
        .reduce((acc, t) => acc + t.xpAmount, 0);
    case 'robotics_challenge':
      return rankWs.xpTransactions
        .filter((t) => t.sourceModule === 'training-ground' && t.activityType.includes('robotics'))
        .reduce((acc, t) => acc + t.xpAmount, 0);
    case 'personal_improvement':
      return Math.min(100, rankWs.profile.currentStreak * 15 + completedChallenges * 20);
    case 'personal_best':
      return Math.max(tsukuyomi.stats.bestScorePercent, rankWs.profile.totalXp);
  }
}

export function getLeaderboardWorkspace(
  ownerKey: string,
  category: LeaderboardCategory = 'weekly_learning',
  page = 1,
  pageSize = 10
) {
  const privacy = getPrivacy(ownerKey);
  const rankWs = getRankWorkspace(ownerKey);
  const goals = getPersonalGoals(ownerKey);
  const progressMap = challengeProgressStore.get(ownerKey) ?? {};

  const safePageSize = Math.max(1, Math.min(50, pageSize));
  const safePage = Math.max(1, page);

  // Build real leaderboard from opted-in users only (never fake bots, never blocked aliases, never exposes email/fullName/school)
  const allEntries: {
    position: number;
    alias: string;
    rankBadge: string;
    score: number;
    achievementsUnlocked: number;
    isCurrentUser: boolean;
  }[] = [];

  if (privacy.leaderboardEnabled) {
    const optedInOwners = Array.from(privacyStore.entries()).filter(
      ([, p]) => p.optedIn && p.leaderboardEnabled && !privacy.blockedAliases.includes(p.pseudonymousAlias)
    );

    const scored = optedInOwners
      .map(([oKey, p]) => {
        const oRankWs = getRankWorkspace(oKey);
        return {
          ownerKey: oKey,
          alias: p.pseudonymousAlias,
          rankBadge: oRankWs.profile.currentRank.name,
          achievementsUnlocked: oRankWs.achievements.filter((a) => a.completed).length,
          score: computeCategoryScore(oKey, category),
        };
      })
      .sort((a, b) => b.score - a.score);

    scored.forEach((item, idx) => {
      allEntries.push({
        position: idx + 1,
        alias: item.alias,
        rankBadge: item.rankBadge,
        score: item.score,
        achievementsUnlocked: item.achievementsUnlocked,
        isCurrentUser: item.ownerKey === ownerKey,
      });
    });
  }

  const currentUserEntry = allEntries.find((e) => e.isCurrentUser) ?? null;
  const totalEntries = allEntries.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / safePageSize));
  const clampedPage = Math.min(safePage, totalPages);
  const startIdx = (clampedPage - 1) * safePageSize;
  const entries = allEntries.slice(startIdx, startIdx + safePageSize);

  const challenges = SHINOBI_CHALLENGES.map((ch) => {
    const st = progressMap[ch.id] ?? { progress: 0, completed: false, completedAt: null };
    return { ...ch, ...st };
  });

  const completedChallengesCount = challenges.filter((c) => c.completed).length;
  const activeSeason = SEASONAL_EVENTS[0];

  return {
    privacy,
    category,
    entries,
    pagination: {
      page: clampedPage,
      pageSize: safePageSize,
      totalEntries,
      totalPages,
      hasMore: clampedPage < totalPages,
    },
    currentUserPosition: currentUserEntry?.position ?? null,
    currentUserScore: computeCategoryScore(ownerKey, category),
    challenges,
    personalGoals: {
      ...goals,
      encouragement:
        'Progress at your own pace — every verified step builds lasting mastery.',
    },
    teams: teamsStore.map((t) => ({
      id: t.id,
      name: t.name,
      inviteCode: t.memberAliases.includes(privacy.pseudonymousAlias) ? t.inviteCode : undefined,
      memberCount: t.memberAliases.length,
      memberAliases: t.memberAliases.filter((a) => !privacy.blockedAliases.includes(a)),
      groupMissionTitle: t.groupMissionTitle,
      groupProgress: t.groupProgress,
      groupTarget: t.groupTarget,
      badges: t.badges,
      isMember: t.memberAliases.includes(privacy.pseudonymousAlias),
    })),
    seasons: SEASONAL_EVENTS.map((s) => ({
      ...s,
      personalProgress: s.isActive
        ? {
            challengesCompleted: completedChallengesCount,
            seasonalXp: rankWs.profile.totalXp,
          }
        : null,
    })),
    activeSeasonName: activeSeason.name,
  };
}

export function updatePrivacySettings(
  ownerKey: string,
  patch: { optedIn?: boolean; leaderboardEnabled?: boolean }
) {
  const p = getPrivacy(ownerKey);
  if (typeof patch.optedIn === 'boolean') p.optedIn = patch.optedIn;
  if (typeof patch.leaderboardEnabled === 'boolean') p.leaderboardEnabled = patch.leaderboardEnabled;
  return p;
}

export function leaveCompetition(ownerKey: string) {
  const p = getPrivacy(ownerKey);
  p.optedIn = false;
  return p;
}

export function blockAlias(ownerKey: string, alias: string) {
  const p = getPrivacy(ownerKey);
  if (!p.blockedAliases.includes(alias)) p.blockedAliases.push(alias);
  return p.blockedAliases;
}

export function reportContent(ownerKey: string, targetAlias: string, reason: string) {
  const report: ModerationReport = {
    id: crypto.randomUUID(),
    reporterKey: ownerKey,
    targetAlias: targetAlias.trim(),
    reason: reason.trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  reportsStore.unshift(report);
  return report;
}

export async function submitChallengeProgress(
  ownerKey: string,
  challengeId: string,
  input: { eventId: string; increment?: number; authUserId?: string }
) {
  const ch = SHINOBI_CHALLENGES.find((c) => c.id === challengeId);
  if (!ch) return { error: 'Challenge not found.', status: 404 as const };

  let seen = processedEventIds.get(ownerKey);
  if (!seen) {
    seen = new Set();
    processedEventIds.set(ownerKey, seen);
  }
  if (seen.has(input.eventId)) {
    return { error: 'Duplicate challenge submission blocked.', status: 409 as const };
  }
  seen.add(input.eventId);

  const map = challengeProgressStore.get(ownerKey) ?? {};
  const cur = map[challengeId] ?? { progress: 0, completed: false, completedAt: null };
  const inc = Math.max(1, Math.min(ch.targetCount, input.increment ?? 1));
  cur.progress = Math.min(ch.targetCount, cur.progress + inc);

  let rewardResult = null;
  if (!cur.completed && cur.progress >= ch.targetCount) {
    cur.completed = true;
    cur.completedAt = new Date().toISOString();

    const goals = getPersonalGoals(ownerKey);
    goals.dailyCompleted += 1;
    goals.weeklyCompleted += 1;

    rewardResult = await awardProgressionEvent(ownerKey, {
      idempotencyKey: `challenge:${challengeId}`,
      sourceModule: 'shinobi-missions',
      activityType: `challenge_${ch.category.toLowerCase()}`,
      xpAmount: ch.xpReward,
      coinsAmount: ch.coinsReward,
      description: `Completed Shinobi Challenge: ${ch.title}`,
      authUserId: input.authUserId,
    });
  }

  map[challengeId] = cur;
  challengeProgressStore.set(ownerKey, map);

  return { status: 200 as const, participation: cur, rewardResult };
}

export function createTeam(ownerKey: string, name: string, groupMissionTitle?: string) {
  const p = getPrivacy(ownerKey);
  const inviteCode = crypto.randomBytes(3).toString('hex').toUpperCase();
  const team: CompetitionTeam = {
    id: crypto.randomUUID(),
    name: name.trim(),
    inviteCode,
    moderatorKey: ownerKey,
    memberAliases: [p.pseudonymousAlias],
    groupMissionTitle: groupMissionTitle?.trim() || 'Team Mastery Sprint (5 Challenges)',
    groupProgress: 0,
    groupTarget: 5,
    badges: [],
    createdAt: new Date().toISOString(),
  };
  teamsStore.unshift(team);
  return team;
}

export function joinTeamByCode(ownerKey: string, inviteCode: string) {
  const p = getPrivacy(ownerKey);
  const team = teamsStore.find(
    (t) => t.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase()
  );
  if (!team) return { error: 'Invalid team invite code.', status: 404 as const };
  if (!team.memberAliases.includes(p.pseudonymousAlias)) {
    team.memberAliases.push(p.pseudonymousAlias);
  }
  return { status: 200 as const, team };
}

export function contributeToTeam(ownerKey: string, teamId: string) {
  const p = getPrivacy(ownerKey);
  const team = teamsStore.find((t) => t.id === teamId);
  if (!team) return { error: 'Team not found.', status: 404 as const };
  if (!team.memberAliases.includes(p.pseudonymousAlias)) {
    return { error: 'Join this team via invite code first.', status: 403 as const };
  }
  team.groupProgress = Math.min(team.groupTarget, team.groupProgress + 1);
  if (team.groupProgress >= team.groupTarget && !team.badges.includes('Team Synergy Crest')) {
    team.badges.push('Team Synergy Crest');
  }
  return { status: 200 as const, team };
}
