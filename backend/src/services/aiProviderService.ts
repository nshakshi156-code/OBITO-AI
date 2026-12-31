import { env } from '../config/env';

export type LearningMode =
  | 'simple'
  | 'detailed'
  | 'step_by_step'
  | 'exam'
  | 'revision'
  | 'visual';

export type StudyTool =
  | 'study_guide'
  | 'topic_explainer'
  | 'formula_explainer'
  | 'practice_questions'
  | 'chapter_summarizer'
  | 'flashcards'
  | 'important_concepts'
  | 'doubt_clarifier';

export interface StudentContext {
  educationLevel?: string;
  educationBoard?: string;
  subjects?: string[];
  learningGoals?: string[];
  preferredLanguage?: string;
}

export interface AiChatInput {
  message: string;
  mode: LearningMode;
  language: string;
  subject?: string;
  tool?: StudyTool;
  imageBase64?: string;
  imageMimeType?: string;
  documentText?: string;
  documentName?: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
  student?: StudentContext;
}

export interface VisualLessonStep {
  title: string;
  narration: string;
  caption: string;
  accent: 'definition' | 'example' | 'important' | 'calculation' | 'conclusion';
  equation?: string;
  visual: {
    kind: 'text' | 'diagram' | 'graph' | 'equation';
    label?: string;
    points?: { x: number; y: number; label?: string }[];
  };
}

export interface VisualLesson {
  topic: string;
  subject: string;
  objectives: string[];
  commonMistakes: string[];
  quickRevision: string[];
  steps: VisualLessonStep[];
}

export class AiProviderError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'AI_ERROR') {
    super(message);
    this.name = 'AiProviderError';
    this.status = status;
    this.code = code;
  }
}

const MODE_INSTRUCTIONS: Record<LearningMode, string> = {
  simple:
    'Explain concepts in simple, everyday language with relatable examples suitable for the student age.',
  detailed:
    'Provide a comprehensive academic explanation organized with clear headings, definitions, derivations, and worked examples.',
  step_by_step:
    'Break down calculations and problems into numbered, easy-to-follow steps, showing every formula, substitution, and unit.',
  exam:
    'Focus on examination readiness: highlight key marking points, common pitfalls, high-yield formulas, and include 2 practice questions.',
  revision:
    'Provide a concise revision summary using bullet points, key takeaways, and quick memory hooks.',
  visual:
    'Use structured ASCII/Markdown tables, flowcharts, or step diagrams so the student can visualize relationships clearly.',
};

const TOOL_INSTRUCTIONS: Record<StudyTool, string> = {
  study_guide: 'Generate a structured Study Guide with prerequisites, core concepts, and a study checklist.',
  topic_explainer: 'Explain the requested topic clearly from fundamentals to application.',
  formula_explainer: 'Break down each symbol, SI unit, physical meaning, and an example calculation for the formula.',
  practice_questions: 'Generate 5 graded practice questions (easy to challenging) with brief hints and final answers.',
  chapter_summarizer: 'Summarize the provided chapter or topic into clear thematic sections.',
  flashcards: 'Create 6 Q&A flashcards formatted cleanly for active recall.',
  important_concepts: 'Extract the most important concepts, definitions, and laws with brief explanations.',
  doubt_clarifier: 'Identify the likely point of confusion and clarify the doubt patiently with an example.',
};

export function getAiStatus(): { configured: boolean; provider: string; model: string } {
  if (env.aiProvider === 'openai') {
    const model = env.aiModel || 'gpt-4o-mini';
    return { configured: Boolean(env.openaiApiKey), provider: 'openai', model };
  }
  const model = env.aiModel || 'gemini-3.5-flash-lite';
  return { configured: Boolean(env.geminiApiKey), provider: 'gemini', model };
}

export function buildSystemPrompt(input: AiChatInput): string {
  const studentLines: string[] = [];
  if (input.student?.educationLevel) studentLines.push(`Grade/Level: ${input.student.educationLevel}`);
  if (input.student?.educationBoard) studentLines.push(`Board: ${input.student.educationBoard}`);
  if (input.student?.subjects?.length) studentLines.push(`Subjects: ${input.student.subjects.join(', ')}`);
  if (input.student?.learningGoals?.length) studentLines.push(`Goals: ${input.student.learningGoals.join(', ')}`);

  return [
    'You are SHARINGAN AI, the Personal AI Sensei of OBITO AI – THE SHINOBI ACADEMY.',
    `Respond in ${input.language || 'English'} using clear, encouraging, age-appropriate language.`,
    studentLines.length ? `Student Profile: ${studentLines.join(' | ')}` : '',
    input.subject ? `Subject Focus: ${input.subject}` : '',
    `Learning Mode (${input.mode}): ${MODE_INSTRUCTIONS[input.mode]}`,
    input.tool ? `Active Study Tool (${input.tool}): ${TOOL_INSTRUCTIONS[input.tool]}` : '',
    'Educational Integrity Rules:',
    '- Prioritize accuracy; show formulas and SI units correctly.',
    '- Never invent textbook citations, page numbers, or unverified sources.',
    '- Distinguish clearly between user-supplied document material and AI-generated explanations.',
    '- If an uploaded image is blurry, cropped, or unreadable, politely ask the student for a clearer image instead of guessing.',
    '- Encourage understanding rather than blind copying.',
  ]
    .filter(Boolean)
    .join('\n');
}

function assertConfigured() {
  const status = getAiStatus();
  if (!status.configured) {
    throw new AiProviderError(
      `AI provider (${status.provider}) is not configured on the server yet. Add ${
        status.provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'
      } to backend/.env.`,
      503,
      'AI_NOT_CONFIGURED'
    );
  }
  return status;
}

export async function generateAiResponse(input: AiChatInput): Promise<string> {
  const status = assertConfigured();
  const systemPrompt = buildSystemPrompt(input);
  const userContent = input.documentText
    ? `${input.message}\n\n[Uploaded Document: ${input.documentName || 'document'}]\n${input.documentText.slice(0, 12000)}`
    : input.message;

  if (status.provider === 'openai') {
    const userParts: unknown[] = [{ type: 'text', text: userContent }];
    if (input.imageBase64 && input.imageMimeType) {
      userParts.push({
        type: 'image_url',
        image_url: { url: `data:${input.imageMimeType};base64,${input.imageBase64}` },
      });
    }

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
          ...(input.history ?? []).slice(-8),
          { role: 'user', content: userParts },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new AiProviderError(`AI provider request failed (${res.status}): ${errText}`, 502, 'AI_PROVIDER_ERROR');
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content?.trim() || 'No response generated.';
  }

  // Gemini REST API
  const parts: Record<string, unknown>[] = [{ text: userContent }];
  if (input.imageBase64 && input.imageMimeType) {
    parts.push({
      inlineData: {
        mimeType: input.imageMimeType,
        data: input.imageBase64,
      },
    });
  }

  const contents = [
    ...(input.history ?? []).slice(-8).map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    { role: 'user', parts },
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    status.model
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  let res: Response | null = null;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
        }),
        signal: controller.signal,
      });
      if (res.ok || (res.status < 500 && res.status !== 429)) {
        break;
      }
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
  }

  if (!res) {
    throw new AiProviderError(
      `AI provider unreachable: ${lastErr instanceof Error ? lastErr.message : 'Network error'}`,
      502,
      'AI_PROVIDER_UNREACHABLE'
    );
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new AiProviderError(`AI provider request failed (${res.status}): ${errText}`, 502, 'AI_PROVIDER_ERROR');
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const reply = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  return reply || 'No response generated.';
}

export async function generateVisualLesson(input: {
  topic: string;
  subject: string;
  language: string;
  student?: StudentContext;
}): Promise<VisualLesson> {
  const lessonPrompt = `Create a progressive interactive whiteboard lesson for: "${input.topic}".
Subject: ${input.subject}
Language: ${input.language}
Return ONLY valid JSON with this exact shape:
{
  "topic":"string",
  "subject":"string",
  "objectives":["string"],
  "commonMistakes":["string"],
  "quickRevision":["string"],
  "steps":[
    {
      "title":"string",
      "narration":"string",
      "caption":"string",
      "accent":"definition|example|important|calculation|conclusion",
      "equation":"optional plain-text equation",
      "visual":{"kind":"text|diagram|graph|equation","label":"optional","points":[{"x":number,"y":number,"label":"optional"}]}
    }
  ]
}
Use 7 to 12 steps. Include introduction, objectives, explanation, diagram or graph, equations, real-world example, common mistake, and final conclusion. Do not include markdown fences. Keep equations plain text. Use coordinates from 0 to 100 for graph/diagram points.`;

  const raw = await generateAiResponse({
    message: lessonPrompt,
    mode: 'visual',
    language: input.language,
    subject: input.subject,
    student: input.student,
  });

  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start) {
      throw new AiProviderError('The AI returned an invalid visual lesson format.', 502, 'INVALID_VISUAL_LESSON');
    }
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  }

  const lesson = parsed as Partial<VisualLesson>;
  if (
    !lesson.topic ||
    !Array.isArray(lesson.steps) ||
    lesson.steps.length < 3 ||
    lesson.steps.length > 16
  ) {
    throw new AiProviderError('The AI returned an incomplete visual lesson.', 502, 'INVALID_VISUAL_LESSON');
  }

  return {
    topic: lesson.topic,
    subject: typeof lesson.subject === 'string' ? lesson.subject : input.subject,
    objectives: Array.isArray(lesson.objectives) ? lesson.objectives.filter((v): v is string => typeof v === 'string') : [],
    commonMistakes: Array.isArray(lesson.commonMistakes) ? lesson.commonMistakes.filter((v): v is string => typeof v === 'string') : [],
    quickRevision: Array.isArray(lesson.quickRevision) ? lesson.quickRevision.filter((v): v is string => typeof v === 'string') : [],
    steps: lesson.steps.map((step, index) => ({
      title: typeof step.title === 'string' ? step.title : `Step ${index + 1}`,
      narration: typeof step.narration === 'string' ? step.narration : '',
      caption: typeof step.caption === 'string' ? step.caption : '',
      accent: ['definition', 'example', 'important', 'calculation', 'conclusion'].includes(step.accent)
        ? step.accent
        : 'important',
      equation: typeof step.equation === 'string' ? step.equation : undefined,
      visual:
        step.visual && ['text', 'diagram', 'graph', 'equation'].includes(step.visual.kind)
          ? {
              kind: step.visual.kind,
              label: typeof step.visual.label === 'string' ? step.visual.label : undefined,
              points: Array.isArray(step.visual.points)
                ? step.visual.points
                    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
                    .map((p) => ({ x: p.x, y: p.y, label: typeof p.label === 'string' ? p.label : undefined }))
                : undefined,
            }
          : { kind: 'text' as const },
    })),
  };
}
