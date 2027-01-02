import { randomUUID } from 'node:crypto';
import { drawPractice } from './practiceEngine';
import type { PracticeCard } from '../data/practiceBank';
import {
  GEAR_CATALOG,
  QUEST_MISSIONS,
  QuestNode,
  SHINOBI_QUEST_WORLDS,
} from '../data/shinobiQuestCatalog';
import { pool } from '../database/pool';
import { createTestSession, getTestSession } from './tsukuyomiService';

interface OwnerQuestState {
  checks: Map<string, PracticeCard>;
  bossTests: Map<string, string>;
  completedNodeIds: string[];
  claimedQuestIds: string[];
  unlockedWorldIds: string[];
  xp: number;
  coins: number;
  achievements: string[];
  collectibles: string[];
  badges: string[];
  equippedGear: string;
  difficultTopics: string[];
}

const questStateStore = new Map<string, OwnerQuestState>();

function getOwnerState(ownerKey: string): OwnerQuestState {
  let state = questStateStore.get(ownerKey);
  if (!state) {
    state = {
      checks: new Map(),
      bossTests: new Map(),
      completedNodeIds: [],
      claimedQuestIds: [],
      unlockedWorldIds: ['academy-entrance'],
      xp: 0,
      coins: 0,
      achievements: [],
      collectibles: ['academy-headband'],
      badges: [],
      equippedGear: 'academy-headband',
      difficultTopics: [],
    };
    questStateStore.set(ownerKey, state);
  }
  return state;
}

function findNode(nodeId: string): { worldIdx: number; node: QuestNode } | null {
  for (let w = 0; w < SHINOBI_QUEST_WORLDS.length; w++) {
    const node = SHINOBI_QUEST_WORLDS[w].nodes.find((n) => n.id === nodeId);
    if (node) return { worldIdx: w, node };
  }
  return null;
}

export function isNodeUnlocked(state: OwnerQuestState, nodeId: string): boolean {
  const found = findNode(nodeId);
  if (!found) return false;
  const world = SHINOBI_QUEST_WORLDS[found.worldIdx];
  if (!state.unlockedWorldIds.includes(world.id)) return false;
  if (found.node.order === 1) return true;
  const prevNode = world.nodes.find((n) => n.order === found.node.order - 1);
  return Boolean(prevNode && state.completedNodeIds.includes(prevNode.id));
}

function computeRank(xp: number) {
  const level = Math.max(1, Math.floor(xp / 300) + 1);
  const rank =
    xp >= 2000
      ? 'Kage Master'
      : xp >= 1200
        ? 'Jonin Tactician'
        : xp >= 600
          ? 'Chunin Strategist'
          : xp >= 200
            ? 'Genin Explorer'
            : 'Academy Student';
  return { level, rank };
}

function computeQuestProgress(state: OwnerQuestState) {
  const allNodes = SHINOBI_QUEST_WORLDS.flatMap((w) => w.nodes);
  const completedNodes = allNodes.filter((n) => state.completedNodeIds.includes(n.id));

  return QUEST_MISSIONS.map((q) => {
    let progress = 0;
    switch (q.id) {
      case 'q-daily':
        progress = Math.min(q.targetCount, completedNodes.length);
        break;
      case 'q-weekly':
        progress = Math.min(q.targetCount, completedNodes.length);
        break;
      case 'q-subject':
        progress = Math.min(
          q.targetCount,
          completedNodes.filter((n) => n.subject === 'Mathematics').length
        );
        break;
      case 'q-chapter':
        progress = Math.min(
          q.targetCount,
          completedNodes.filter((n) => n.type === 'boss').length
        );
        break;
      case 'q-revision':
        progress = Math.min(
          q.targetCount,
          completedNodes.filter((n) => n.type === 'revision_gate').length
        );
        break;
      case 'q-coding':
        progress = Math.min(
          q.targetCount,
          completedNodes.filter((n) => n.subject === 'Computer Science').length +
            (state.unlockedWorldIds.includes('coding-dimension') ? 1 : 0)
        );
        break;
      case 'q-robotics':
        progress = Math.min(
          q.targetCount,
          completedNodes.filter((n) => n.linkedModule === 'training-ground').length
        );
        break;
      case 'q-science':
        progress = Math.min(
          q.targetCount,
          completedNodes.filter((n) => n.subject === 'Physics' || n.subject === 'Biology').length
        );
        break;
    }

    return {
      ...q,
      progress,
      completed: progress >= q.targetCount,
      claimed: state.claimedQuestIds.includes(q.id),
    };
  });
}

function knowledgeCheck(owner: string, state: OwnerQuestState, node: QuestNode) {
  if (node.type === 'boss' || !isNodeUnlocked(state, node.id)) return { quizAnswer: '' };
  let card = state.checks.get(node.id);
  if (!card) {
    card = drawPractice(owner, node.worldId, node.chapter, 1)[0];
    state.checks.set(node.id, card);
  }
  return { quizQuestion: card.prompt, quizOptions: card.options, quizAnswer: '' };
}

export function getQuestWorkspace(ownerKey: string) {
  const state = getOwnerState(ownerKey);
  const { level, rank } = computeRank(state.xp);
  const quests = computeQuestProgress(state);

  const worlds = SHINOBI_QUEST_WORLDS.map((w) => {
    const unlocked = state.unlockedWorldIds.includes(w.id);
    const completedCount = w.nodes.filter((n) => state.completedNodeIds.includes(n.id)).length;
    return {
      ...w,
      unlocked,
      completedCount,
      progressPercent: Math.round((completedCount / w.nodes.length) * 100),
      nodes: w.nodes.map((n) => ({
        ...n,
        ...knowledgeCheck(ownerKey, state, n),
        unlocked: isNodeUnlocked(state, n.id),
        completed: state.completedNodeIds.includes(n.id),
      })),
    };
  });

  const allNodes = worlds.flatMap((w) => w.nodes);
  const recommendedNextNode =
    allNodes.find((n) => n.unlocked && !n.completed) ?? allNodes[allNodes.length - 1];

  const subjectMasteryMap = new Map<string, { completed: number; total: number }>();
  for (const n of allNodes) {
    const entry = subjectMasteryMap.get(n.subject) ?? { completed: 0, total: 0 };
    entry.total += 1;
    if (n.completed) entry.completed += 1;
    subjectMasteryMap.set(n.subject, entry);
  }

  const companionMessage =
    state.difficultTopics.length > 0
      ? `Kage Guide: I noticed "${state.difficultTopics[0]}" tripped you up earlier. Review it in Scrolls or try "${recommendedNextNode.title}" next!`
      : `Kage Guide: Welcome! Your next unlocked stage is "${recommendedNextNode.title}" in ${
          worlds.find((w) => w.id === recommendedNextNode.worldId)?.name ?? 'the Academy'
        }.`;

  return {
    worlds,
    quests,
    gearCatalog: GEAR_CATALOG.map((g) => ({
      ...g,
      unlocked: state.collectibles.includes(g.id),
      equipped: state.equippedGear === g.id,
    })),
    progress: {
      xp: state.xp,
      coins: state.coins,
      level,
      shinobiRank: rank,
      worldsUnlocked: state.unlockedWorldIds.length,
      totalWorlds: SHINOBI_QUEST_WORLDS.length,
      lessonsCompleted: state.completedNodeIds.length,
      totalNodes: allNodes.length,
      achievements: state.achievements,
      badges: state.badges,
      collectibles: state.collectibles,
      equippedGear: state.equippedGear,
      difficultTopics: state.difficultTopics,
      recommendedNextNode,
      subjectMastery: Array.from(subjectMasteryMap.entries()).map(([subject, s]) => ({
        subject,
        completed: s.completed,
        total: s.total,
        percent: Math.round((s.completed / Math.max(1, s.total)) * 100),
      })),
    },
    companionMessage,
  };
}

async function markNodeCompleted(
  ownerKey: string,
  state: OwnerQuestState,
  worldIdx: number,
  node: QuestNode,
  authUserId?: string
) {
  let xpAwardedNow = 0;
  let coinsAwardedNow = 0;
  let unlockedNextWorld: string | null = null;

  if (!state.completedNodeIds.includes(node.id)) {
    state.completedNodeIds.push(node.id);
    xpAwardedNow = node.xpReward;
    coinsAwardedNow = node.coinReward;
    state.xp += xpAwardedNow;
    state.coins += coinsAwardedNow;

    if (!state.achievements.includes('First Quest Node Cleared')) {
      state.achievements.push('First Quest Node Cleared');
    }

    const currentWorld = SHINOBI_QUEST_WORLDS[worldIdx];
    if (node.type === 'boss') {
      if (!state.badges.includes(currentWorld.badgeReward)) {
        state.badges.push(currentWorld.badgeReward);
      }
      if (!state.collectibles.includes(currentWorld.collectibleReward)) {
        state.collectibles.push(currentWorld.collectibleReward);
      }
      const nextWorld = SHINOBI_QUEST_WORLDS[worldIdx + 1];
      if (nextWorld && !state.unlockedWorldIds.includes(nextWorld.id)) {
        state.unlockedWorldIds.push(nextWorld.id);
        unlockedNextWorld = nextWorld.name;
        if (!state.collectibles.includes(`${nextWorld.id}-key`)) {
          state.collectibles.push(`${nextWorld.id}-key`);
        }
      }
      if (nextWorld) {
        const nextGear = GEAR_CATALOG.find((g) => g.unlockWorldId === nextWorld.id);
        if (nextGear && !state.collectibles.includes(nextGear.id)) {
          state.collectibles.push(nextGear.id);
        }
      }
    }

    if (authUserId) {
      try {
        await pool.query(`UPDATE profiles SET xp = xp + $1, updated_at = NOW() WHERE user_id = $2`, [
          xpAwardedNow,
          authUserId,
        ]);
      } catch {
        // Ignore when local DB is offline.
      }
    }
  }

  return {
    completed: true,
    xpAwardedNow,
    coinsAwardedNow,
    unlockedNextWorld,
  };
}

export async function completeQuestNode(
  ownerKey: string,
  nodeId: string,
  answer?: string,
  authUserId?: string
) {
  const state = getOwnerState(ownerKey);
  const found = findNode(nodeId);
  if (!found) return { error: 'Quest node not found.', status: 404 as const };
  if (!isNodeUnlocked(state, nodeId)) {
    return { error: 'This stage is locked. Complete the previous stage first.', status: 403 as const };
  }

  const check = state.checks.get(nodeId);
  if (!check || found.node.type === 'boss') {
    return { error: 'Open the current stage before submitting.', status: 400 as const };
  }
  if (answer?.trim() !== check.answer) {
    if (!state.difficultTopics.includes(found.node.chapter)) {
      state.difficultTopics.unshift(found.node.chapter);
    }
    return {
      error: `Not quite! Review "${found.node.title}" and try the knowledge check again.`,
      status: 400 as const,
    };
  }

  state.checks.delete(nodeId);
  const res = await markNodeCompleted(ownerKey, state, found.worldIdx, found.node, authUserId);
  return { status: 200 as const, ...res };
}

export async function launchBossChallenge(ownerKey: string, nodeId: string) {
  const state = getOwnerState(ownerKey);
  const found = findNode(nodeId);
  if (!found || found.node.type !== 'boss') {
    return { error: 'Boss challenge node not found.', status: 404 as const };
  }
  if (!isNodeUnlocked(state, nodeId)) {
    return { error: 'Complete all prior stages in this world to unlock the Boss Challenge.', status: 403 as const };
  }

  const cards = drawPractice(ownerKey, found.node.worldId, found.node.chapter, 10);
  const session = await createTestSession(ownerKey, {
    title: `Boss Trial: ${found.node.title}`,
    category: 'custom',
    mode: 'exam',
    subject: found.node.subject,
    chapter: found.node.chapter,
    difficulty: 'mixed',
    questionCount: cards.length,
    timeLimitMinutes: 12,
  }, cards.map(card => ({
    id: randomUUID(), grade: 'All Grades', board: 'General', subject: found.node.subject,
    chapter: found.node.chapter, topic: found.node.chapter, difficulty: 'medium' as const,
    questionType: 'mcq' as const, prompt: card.prompt, options: card.options,
    correctAnswer: card.answer, explanation: card.explanation,
    source: card.generated ? 'Gemini practice' : 'Academy practice',
    verificationStatus: card.generated ? 'pending_verification' as const : 'verified' as const,
  })));
  state.bossTests.set(nodeId, session.test.id);

  return { status: 201 as const, ...session };
}

export async function verifyBossChallengeCompletion(
  ownerKey: string,
  nodeId: string,
  testId: string,
  authUserId?: string
) {
  const state = getOwnerState(ownerKey);
  const found = findNode(nodeId);
  if (!found || found.node.type !== 'boss') {
    return { error: 'Boss challenge node not found.', status: 404 as const };
  }
  if (state.bossTests.get(nodeId) !== testId) {
    return { error: 'Submit the current boss trial for this stage.', status: 400 as const };
  }
  const session = getTestSession(ownerKey, testId);
  if (!session || session.test.status !== 'submitted') {
    return { error: 'Submit the Infinite Tsukuyomi Boss Challenge before claiming victory.', status: 400 as const };
  }

  const pct = Math.round((session.test.score / Math.max(1, session.test.maxScore)) * 100);
  if (pct < 50) {
    if (!state.difficultTopics.includes(found.node.chapter)) {
      state.difficultTopics.unshift(found.node.chapter);
    }
    return {
      error: `Boss Challenge score ${pct}% is below the 50% requirement. Revise and retry!`,
      status: 400 as const,
    };
  }

  const res = await markNodeCompleted(ownerKey, state, found.worldIdx, found.node, authUserId);
  return { status: 200 as const, scorePercent: pct, ...res };
}

export async function claimQuestReward(ownerKey: string, questId: string, authUserId?: string) {
  const state = getOwnerState(ownerKey);
  const quests = computeQuestProgress(state);
  const target = quests.find((q) => q.id === questId);
  if (!target) return { error: 'Quest not found.', status: 404 as const };
  if (!target.completed) return { error: 'Quest objective not completed yet.', status: 400 as const };
  if (target.claimed) return { error: 'Quest reward already claimed.', status: 409 as const };

  state.claimedQuestIds.push(questId);
  state.xp += target.xpReward;
  state.coins += target.coinReward;

  if (authUserId) {
    try {
      await pool.query(`UPDATE profiles SET xp = xp + $1, updated_at = NOW() WHERE user_id = $2`, [
        target.xpReward,
        authUserId,
      ]);
    } catch {
      // Ignore when local DB is offline.
    }
  }

  return { status: 200 as const, xpAwarded: target.xpReward, coinsAwarded: target.coinReward };
}

export function equipGear(ownerKey: string, itemId: string) {
  const state = getOwnerState(ownerKey);
  if (!state.collectibles.includes(itemId)) {
    return { error: 'Item not unlocked yet.', status: 403 as const };
  }
  state.equippedGear = itemId;
  return { status: 200 as const, equippedGear: itemId };
}
