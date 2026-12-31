import crypto from 'crypto';

import { env } from '../config/env';
import { pool } from '../database/pool';
import { AiProviderError, getAiStatus } from './aiProviderService';

export type SocratesDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type SocratesMode = 'socratic' | 'direct';

export interface ReflectionReport {
  topicStudied: string;
  conceptsUnderstood: string[];
  questionsAnswered: number;
  misconceptionsIdentified: string[];
  hintsUsed: number;
  areasNeedingPractice: string[];
  suggestedNextActivity: string;
  summary: string;
}

export interface SocratesMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  hintLevel: number | null;
  mode: SocratesMode;
  createdAt: string;
}

export interface SocratesSession {
  id: string;
  ownerKey: string;
  userId?: string;
  grade: string;
  subject: string;
  topic: string;
  difficulty: SocratesDifficulty;
  language: string;
  objective: string;
  mode: SocratesMode;
  questionsAnswered: number;
  hintsUsed: number;
  misconceptions: string[];
  conceptsUnderstood: string[];
  status: 'active' | 'completed';
  reflectionReport: ReflectionReport | null;
  createdAt: string;
  updatedAt: string;
}

export interface SocratesStats {
  totalSessions: number;
  completedSessions: number;
  questionsAnswered: number;
  hintsUsed: number;
}

// In-memory fallback store used only if local PostgreSQL tables are not yet migrated
const memorySessions = new Map<string, SocratesSession>();
const memoryMessages = new Map<string, SocratesMessage[]>();

async function callSocratesAi(
  systemPrompt: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  userPrompt: string
): Promise<string> {
  const status = getAiStatus();
  if (!status.configured) {
    throw new AiProviderError(
      `AI provider (${status.provider}) is not configured on the server. Add ${
        status.provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'
      } to backend/.env.`,
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  if (status.provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: status.model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...history.slice(-10),
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new AiProviderError(`AI request failed (${res.status})`, 502, 'AI_PROVIDER_ERROR');
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content?.trim() || '';
  }

  const contents = [
    ...history.slice(-10).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    status.model
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new AiProviderError(`AI request failed (${res.status}): ${errText}`, 502, 'AI_PROVIDER_ERROR');
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return (
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || ''
  );
}

function tryParseJson<T>(raw: string): T | null {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = /\{[\s\S]*\}/.exec(cleaned);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}

function mapSessionRow(r: Record<string, unknown>): SocratesSession {
  return {
    id: String(r.id),
    ownerKey: String(r.owner_key),
    userId: r.user_id ? String(r.user_id) : undefined,
    grade: String(r.grade),
    subject: String(r.subject),
    topic: String(r.topic),
    difficulty: (r.difficulty as SocratesDifficulty) || 'beginner',
    language: String(r.language),
    objective: r.objective ? String(r.objective) : '',
    mode: (r.mode as SocratesMode) || 'socratic',
    questionsAnswered: Number(r.questions_answered ?? 0),
    hintsUsed: Number(r.hints_used ?? 0),
    misconceptions: Array.isArray(r.misconceptions) ? (r.misconceptions as string[]) : [],
    conceptsUnderstood: Array.isArray(r.concepts_understood) ? (r.concepts_understood as string[]) : [],
    status: r.status === 'completed' ? 'completed' : 'active',
    reflectionReport: (r.reflection_report as ReflectionReport) ?? null,
    createdAt: new Date(String(r.created_at)).toISOString(),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  };
}

function mapMessageRow(r: Record<string, unknown>): SocratesMessage {
  return {
    id: String(r.id),
    sessionId: String(r.session_id),
    role: r.role === 'user' ? 'user' : 'assistant',
    content: String(r.content),
    hintLevel: r.hint_level !== null && r.hint_level !== undefined ? Number(r.hint_level) : null,
    mode: (r.mode as SocratesMode) || 'socratic',
    createdAt: new Date(String(r.created_at)).toISOString(),
  };
}

async function saveSessionToStore(session: SocratesSession): Promise<SocratesSession> {
  memorySessions.set(session.id, session);
  try {
    await pool.query(
      `INSERT INTO socrates_sessions (
         id, user_id, owner_key, grade, subject, topic, difficulty, language, objective,
         mode, questions_answered, hints_used, misconceptions, concepts_understood, status, reflection_report
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14::jsonb, $15, $16::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         difficulty = EXCLUDED.difficulty,
         language = EXCLUDED.language,
         mode = EXCLUDED.mode,
         questions_answered = EXCLUDED.questions_answered,
         hints_used = EXCLUDED.hints_used,
         misconceptions = EXCLUDED.misconceptions,
         concepts_understood = EXCLUDED.concepts_understood,
         status = EXCLUDED.status,
         reflection_report = EXCLUDED.reflection_report,
         updated_at = NOW()`,
      [
        session.id,
        session.userId ?? null,
        session.ownerKey,
        session.grade,
        session.subject,
        session.topic,
        session.difficulty,
        session.language,
        session.objective,
        session.mode,
        session.questionsAnswered,
        session.hintsUsed,
        JSON.stringify(session.misconceptions),
        JSON.stringify(session.conceptsUnderstood),
        session.status,
        session.reflectionReport ? JSON.stringify(session.reflectionReport) : null,
      ]
    );
  } catch {
    // Memory store keeps session functional if DB is not migrated yet
  }
  return session;
}

async function addMessageToStore(msg: SocratesMessage): Promise<SocratesMessage> {
  const existing = memoryMessages.get(msg.sessionId) ?? [];
  existing.push(msg);
  memoryMessages.set(msg.sessionId, existing);

  try {
    await pool.query(
      `INSERT INTO socrates_messages (id, session_id, role, content, hint_level, mode)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [msg.id, msg.sessionId, msg.role, msg.content, msg.hintLevel, msg.mode]
    );
    await pool.query('UPDATE socrates_sessions SET updated_at = NOW() WHERE id = $1', [msg.sessionId]);
  } catch {
    // Memory fallback active
  }
  return msg;
}

export async function getSessionAndMessages(
  sessionId: string,
  ownerKey: string
): Promise<{ session: SocratesSession; messages: SocratesMessage[] } | null> {
  try {
    const sRes = await pool.query(
      'SELECT * FROM socrates_sessions WHERE id = $1 AND owner_key = $2',
      [sessionId, ownerKey]
    );
    if (sRes.rows[0]) {
      const mRes = await pool.query(
        'SELECT * FROM socrates_messages WHERE session_id = $1 ORDER BY created_at ASC',
        [sessionId]
      );
      return {
        session: mapSessionRow(sRes.rows[0]),
        messages: mRes.rows.map(mapMessageRow),
      };
    }
  } catch {
    // Fall back to memory
  }

  const memSession = memorySessions.get(sessionId);
  if (!memSession || memSession.ownerKey !== ownerKey) return null;
  return {
    session: memSession,
    messages: memoryMessages.get(sessionId) ?? [],
  };
}

export async function listSocratesSessions(ownerKey: string): Promise<SocratesSession[]> {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM socrates_sessions WHERE owner_key = $1 ORDER BY updated_at DESC LIMIT 30',
      [ownerKey]
    );
    return rows.map(mapSessionRow);
  } catch {
    return Array.from(memorySessions.values())
      .filter((s) => s.ownerKey === ownerKey)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function getSocratesStats(ownerKey: string): Promise<SocratesStats> {
  const sessions = await listSocratesSessions(ownerKey);
  return {
    totalSessions: sessions.length,
    completedSessions: sessions.filter((s) => s.status === 'completed').length,
    questionsAnswered: sessions.reduce((acc, s) => acc + s.questionsAnswered, 0),
    hintsUsed: sessions.reduce((acc, s) => acc + s.hintsUsed, 0),
  };
}

export async function deleteSocratesSession(
  sessionId: string,
  ownerKey: string
): Promise<boolean> {
  memorySessions.delete(sessionId);
  memoryMessages.delete(sessionId);
  try {
    const res = await pool.query(
      'DELETE FROM socrates_sessions WHERE id = $1 AND owner_key = $2',
      [sessionId, ownerKey]
    );
    return Boolean(res.rowCount && res.rowCount > 0);
  } catch {
    return true;
  }
}

export async function startSocratesSession(input: {
  ownerKey: string;
  userId?: string;
  grade: string;
  subject: string;
  topic: string;
  difficulty: SocratesDifficulty;
  language: string;
  objective?: string;
}): Promise<{ session: SocratesSession; messages: SocratesMessage[] }> {
  const systemPrompt = [
    'You are OBITO SOCRATES, an intelligent Socratic learning mentor in OBITO AI – THE SHINOBI ACADEMY.',
    `Language: ${input.language}. Grade: ${input.grade}. Subject: ${input.subject}. Topic: ${input.topic}. Difficulty: ${input.difficulty}.`,
    input.objective ? `Learning Objective: ${input.objective}.` : '',
    'Rules:',
    '- Ask ONE clear, thought-provoking opening question to spark independent thinking.',
    '- Do NOT reveal the complete answer or lecture yet.',
    '- Keep it encouraging, concise (2-3 sentences max), and age-appropriate.',
  ]
    .filter(Boolean)
    .join('\n');

  const openingQuestion = await callSocratesAi(
    systemPrompt,
    [],
    `Begin a Socratic learning session on "${input.topic}" in ${input.subject}. Ask your first guiding question.`
  );

  const now = new Date().toISOString();
  const session: SocratesSession = {
    id: crypto.randomUUID(),
    ownerKey: input.ownerKey,
    userId: input.userId,
    grade: input.grade,
    subject: input.subject,
    topic: input.topic,
    difficulty: input.difficulty,
    language: input.language,
    objective: input.objective || '',
    mode: 'socratic',
    questionsAnswered: 0,
    hintsUsed: 0,
    misconceptions: [],
    conceptsUnderstood: [],
    status: 'active',
    reflectionReport: null,
    createdAt: now,
    updatedAt: now,
  };

  await saveSessionToStore(session);

  const firstMsg: SocratesMessage = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    role: 'assistant',
    content: openingQuestion,
    hintLevel: null,
    mode: 'socratic',
    createdAt: now,
  };
  await addMessageToStore(firstMsg);

  return { session, messages: [firstMsg] };
}

export async function respondInSocratesSession(params: {
  sessionId: string;
  ownerKey: string;
  answer: string;
  language?: string;
}): Promise<{
  session: SocratesSession;
  messages: SocratesMessage[];
  assessment?: string;
}> {
  const existing = await getSessionAndMessages(params.sessionId, params.ownerKey);
  if (!existing) {
    throw new AiProviderError('Socratic session not found.', 404, 'SESSION_NOT_FOUND');
  }

  const { session, messages } = existing;
  if (params.language) {
    session.language = params.language;
  }

  const now = new Date().toISOString();
  const userMsg: SocratesMessage = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    role: 'user',
    content: params.answer,
    hintLevel: null,
    mode: session.mode,
    createdAt: now,
  };
  await addMessageToStore(userMsg);

  const history = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));

  if (session.mode === 'direct') {
    const directPrompt = [
      'You are OBITO SOCRATES in DIRECT EXPLANATION MODE ("Explain Directly").',
      `Language: ${session.language}. Grade: ${session.grade}. Subject: ${session.subject}. Topic: ${session.topic}.`,
      'Stop Socratic questioning for now. Explain the concept clearly with a worked example and a concise summary.',
    ].join('\n');

    const reply = await callSocratesAi(directPrompt, history, params.answer);
    const assistantMsg: SocratesMessage = {
      id: crypto.randomUUID(),
      sessionId: session.id,
      role: 'assistant',
      content: reply,
      hintLevel: null,
      mode: 'direct',
      createdAt: new Date().toISOString(),
    };
    await addMessageToStore(assistantMsg);
    session.questionsAnswered += 1;
    session.updatedAt = new Date().toISOString();
    await saveSessionToStore(session);

    return {
      session,
      messages: [...messages, userMsg, assistantMsg],
    };
  }

  // Socratic Mode: structured JSON response for misconception detection + adaptive difficulty
  const socraticPrompt = [
    'You are OBITO SOCRATES, an adaptive Socratic tutor.',
    `Language: ${session.language}. Grade: ${session.grade}. Subject: ${session.subject}. Topic: ${session.topic}. Current Difficulty: ${session.difficulty}.`,
    'Evaluate the student response and respond with VALID JSON ONLY (no markdown fences) with keys:',
    '- "reply": string (Acknowledge what is right or partially right, gently clarify any misconception without shaming, and ask ONE adaptive follow-up question. Do not reveal the full final answer.)',
    '- "assessment": "correct" | "partial" | "incorrect" | "misconception"',
    '- "misconceptionDetected": string | null (short label if a misconception or prerequisite gap appeared)',
    '- "conceptUnderstood": string | null (short concept label if the student demonstrated understanding)',
    '- "suggestedDifficulty": "beginner" | "intermediate" | "advanced" (simplify if struggling, step up if mastering)',
  ].join('\n');

  const rawReply = await callSocratesAi(
    socraticPrompt,
    history,
    `Student response: "${params.answer}". Respond in ${session.language} as JSON.`
  );

  const parsed = tryParseJson<{
    reply?: string;
    assessment?: string;
    misconceptionDetected?: string | null;
    conceptUnderstood?: string | null;
    suggestedDifficulty?: SocratesDifficulty;
  }>(rawReply);

  const replyText = parsed?.reply?.trim() || rawReply;
  if (parsed?.misconceptionDetected && !session.misconceptions.includes(parsed.misconceptionDetected)) {
    session.misconceptions.push(parsed.misconceptionDetected);
  }
  if (parsed?.conceptUnderstood && !session.conceptsUnderstood.includes(parsed.conceptUnderstood)) {
    session.conceptsUnderstood.push(parsed.conceptUnderstood);
  }
  if (
    parsed?.suggestedDifficulty === 'beginner' ||
    parsed?.suggestedDifficulty === 'intermediate' ||
    parsed?.suggestedDifficulty === 'advanced'
  ) {
    session.difficulty = parsed.suggestedDifficulty;
  }

  session.questionsAnswered += 1;
  session.updatedAt = new Date().toISOString();
  await saveSessionToStore(session);

  const assistantMsg: SocratesMessage = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    role: 'assistant',
    content: replyText,
    hintLevel: null,
    mode: 'socratic',
    createdAt: new Date().toISOString(),
  };
  await addMessageToStore(assistantMsg);

  return {
    session,
    messages: [...messages, userMsg, assistantMsg],
    assessment: parsed?.assessment,
  };
}

export async function requestSocratesHint(params: {
  sessionId: string;
  ownerKey: string;
  hintLevel: 1 | 2 | 3;
}): Promise<{ session: SocratesSession; message: SocratesMessage }> {
  const existing = await getSessionAndMessages(params.sessionId, params.ownerKey);
  if (!existing) {
    throw new AiProviderError('Socratic session not found.', 404, 'SESSION_NOT_FOUND');
  }

  const { session, messages } = existing;
  const levelGuide =
    params.hintLevel === 1
      ? 'Hint Level 1: Give a very small nudge or clue without giving away the answer.'
      : params.hintLevel === 2
        ? 'Hint Level 2: Give a clearer conceptual clue pointing to the key principle.'
        : 'Hint Level 3: Give a guided example or partial step-by-step setup, still letting the student finish the final step.';

  const hintPrompt = [
    'You are OBITO SOCRATES providing a smart hint.',
    `Language: ${session.language}. Grade: ${session.grade}. Subject: ${session.subject}. Topic: ${session.topic}.`,
    levelGuide,
    'Do NOT reveal the complete final answer.',
  ].join('\n');

  const history = messages.map((m) => ({ role: m.role, content: m.content }));
  const hintText = await callSocratesAi(
    hintPrompt,
    history,
    `Provide Hint Level ${params.hintLevel} for the current question.`
  );

  session.hintsUsed += 1;
  session.updatedAt = new Date().toISOString();
  await saveSessionToStore(session);

  const hintMsg: SocratesMessage = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    role: 'assistant',
    content: `💡 Hint ${params.hintLevel}: ${hintText}`,
    hintLevel: params.hintLevel,
    mode: session.mode,
    createdAt: new Date().toISOString(),
  };
  await addMessageToStore(hintMsg);

  return { session, message: hintMsg };
}

export async function toggleSocratesMode(params: {
  sessionId: string;
  ownerKey: string;
  mode: SocratesMode;
}): Promise<{ session: SocratesSession; message: SocratesMessage }> {
  const existing = await getSessionAndMessages(params.sessionId, params.ownerKey);
  if (!existing) {
    throw new AiProviderError('Socratic session not found.', 404, 'SESSION_NOT_FOUND');
  }

  const { session, messages } = existing;
  session.mode = params.mode;
  session.updatedAt = new Date().toISOString();
  await saveSessionToStore(session);

  const history = messages.map((m) => ({ role: m.role, content: m.content }));
  const prompt =
    params.mode === 'direct'
      ? `Language: ${session.language}. Grade: ${session.grade}. Topic: ${session.topic}. The student clicked "Explain Directly". Stop Socratic questioning and clearly explain the concept so far with an example and concise summary.`
      : `Language: ${session.language}. Grade: ${session.grade}. Topic: ${session.topic}. The student returned to Guided Socratic Learning. Ask ONE thoughtful follow-up question to check their understanding.`;

  const reply = await callSocratesAi(prompt, history, `Switch to ${params.mode} mode.`);

  const modeMsg: SocratesMessage = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    role: 'assistant',
    content: reply,
    hintLevel: null,
    mode: params.mode,
    createdAt: new Date().toISOString(),
  };
  await addMessageToStore(modeMsg);

  return { session, message: modeMsg };
}

export async function endSocratesSession(params: {
  sessionId: string;
  ownerKey: string;
}): Promise<{ session: SocratesSession; report: ReflectionReport }> {
  const existing = await getSessionAndMessages(params.sessionId, params.ownerKey);
  if (!existing) {
    throw new AiProviderError('Socratic session not found.', 404, 'SESSION_NOT_FOUND');
  }

  const { session, messages } = existing;
  const history = messages.map((m) => ({ role: m.role, content: m.content }));

  const reportPrompt = [
    'You are OBITO SOCRATES generating a Session Reflection Report.',
    `Language: ${session.language}. Topic: ${session.topic}. Subject: ${session.subject}. Grade: ${session.grade}.`,
    `Actual tracked metrics: questionsAnswered=${session.questionsAnswered}, hintsUsed=${session.hintsUsed}.`,
    'Return VALID JSON ONLY (no markdown fences) with keys:',
    '- "conceptsUnderstood": string[]',
    '- "misconceptionsIdentified": string[]',
    '- "areasNeedingPractice": string[]',
    '- "suggestedNextActivity": string',
    '- "summary": string (concise, encouraging 2-3 sentence reflection based strictly on the conversation)',
  ].join('\n');

  const rawReport = await callSocratesAi(
    reportPrompt,
    history,
    'Generate the session reflection report in JSON.'
  );

  const parsed = tryParseJson<Partial<ReflectionReport>>(rawReport);

  const report: ReflectionReport = {
    topicStudied: session.topic,
    conceptsUnderstood:
      parsed?.conceptsUnderstood?.length
        ? parsed.conceptsUnderstood
        : session.conceptsUnderstood,
    questionsAnswered: session.questionsAnswered,
    misconceptionsIdentified:
      parsed?.misconceptionsIdentified?.length
        ? parsed.misconceptionsIdentified
        : session.misconceptions,
    hintsUsed: session.hintsUsed,
    areasNeedingPractice: parsed?.areasNeedingPractice ?? [],
    suggestedNextActivity:
      parsed?.suggestedNextActivity || `Review ${session.topic} practice problems in Infinite Tsukuyomi.`,
    summary:
      parsed?.summary ||
      `Completed Socratic exploration of ${session.topic} with ${session.questionsAnswered} responses and ${session.hintsUsed} hints.`,
  };

  session.status = 'completed';
  session.reflectionReport = report;
  session.updatedAt = new Date().toISOString();
  await saveSessionToStore(session);

  return { session, report };
}
