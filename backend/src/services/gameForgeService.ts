import crypto from 'crypto';
import zlib from 'zlib';

export type GameForgeFileType = 'pdf' | 'docx' | 'pptx' | 'txt' | 'paste';

export interface GameForgeChapter {
  id: string;
  index: number;
  title: string;
  content: string;
  preview: string;
  wordCount: number;
  topics: string[];
}

export interface GameForgeDocument {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  fileType: GameForgeFileType;
  byteSize: number;
  wordCount: number;
  previewText: string;
  chapters: GameForgeChapter[];
  createdAt: string;
}

const memoryDocs = new Map<string, GameForgeDocument[]>();

function getUserDocs(userId: string): GameForgeDocument[] {
  let list = memoryDocs.get(userId);
  if (!list) {
    list = [];
    memoryDocs.set(userId, list);
  }
  return list;
}

/**
 * Minimal pure-Node ZIP reader using Central Directory entries (supports store=0 and deflate=8).
 * Works reliably for .docx and .pptx created by Word, PowerPoint, Google Docs, and LibreOffice.
 */
function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const searchStart = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= searchStart; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid Office archive: ZIP central directory not found.');
  }

  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  let pos = cdOffset;
  const cdEnd = cdOffset + cdSize;

  while (pos + 46 <= buffer.length && pos < cdEnd) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) break;
    const compression = buffer.readUInt16LE(pos + 10);
    const compressedSize = buffer.readUInt32LE(pos + 20);
    const nameLen = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const commentLen = buffer.readUInt16LE(pos + 32);
    const localHeaderOffset = buffer.readUInt32LE(pos + 42);
    const fileName = buffer.toString('utf8', pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;

    if (localHeaderOffset + 30 > buffer.length) continue;
    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;
    const lfhNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const lfhExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) continue;

    const slice = buffer.subarray(dataStart, dataEnd);
    try {
      if (compression === 0) {
        entries.set(fileName, slice);
      } else if (compression === 8) {
        entries.set(fileName, zlib.inflateRawSync(slice));
      }
    } catch {
      // Skip malformed entry safely
    }
  }
  return entries;
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)));
}

export function extractTextFromDocx(buffer: Buffer): string {
  const entries = readZipEntries(buffer);
  const docXml = entries.get('word/document.xml');
  if (!docXml) {
    throw new Error('DOCX file is missing word/document.xml.');
  }
  const xml = docXml.toString('utf8');
  const paragraphs = xml.split(/<\/w:p>/i);
  const lines: string[] = [];
  for (const p of paragraphs) {
    const matches = p.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi);
    if (!matches) continue;
    const line = matches
      .map((tag) => decodeXmlEntities(tag.replace(/<[^>]+>/g, '')))
      .join('')
      .trim();
    if (line) lines.push(line);
  }
  return lines.join('\n');
}

export function extractTextFromPptx(buffer: Buffer): string {
  const entries = readZipEntries(buffer);
  const slideNames = [...entries.keys()]
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = Number(a.match(/\d+/)?.[0] ?? 0);
      const nb = Number(b.match(/\d+/)?.[0] ?? 0);
      return na - nb;
    });

  if (slideNames.length === 0) {
    throw new Error('PPTX file contains no readable slides.');
  }
  const sections: string[] = [];
  for (let i = 0; i < slideNames.length; i++) {
    const xml = entries.get(slideNames[i])!.toString('utf8');
    const matches = xml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi) ?? [];
    const text = matches
      .map((tag) => decodeXmlEntities(tag.replace(/<[^>]+>/g, '')))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) {
      sections.push(`Slide ${i + 1}: ${text}`);
    }
  }
  return sections.join('\n\n');
}

export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  // Support both pdf-parse v2 (PDFParse class) and legacy v1 default export
  const mod = (await import('pdf-parse')) as Record<string, unknown>;
  if (typeof mod.PDFParse === 'function') {
    const PDFParseClass = mod.PDFParse as new (opts: { data: Buffer }) => {
      getText: () => Promise<{ text?: string }>;
      destroy?: () => Promise<void>;
    };
    const parser = new PDFParseClass({ data: buffer });
    try {
      const result = await parser.getText();
      return (result.text ?? '').trim();
    } finally {
      await parser.destroy?.();
    }
  }
  if (typeof mod.default === 'function') {
    const fn = mod.default as (b: Buffer) => Promise<{ text?: string }>;
    const result = await fn(buffer);
    return (result.text ?? '').trim();
  }
  throw new Error('PDF parser runtime is unavailable.');
}

export async function extractDocumentText(
  fileName: string,
  buffer: Buffer
): Promise<{ fileType: GameForgeFileType; text: string }> {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'txt' || ext === 'md') {
    return { fileType: 'txt', text: buffer.toString('utf8').trim() };
  }
  if (ext === 'pdf') {
    return { fileType: 'pdf', text: await extractTextFromPdf(buffer) };
  }
  if (ext === 'docx') {
    return { fileType: 'docx', text: extractTextFromDocx(buffer) };
  }
  if (ext === 'pptx') {
    return { fileType: 'pptx', text: extractTextFromPptx(buffer) };
  }
  throw new Error(`Unsupported file format ".${ext}". Please upload PDF, DOCX, PPTX, or TXT.`);
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'can', 'will', 'into', 'about', 'their',
  'there', 'which', 'when', 'what', 'where', 'your', 'also', 'more', 'than',
]);

function extractKeyTopics(text: string, maxTopics = 4): string[] {
  const counts = new Map<string, number>();
  const words = text.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  for (const w of words) {
    if (STOP_WORDS.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxTopics)
    .map(([w]) => w.charAt(0).toUpperCase() + w.slice(1));
}

const HEADING_RE =
  /^(?:chapter|unit|module|lesson|topic|section|slide)\s+\d+[\s:.-]*(.+)?$|^#{1,3}\s+(.+)$|^\d+[.)]\s+[A-Z][^\n]{2,60}$/i;

export function detectChapters(rawText: string): GameForgeChapter[] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim());

  const buckets: { title: string; lines: string[] }[] = [];
  let current: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    if (!line) continue;
    if (line.length <= 90 && HEADING_RE.test(line)) {
      if (current && current.lines.length > 0) buckets.push(current);
      const cleanTitle = line.replace(/^#{1,3}\s+/, '').trim();
      current = { title: cleanTitle, lines: [] };
    } else {
      if (!current) current = { title: 'Chapter 1: Overview & Key Notes', lines: [] };
      current.lines.push(line);
    }
  }
  if (current && (current.lines.length > 0 || buckets.length === 0)) {
    buckets.push(current);
  }

  return buckets.map((b, idx) => {
    const content = b.lines.join('\n').trim() || b.title;
    const words = content.split(/\s+/).filter(Boolean);
    return {
      id: `ch-${idx + 1}`,
      index: idx + 1,
      title: b.title || `Chapter ${idx + 1}`,
      content,
      preview: content.slice(0, 220),
      wordCount: words.length,
      topics: extractKeyTopics(content),
    };
  });
}

export function createGameForgeDocument(params: {
  userId: string;
  title: string;
  fileName: string;
  fileType: GameForgeFileType;
  byteSize: number;
  rawText: string;
}): GameForgeDocument {
  const text = params.rawText.trim();
  if (!text) {
    throw new Error('No readable text could be extracted from the provided study material.');
  }
  const chapters = detectChapters(text);
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const doc: GameForgeDocument = {
    id: `gf-${crypto.randomUUID().slice(0, 12)}`,
    userId: params.userId,
    title: params.title.trim() || params.fileName,
    fileName: params.fileName,
    fileType: params.fileType,
    byteSize: params.byteSize,
    wordCount,
    previewText: text.slice(0, 800),
    chapters,
    createdAt: new Date().toISOString(),
  };
  const list = getUserDocs(params.userId);
  list.unshift(doc);
  return doc;
}

export function listGameForgeDocuments(userId: string): GameForgeDocument[] {
  return [...getUserDocs(userId)];
}

export function getGameForgeDocument(userId: string, docId: string): GameForgeDocument | null {
  return getUserDocs(userId).find((d) => d.id === docId) ?? null;
}

export function deleteGameForgeDocument(userId: string, docId: string): boolean {
  const list = getUserDocs(userId);
  const idx = list.findIndex((d) => d.id === docId);
  if (idx === -1) return false;
  list.splice(idx, 1);
  return true;
}
