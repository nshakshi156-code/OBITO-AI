import type { NextFunction, Request, Response } from 'express';
import { PDFParse } from 'pdf-parse';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  appendMessage,
  createConversation,
  deleteConversation,
  getConversationMessages,
  listConversations,
  renameConversation,
} from '../services/aiHistoryService';
import {
  AiProviderError,
  generateAiResponse,
  generateVisualLesson,
  getAiStatus,
  type LearningMode,
  type StudyTool,
} from '../services/aiProviderService';

const LEARNING_MODES = [
  'simple',
  'detailed',
  'step_by_step',
  'exam',
  'revision',
  'visual',
] as const;

const STUDY_TOOLS = [
  'study_guide',
  'topic_explainer',
  'formula_explainer',
  'practice_questions',
  'chapter_summarizer',
  'flashcards',
  'important_concepts',
  'doubt_clarifier',
] as const;

const chatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, 'Please enter a question or topic.').max(6000),
  mode: z.enum(LEARNING_MODES).default('simple'),
  language: z.string().trim().min(1).max(40).default('English'),
  subject: z.string().trim().max(80).optional(),
  tool: z.enum(STUDY_TOOLS).optional(),
  imageBase64: z.string().max(6_000_000).optional(),
  imageMimeType: z.string().max(64).optional(),
  documentText: z.string().max(25_000).optional(),
  documentName: z.string().max(255).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .optional(),
  student: z
    .object({
      educationLevel: z.string().optional(),
      educationBoard: z.string().optional(),
      subjects: z.array(z.string()).optional(),
      learningGoals: z.array(z.string()).optional(),
      preferredLanguage: z.string().optional(),
    })
    .optional(),
});

const createConvSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  subject: z.string().trim().max(80).optional(),
  learningMode: z.enum(LEARNING_MODES).optional(),
  language: z.string().trim().max(40).optional(),
});

const renameConvSchema = z.object({
  title: z.string().trim().min(1, 'Conversation title cannot be empty.').max(160),
});

const visualLessonSchema = z.object({
  topic: z.string().trim().min(1, 'Please enter a topic.').max(300),
  subject: z.string().trim().min(1).max(80).default('General'),
  language: z.string().trim().min(1).max(40).default('English'),
  student: z
    .object({
      educationLevel: z.string().optional(),
      educationBoard: z.string().optional(),
      subjects: z.array(z.string()).optional(),
      learningGoals: z.array(z.string()).optional(),
      preferredLanguage: z.string().optional(),
    })
    .optional(),
});

function resolveOwnerKey(req: AuthenticatedRequest): { ownerKey: string; userId?: string } {
  if (req.auth?.user?.id) {
    return { ownerKey: req.auth.user.id, userId: req.auth.user.id };
  }
  const clientKey = req.headers['x-shinobi-client'];
  if (typeof clientKey === 'string' && clientKey.trim().length > 0) {
    return { ownerKey: clientKey.trim().slice(0, 100) };
  }
  return { ownerKey: 'default' };
}

export async function aiStatus(_req: Request, res: Response): Promise<void> {
  res.json(getAiStatus());
}

export async function getConversations(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ownerKey } = resolveOwnerKey(req);
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const conversations = await listConversations(ownerKey, q);
    res.json({ conversations });
  } catch (error) {
    next(error);
  }
}

export async function postConversation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createConvSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid conversation payload.' });
      return;
    }

    const { ownerKey, userId } = resolveOwnerKey(req);
    const conversation = await createConversation({
      ownerKey,
      userId,
      title: parsed.data.title,
      subject: parsed.data.subject,
      learningMode: parsed.data.learningMode,
      language: parsed.data.language,
    });
    res.status(201).json({ conversation });
  } catch (error) {
    next(error);
  }
}

export async function patchConversation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = renameConvSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid title.' });
      return;
    }

    const { ownerKey } = resolveOwnerKey(req);
    const updated = await renameConversation(String(req.params.id), ownerKey, parsed.data.title);
    if (!updated) {
      res.status(404).json({ message: 'Conversation not found.' });
      return;
    }
    res.json({ conversation: updated });
  } catch (error) {
    next(error);
  }
}

export async function removeConversation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ownerKey } = resolveOwnerKey(req);
    const deleted = await deleteConversation(String(req.params.id), ownerKey);
    if (!deleted) {
      res.status(404).json({ message: 'Conversation not found.' });
      return;
    }
    res.json({ message: 'Conversation deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function getMessages(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const messages = await getConversationMessages(String(req.params.id));
    res.json({ messages });
  } catch (error) {
    next(error);
  }
}

export async function uploadDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ message: 'Please select a PDF or text document to upload.' });
      return;
    }

    const fileName = file.originalname || 'document';
    const lower = fileName.toLowerCase();
    let extracted = '';

    if (lower.endsWith('.pdf') || file.mimetype === 'application/pdf') {
      const parser = new PDFParse({ data: file.buffer });
      const parsed = await parser.getText();
      extracted = parsed.text || '';
      await parser.destroy();
    } else if (
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      lower.endsWith('.csv') ||
      file.mimetype.startsWith('text/')
    ) {
      extracted = file.buffer.toString('utf8');
    } else {
      res.status(400).json({
        message: 'Unsupported file format. Please upload a PDF, TXT, MD, or CSV document.',
      });
      return;
    }

    const trimmed = extracted.trim();
    if (!trimmed) {
      res.status(422).json({
        message: 'No readable text could be extracted from this document.',
      });
      return;
    }

    const truncated = trimmed.length > 15000;
    res.json({
      documentName: fileName,
      documentText: trimmed.slice(0, 15000),
      truncated,
    });
  } catch (error) {
    next(error);
  }
}

export async function postVisualLesson(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = visualLessonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message || 'Invalid visual lesson request.',
      });
      return;
    }
    const lesson = await generateVisualLesson(parsed.data);
    res.json({ lesson });
  } catch (error) {
    if (error instanceof AiProviderError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}

export async function postChat(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid chat request.' });
      return;
    }

    const payload = parsed.data;
    const reply = await generateAiResponse({
      message: payload.message,
      mode: payload.mode as LearningMode,
      language: payload.language,
      subject: payload.subject,
      tool: payload.tool as StudyTool | undefined,
      imageBase64: payload.imageBase64,
      imageMimeType: payload.imageMimeType,
      documentText: payload.documentText,
      documentName: payload.documentName,
      history: payload.history,
      student: payload.student,
    });

    let conversationId = payload.conversationId;
    try {
      const { ownerKey, userId } = resolveOwnerKey(req);
      if (!conversationId) {
        const created = await createConversation({
          ownerKey,
          userId,
          title: payload.message.slice(0, 48),
          subject: payload.subject || 'General',
          learningMode: payload.mode,
          language: payload.language,
        });
        conversationId = created.id;
      }
      await appendMessage({
        conversationId,
        role: 'user',
        content: payload.message,
        attachmentName: payload.documentName || (payload.imageBase64 ? 'Question Image' : undefined),
        attachmentType: payload.documentName ? 'document' : payload.imageBase64 ? 'image' : undefined,
        learningMode: payload.mode,
      });
      await appendMessage({
        conversationId,
        role: 'assistant',
        content: reply,
        learningMode: payload.mode,
      });
    } catch {
      // Allow chat response even if local PostgreSQL history table is not migrated yet
    }

    res.json({
      reply,
      conversationId: conversationId ?? null,
      mode: payload.mode,
      language: payload.language,
    });
  } catch (error) {
    if (error instanceof AiProviderError) {
      res.status(error.status).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  }
}
