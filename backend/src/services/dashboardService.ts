import { pool, withTransaction } from '../database/pool';
import { getOnboardingByUserId } from './onboardingService';
import { getRankWorkspace } from './rankEngineService';

export interface DailyMissionSummary {
  id: string;
  title: string;
  tasksCompleted: number;
  totalTasks: number;
  progressPercent: number;
  remainingTasks: number;
  xpReward: number;
  rewardClaimed: boolean;
}

export interface RecentLessonSummary {
  id: string;
  subject: string;
  chapterTitle: string;
  progressPercent: number;
  lastOpenedAt: string;
}

export async function getDashboardData(userId: string) {
  try {
    const userProfileRes = await pool.query(
      `SELECT u.id, u.full_name, u.username, u.avatar,
              p.shinobi_rank, p.xp, p.learning_streak
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );

    const row = userProfileRes.rows[0];
    const xp = Number(row?.xp ?? 0);
    const level = Math.max(1, Math.floor(xp / 500) + 1);
    const xpForNextLevel = level * 500;

    // Ensure today's daily mission exists
    await pool.query(
      `INSERT INTO daily_missions (user_id, mission_date, title, target_count, completed_count, xp_reward)
       VALUES ($1, CURRENT_DATE, 'Complete 3 Focused Study Tasks', 3, 0, 150)
       ON CONFLICT (user_id, mission_date, title) DO NOTHING`,
      [userId]
    );

    const missionRes = await pool.query(
      `SELECT id, title, target_count, completed_count, xp_reward, reward_claimed
       FROM daily_missions
       WHERE user_id = $1 AND mission_date = CURRENT_DATE
       ORDER BY created_at ASC
       LIMIT 1`,
      [userId]
    );

    const m = missionRes.rows[0];
    const totalTasks = Number(m?.target_count ?? 3);
    const tasksCompleted = Number(m?.completed_count ?? 0);
    const dailyMission: DailyMissionSummary = {
      id: String(m?.id ?? ''),
      title: String(m?.title ?? 'Complete 3 Focused Study Tasks'),
      tasksCompleted,
      totalTasks,
      progressPercent: Math.round((tasksCompleted / Math.max(1, totalTasks)) * 100),
      remainingTasks: Math.max(0, totalTasks - tasksCompleted),
      xpReward: Number(m?.xp_reward ?? 150),
      rewardClaimed: Boolean(m?.reward_claimed ?? false),
    };

    const lessonsRes = await pool.query(
      `SELECT id, subject, chapter_title, progress_percent, last_opened_at
       FROM learning_progress
       WHERE user_id = $1
       ORDER BY last_opened_at DESC
       LIMIT 5`,
      [userId]
    );

    const recentLessons: RecentLessonSummary[] = lessonsRes.rows.map((l) => ({
      id: String(l.id),
      subject: String(l.subject),
      chapterTitle: String(l.chapter_title),
      progressPercent: Number(l.progress_percent),
      lastOpenedAt: new Date(String(l.last_opened_at)).toISOString(),
    }));

    const overallProgress =
      recentLessons.length > 0
        ? Math.round(
            recentLessons.reduce((acc, item) => acc + item.progressPercent, 0) /
              recentLessons.length
          )
        : 0;

    const onboarding = await getOnboardingByUserId(userId);

    return {
      student: {
        fullName: String(row?.full_name ?? 'Shinobi Student'),
        username: String(row?.username ?? 'shinobi'),
        shinobiRank: String(row?.shinobi_rank ?? 'Academy Student'),
        xp,
        level,
        xpForNextLevel,
        learningStreak: Number(row?.learning_streak ?? 0),
        overallProgress,
      },
      onboarding,
      dailyMission,
      recentLessons,
      notificationsCount: 0,
    };
  } catch {
    const rankWs = getRankWorkspace('default');
    const onboarding = await getOnboardingByUserId(userId);
    return {
      student: {
        fullName: 'Shinobi Student',
        username: 'shinobi',
        shinobiRank: rankWs.profile.currentRank.name,
        xp: rankWs.profile.totalXp,
        level: rankWs.profile.level,
        xpForNextLevel: rankWs.profile.nextLevelXp,
        learningStreak: rankWs.profile.currentStreak,
        overallProgress: 0,
      },
      onboarding,
      dailyMission: {
        id: 'daily-default',
        title: 'Complete 3 Focused Study Tasks',
        tasksCompleted: 0,
        totalTasks: 3,
        progressPercent: 0,
        remainingTasks: 3,
        xpReward: 150,
        rewardClaimed: false,
      },
      recentLessons: [],
      notificationsCount: 0,
    };
  }
}

export async function completeDailyMissionTask(userId: string, missionId: string) {
  return withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      target_count: number;
      completed_count: number;
      xp_reward: number;
      reward_claimed: boolean;
    }>(
      `SELECT id, target_count, completed_count, xp_reward, reward_claimed
       FROM daily_missions
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [missionId, userId]
    );

    const mission = res.rows[0];
    if (!mission) {
      return null;
    }

    const nextCount = Math.min(mission.target_count, mission.completed_count + 1);
    const shouldAwardXp = nextCount >= mission.target_count && !mission.reward_claimed;

    await client.query(
      `UPDATE daily_missions
       SET completed_count = $1,
           reward_claimed = CASE WHEN $2 THEN TRUE ELSE reward_claimed END
       WHERE id = $3`,
      [nextCount, shouldAwardXp, mission.id]
    );

    if (shouldAwardXp) {
      await client.query(
        'UPDATE profiles SET xp = xp + $1, updated_at = NOW() WHERE user_id = $2',
        [mission.xp_reward, userId]
      );
    }

    return {
      tasksCompleted: nextCount,
      totalTasks: mission.target_count,
      xpAwarded: shouldAwardXp ? mission.xp_reward : 0,
      rewardClaimed: shouldAwardXp || mission.reward_claimed,
    };
  });
}
