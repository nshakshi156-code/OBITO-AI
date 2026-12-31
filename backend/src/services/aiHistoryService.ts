import { pool } from '../database/pool';

export interface ConversationSummary {
  id: string;
  title: string;
  subject: string;
  learningMode: string;
  language: string;
  updatedAt: string;
}

export interface ChatMessageRecord {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName: string | null;
  attachmentType: string | null;
  learningMode: string | null;
  createdAt: string;
}

export async function listConversations(
  ownerKey: string,
  searchQuery?: string
): Promise<ConversationSummary[]> {
  const q = searchQuery?.trim();
  const { rows } = await pool.query(
    `SELECT id, title, subject, learning_mode, language, updated_at
     FROM ai_conversations
     WHERE owner_key = $1
       AND ($2::text IS NULL OR title ILIKE '%' || $2 || '%' OR subject ILIKE '%' || $2 || '%')
     ORDER BY updated_at DESC
     LIMIT 50`,
    [ownerKey, q ? q : null]
  );

  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    subject: String(r.subject),
    learningMode: String(r.learning_mode),
    language: String(r.language),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  }));
}

export async function createConversation(params: {
  ownerKey: string;
  userId?: string;
  title?: string;
  subject?: string;
  learningMode?: string;
  language?: string;
}): Promise<ConversationSummary> {
  const { rows } = await pool.query(
    `INSERT INTO ai_conversations (user_id, owner_key, title, subject, learning_mode, language)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, title, subject, learning_mode, language, updated_at`,
    [
      params.userId ?? null,
      params.ownerKey,
      params.title?.trim() || 'New Study Session',
      params.subject?.trim() || 'General',
      params.learningMode || 'simple',
      params.language || 'English',
    ]
  );

  const r = rows[0];
  return {
    id: String(r.id),
    title: String(r.title),
    subject: String(r.subject),
    learningMode: String(r.learning_mode),
    language: String(r.language),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  };
}

export async function renameConversation(
  id: string,
  ownerKey: string,
  title: string
): Promise<ConversationSummary | null> {
  const { rows } = await pool.query(
    `UPDATE ai_conversations
     SET title = $1, updated_at = NOW()
     WHERE id = $2 AND owner_key = $3
     RETURNING id, title, subject, learning_mode, language, updated_at`,
    [title.trim(), id, ownerKey]
  );

  if (!rows[0]) return null;
  const r = rows[0];
  return {
    id: String(r.id),
    title: String(r.title),
    subject: String(r.subject),
    learningMode: String(r.learning_mode),
    language: String(r.language),
    updatedAt: new Date(String(r.updated_at)).toISOString(),
  };
}

export async function deleteConversation(id: string, ownerKey: string): Promise<boolean> {
  const res = await pool.query(
    'DELETE FROM ai_conversations WHERE id = $1 AND owner_key = $2',
    [id, ownerKey]
  );
  return Boolean(res.rowCount && res.rowCount > 0);
}

export async function getConversationMessages(
  conversationId: string
): Promise<ChatMessageRecord[]> {
  const { rows } = await pool.query(
    `SELECT id, conversation_id, role, content, attachment_name, attachment_type, learning_mode, created_at
     FROM ai_messages
     WHERE conversation_id = $1
     ORDER BY created_at ASC`,
    [conversationId]
  );

  return rows.map((r) => ({
    id: String(r.id),
    conversationId: String(r.conversation_id),
    role: r.role === 'assistant' ? 'assistant' : 'user',
    content: String(r.content),
    attachmentName: r.attachment_name ? String(r.attachment_name) : null,
    attachmentType: r.attachment_type ? String(r.attachment_type) : null,
    learningMode: r.learning_mode ? String(r.learning_mode) : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function appendMessage(params: {
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string;
  attachmentType?: string;
  learningMode?: string;
}): Promise<ChatMessageRecord> {
  const { rows } = await pool.query(
    `INSERT INTO ai_messages (conversation_id, role, content, attachment_name, attachment_type, learning_mode)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, conversation_id, role, content, attachment_name, attachment_type, learning_mode, created_at`,
    [
      params.conversationId,
      params.role,
      params.content,
      params.attachmentName ?? null,
      params.attachmentType ?? null,
      params.learningMode ?? null,
    ]
  );

  await pool.query('UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1', [
    params.conversationId,
  ]);

  const r = rows[0];
  return {
    id: String(r.id),
    conversationId: String(r.conversation_id),
    role: r.role === 'assistant' ? 'assistant' : 'user',
    content: String(r.content),
    attachmentName: r.attachment_name ? String(r.attachment_name) : null,
    attachmentType: r.attachment_type ? String(r.attachment_type) : null,
    learningMode: r.learning_mode ? String(r.learning_mode) : null,
    createdAt: new Date(String(r.created_at)).toISOString(),
  };
}
