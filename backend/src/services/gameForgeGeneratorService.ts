import crypto from 'crypto';

import { generateAiResponse } from './aiProviderService';
import type { GameForgeChapter, GameForgeDocument } from './gameForgeService';

export type GameType =
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'match'
  | 'flashcards'
  | 'memory_match'
  | 'formula'
  | 'arrange_steps';

export type GameDifficulty = 'easy' | 'medium' | 'hard';

export interface GameQuestion {
  id: string;
  type: GameType;
  prompt: string;
  options?: string[];
  pairs?: { left: string; right: string }[];
  steps?: string[];
  answer: string;
  explanation: string;
  sourceChapter: string;
}

export interface GeneratedGame {
  id: string;
  userId: string;
  documentId: string;
  title: string;
  subject: string;
  gameType: GameType;
  difficulty: GameDifficulty;
  chapterIds: string[];
  questions: GameQuestion[];
  sourceMode: 'ai' | 'grounded-fallback';
  createdAt: string;
}

const memoryGames = new Map<string, GeneratedGame[]>();

function getUserGames(userId: string): GeneratedGame[] {
  let list = memoryGames.get(userId);
  if (!list) {
    list = [];
    memoryGames.set(userId, list);
  }
  return list;
}

function extractSentencesWithChapter(chapters: GameForgeChapter[]) {
  const out: { text: string; chapter: string }[] = [];
  for (const ch of chapters) {
    const raw = ch.content
      .replace(/\r\n/g, '\n')
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 24 && s.length <= 240);
    for (const text of raw) {
      out.push({ text, chapter: ch.title });
    }
  }
  return out;
}

function pickKeyWord(sentence: string): string {
  const words = sentence.match(/[A-Za-z][A-Za-z0-9-]{4,}/g) ?? [];
  const skip = new Set(['which', 'their', 'there', 'where', 'these', 'those', 'about', 'after', 'before', 'because']);
  const filtered = words.filter((w) => !skip.has(w.toLowerCase()));
  return filtered.sort((a, b) => b.length - a.length)[0] ?? words[0] ?? 'concept';
}

export function buildGroundedQuestionsFromChapters(
  chapters: GameForgeChapter[],
  gameType: GameType,
  count: number
): GameQuestion[] {
  const pool = extractSentencesWithChapter(chapters);
  if (pool.length === 0) {
    return [];
  }

  const limit = Math.max(1, Math.min(20, count));
  const questions: GameQuestion[] = [];

  for (let i = 0; i < Math.min(limit, pool.length); i++) {
    const item = pool[i];
    const keyword = pickKeyWord(item.text);
    const id = `q-${i + 1}`;
    const otherKeywords = pool
      .filter((_, idx) => idx !== i)
      .map((p) => pickKeyWord(p.text))
      .filter((k) => k.toLowerCase() !== keyword.toLowerCase());
    const distractors = [...new Set(otherKeywords)].slice(0, 3);
    while (distractors.length < 3) {
      distractors.push(`Not mentioned in ${item.chapter.slice(0, 18)}`);
    }

    if (gameType === 'mcq') {
      const blanked = item.text.replace(new RegExp(`\\b${keyword}\\b`, 'i'), '_____');
      questions.push({
        id,
        type: 'mcq',
        prompt: `According to ${item.chapter}, which term completes this statement?\n"${blanked}"`,
        options: [keyword, ...distractors],
        answer: keyword,
        explanation: `Source (${item.chapter}): ${item.text}`,
        sourceChapter: item.chapter,
      });
    } else if (gameType === 'true_false') {
      questions.push({
        id,
        type: 'true_false',
        prompt: `True or False: ${item.text}`,
        options: ['True', 'False'],
        answer: 'True',
        explanation: `Directly stated in ${item.chapter}.`,
        sourceChapter: item.chapter,
      });
    } else if (gameType === 'fill_blank') {
      const blanked = item.text.replace(new RegExp(`\\b${keyword}\\b`, 'i'), '______');
      questions.push({
        id,
        type: 'fill_blank',
        prompt: `Fill in the blank: ${blanked}`,
        answer: keyword,
        explanation: `Source (${item.chapter}): ${item.text}`,
        sourceChapter: item.chapter,
      });
    } else if (gameType === 'match' || gameType === 'memory_match') {
      const pairs = pool.slice(i, i + 3).map((p) => ({
        left: pickKeyWord(p.text),
        right: p.text.slice(0, 72) + (p.text.length > 72 ? '…' : ''),
      }));
      questions.push({
        id,
        type: gameType,
        prompt:
          gameType === 'match'
            ? 'Match each key term with its exact statement from your notes.'
            : 'Match each memory card pair to its definition from your notes.',
        pairs,
        answer: pairs.map((p) => `${p.left} → ${p.right}`).join(' | '),
        explanation: `Grounded pairs extracted from ${item.chapter}.`,
        sourceChapter: item.chapter,
      });
    } else if (gameType === 'flashcards') {
      questions.push({
        id,
        type: 'flashcards',
        prompt: `Key Term: ${keyword}`,
        answer: item.text,
        explanation: `Flashcard front/back extracted from ${item.chapter}.`,
        sourceChapter: item.chapter,
      });
    } else if (gameType === 'formula') {
      const hasFormula = /=|≈|∝|→|\^|\+|\-|\//.test(item.text);
      const target = hasFormula
        ? item.text
        : `${item.text} (No explicit equation found in this line; verify concept definition.)`;
      questions.push({
        id,
        type: 'formula',
        prompt: `Recall the exact relation/statement from ${item.chapter} mentioning "${keyword}".`,
        answer: target,
        explanation: `Strictly grounded in ${item.chapter}; no formulas were invented.`,
        sourceChapter: item.chapter,
      });
    } else {
      const steps = pool
        .slice(i, i + 3)
        .map((p) => p.text.slice(0, 84) + (p.text.length > 84 ? '…' : ''));
      questions.push({
        id,
        type: 'arrange_steps',
        prompt: `Arrange these statements from ${item.chapter} in the order they appear in your notes.`,
        steps,
        answer: steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n'),
        explanation: `Correct document order from ${item.chapter}.`,
        sourceChapter: item.chapter,
      });
    }
  }

  return questions;
}

export async function generateGameFromDocument(params: {
  userId: string;
  document: GameForgeDocument;
  chapterIds?: string[];
  subject: string;
  gameType: GameType;
  difficulty: GameDifficulty;
  questionCount: number;
}): Promise<GeneratedGame> {
  const selectedChapters =
    params.chapterIds && params.chapterIds.length > 0
      ? params.document.chapters.filter((c) => params.chapterIds!.includes(c.id))
      : params.document.chapters;

  if (selectedChapters.length === 0) {
    throw new Error('No matching chapters selected from the uploaded document.');
  }

  const combinedText = selectedChapters
    .map((c) => `[${c.title}]\n${c.content}`)
    .join('\n\n')
    .slice(0, 8000);

  let questions: GameQuestion[] = [];
  let sourceMode: 'ai' | 'grounded-fallback' = 'grounded-fallback';

  try {
    const aiRes = await generateAiResponse({
      mode: 'exam',
      language: 'English',
      subject: params.subject,
      documentName: params.document.title,
      documentText: combinedText,
      message: `Generate strictly ${params.questionCount} ${params.difficulty} difficulty "${params.gameType}" educational game items ONLY from the provided document. Return pure JSON array: [{"prompt":"...","options":["..."],"answer":"...","explanation":"...","sourceChapter":"..."}]. Never invent formulas or outside facts.`,
    });
    const raw = aiRes ?? '';
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as Array<Record<string, unknown>>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        questions = parsed.slice(0, params.questionCount).map((item, idx) => ({
          id: `q-${idx + 1}`,
          type: params.gameType,
          prompt: String(item.prompt ?? ''),
          options: Array.isArray(item.options) ? item.options.map(String) : undefined,
          answer: String(item.answer ?? ''),
          explanation: String(item.explanation ?? 'Grounded in uploaded study notes.'),
          sourceChapter: String(item.sourceChapter ?? selectedChapters[0].title),
        }));
        sourceMode = 'ai';
      }
    }
  } catch {
    // Fall back deterministically to actual extracted document sentences
  }

  if (questions.length === 0) {
    questions = buildGroundedQuestionsFromChapters(
      selectedChapters,
      params.gameType,
      params.questionCount
    );
    sourceMode = 'grounded-fallback';
  }

  if (questions.length === 0) {
    throw new Error('Could not generate questions: selected chapters contain too little text.');
  }

  const game: GeneratedGame = {
    id: `gfg-${crypto.randomUUID().slice(0, 12)}`,
    userId: params.userId,
    documentId: params.document.id,
    title: `${params.document.title} — ${params.gameType.replace('_', ' ').toUpperCase()}`,
    subject: params.subject,
    gameType: params.gameType,
    difficulty: params.difficulty,
    chapterIds: selectedChapters.map((c) => c.id),
    questions,
    sourceMode,
    createdAt: new Date().toISOString(),
  };

  return game;
}

export function saveGeneratedGame(game: GeneratedGame): GeneratedGame {
  const list = getUserGames(game.userId);
  const existingIdx = list.findIndex((g) => g.id === game.id);
  if (existingIdx >= 0) {
    list[existingIdx] = game;
  } else {
    list.unshift(game);
  }
  return game;
}

export function listSavedGames(userId: string): GeneratedGame[] {
  return [...getUserGames(userId)];
}

export function deleteSavedGame(userId: string, gameId: string): boolean {
  const list = getUserGames(userId);
  const idx = list.findIndex((g) => g.id === gameId);
  if (idx === -1) return false;
  list.splice(idx, 1);
  return true;
}
