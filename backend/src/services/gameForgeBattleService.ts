import crypto from 'crypto';

import type { GameQuestion } from './gameForgeGeneratorService';

export type BattleMode = '1v1' | 'group' | 'chapter' | 'revision';
export type BattleStatus = 'waiting' | 'active' | 'finished';

export interface BattlePlayerState {
  userId: string;
  displayName: string;
  score: number;
  correctCount: number;
  answeredQuestionIds: string[];
  joinedAt: string;
}

export interface BattleRoom {
  code: string;
  hostUserId: string;
  mode: BattleMode;
  title: string;
  documentId: string;
  status: BattleStatus;
  maxPlayers: number;
  questions: GameQuestion[];
  players: BattlePlayerState[];
  createdAt: string;
}

export interface PublicBattleView {
  code: string;
  mode: BattleMode;
  title: string;
  status: BattleStatus;
  maxPlayers: number;
  questionCount: number;
  isHost: boolean;
  players: {
    displayName: string;
    score: number;
    correctCount: number;
    answeredCount: number;
    xpReward: number;
  }[];
  questions: {
    id: string;
    type: string;
    prompt: string;
    options?: string[];
    sourceChapter: string;
    answeredByMe: boolean;
  }[];
  createdAt: string;
}

const rooms = new Map<string, BattleRoom>();

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

export function createBattleRoom(params: {
  hostUserId: string;
  hostDisplayName: string;
  mode: BattleMode;
  title: string;
  documentId: string;
  questions: GameQuestion[];
}): BattleRoom {
  if (params.questions.length === 0) {
    throw new Error('At least 1 question is required to create a battle room.');
  }
  const code = generateRoomCode();
  const maxPlayers = params.mode === '1v1' ? 2 : 6;
  const room: BattleRoom = {
    code,
    hostUserId: params.hostUserId,
    mode: params.mode,
    title: params.title.trim() || 'Shinobi Quiz Battle',
    documentId: params.documentId,
    status: 'waiting',
    maxPlayers,
    questions: params.questions,
    players: [
      {
        userId: params.hostUserId,
        displayName: params.hostDisplayName.trim() || 'Shinobi Host',
        score: 0,
        correctCount: 0,
        answeredQuestionIds: [],
        joinedAt: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
  };
  rooms.set(code, room);
  return room;
}

export function joinBattleRoom(params: {
  roomCode: string;
  userId: string;
  displayName: string;
}): BattleRoom {
  const code = params.roomCode.trim().toUpperCase();
  const room = rooms.get(code);
  if (!room) throw new Error('Battle room not found.');
  const existing = room.players.find((p) => p.userId === params.userId);
  if (existing) return room; // Safe reconnect
  if (room.players.length >= room.maxPlayers) {
    throw new Error(`Battle room is full (max ${room.maxPlayers} players).`);
  }
  room.players.push({
    userId: params.userId,
    displayName: params.displayName.trim() || 'Shinobi Challenger',
    score: 0,
    correctCount: 0,
    answeredQuestionIds: [],
    joinedAt: new Date().toISOString(),
  });
  return room;
}

export function startBattleRoom(roomCode: string, userId: string): BattleRoom {
  const room = rooms.get(roomCode.trim().toUpperCase());
  if (!room) throw new Error('Battle room not found.');
  if (room.hostUserId !== userId) throw new Error('Only the room host can start the battle.');
  room.status = 'active';
  return room;
}

export function submitBattleAnswer(params: {
  roomCode: string;
  userId: string;
  questionId: string;
  answer: string;
}): { isCorrect: boolean; correctAnswer: string; explanation: string; score: number } {
  const room = rooms.get(params.roomCode.trim().toUpperCase());
  if (!room) throw new Error('Battle room not found.');

  const player = room.players.find((p) => p.userId === params.userId);
  if (!player) throw new Error('You are not a member of this battle room.');

  if (player.answeredQuestionIds.includes(params.questionId)) {
    throw new Error('Duplicate submission rejected: question already answered.');
  }
  if (room.status !== 'active') throw new Error('Battle is not currently active.');
  const question = room.questions.find((q) => q.id === params.questionId);
  if (!question) throw new Error('Question not found in battle room.');

  const isCorrect =
    params.answer.trim().toLowerCase() === question.answer.trim().toLowerCase();
  player.answeredQuestionIds.push(params.questionId);
  if (isCorrect) {
    player.correctCount += 1;
    player.score += 20;
  }

  const allDone = room.players.every(
    (p) => p.answeredQuestionIds.length >= room.questions.length
  );
  if (allDone) room.status = 'finished';

  return {
    isCorrect,
    correctAnswer: question.answer,
    explanation: question.explanation,
    score: player.score,
  };
}

export function rematchBattleRoom(roomCode: string, userId: string): BattleRoom {
  const room = rooms.get(roomCode.trim().toUpperCase());
  if (!room) throw new Error('Battle room not found.');
  if (room.hostUserId !== userId) throw new Error('Only the host can start a rematch.');
  for (const p of room.players) {
    p.score = 0;
    p.correctCount = 0;
    p.answeredQuestionIds = [];
  }
  room.status = 'active';
  return room;
}

export function toPublicBattleView(room: BattleRoom, viewerUserId: string): PublicBattleView {
  const member = room.players.find((p) => p.userId === viewerUserId);
  if (!member) throw new Error('Access denied: not a member of this battle room.');
  const answeredSet = new Set(member.answeredQuestionIds);
  return {
    code: room.code,
    mode: room.mode,
    title: room.title,
    status: room.status,
    maxPlayers: room.maxPlayers,
    questionCount: room.questions.length,
    isHost: room.hostUserId === viewerUserId,
    players: [...room.players]
      .sort((a, b) => b.score - a.score)
      .map((p) => ({
        displayName: p.displayName,
        score: p.score,
        correctCount: p.correctCount,
        answeredCount: p.answeredQuestionIds.length,
        xpReward: p.correctCount * 15,
      })),
    questions: room.questions.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      sourceChapter: q.sourceChapter,
      answeredByMe: answeredSet.has(q.id),
    })),
    createdAt: room.createdAt,
  };
}

export function getBattleRoom(roomCode: string): BattleRoom | null {
  return rooms.get(roomCode.trim().toUpperCase()) ?? null;
}

export function listUserBattleHistory(userId: string): PublicBattleView[] {
  const out: PublicBattleView[] = [];
  for (const room of rooms.values()) {
    if (room.players.some((p) => p.userId === userId)) {
      out.push(toPublicBattleView(room, userId));
    }
  }
  return out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
