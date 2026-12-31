import type {
  ChuninDifficultyTier,
  ChuninQuestionDesignTag,
  ChuninQuestionEvaluation,
  FocusCheckpointQuestion,
  FocusCheckpointResult,
  FocusQuestionType,
} from '../types';

export const CHUNIN_DIFFICULTY_DISTRIBUTION: Record<ChuninDifficultyTier, number> = {
  conceptual: 2, // 20%
  multi_step: 3, // 30%
  application: 3, // 30%
  tricky_distractor: 2, // 20%
};

const TIER_SEQUENCE: ChuninDifficultyTier[] = [
  'conceptual',
  'conceptual',
  'multi_step',
  'multi_step',
  'multi_step',
  'application',
  'application',
  'application',
  'tricky_distractor',
  'tricky_distractor',
];

const DESIGN_SEQUENCE: ChuninQuestionDesignTag[] = [
  'conceptual_trap',
  'cross_concept',
  'multi_step',
  'multi_step',
  'hidden_assumption',
  'real_world_scenario',
  'real_world_scenario',
  'assertion_reason',
  'find_incorrect',
  'plausible_distractors',
];

export function shuffleOptions(options: string[], rng: () => number = Math.random): string[] {
  const copy = [...options];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function validateChuninQuestion(q: Partial<FocusCheckpointQuestion>): q is FocusCheckpointQuestion {
  if (!q.id || !q.prompt || !q.correctAnswer || !q.explanation || !q.topicTag) {
    return false;
  }
  if (q.prompt.trim().length < 12 || q.correctAnswer.trim().length === 0) {
    return false;
  }
  if (q.type !== 'short_answer') {
    if (!Array.isArray(q.options) || q.options.length < 3) {
      return false;
    }
    if (!q.options.includes(q.correctAnswer)) {
      return false;
    }
  }
  return true;
}

export function buildLessonGroundedFallbackQuestions(params: {
  subjectName: string;
  chapterTitle: string;
  lessonTitle: string;
}): FocusCheckpointQuestion[] {
  const { subjectName, chapterTitle, lessonTitle } = params;

  const blueprints: Array<{
    type: FocusQuestionType;
    tier: ChuninDifficultyTier;
    tag: ChuninQuestionDesignTag;
    prompt: string;
    options?: string[];
    correctAnswer: string;
    keywords?: string[];
    explanation: string;
    topicTag: string;
  }> = [
    {
      type: 'mcq',
      tier: 'conceptual',
      tag: 'conceptual_trap',
      prompt: `[Conceptual] In "${lessonTitle}" (${subjectName}), what distinguishes a core principle from a superficial rule?`,
      options: [
        'A core principle explains why the relationship holds under valid conditions',
        'A core principle only works when numbers are integers',
        'A core principle replaces the need to check boundary conditions',
        'A core principle is identical to memorizing a single example',
      ],
      correctAnswer: 'A core principle explains why the relationship holds under valid conditions',
      explanation: `Understanding "${lessonTitle}" requires knowing why the rule works and when its assumptions hold.`,
      topicTag: `${lessonTitle} — Core Principles`,
    },
    {
      type: 'mcq',
      tier: 'conceptual',
      tag: 'cross_concept',
      prompt: `[Cross-Concept] How does "${lessonTitle}" connect with the broader chapter "${chapterTitle}"?`,
      options: [
        'It builds on foundational definitions in the chapter to solve linked problems',
        'It contradicts all earlier topics in the chapter',
        'It applies only outside the syllabus of this subject',
        'It can be applied without knowing any prerequisite terms',
      ],
      correctAnswer: 'It builds on foundational definitions in the chapter to solve linked problems',
      explanation: `Concepts inside "${chapterTitle}" are cumulative; "${lessonTitle}" extends earlier definitions.`,
      topicTag: `${chapterTitle} — Connections`,
    },
    {
      type: 'mcq',
      tier: 'multi_step',
      tag: 'multi_step',
      prompt: `[Multi-Step] When solving a multi-step problem in "${lessonTitle}", what is the safest sequence?`,
      options: [
        'Identify given conditions, choose the valid principle, solve step-by-step, and verify units/limits',
        'Substitute numbers immediately before checking assumptions',
        'Skip intermediate steps and round values at step one',
        'Assume every variable is constant unless stated otherwise',
      ],
      correctAnswer:
        'Identify given conditions, choose the valid principle, solve step-by-step, and verify units/limits',
      explanation: 'Checking conditions first prevents invalid formula usage; verifying at the end catches arithmetic/sign errors.',
      topicTag: `${lessonTitle} — Problem Workflow`,
    },
    {
      type: 'short_answer',
      tier: 'multi_step',
      tag: 'multi_step',
      prompt: `[Short Answer • Multi-Step] Outline two sequential steps you must verify when applying "${lessonTitle}" to a new problem.`,
      correctAnswer: 'Identify given conditions and verify assumptions before applying the rule',
      keywords: ['condition', 'assumption', 'verify', 'step', 'apply', 'check', 'principle'],
      explanation:
        'A complete response identifies the given conditions/assumptions first and verifies the result against constraints.',
      topicTag: `${lessonTitle} — Reasoning Steps`,
    },
    {
      type: 'mcq',
      tier: 'multi_step',
      tag: 'hidden_assumption',
      prompt: `[Hidden Assumption] Which hidden assumption is most dangerous to ignore when applying "${lessonTitle}"?`,
      options: [
        'Assuming a formula holds outside its valid domain or boundary conditions',
        'Writing down the known values clearly before solving',
        'Checking whether the final answer makes physical or logical sense',
        'Using consistent units across all terms',
      ],
      correctAnswer: 'Assuming a formula holds outside its valid domain or boundary conditions',
      explanation: 'Every rule in science and math has domain/boundary constraints; ignoring them produces invalid conclusions.',
      topicTag: `${lessonTitle} — Boundary Conditions`,
    },
    {
      type: 'scenario',
      tier: 'application',
      tag: 'real_world_scenario',
      prompt: `[Scenario] A student applies "${lessonTitle}" to a real-world ${subjectName} case, but gets an impossible magnitude. What should they inspect first?`,
      options: [
        'Whether the real-world case violates an idealizing assumption or unit conversion',
        'Whether the textbook font size affected the calculation',
        'Whether to ignore the impossible magnitude and submit anyway',
        'Whether to change the question to match the wrong number',
      ],
      correctAnswer:
        'Whether the real-world case violates an idealizing assumption or unit conversion',
      explanation: 'Real-world applications often fail when idealizing assumptions or unit conversions are overlooked.',
      topicTag: `${lessonTitle} — Real-World Application`,
    },
    {
      type: 'short_answer',
      tier: 'application',
      tag: 'real_world_scenario',
      prompt: `[Short Answer • Application] Describe one practical way "${lessonTitle}" can be used or tested in ${subjectName}.`,
      correctAnswer: 'Apply the concept to analyze or predict an outcome in a concrete problem',
      keywords: ['apply', 'analyze', 'predict', 'measure', 'solve', 'real', 'example', 'calculate'],
      explanation:
        'Valid answers explain how the lesson principle models, predicts, or solves a concrete scenario.',
      topicTag: `${lessonTitle} — Practical Transfer`,
    },
    {
      type: 'assertion_reason',
      tier: 'application',
      tag: 'assertion_reason',
      prompt: `[Assertion & Reason] Assertion (A): Verifying intermediate steps in "${lessonTitle}" reduces conceptual errors. Reason (R): Intermediate checks expose wrong assumptions early.`,
      options: [
        'Both A and R are true, and R is the correct explanation of A',
        'Both A and R are true, but R is NOT the correct explanation of A',
        'A is true, but R is false',
        'A is false, but R is true',
      ],
      correctAnswer: 'Both A and R are true, and R is the correct explanation of A',
      explanation: 'Intermediate verification directly catches faulty assumptions before they compound.',
      topicTag: `${lessonTitle} — Assertion & Reasoning`,
    },
    {
      type: 'incorrect_statement',
      tier: 'tricky_distractor',
      tag: 'find_incorrect',
      prompt: `[Find the Incorrect Statement] Which statement about studying "${lessonTitle}" is INCORRECT?`,
      options: [
        'Memorizing final answers without understanding conditions guarantees success on novel problems',
        'Testing edge cases helps reveal whether a concept is truly understood',
        'Linking new terms to prior chapter concepts improves recall',
        'Explaining reasoning in your own words exposes hidden gaps',
      ],
      correctAnswer:
        'Memorizing final answers without understanding conditions guarantees success on novel problems',
      explanation: 'Rote memorization fails on novel or multi-step problems where conditions change.',
      topicTag: `${lessonTitle} — Misconception Check`,
    },
    {
      type: 'mcq',
      tier: 'tricky_distractor',
      tag: 'plausible_distractors',
      prompt: `[Tricky Distractor] Two students reach different conclusions on a "${lessonTitle}" problem. Both used valid arithmetic. What is the most likely cause?`,
      options: [
        'One student applied a valid rule to an invalid condition or misinterpreted a premise',
        'Arithmetic rules change depending on the chapter name',
        'Both answers must be simultaneously wrong',
        'Multiple-choice questions never depend on premises',
      ],
      correctAnswer:
        'One student applied a valid rule to an invalid condition or misinterpreted a premise',
      explanation: 'Correct arithmetic on an inapplicable rule or misread premise is a classic Chunin-level trap.',
      topicTag: `${lessonTitle} — Premise Analysis`,
    },
  ];

  return blueprints.map((bp, idx) => ({
    id: `chunin_q_${idx + 1}`,
    type: bp.type,
    difficultyTier: bp.tier,
    designTag: bp.tag,
    prompt: bp.prompt,
    options: bp.options ? shuffleOptions(bp.options) : undefined,
    correctAnswer: bp.correctAnswer,
    keywords: bp.keywords,
    explanation: bp.explanation,
    topicTag: bp.topicTag,
  }));
}

export const CHUNIN_TIER_SEQUENCE = TIER_SEQUENCE;
export const CHUNIN_DESIGN_SEQUENCE = DESIGN_SEQUENCE;

export function gradeChuninExam(
  sessionId: string,
  questions: FocusCheckpointQuestion[],
  answers: Record<string, string>
): FocusCheckpointResult {
  const breakdown: ChuninQuestionEvaluation[] = [];
  const weakSet = new Set<string>();
  const strongSet = new Set<string>();

  let answeredCount = 0;
  let correctCount = 0;
  let earnedPoints = 0;

  for (const q of questions) {
    const rawUser = (answers[q.id] ?? '').trim();
    if (rawUser.length > 0) answeredCount++;

    let pointsEarned = 0;
    let isCorrect = false;
    let isPartialCredit = false;

    if (q.type === 'short_answer') {
      const normalized = rawUser.toLowerCase();
      const keywords = q.keywords ?? [];
      const matched = keywords.filter((kw) => normalized.includes(kw.toLowerCase())).length;
      if (normalized === q.correctAnswer.toLowerCase() || (keywords.length > 0 && matched >= 2 && normalized.length >= 20)) {
        pointsEarned = 1;
        isCorrect = true;
      } else if (matched >= 1 || normalized.length >= 25) {
        pointsEarned = 0.5;
        isPartialCredit = true;
      }
    } else if (rawUser === q.correctAnswer) {
      pointsEarned = 1;
      isCorrect = true;
    }

    if (isCorrect) {
      correctCount++;
      strongSet.add(q.topicTag);
    } else if (!isPartialCredit) {
      weakSet.add(q.topicTag);
    } else {
      weakSet.add(q.topicTag);
    }

    earnedPoints += pointsEarned;
    breakdown.push({
      questionId: q.id,
      topicTag: q.topicTag,
      difficultyTier: q.difficultyTier,
      userAnswer: rawUser,
      correctAnswer: q.correctAnswer,
      pointsEarned,
      maxPoints: 1,
      isCorrect,
      isPartialCredit,
      explanation: q.explanation,
    });
  }

  const maxPoints = questions.length || 10;
  const accuracyPercent = Math.round((earnedPoints / maxPoints) * 100);
  const passed = accuracyPercent >= 60;
  const weakTopics = Array.from(weakSet);
  const strongTopics = Array.from(strongSet).filter((t) => !weakSet.has(t));

  const revisionRecommendations =
    weakTopics.length > 0
      ? weakTopics.map((topic) => `Review "${topic}" with Sharingan AI in Step-by-Step mode.`)
      : ['Excellent mastery! Try a timed Hokage Exam Hall mock test next.'];

  return {
    sessionId,
    totalQuestions: 10,
    answeredCount,
    correctCount,
    earnedPoints,
    maxPoints,
    accuracyPercent,
    passed,
    breakUnlocked: passed,
    strongTopics,
    weakTopics,
    revisionRecommendations,
    breakdown,
    completedAt: new Date().toISOString(),
  };
}
