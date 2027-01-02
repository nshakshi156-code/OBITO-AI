import crypto from 'crypto';
import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { getFirebaseAdminStatus } from './firebaseAdminService';

// ---------------------------------------------------------------------------
// Types & Policy Constants
// ---------------------------------------------------------------------------

export type QualityConfidence = 'high' | 'medium' | 'low';
export type EvalDomain = 'mathematics' | 'science' | 'coding' | 'languages' | 'curriculum';

export const AI_ACCURACY_DISCLAIMER =
  'AI-generated explanations can contain mistakes. Verify critical formulas, numbers, and citations against your official textbook or teacher.';

export interface QualityIssueReport {
  id: string;
  reporterKey: string;
  moduleKey: string;
  prompt: string;
  aiResponse: string;
  studentCorrection: string;
  category: 'math_error' | 'science_error' | 'wrong_source' | 'grade_mismatch' | 'quiz_error' | 'other';
  status: 'open' | 'reviewed' | 'fixed';
  createdAt: string;
}

export interface EvalDatasetItem {
  id: string;
  domain: EvalDomain;
  gradeLevel: string;
  question: string;
  expectedCheck: {
    type: 'math' | 'formula' | 'quiz' | 'keyword';
    expression?: string;
    expectedValue?: number;
    formulaId?: string;
    requiredKeywords?: string[];
  };
}

// ---------------------------------------------------------------------------
// 1. Safe Deterministic Arithmetic Evaluator (NO eval / NO Function)
// ---------------------------------------------------------------------------

export function evaluateSafeArithmetic(expr: string): number {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
  if (!cleaned || cleaned.length > 160) {
    throw new Error('Expression must be between 1 and 160 characters.');
  }
  if (/[^0-9+\-*/().^\s]/.test(cleaned)) {
    throw new Error('Expression contains disallowed characters or identifiers.');
  }

  let pos = 0;
  const peek = () => cleaned[pos];
  const skipWs = () => {
    while (pos < cleaned.length && /\s/.test(cleaned[pos])) pos += 1;
  };

  function parseExpression(): number {
    let val = parseTerm();
    skipWs();
    while (peek() === '+' || peek() === '-') {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
      skipWs();
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    skipWs();
    while (peek() === '*' || peek() === '/') {
      const op = cleaned[pos++];
      const rhs = parsePower();
      if (op === '/') {
        if (Math.abs(rhs) < 1e-12) throw new Error('Division by zero.');
        val /= rhs;
      } else {
        val *= rhs;
      }
      skipWs();
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    skipWs();
    if (peek() === '^') {
      pos += 1;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    skipWs();
    if (peek() === '+') {
      pos += 1;
      return parseUnary();
    }
    if (peek() === '-') {
      pos += 1;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    skipWs();
    if (peek() === '(') {
      pos += 1;
      const inner = parseExpression();
      skipWs();
      if (peek() !== ')') throw new Error('Unbalanced parentheses.');
      pos += 1;
      return inner;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos += 1;
    const token = cleaned.slice(start, pos);
    const num = Number(token);
    if (!token || !Number.isFinite(num)) {
      throw new Error(`Invalid numeric token near "${cleaned.slice(start, start + 8)}".`);
    }
    return num;
  }

  const result = parseExpression();
  skipWs();
  if (pos < cleaned.length) {
    throw new Error(`Unexpected token near "${cleaned.slice(pos, pos + 8)}".`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Result is not finite.');
  }
  return result;
}

export function verifyMathCalculation(expression: string, claimedAnswer: number, tolerance = 1e-4) {
  const exactValue = evaluateSafeArithmetic(expression);
  const diff = Math.abs(exactValue - claimedAnswer);
  const valid = Number.isFinite(claimedAnswer) && diff <= tolerance;
  return {
    expression,
    exactValue: Number(exactValue.toFixed(6)),
    claimedAnswer,
    difference: Number(diff.toFixed(6)),
    tolerance,
    valid,
    message: valid
      ? 'Calculation verified deterministically.'
      : `Mismatch: expected ${Number(exactValue.toFixed(6))}, got ${claimedAnswer}.`,
  };
}

// ---------------------------------------------------------------------------
// 2. Scientific Consistency, SI Unit & Formula Validator
// ---------------------------------------------------------------------------

export interface FormulaSpec {
  id: string;
  name: string;
  equation: string;
  unit: string;
  inputs: string[];
  compute: (vals: Record<string, number>) => number;
}

export const VERIFIED_SCIENCE_FORMULAS: Record<string, FormulaSpec> = {
  newtons_second_law: {
    id: 'newtons_second_law',
    name: 'Newton’s Second Law',
    equation: 'F = m × a',
    unit: 'N',
    inputs: ['m', 'a'],
    compute: ({ m, a }) => m * a,
  },
  ohms_law: {
    id: 'ohms_law',
    name: 'Ohm’s Law',
    equation: 'V = I × R',
    unit: 'V',
    inputs: ['I', 'R'],
    compute: ({ I, R }) => I * R,
  },
  kinetic_energy: {
    id: 'kinetic_energy',
    name: 'Kinetic Energy',
    equation: 'KE = 0.5 × m × v²',
    unit: 'J',
    inputs: ['m', 'v'],
    compute: ({ m, v }) => 0.5 * m * v * v,
  },
  wave_speed: {
    id: 'wave_speed',
    name: 'Wave Speed',
    equation: 'v = f × λ',
    unit: 'm/s',
    inputs: ['f', 'lambda'],
    compute: ({ f, lambda }) => f * lambda,
  },
  electric_power: {
    id: 'electric_power',
    name: 'Electric Power',
    equation: 'P = V × I',
    unit: 'W',
    inputs: ['V', 'I'],
    compute: ({ V, I }) => V * I,
  },
  density: {
    id: 'density',
    name: 'Density',
    equation: 'ρ = m / V',
    unit: 'kg/m³',
    inputs: ['m', 'V'],
    compute: ({ m, V }) => {
      if (Math.abs(V) < 1e-12) throw new Error('Volume cannot be zero.');
      return m / V;
    },
  },
};

export function validateScienceFormula(
  formulaId: string,
  values: Record<string, number>,
  claimedResult: number,
  claimedUnit?: string,
  tolerance = 1e-3
) {
  const spec = VERIFIED_SCIENCE_FORMULAS[formulaId];
  if (!spec) {
    throw new Error(`Unknown science formula ID: ${formulaId}.`);
  }
  for (const key of spec.inputs) {
    if (typeof values[key] !== 'number' || !Number.isFinite(values[key])) {
      throw new Error(`Missing or invalid numeric input "${key}" for ${spec.name}.`);
    }
  }
  const exactValue = spec.compute(values);
  const valueMatches = Math.abs(exactValue - claimedResult) <= tolerance;
  const unitMatches = !claimedUnit || claimedUnit.trim().toLowerCase() === spec.unit.toLowerCase();
  return {
    formula: spec.equation,
    name: spec.name,
    exactValue: Number(exactValue.toFixed(6)),
    expectedUnit: spec.unit,
    claimedResult,
    claimedUnit: claimedUnit ?? null,
    valueMatches,
    unitMatches,
    valid: valueMatches && unitMatches,
    message:
      valueMatches && unitMatches
        ? `${spec.name} verified (${Number(exactValue.toFixed(4))} ${spec.unit}).`
        : !valueMatches
          ? `Numeric mismatch for ${spec.equation}: expected ${Number(exactValue.toFixed(4))}, got ${claimedResult}.`
          : `Unit mismatch for ${spec.name}: expected ${spec.unit}, got ${claimedUnit}.`,
  };
}

// ---------------------------------------------------------------------------
// 3. Quiz Answer Validator
// ---------------------------------------------------------------------------

export function validateQuizQuestion(input: {
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
}) {
  const issues: string[] = [];
  const question = (input.question ?? '').trim();
  const options = Array.isArray(input.options) ? input.options.map((o) => String(o ?? '').trim()) : [];
  const correctIndex = typeof input.correctIndex === 'number' ? input.correctIndex : -1;
  const explanation = (input.explanation ?? '').trim();

  if (question.length < 6) issues.push('Question text is too short.');
  if (options.length < 2) issues.push('Quiz must have at least 2 options.');
  if (options.some((o) => !o)) issues.push('Quiz contains an empty option.');
  const normalizedSet = new Set(options.map((o) => o.toLowerCase()));
  if (normalizedSet.size !== options.length) issues.push('Quiz contains duplicate options.');
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
    issues.push('correctIndex is out of bounds.');
  }
  if (explanation.length < 5) issues.push('Provide a brief explanation for the correct answer.');

  return { valid: issues.length === 0, issues };
}

// ---------------------------------------------------------------------------
// 4. Duplicate Question Detection (Prevents Wasted API Calls & Retry Loops)
// ---------------------------------------------------------------------------

const recentQuestionCache = new Map<string, { normalized: string; hash: string; timestamp: number }>();
const DUP_WINDOW_MS = 10 * 60 * 1000;

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

export function detectDuplicateQuestion(scopeKey: string, question: string, threshold = 0.85) {
  const now = Date.now();
  const normalized = question.trim().toLowerCase().replace(/\s+/g, ' ');
  const hash = crypto.createHash('sha256').update(`${scopeKey}:${normalized}`).digest('hex').slice(0, 24);
  const tokensA = tokenize(normalized);

  // Prune expired
  for (const [k, v] of recentQuestionCache.entries()) {
    if (now - v.timestamp > DUP_WINDOW_MS) recentQuestionCache.delete(k);
  }

  let bestSimilarity = 0;
  let duplicate = false;
  for (const [k, v] of recentQuestionCache.entries()) {
    if (!k.startsWith(`${scopeKey}:`)) continue;
    if (v.hash === hash) {
      duplicate = true;
      bestSimilarity = 1;
      break;
    }
    const tokensB = tokenize(v.normalized);
    if (tokensA.size === 0 || tokensB.size === 0) continue;
    let intersection = 0;
    for (const t of tokensA) if (tokensB.has(t)) intersection += 1;
    const union = new Set([...tokensA, ...tokensB]).size;
    const sim = intersection / union;
    if (sim > bestSimilarity) bestSimilarity = sim;
    if (sim >= threshold) duplicate = true;
  }

  recentQuestionCache.set(`${scopeKey}:${hash}`, { normalized, hash, timestamp: now });
  return { duplicate, similarity: Number(bestSimilarity.toFixed(3)), hash };
}

export function resetDuplicateCacheForTests(): void {
  recentQuestionCache.clear();
}

// ---------------------------------------------------------------------------
// 5. Curriculum & Document Grounding + Non-Fabrication Source Check
// ---------------------------------------------------------------------------

export function buildGroundedPrompt(input: {
  question: string;
  gradeLevel?: string;
  board?: string;
  subject?: string;
  documentExcerpt?: string;
}) {
  const lines = [
    `[OBITO AI Quality Policy]`,
    `- Target level: ${input.gradeLevel || 'School student'} | Board: ${input.board || 'General'} | Subject: ${input.subject || 'General'}.`,
    `- Explain step by step at an age-appropriate reading level.`,
    `- NEVER fabricate textbook pages, URLs, research papers, or citations.`,
    `- If uncertain, explicitly state uncertainty instead of guessing.`,
  ];
  if (input.documentExcerpt?.trim()) {
    lines.push(`- Ground your answer strictly in this uploaded document excerpt:\n"""\n${input.documentExcerpt.trim().slice(0, 2000)}\n"""`);
  }
  lines.push(`\nStudent question: ${input.question.trim().slice(0, 1500)}`);
  return lines.join('\n');
}

export function assessAnswerQuality(input: {
  response: string;
  documentText?: string;
  citedSources?: string[];
  deterministicVerified?: boolean;
}) {
  const text = (input.response ?? '').trim();
  const warnings: string[] = [];
  const verifiedSources: string[] = [];

  // Never allow fabricated external sources if not present in provided document text
  const docLower = (input.documentText ?? '').toLowerCase();
  for (const src of input.citedSources ?? []) {
    const clean = src.trim();
    if (!clean) continue;
    if (docLower && docLower.includes(clean.toLowerCase())) {
      verifiedSources.push(clean);
    } else {
      warnings.push(`Unverified citation removed (not found in provided source): "${clean.slice(0, 60)}"`);
    }
  }

  const hedging = /\b(maybe|probably|might be|not sure|uncertain|cannot confirm|possibly|approximately)\b/i.test(text);
  const hasSteps = /\b(step\s*\d|first|then|therefore|because|formula)\b/i.test(text);

  let confidence: QualityConfidence = 'medium';
  if (input.deterministicVerified && warnings.length === 0) confidence = 'high';
  else if (hedging || warnings.length > 0 || text.length < 25) confidence = 'low';
  else if (hasSteps && verifiedSources.length > 0) confidence = 'high';

  return {
    confidence,
    uncertaintyIndicator:
      confidence === 'high'
        ? 'High confidence — supported by deterministic verification or provided source.'
        : confidence === 'medium'
          ? 'Moderate confidence — review against your official textbook.'
          : 'Low confidence / uncertain — verify with your teacher or textbook before using.',
    verifiedSources,
    warnings,
    disclaimer: AI_ACCURACY_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// 6. Educational Evaluation Dataset (5 Domains for Prompt Regression)
// ---------------------------------------------------------------------------

export const EDUCATIONAL_EVAL_DATASET: EvalDatasetItem[] = [
  { id: 'eval-math-1', domain: 'mathematics', gradeLevel: 'Grade 8', question: 'Compute (12 + 8) * 3 / 2', expectedCheck: { type: 'math', expression: '(12 + 8) * 3 / 2', expectedValue: 30 } },
  { id: 'eval-math-2', domain: 'mathematics', gradeLevel: 'Grade 10', question: 'Evaluate 5^2 + 12^2', expectedCheck: { type: 'math', expression: '5^2 + 12^2', expectedValue: 169 } },
  { id: 'eval-sci-1', domain: 'science', gradeLevel: 'Grade 9', question: 'Find force for m = 5 kg and a = 4 m/s²', expectedCheck: { type: 'formula', formulaId: 'newtons_second_law', expectedValue: 20 } },
  { id: 'eval-sci-2', domain: 'science', gradeLevel: 'Grade 10', question: 'Find voltage for I = 2 A and R = 6 Ω', expectedCheck: { type: 'formula', formulaId: 'ohms_law', expectedValue: 12 } },
  { id: 'eval-code-1', domain: 'coding', gradeLevel: 'Grade 11', question: 'Explain why Bubble Sort has O(n²) worst-case complexity', expectedCheck: { type: 'keyword', requiredKeywords: ['loop', 'compare', 'swap'] } },
  { id: 'eval-lang-1', domain: 'languages', gradeLevel: 'Grade 7', question: 'Define a metaphor with one clear example', expectedCheck: { type: 'keyword', requiredKeywords: ['comparison', 'example'] } },
  { id: 'eval-curr-1', domain: 'curriculum', gradeLevel: 'Grade 10', question: 'List the reactants and products of photosynthesis', expectedCheck: { type: 'keyword', requiredKeywords: ['co2', 'water', 'glucose', 'oxygen'] } },
];

// ---------------------------------------------------------------------------
// 7. Quality Issue Reporting & Owner Monitoring Dashboard
// ---------------------------------------------------------------------------

const reportMemory = new Map<string, QualityIssueReport>();

function isLiveFirestore(): boolean {
  const status = getFirebaseAdminStatus();
  return status.configured && getApps().length > 0;
}

export async function submitQualityReport(
  reporterKey: string,
  input: {
    moduleKey?: string;
    prompt?: string;
    aiResponse?: string;
    studentCorrection?: string;
    category?: QualityIssueReport['category'];
  }
): Promise<QualityIssueReport> {
  const prompt = (input.prompt ?? '').trim().slice(0, 1200);
  const aiResponse = (input.aiResponse ?? '').trim().slice(0, 2000);
  if (!prompt || !aiResponse) {
    throw new Error('Both prompt and aiResponse are required to report an incorrect AI response.');
  }
  const report: QualityIssueReport = {
    id: crypto.randomUUID(),
    reporterKey,
    moduleKey: (input.moduleKey ?? 'sharingan-ai').trim().slice(0, 60),
    prompt,
    aiResponse,
    studentCorrection: (input.studentCorrection ?? '').trim().slice(0, 1200),
    category: input.category ?? 'other',
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  if (isLiveFirestore()) {
    await getFirestore().collection('shinobi_ai_quality_reports').doc(report.id).set(report);
  } else if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    reportMemory.set(report.id, report);
  } else {
    throw new Error('Firestore is unavailable. AI Quality report storage cannot continue.');
  }
  return report;
}

export async function getOwnerQualityDashboard() {
  let reports: QualityIssueReport[] = [];
  if (isLiveFirestore()) {
    const snap = await getFirestore().collection('shinobi_ai_quality_reports').orderBy('createdAt', 'desc').limit(100).get();
    reports = snap.docs.map((d) => d.data() as QualityIssueReport);
  } else {
    reports = Array.from(reportMemory.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const byCategory: Record<string, number> = {};
  for (const r of reports) byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;

  return {
    totalReports: reports.length,
    openReports: reports.filter((r) => r.status === 'open').length,
    byCategory,
    evalDatasetSize: EDUCATIONAL_EVAL_DATASET.length,
    verifiedFormulas: Object.keys(VERIFIED_SCIENCE_FORMULAS).length,
    reports,
    disclaimer: AI_ACCURACY_DISCLAIMER,
  };
}
