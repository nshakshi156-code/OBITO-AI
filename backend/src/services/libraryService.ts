import crypto from 'crypto';

import {
  VERIFIED_LIBRARY_CATALOGUE,
  type LibraryResourceRecord,
} from '../data/verifiedResources';
import { pool } from '../database/pool';
import { generateAiResponse } from './aiProviderService';

export interface LibrarySearchParams {
  q?: string;
  grade?: string;
  board?: string;
  subject?: string;
  resourceType?: string;
  language?: string;
  availability?: 'all' | 'downloadable' | 'online';
  sort?: 'recent' | 'alphabetical' | 'popular';
  page?: number;
  limit?: number;
}

export interface UserLibraryItemState {
  resourceId: string;
  isSaved: boolean;
  isDownloaded: boolean;
  lastPage: number;
  totalPages: number;
  progressPercent: number;
  lastReadAt: string | null;
}

export interface BookmarkRecord {
  id: string;
  resourceId: string;
  pageNumber: number;
  label: string;
  createdAt: string;
}

export interface AnnotationRecord {
  id: string;
  resourceId: string;
  pageNumber: number;
  highlightText: string;
  noteText: string;
  createdAt: string;
}

// In-memory fallback state when PostgreSQL tables are not migrated yet
const memoryCatalog = new Map<string, LibraryResourceRecord>(
  VERIFIED_LIBRARY_CATALOGUE.map((item) => [item.id, { ...item }])
);
const memoryUserItems = new Map<string, Map<string, UserLibraryItemState>>();
const memoryBookmarks = new Map<string, BookmarkRecord[]>();
const memoryAnnotations = new Map<string, AnnotationRecord[]>();

function getUserItemMap(ownerKey: string): Map<string, UserLibraryItemState> {
  let map = memoryUserItems.get(ownerKey);
  if (!map) {
    map = new Map();
    memoryUserItems.set(ownerKey, map);
  }
  return map;
}

export async function ensureCatalogueSeeded(): Promise<void> {
  try {
    for (const r of VERIFIED_LIBRARY_CATALOGUE) {
      await pool.query(
        `INSERT INTO library_resources (
           id, title, description, subject, grade, education_board, language,
           file_location, cover_image, source_url, author_or_org, license_info,
           download_permitted, file_format, resource_type, publication_info,
           chapters, keywords, pages, created_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb,$19::jsonb,$20)
         ON CONFLICT (id) DO NOTHING`,
        [
          r.id,
          r.title,
          r.description,
          r.subject,
          r.grade,
          r.educationBoard,
          r.language,
          r.fileLocation,
          r.coverAccent,
          r.sourceUrl,
          r.authorOrOrg,
          r.licenseInfo,
          r.downloadPermitted,
          r.fileFormat,
          r.resourceType,
          r.publicationInfo,
          JSON.stringify(r.chapters),
          JSON.stringify(r.keywords),
          JSON.stringify(r.pages),
          r.createdAt,
        ]
      );
    }
  } catch {
    // Fallback to in-memory verified catalogue if DB is not migrated yet
  }
}

export async function searchLibraryResources(params: LibrarySearchParams) {
  await ensureCatalogueSeeded();

  const q = params.q?.trim().toLowerCase() || '';
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 20));

  let items = Array.from(memoryCatalog.values());

  if (q) {
    items = items.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q) ||
        r.grade.toLowerCase().includes(q) ||
        r.educationBoard.toLowerCase().includes(q) ||
        r.authorOrOrg.toLowerCase().includes(q) ||
        r.language.toLowerCase().includes(q) ||
        r.chapters.some((c) => c.toLowerCase().includes(q)) ||
        r.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }

  if (params.grade && params.grade !== 'All') {
    items = items.filter((r) => r.grade.toLowerCase() === params.grade!.toLowerCase());
  }
  if (params.board && params.board !== 'All') {
    items = items.filter((r) => r.educationBoard.toLowerCase() === params.board!.toLowerCase());
  }
  if (params.subject && params.subject !== 'All') {
    items = items.filter((r) => r.subject.toLowerCase() === params.subject!.toLowerCase());
  }
  if (params.resourceType && params.resourceType !== 'All') {
    items = items.filter((r) => r.resourceType.toLowerCase() === params.resourceType!.toLowerCase());
  }
  if (params.language && params.language !== 'All') {
    items = items.filter((r) => r.language.toLowerCase() === params.language!.toLowerCase());
  }
  if (params.availability === 'downloadable') {
    items = items.filter((r) => r.downloadPermitted);
  } else if (params.availability === 'online') {
    items = items.filter((r) => !r.downloadPermitted);
  }

  if (params.sort === 'alphabetical') {
    items.sort((a, b) => a.title.localeCompare(b.title));
  } else if (params.sort === 'popular') {
    items.sort((a, b) => b.viewCount - a.viewCount);
  } else {
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const total = items.length;
  const start = (page - 1) * limit;
  const paged = items.slice(start, start + limit);

  return {
    resources: paged,
    total,
    page,
    limit,
    catalogueSummary: {
      verifiedCount: memoryCatalog.size,
      note: 'Only verified open-licensed (CC BY) resources and official portal references are listed. Additional Grades 1–12 and board resources require institutional/OER import.',
    },
  };
}

export async function getLibraryResourceById(id: string): Promise<LibraryResourceRecord | null> {
  await ensureCatalogueSeeded();
  const item = memoryCatalog.get(id);
  if (!item) return null;
  item.viewCount += 1;
  try {
    await pool.query('UPDATE library_resources SET view_count = view_count + 1 WHERE id = $1', [id]);
  } catch {
    // Ignore if DB not migrated
  }
  return item;
}

export async function getMyLibrary(ownerKey: string) {
  await ensureCatalogueSeeded();
  const userMap = getUserItemMap(ownerKey);
  const items = Array.from(userMap.values());
  const catalogById = (id: string) => memoryCatalog.get(id);

  const savedBooks = items
    .filter((i) => i.isSaved)
    .map((i) => ({ state: i, resource: catalogById(i.resourceId) }))
    .filter((x) => Boolean(x.resource));

  const recentlyRead = items
    .filter((i) => Boolean(i.lastReadAt))
    .sort((a, b) => (b.lastReadAt || '').localeCompare(a.lastReadAt || ''))
    .map((i) => ({ state: i, resource: catalogById(i.resourceId) }))
    .filter((x) => Boolean(x.resource));

  const downloadedResources = items
    .filter((i) => i.isDownloaded && catalogById(i.resourceId)?.downloadPermitted)
    .map((i) => ({ state: i, resource: catalogById(i.resourceId) }))
    .filter((x) => Boolean(x.resource));

  return {
    savedBooks,
    recentlyRead,
    downloadedResources,
    bookmarks: memoryBookmarks.get(ownerKey) ?? [],
    annotations: memoryAnnotations.get(ownerKey) ?? [],
  };
}

export async function toggleSaveResource(ownerKey: string, resourceId: string) {
  const resource = memoryCatalog.get(resourceId);
  if (!resource) return null;

  const userMap = getUserItemMap(ownerKey);
  const current = userMap.get(resourceId) ?? {
    resourceId,
    isSaved: false,
    isDownloaded: false,
    lastPage: 1,
    totalPages: Math.max(1, resource.pages.length),
    progressPercent: 0,
    lastReadAt: null,
  };
  current.isSaved = !current.isSaved;
  userMap.set(resourceId, current);
  return current;
}

export async function updateReadingProgress(
  ownerKey: string,
  resourceId: string,
  pageNumber: number
) {
  const resource = memoryCatalog.get(resourceId);
  if (!resource) return null;

  const totalPages = Math.max(1, resource.pages.length);
  const clampedPage = Math.max(1, Math.min(totalPages, pageNumber));
  const progressPercent = Math.round((clampedPage / totalPages) * 100);

  const userMap = getUserItemMap(ownerKey);
  const current = userMap.get(resourceId) ?? {
    resourceId,
    isSaved: false,
    isDownloaded: false,
    lastPage: 1,
    totalPages,
    progressPercent: 0,
    lastReadAt: null,
  };

  current.lastPage = clampedPage;
  current.totalPages = totalPages;
  current.progressPercent = progressPercent;
  current.lastReadAt = new Date().toISOString();
  userMap.set(resourceId, current);

  return current;
}

export async function setDownloadedStatus(
  ownerKey: string,
  resourceId: string,
  downloaded: boolean
): Promise<{ allowed: boolean; state: UserLibraryItemState | null }> {
  const resource = memoryCatalog.get(resourceId);
  if (!resource) return { allowed: false, state: null };

  if (downloaded && !resource.downloadPermitted) {
    return { allowed: false, state: null };
  }

  const userMap = getUserItemMap(ownerKey);
  const current = userMap.get(resourceId) ?? {
    resourceId,
    isSaved: false,
    isDownloaded: false,
    lastPage: 1,
    totalPages: Math.max(1, resource.pages.length),
    progressPercent: 0,
    lastReadAt: null,
  };
  current.isDownloaded = downloaded;
  userMap.set(resourceId, current);
  return { allowed: true, state: current };
}

export function addBookmark(ownerKey: string, resourceId: string, pageNumber: number, label: string) {
  const list = memoryBookmarks.get(ownerKey) ?? [];
  const item: BookmarkRecord = {
    id: crypto.randomUUID(),
    resourceId,
    pageNumber,
    label: label.trim() || `Page ${pageNumber}`,
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  memoryBookmarks.set(ownerKey, list);
  return item;
}

export function deleteBookmark(ownerKey: string, bookmarkId: string) {
  const list = memoryBookmarks.get(ownerKey) ?? [];
  memoryBookmarks.set(
    ownerKey,
    list.filter((b) => b.id !== bookmarkId)
  );
}

export function addAnnotation(
  ownerKey: string,
  resourceId: string,
  pageNumber: number,
  highlightText: string,
  noteText: string
) {
  const list = memoryAnnotations.get(ownerKey) ?? [];
  const item: AnnotationRecord = {
    id: crypto.randomUUID(),
    resourceId,
    pageNumber,
    highlightText: highlightText.trim(),
    noteText: noteText.trim(),
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  memoryAnnotations.set(ownerKey, list);
  return item;
}

export function deleteAnnotation(ownerKey: string, annotationId: string) {
  const list = memoryAnnotations.get(ownerKey) ?? [];
  memoryAnnotations.set(
    ownerKey,
    list.filter((a) => a.id !== annotationId)
  );
}

export async function askLibraryAssistant(params: {
  resourceId: string;
  action:
    | 'summarize'
    | 'explain_paragraph'
    | 'questions'
    | 'revision_notes'
    | 'concepts'
    | 'formulas'
    | 'flashcards'
    | 'custom';
  pageNumber?: number;
  customPrompt?: string;
  language: string;
}): Promise<{ reply: string; pageReferenced: number | null }> {
  const resource = memoryCatalog.get(params.resourceId);
  if (!resource) {
    throw new Error('Resource not found.');
  }

  const targetPage = params.pageNumber
    ? resource.pages.find((p) => p.pageNumber === params.pageNumber)
    : undefined;

  const docContext = targetPage
    ? `[Resource: ${resource.title} | Page ${targetPage.pageNumber} – ${targetPage.chapterTitle}]\n${targetPage.content}`
    : resource.pages
        .map((p) => `[Page ${p.pageNumber} – ${p.chapterTitle}]\n${p.content}`)
        .join('\n\n');

  const actionPrompts: Record<typeof params.action, string> = {
    summarize: 'Summarize the provided resource content clearly. Only cite page numbers that appear in the [Page N] headers.',
    explain_paragraph: 'Explain the concepts in this page clearly in simple terms with an example.',
    questions: 'Generate 4 chapter-wise practice questions with answers grounded in the supplied text.',
    revision_notes: 'Create concise bulleted revision notes from the supplied text.',
    concepts: 'Extract the key concepts and definitions from the supplied text.',
    formulas: 'Identify and explain every formula and its SI units mentioned in the supplied text.',
    flashcards: 'Create 5 Q&A flashcards from the supplied text.',
    custom: params.customPrompt?.trim() || 'Explain this section clearly.',
  };

  const reply = await generateAiResponse({
    message: actionPrompts[params.action],
    mode: params.action === 'revision_notes' ? 'revision' : 'detailed',
    language: params.language,
    subject: resource.subject,
    documentName: resource.title,
    documentText: docContext,
  });

  return {
    reply,
    pageReferenced: targetPage ? targetPage.pageNumber : null,
  };
}
