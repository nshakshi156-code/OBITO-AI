import crypto from 'crypto';

import {
  assessAnswerQuality,
  buildGroundedPrompt,
  detectDuplicateQuestion,
} from './aiQualityEngine';
import { generateAiResponse, type LearningMode } from './aiProviderService';
import {
  releaseConcurrency,
  reserveQuota,
  type AiFeatureKey,
} from './geminiApiLimitEngine';
import { inspectPromptSafety } from './shinobiSentinelService';

export interface AiGatewayRequest {
  uid: string;
  feature: AiFeatureKey;
  prompt: string;
  mode?: LearningMode;
  language?: string;
  subject?: string;
  gradeLevel?: string;
  board?: string;
  documentExcerpt?: string;
  correlationId?: string;
}

export interface AiGatewayResponse {
  ok: true;
  correlationId: string;
  reply: string;
  quality: ReturnType<typeof assessAnswerQuality>;
  remainingQuota?: {
    featureRemaining: number;
    combinedRemaining: number;
    globalRemaining: number;
  };
}

export interface AiGatewayError {
  ok: false;
  correlationId: string;
  statusCode: 400 | 403 | 429 | 502 | 503;
  code: 'INVALID_INPUT' | 'PROMPT_BLOCKED' | 'DUPLICATE_REQUEST' | 'QUOTA_EXCEEDED' | 'KILL_SWITCH' | 'PROVIDER_ERROR';
  message: string;
  retryAfterSeconds?: number;
}

/**
 * Centralized AI Gateway uniting:
 * 1. Input validation
 * 2. SHINOBI Sentinel prompt-injection shield
 * 3. Duplicate question prevention
 * 4. Atomic Gemini API quota reservation & concurrency limits
 * 5. Curriculum & document grounding
 * 6. Existing Gemini provider call
 * 7. Honest answer quality & uncertainty assessment
 * Never exposes internal stack traces or API credentials.
 */
export async function executeThroughAiGateway(
  req: AiGatewayRequest,
  providerFn = generateAiResponse
): Promise<AiGatewayResponse | AiGatewayError> {
  const correlationId = req.correlationId || crypto.randomUUID();
  const prompt = (req.prompt ?? '').trim();

  if (prompt.length < 2 || prompt.length > 8000) {
    return {
      ok: false,
      correlationId,
      statusCode: 400,
      code: 'INVALID_INPUT',
      message: 'Prompt must be between 2 and 8,000 characters.',
    };
  }

  // Step 1: Security Shield (prompt injection & credential probing)
  const safety = inspectPromptSafety(prompt, req.uid);
  if (safety.blocked) {
    return {
      ok: false,
      correlationId,
      statusCode: 403,
      code: 'PROMPT_BLOCKED',
      message: 'Request blocked by AI Security Shield.',
    };
  }

  // Step 2: Duplicate detection (saves Gemini quota & prevents retry loops)
  const dup = detectDuplicateQuestion(`${req.uid}:${req.feature}`, prompt);
  if (dup.duplicate) {
    return {
      ok: false,
      correlationId,
      statusCode: 429,
      code: 'DUPLICATE_REQUEST',
      message: 'Duplicate question detected. Please wait or refine your question.',
      retryAfterSeconds: 15,
    };
  }

  // Step 3: Atomic quota reservation
  const estimatedInputTokens = Math.ceil(prompt.length / 4);
  const quota = reserveQuota(req.uid, req.feature, {
    estimatedInputTokens,
    promptFingerprint: dup.hash,
  });
  if (!quota.allowed) {
    return {
      ok: false,
      correlationId,
      statusCode: quota.statusCode === 503 ? 503 : 429,
      code: quota.statusCode === 503 ? 'KILL_SWITCH' : 'QUOTA_EXCEEDED',
      message: quota.reason || 'AI quota limit reached.',
      retryAfterSeconds: quota.retryAfterSeconds,
    };
  }

  // Step 4: Curriculum & document grounding
  const groundedPrompt = buildGroundedPrompt({
    question: prompt,
    gradeLevel: req.gradeLevel,
    board: req.board,
    subject: req.subject,
    documentExcerpt: req.documentExcerpt,
  });

  // Step 5: Execute provider call safely & release concurrency lock always
  try {
    const reply = await providerFn({
      message: groundedPrompt,
      mode: req.mode ?? 'step_by_step',
      language: req.language ?? 'English',
      subject: req.subject,
    });
    const quality = assessAnswerQuality({
      response: reply,
      documentText: req.documentExcerpt,
    });
    return {
      ok: true,
      correlationId,
      reply,
      quality,
      remainingQuota: quota.remaining,
    };
  } catch {
    return {
      ok: false,
      correlationId,
      statusCode: 502,
      code: 'PROVIDER_ERROR',
      message: 'AI provider is temporarily unavailable. Please try again shortly.',
    };
  } finally {
    releaseConcurrency(req.uid);
  }
}
