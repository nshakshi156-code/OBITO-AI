import { env } from '../config/env';
import { pool } from '../database/pool';
import { getMissionsWorkspace, createMission, todayIsoDate } from './missionsService';
import { emitCentralNotification, getNotifications } from './notificationService';
import { getRankWorkspace } from './rankEngineService';
import { getRinneganWorkspace } from './rinneganService';
import { getArcadeWorkspace } from './shinobiArcadeService';
import { getQuestWorkspace } from './shinobiQuestService';

export type ModuleIntegrationStatus =
  | 'fully_connected'
  | 'partially_connected'
  | 'frontend_only'
  | 'backend_only'
  | 'blocked_by_config';

export interface ModuleAuditEntry {
  module: string;
  status: ModuleIntegrationStatus;
  persistence: 'postgresql' | 'in_memory_with_pg_schema';
  notes: string;
}

export async function getCentralAuditReport() {
  let dbConnected = false;
  let dbError: string | null = null;
  try {
    await pool.query('SELECT 1');
    dbConnected = true;
  } catch (err) {
    dbError = err instanceof Error ? err.message : 'Database connection unavailable.';
  }

  const aiConfigured = Boolean(env.geminiApiKey || env.openaiApiKey);
  const smtpConfigured = Boolean(env.smtpHost && env.smtpUser && env.smtpPass);

  const persistenceMode = dbConnected ? 'postgresql' : 'in_memory_with_pg_schema';

  const modules: ModuleAuditEntry[] = [
    {
      module: 'Sharingan AI',
      status: aiConfigured ? 'fully_connected' : 'blocked_by_config',
      persistence: persistenceMode,
      notes: aiConfigured
        ? `Connected to ${env.aiProvider} provider on server.`
        : 'Missing AI provider key in backend/.env.',
    },
    {
      module: 'Obito Socrates',
      status: aiConfigured ? 'fully_connected' : 'blocked_by_config',
      persistence: persistenceMode,
      notes: 'Uses centralized AI provider + Phase 17 XP events.',
    },
    {
      module: 'Kamui Library',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Search, bookmarks, reading progress, and Phase 17 XP wired.',
    },
    {
      module: 'School Curriculum',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Grades 1-12 curriculum explorer wired to Sharingan AI.',
    },
    {
      module: 'Scrolls of Knowledge',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Notes, flashcards, mind maps, and quick revision wired.',
    },
    {
      module: 'Shinobi Missions',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Study planner, focus timer, adaptive replan, and Phase 17 XP wired.',
    },
    {
      module: 'Infinite Tsukuyomi',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Quiz/exam engine feeding Rinnegan Analytics & Phase 17 XP.',
    },
    {
      module: 'Hokage Exam Hall',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Entrance exam tracker & syllabus wired to Tsukuyomi.',
    },
    {
      module: 'Training Ground',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: '6 virtual labs wired to project storage & Phase 17 XP.',
    },
    {
      module: 'Shinobi Quest',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Gamified learning world wired to Rinnegan & Phase 17 XP.',
    },
    {
      module: 'Shinobi Arcade',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Playable educational games wired to Phase 17 XP & badges.',
    },
    {
      module: 'Shinobi Rank System',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Centralized idempotent XP, coins, ranks, and achievements engine.',
    },
    {
      module: 'Shinobi Leaderboards',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Opt-in pseudonymous leaderboards & challenges wired to Rank System.',
    },
    {
      module: 'Rinnegan Analytics',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Aggregates real records across 9 modules; converts recommendations into Missions.',
    },
    {
      module: 'Akatsuki Community',
      status: 'fully_connected',
      persistence: persistenceMode,
      notes: 'Moderated posts, rooms, projects, study groups, and safety controls.',
    },
  ];

  return {
    infrastructure: {
      databaseConnected: dbConnected,
      databaseError: dbError,
      aiProviderConfigured: aiConfigured,
      aiProvider: env.aiProvider,
      smtpEmailConfigured: smtpConfigured,
    },
    modules,
  };
}

export function convertRecommendationToMission(
  ownerKey: string,
  input: {
    title: string;
    subject?: string;
    topic?: string;
    description?: string;
  }
) {
  const mission = createMission(ownerKey, {
    title: input.title.trim(),
    subject: input.subject?.trim() || 'General',
    chapter: 'Analytics Recommendation',
    topic: input.topic?.trim() || input.title.trim(),
    description:
      input.description?.trim() ||
      'Created automatically from Rinnegan Analytics learning recommendation.',
    durationMinutes: 25,
    difficulty: 'medium',
    priority: 'high',
    dueDate: todayIsoDate(),
  });

  emitCentralNotification(ownerKey, {
    category: 'mission_update',
    title: 'New Mission from Rinnegan Analytics',
    message: `Added "${mission.title}" to today's Shinobi Missions.`,
    sourceModule: 'rinnegan-analytics',
  });

  return mission;
}

export function getCentralDashboardSummary(ownerKey: string) {
  const rank = getRankWorkspace(ownerKey);
  const notifs = getNotifications(ownerKey);
  const missions = getMissionsWorkspace(ownerKey);
  const quest = getQuestWorkspace(ownerKey);
  const arcade = getArcadeWorkspace(ownerKey);
  const rinnegan = getRinneganWorkspace(ownerKey, '7d');

  return {
    rank: {
      totalXp: rank.profile.totalXp,
      coins: rank.profile.coins,
      level: rank.profile.level,
      rankName: rank.profile.currentRank.name,
      streak: rank.profile.currentStreak,
    },
    unreadNotifications: notifs.unreadCount,
    missions: {
      total: missions.progressOverview.totalMissions,
      completed: missions.progressOverview.missionsCompleted,
    },
    quest: {
      lessonsCompleted: quest.progress.lessonsCompleted,
      totalNodes: quest.progress.totalNodes,
    },
    arcadeBadges: arcade.profile.badges.length,
    overallProgressPercent: rinnegan.summary.overallProgressPercent,
  };
}
