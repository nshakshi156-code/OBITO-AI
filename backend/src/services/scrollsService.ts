import crypto from 'crypto';

import { VERIFIED_CURRICULUM_ENTRIES } from '../data/curriculumCatalog';
import { AiProviderError, generateAiResponse, getAiStatus } from './aiProviderService';

export interface ScrollNote {
  id: string;
  ownerKey: string;
  title: string;
  content: string;
  grade: string;
  board: string;
  subject: string;
  chapter: string;
  attachments: { name: string; type: string }[];
  isFavourite: boolean;
  isBookmarked: boolean;
  lastViewedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type SummaryType =
  | 'short'
  | 'detailed'
  | 'chapter'
  | 'exam'
  | 'important_points'
  | 'definitions'
  | 'formula_sheet'
  | 'revision_notes';

export interface ScrollSummary {
  id: string;
  ownerKey: string;
  title: string;
  summaryType: SummaryType;
  content: string;
  sourceLabel: string;
  grade: string;
  subject: string;
  chapter: string;
  createdAt: string;
}

export interface ScrollFlashcard {
  id: string;
  ownerKey: string;
  deckTitle: string;
  question: string;
  answer: string;
  difficulty: 'easy' | 'medium' | 'difficult';
  status: 'unseen' | 'understood' | 'needs_revision';
  grade: string;
  subject: string;
  chapter: string;
  createdAt: string;
}

export interface MindMapNode {
  id: string;
  label: string;
  parentId: string | null;
  x: number;
  y: number;
  collapsed?: boolean;
}

export interface ScrollMindMap {
  id: string;
  ownerKey: string;
  title: string;
  centralTopic: string;
  nodes: MindMapNode[];
  grade: string;
  subject: string;
  chapter: string;
  createdAt: string;
  updatedAt: string;
}

const notesStore = new Map<string, ScrollNote[]>();
const summariesStore = new Map<string, ScrollSummary[]>();
const flashcardsStore = new Map<string, ScrollFlashcard[]>();
const mindmapsStore = new Map<string, ScrollMindMap[]>();

function getOwnerNotes(ownerKey: string): ScrollNote[] {
  let list = notesStore.get(ownerKey);
  if (!list) {
    list = [];
    notesStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerSummaries(ownerKey: string): ScrollSummary[] {
  let list = summariesStore.get(ownerKey);
  if (!list) {
    list = [];
    summariesStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerFlashcards(ownerKey: string): ScrollFlashcard[] {
  let list = flashcardsStore.get(ownerKey);
  if (!list) {
    list = [];
    flashcardsStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerMindMaps(ownerKey: string): ScrollMindMap[] {
  let list = mindmapsStore.get(ownerKey);
  if (!list) {
    list = [];
    mindmapsStore.set(ownerKey, list);
  }
  return list;
}

export function getWorkspace(ownerKey: string, q?: string) {
  const query = q?.trim().toLowerCase() || '';
  const allNotes = getOwnerNotes(ownerKey);
  const notes = query
    ? allNotes.filter(
        (n) =>
          n.title.toLowerCase().includes(query) ||
          n.content.toLowerCase().includes(query) ||
          n.subject.toLowerCase().includes(query) ||
          n.chapter.toLowerCase().includes(query)
      )
    : allNotes;

  const summaries = getOwnerSummaries(ownerKey);
  const flashcards = getOwnerFlashcards(ownerKey);
  const mindmaps = getOwnerMindMaps(ownerKey);

  return {
    notes,
    summaries,
    flashcards,
    mindmaps,
    bookmarks: allNotes.filter((n) => n.isBookmarked || n.isFavourite),
    recentlyViewed: [...allNotes]
      .sort((a, b) => b.lastViewedAt.localeCompare(a.lastViewedAt))
      .slice(0, 6),
    curriculumSources: VERIFIED_CURRICULUM_ENTRIES.map((e) => ({
      id: e.id,
      label: `${e.grade} ${e.board} • ${e.subject}: ${e.topic}`,
      grade: e.grade,
      subject: e.subject,
      chapter: e.chapter,
    })),
  };
}

export function createNote(
  ownerKey: string,
  input: {
    title: string;
    content: string;
    grade?: string;
    board?: string;
    subject?: string;
    chapter?: string;
    attachments?: { name: string; type: string }[];
    isFavourite?: boolean;
    isBookmarked?: boolean;
  }
): ScrollNote {
  const now = new Date().toISOString();
  const note: ScrollNote = {
    id: crypto.randomUUID(),
    ownerKey,
    title: input.title.trim(),
    content: input.content,
    grade: input.grade || 'Grade 10',
    board: input.board || 'CBSE',
    subject: input.subject || 'General',
    chapter: input.chapter || '',
    attachments: input.attachments ?? [],
    isFavourite: Boolean(input.isFavourite),
    isBookmarked: Boolean(input.isBookmarked),
    lastViewedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  getOwnerNotes(ownerKey).unshift(note);
  return note;
}

export function updateNote(
  ownerKey: string,
  noteId: string,
  patch: Partial<
    Pick<
      ScrollNote,
      | 'title'
      | 'content'
      | 'grade'
      | 'board'
      | 'subject'
      | 'chapter'
      | 'attachments'
      | 'isFavourite'
      | 'isBookmarked'
    >
  >
): ScrollNote | null {
  const list = getOwnerNotes(ownerKey);
  const idx = list.findIndex((n) => n.id === noteId);
  if (idx === -1) return null;

  const updated: ScrollNote = {
    ...list[idx],
    ...patch,
    lastViewedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  return updated;
}

export function deleteNote(ownerKey: string, noteId: string): boolean {
  const list = getOwnerNotes(ownerKey);
  const next = list.filter((n) => n.id !== noteId);
  if (next.length === list.length) return false;
  notesStore.set(ownerKey, next);
  return true;
}

function resolveGroundedSource(
  ownerKey: string,
  params: { curriculumId?: string; noteId?: string; documentText?: string; documentName?: string }
): { sourceLabel: string; sourceText: string; grade: string; subject: string; chapter: string } {
  if (params.curriculumId) {
    const entry = VERIFIED_CURRICULUM_ENTRIES.find((e) => e.id === params.curriculumId);
    if (!entry) {
      throw new AiProviderError('Selected curriculum entry was not found.', 404, 'SOURCE_NOT_FOUND');
    }
    return {
      sourceLabel: `${entry.grade} ${entry.subject}: ${entry.topic}`,
      sourceText: [
        `Chapter: ${entry.chapter}`,
        `Topic: ${entry.topic}`,
        `Objectives: ${entry.learningObjectives.join('; ')}`,
        `Definitions: ${entry.keyDefinitions.join('; ')}`,
        `Formulas: ${entry.formulas.join('; ')}`,
        `Explanation: ${entry.detailedExplanation}`,
        `Examples: ${entry.examples.join('; ')}`,
      ].join('\n'),
      grade: entry.grade,
      subject: entry.subject,
      chapter: entry.chapter,
    };
  }

  if (params.noteId) {
    const note = getOwnerNotes(ownerKey).find((n) => n.id === params.noteId);
    if (!note || !note.content.trim()) {
      throw new AiProviderError('Selected note is empty or not found.', 400, 'EMPTY_SOURCE');
    }
    return {
      sourceLabel: `Note: ${note.title}`,
      sourceText: note.content,
      grade: note.grade,
      subject: note.subject,
      chapter: note.chapter,
    };
  }

  if (params.documentText && params.documentText.trim().length > 0) {
    return {
      sourceLabel: params.documentName || 'Uploaded Document',
      sourceText: params.documentText.trim(),
      grade: 'Grade 10',
      subject: 'General',
      chapter: '',
    };
  }

  throw new AiProviderError(
    'Please select a verified curriculum topic, a non-empty note, or upload a document first.',
    400,
    'NO_SOURCE_CONTENT'
  );
}

export async function generateSummary(
  ownerKey: string,
  params: {
    summaryType: SummaryType;
    language: string;
    curriculumId?: string;
    noteId?: string;
    documentText?: string;
    documentName?: string;
  }
): Promise<ScrollSummary> {
  const source = resolveGroundedSource(ownerKey, params);

  const typeInstructions: Record<SummaryType, string> = {
    short: 'Write a crisp 3-5 sentence short summary.',
    detailed: 'Write a well-structured detailed summary with headings and examples.',
    chapter: 'Write a chapter-wise structured summary covering all major sections.',
    exam: 'Write an exam-focused summary highlighting likely exam questions and marking points.',
    important_points: 'Extract the most important points as concise bullet points.',
    definitions: 'Extract and clearly state all key definitions from the source.',
    formula_sheet: 'Create a clean Formula Sheet with symbols and SI units from the source.',
    revision_notes: 'Create rapid revision notes suitable for last-minute review.',
  };

  const content = !getAiStatus().configured ? 'Source highlights (AI unavailable)\n' +
    source.sourceText.split(/(?<=[.!?])\s+|\n+/).filter(Boolean).slice(0, params.summaryType === 'detailed' ? 10 : 4).join('\n').slice(0, 2500) : await generateAiResponse({
    message: `${typeInstructions[params.summaryType]} Base your output strictly on the provided source material.`,
    mode: params.summaryType === 'detailed' ? 'detailed' : 'revision',
    language: params.language,
    subject: source.subject,
    documentName: source.sourceLabel,
    documentText: source.sourceText,
  });

  const summary: ScrollSummary = {
    id: crypto.randomUUID(),
    ownerKey,
    title: `${params.summaryType.replace('_', ' ').toUpperCase()} • ${source.sourceLabel}`,
    summaryType: params.summaryType,
    content,
    sourceLabel: source.sourceLabel,
    grade: source.grade,
    subject: source.subject,
    chapter: source.chapter,
    createdAt: new Date().toISOString(),
  };

  getOwnerSummaries(ownerKey).unshift(summary);
  return summary;
}

export async function generateFlashcards(
  ownerKey: string,
  params: {
    language: string;
    curriculumId?: string;
    noteId?: string;
    documentText?: string;
    documentName?: string;
  }
): Promise<ScrollFlashcard[]> {
  const source = resolveGroundedSource(ownerKey, params);

  const raw = !getAiStatus().configured ? JSON.stringify(
    source.sourceText.split(/(?<=[.!?])\s+|\n+/).map(line => line.trim()).filter(Boolean).slice(0, 4).map(line => {
      const answer = line.match(/[\p{L}\p{N}]{4,}/gu)?.sort((a, b) => b.length - a.length)[0] || line;
      return { question: 'Recall (AI unavailable) — ' + line.replace(answer, '____'), answer, difficulty: 'medium' };
    })
  ) : await generateAiResponse({
    message:
      'Generate 4 study flashcards strictly from the provided source. Respond with VALID JSON ONLY as an array of objects: [{"question":"...","answer":"...","difficulty":"easy"|"medium"|"difficult"}].',
    mode: 'revision',
    language: params.language,
    subject: source.subject,
    documentName: source.sourceLabel,
    documentText: source.sourceText,
  });

  let parsed: { question?: string; answer?: string; difficulty?: string }[] = [];
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  try {
    parsed = JSON.parse(cleaned) as typeof parsed;
  } catch {
    const match = /\[[\s\S]*\]/.exec(cleaned);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as typeof parsed;
      } catch {
        parsed = [];
      }
    }
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new AiProviderError('Could not parse generated flashcards. Please try again.', 502, 'FLASHCARD_PARSE_ERROR');
  }

  const now = new Date().toISOString();
  const created: ScrollFlashcard[] = parsed
    .filter((c) => c.question && c.answer)
    .map((c) => ({
      id: crypto.randomUUID(),
      ownerKey,
      deckTitle: source.sourceLabel,
      question: String(c.question),
      answer: String(c.answer),
      difficulty:
        c.difficulty === 'easy' || c.difficulty === 'difficult' ? c.difficulty : 'medium',
      status: 'unseen',
      grade: source.grade,
      subject: source.subject,
      chapter: source.chapter,
      createdAt: now,
    }));

  const store = getOwnerFlashcards(ownerKey);
  store.unshift(...created);
  return created;
}

export function updateFlashcardStatus(
  ownerKey: string,
  cardId: string,
  status: 'unseen' | 'understood' | 'needs_revision'
): ScrollFlashcard | null {
  const list = getOwnerFlashcards(ownerKey);
  const card = list.find((c) => c.id === cardId);
  if (!card) return null;
  card.status = status;
  return card;
}

export function saveMindMap(
  ownerKey: string,
  input: {
    id?: string;
    title: string;
    centralTopic: string;
    nodes: MindMapNode[];
    grade?: string;
    subject?: string;
    chapter?: string;
  }
): ScrollMindMap {
  const list = getOwnerMindMaps(ownerKey);
  const now = new Date().toISOString();

  if (input.id) {
    const idx = list.findIndex((m) => m.id === input.id);
    if (idx !== -1) {
      list[idx] = {
        ...list[idx],
        title: input.title.trim(),
        centralTopic: input.centralTopic.trim(),
        nodes: input.nodes,
        grade: input.grade || list[idx].grade,
        subject: input.subject || list[idx].subject,
        chapter: input.chapter ?? list[idx].chapter,
        updatedAt: now,
      };
      return list[idx];
    }
  }

  const created: ScrollMindMap = {
    id: crypto.randomUUID(),
    ownerKey,
    title: input.title.trim(),
    centralTopic: input.centralTopic.trim(),
    nodes: input.nodes,
    grade: input.grade || 'Grade 10',
    subject: input.subject || 'General',
    chapter: input.chapter || '',
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  return created;
}

export function deleteMindMap(ownerKey: string, id: string): boolean {
  const list = getOwnerMindMaps(ownerKey);
  const next = list.filter((m) => m.id !== id);
  if (next.length === list.length) return false;
  mindmapsStore.set(ownerKey, next);
  return true;
}
