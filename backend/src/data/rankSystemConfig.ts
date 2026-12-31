export interface RankDefinition {
  id: string;
  order: number;
  name: string;
  emblemIcon: string;
  description: string;
  xpThreshold: number;
  unlockRewardIds: string[];
}

export type AchievementCategory =
  | 'Learning'
  | 'Examination'
  | 'Laboratory'
  | 'Quest'
  | 'Consistency';

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  name: string;
  description: string;
  icon: string;
  targetCount: number;
  xpReward: number;
  coinReward: number;
}

export type RewardSlot =
  | 'accessory'
  | 'frame'
  | 'emblem'
  | 'theme'
  | 'background'
  | 'effect'
  | 'badge'
  | 'collectible';

export interface RewardItemDefinition {
  id: string;
  name: string;
  slot: RewardSlot;
  description: string;
  coinPrice: number; // 0 if unlocked by rank/achievement rather than shop
  shopAvailable: boolean;
}

export const RANK_DEFINITIONS: RankDefinition[] = [
  {
    id: 'academy-student',
    order: 1,
    name: 'Academy Student',
    emblemIcon: 'school-outline',
    description: 'Initiated into OBITO AI — building core study discipline.',
    xpThreshold: 0,
    unlockRewardIds: ['emblem-academy', 'frame-charcoal'],
  },
  {
    id: 'genin',
    order: 2,
    name: 'Genin',
    emblemIcon: 'flash-outline',
    description: 'Completed foundational lessons, missions, and early drills.',
    xpThreshold: 250,
    unlockRewardIds: ['emblem-genin', 'acc-headband'],
  },
  {
    id: 'chunin',
    order: 3,
    name: 'Chunin',
    emblemIcon: 'shield-outline',
    description: 'Demonstrated tactical mastery across subjects and exams.',
    xpThreshold: 700,
    unlockRewardIds: ['emblem-chunin', 'frame-crimson'],
  },
  {
    id: 'special-jonin',
    order: 4,
    name: 'Special Jonin',
    emblemIcon: 'ribbon-outline',
    description: 'Specialist in virtual labs, coding, or competitive problem solving.',
    xpThreshold: 1400,
    unlockRewardIds: ['emblem-special-jonin', 'effect-spark'],
  },
  {
    id: 'jonin',
    order: 5,
    name: 'Jonin',
    emblemIcon: 'flame-outline',
    description: 'Elite strategist commanding consistent daily streaks and high accuracy.',
    xpThreshold: 2400,
    unlockRewardIds: ['emblem-jonin', 'bg-kamui-rift'],
  },
  {
    id: 'elite-shinobi',
    order: 6,
    name: 'Elite Shinobi',
    emblemIcon: 'planet-outline',
    description: 'Conquered multi-disciplinary quests and advanced examinations.',
    xpThreshold: 3800,
    unlockRewardIds: ['emblem-elite', 'theme-tsukuyomi'],
  },
  {
    id: 'kage',
    order: 7,
    name: 'Kage',
    emblemIcon: 'trophy-outline',
    description: 'Pinnacle of Shinobi Academy leadership and academic excellence.',
    xpThreshold: 5500,
    unlockRewardIds: ['emblem-kage', 'acc-hokage-cloak'],
  },
  {
    id: 'legendary-shinobi',
    order: 8,
    name: 'Legendary Shinobi',
    emblemIcon: 'sparkles-outline',
    description: 'Transcendent mastery across every realm of OBITO AI.',
    xpThreshold: 8000,
    unlockRewardIds: ['emblem-legendary', 'effect-dimensional-aura'],
  },
];

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // Learning
  { id: 'ach-first-lesson', category: 'Learning', name: 'First Lesson', description: 'Complete your first curriculum or quest lesson.', icon: 'book-outline', targetCount: 1, xpReward: 40, coinReward: 20 },
  { id: 'ach-knowledge-seeker', category: 'Learning', name: 'Knowledge Seeker', description: 'Complete 5 learning activities across AI, Library, or Scrolls.', icon: 'library-outline', targetCount: 5, xpReward: 80, coinReward: 35 },
  { id: 'ach-chapter-master', category: 'Learning', name: 'Chapter Master', description: 'Master 3 curriculum chapters or quest checkpoints.', icon: 'checkmark-done-circle-outline', targetCount: 3, xpReward: 100, coinReward: 45 },
  { id: 'ach-revision-expert', category: 'Learning', name: 'Revision Expert', description: 'Complete 3 revision sessions or flashcard decks.', icon: 'refresh-circle-outline', targetCount: 3, xpReward: 90, coinReward: 40 },

  // Examination
  { id: 'ach-first-mock', category: 'Examination', name: 'First Mock Test', description: 'Submit your first Infinite Tsukuyomi or Hokage exam.', icon: 'document-text-outline', targetCount: 1, xpReward: 50, coinReward: 25 },
  { id: 'ach-accuracy-master', category: 'Examination', name: 'Accuracy Master', description: 'Achieve >= 80% accuracy on an examination.', icon: 'analytics-outline', targetCount: 1, xpReward: 120, coinReward: 50 },
  { id: 'ach-consistent-practitioner', category: 'Examination', name: 'Consistent Practitioner', description: 'Complete 3 exams or practice tests.', icon: 'stopwatch-outline', targetCount: 3, xpReward: 110, coinReward: 45 },

  // Laboratory
  { id: 'ach-first-experiment', category: 'Laboratory', name: 'First Experiment', description: 'Run your first virtual lab simulation in Training Ground.', icon: 'flask-outline', targetCount: 1, xpReward: 50, coinReward: 25 },
  { id: 'ach-circuit-engineer', category: 'Laboratory', name: 'Circuit Engineer', description: 'Solve an Electronics Lab circuit simulation.', icon: 'hardware-chip-outline', targetCount: 1, xpReward: 80, coinReward: 35 },
  { id: 'ach-robotics-explorer', category: 'Laboratory', name: 'Robotics Explorer', description: 'Run a Robotics Lab kinematics simulation.', icon: 'construct-outline', targetCount: 1, xpReward: 80, coinReward: 35 },
  { id: 'ach-coding-apprentice', category: 'Laboratory', name: 'Coding Apprentice', description: 'Execute code safely in the Coding Lab.', icon: 'code-slash-outline', targetCount: 1, xpReward: 80, coinReward: 35 },

  // Quest
  { id: 'ach-quest-starter', category: 'Quest', name: 'Quest Starter', description: 'Clear your first Shinobi Quest stage.', icon: 'flag-outline', targetCount: 1, xpReward: 45, coinReward: 20 },
  { id: 'ach-mission-complete', category: 'Quest', name: 'Mission Complete', description: 'Complete 3 study missions in Shinobi Missions.', icon: 'checkbox-outline', targetCount: 3, xpReward: 100, coinReward: 40 },
  { id: 'ach-world-explorer', category: 'Quest', name: 'World Explorer', description: 'Unlock 2 or more Shinobi Quest worlds.', icon: 'map-outline', targetCount: 2, xpReward: 140, coinReward: 60 },

  // Consistency
  { id: 'ach-learning-streak', category: 'Consistency', name: 'Learning Streak', description: 'Record learning activity on 3 distinct days.', icon: 'flame-outline', targetCount: 3, xpReward: 100, coinReward: 40 },
  { id: 'ach-weekly-progress', category: 'Consistency', name: 'Weekly Progress', description: 'Earn XP on 7 distinct days.', icon: 'calendar-outline', targetCount: 7, xpReward: 180, coinReward: 80 },
  { id: 'ach-monthly-milestone', category: 'Consistency', name: 'Monthly Milestone', description: 'Earn XP on 30 distinct days.', icon: 'trophy-outline', targetCount: 30, xpReward: 400, coinReward: 200 },
];

export const REWARD_CATALOG: RewardItemDefinition[] = [
  { id: 'emblem-academy', name: 'Academy Emblem', slot: 'emblem', description: 'Starting Academy rank seal.', coinPrice: 0, shopAvailable: false },
  { id: 'frame-charcoal', name: 'Charcoal Profile Frame', slot: 'frame', description: 'Clean dark obsidian border.', coinPrice: 0, shopAvailable: false },
  { id: 'emblem-genin', name: 'Genin Crest', slot: 'emblem', description: 'Awarded at Genin rank.', coinPrice: 0, shopAvailable: false },
  { id: 'acc-headband', name: 'Shinobi Headband', slot: 'accessory', description: 'Classic Academy headband.', coinPrice: 0, shopAvailable: false },
  { id: 'emblem-chunin', name: 'Chunin Crest', slot: 'emblem', description: 'Awarded at Chunin rank.', coinPrice: 0, shopAvailable: false },
  { id: 'frame-crimson', name: 'Crimson Neon Frame', slot: 'frame', description: 'Glowing crimson profile frame.', coinPrice: 60, shopAvailable: true },
  { id: 'emblem-special-jonin', name: 'Special Jonin Seal', slot: 'emblem', description: 'Awarded at Special Jonin rank.', coinPrice: 0, shopAvailable: false },
  { id: 'effect-spark', name: 'Chakra Spark Effect', slot: 'effect', description: 'Subtle energy shimmer on profile.', coinPrice: 80, shopAvailable: true },
  { id: 'emblem-jonin', name: 'Jonin Crest', slot: 'emblem', description: 'Awarded at Jonin rank.', coinPrice: 0, shopAvailable: false },
  { id: 'bg-kamui-rift', name: 'Kamui Dimension Backdrop', slot: 'background', description: 'Dimensional purple profile backdrop.', coinPrice: 120, shopAvailable: true },
  { id: 'emblem-elite', name: 'Elite Shinobi Seal', slot: 'emblem', description: 'Awarded at Elite Shinobi rank.', coinPrice: 0, shopAvailable: false },
  { id: 'theme-tsukuyomi', name: 'Crimson Eclipse Theme', slot: 'theme', description: 'Deep crimson-black profile accent.', coinPrice: 150, shopAvailable: true },
  { id: 'emblem-kage', name: 'Kage Crest', slot: 'emblem', description: 'Awarded at Kage rank.', coinPrice: 0, shopAvailable: false },
  { id: 'acc-hokage-cloak', name: 'Hokage Ceremonial Cloak', slot: 'accessory', description: 'Prestigious Kage mantle.', coinPrice: 200, shopAvailable: true },
  { id: 'emblem-legendary', name: 'Legendary Seal', slot: 'emblem', description: 'Awarded at Legendary Shinobi rank.', coinPrice: 0, shopAvailable: false },
  { id: 'effect-dimensional-aura', name: 'Dimensional Aura', slot: 'effect', description: 'Dual crimson-purple aura.', coinPrice: 250, shopAvailable: true },
  { id: 'collectible-scroll-gold', name: 'Golden Knowledge Scroll', slot: 'collectible', description: 'Purely cosmetic collector scroll.', coinPrice: 90, shopAvailable: true },
];

export function computeLevelFromXp(xp: number): {
  level: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
} {
  let level = 1;
  while (level < 100) {
    const nextReq = 150 * level + 50 * level * (level - 1) / 2;
    if (xp < nextReq) {
      const floorXp = level === 1 ? 0 : 150 * (level - 1) + 50 * (level - 1) * (level - 2) / 2;
      return {
        level,
        currentLevelFloorXp: floorXp,
        nextLevelXp: nextReq,
        xpIntoLevel: xp - floorXp,
        xpNeededForNext: nextReq - xp,
      };
    }
    level += 1;
  }
  return { level: 100, currentLevelFloorXp: xp, nextLevelXp: xp, xpIntoLevel: 0, xpNeededForNext: 0 };
}

export function computeRankFromXp(xp: number): RankDefinition {
  let current = RANK_DEFINITIONS[0];
  for (const rank of RANK_DEFINITIONS) {
    if (xp >= rank.xpThreshold) current = rank;
  }
  return current;
}
