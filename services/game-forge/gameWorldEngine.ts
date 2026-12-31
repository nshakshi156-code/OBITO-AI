import type { ArenaDifficulty } from './arenaScoring';

export type WorldGameType = 'mcq' | 'flashcards' | 'formula' | 'fill_blank' | 'true_false';

export interface WorldStage {
  id: string;
  chapterId: string;
  order: number;
  title: string;
  gameType: WorldGameType;
  difficulty: ArenaDifficulty;
  xpReward: number;
  isBoss: boolean;
}

export interface ChapterIsland {
  chapterId: string;
  title: string;
  wordCount: number;
  stages: WorldStage[];
}

export type StageState = 'completed' | 'unlocked' | 'locked';

export interface ResolvedStage extends WorldStage {
  state: StageState;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  progress: number;
  completed: boolean;
  xpReward: number;
}

const STAGE_TEMPLATE: {
  order: number;
  title: string;
  gameType: WorldGameType;
  difficulty: ArenaDifficulty;
  xpReward: number;
  isBoss: boolean;
}[] = [
  { order: 1, title: 'Basic Concepts', gameType: 'mcq', difficulty: 'easy', xpReward: 30, isBoss: false },
  { order: 2, title: 'Important Definitions', gameType: 'flashcards', difficulty: 'easy', xpReward: 35, isBoss: false },
  { order: 3, title: 'Formula Training', gameType: 'formula', difficulty: 'medium', xpReward: 45, isBoss: false },
  { order: 4, title: 'Knowledge Challenge', gameType: 'fill_blank', difficulty: 'medium', xpReward: 50, isBoss: false },
  { order: 5, title: 'Chapter Boss Challenge', gameType: 'true_false', difficulty: 'hard', xpReward: 100, isBoss: true },
];

export function buildChapterWorld(
  chapters: { id: string; title: string; wordCount: number }[]
): ChapterIsland[] {
  return chapters.map((ch) => ({
    chapterId: ch.id,
    title: ch.title,
    wordCount: ch.wordCount,
    stages: STAGE_TEMPLATE.map((tpl) => ({
      id: `${ch.id}-s${tpl.order}`,
      chapterId: ch.id,
      order: tpl.order,
      title: tpl.title,
      gameType: tpl.gameType,
      difficulty: tpl.difficulty,
      xpReward: tpl.xpReward,
      isBoss: tpl.isBoss,
    })),
  }));
}

export function resolveStageStates(
  stages: WorldStage[],
  completedStageIds: Set<string>
): ResolvedStage[] {
  return stages.map((stage, idx) => {
    if (completedStageIds.has(stage.id)) {
      return { ...stage, state: 'completed' };
    }
    if (idx === 0 || completedStageIds.has(stages[idx - 1].id)) {
      return { ...stage, state: 'unlocked' };
    }
    return { ...stage, state: 'locked' };
  });
}

export function computeIslandCompletion(
  stages: WorldStage[],
  completedStageIds: Set<string>
): { done: number; total: number; percent: number } {
  const total = Math.max(1, stages.length);
  const done = stages.filter((s) => completedStageIds.has(s.id)).length;
  return {
    done,
    total,
    percent: Math.round((done / total) * 100),
  };
}

export function buildDailyMissions(params: {
  stagesCompletedToday: number;
  flashcardsCompletedToday: number;
  bossesDefeatedToday: number;
}): DailyMission[] {
  return [
    {
      id: 'dm-stage',
      title: 'Complete 1 chapter stage',
      target: 1,
      progress: Math.min(1, params.stagesCompletedToday),
      completed: params.stagesCompletedToday >= 1,
      xpReward: 25,
    },
    {
      id: 'dm-flash',
      title: 'Finish 1 flashcard challenge',
      target: 1,
      progress: Math.min(1, params.flashcardsCompletedToday),
      completed: params.flashcardsCompletedToday >= 1,
      xpReward: 25,
    },
    {
      id: 'dm-boss',
      title: 'Defeat 1 chapter boss',
      target: 1,
      progress: Math.min(1, params.bossesDefeatedToday),
      completed: params.bossesDefeatedToday >= 1,
      xpReward: 50,
    },
  ];
}
