export type QuestionType =
  | 'mcq'
  | 'multiple_select'
  | 'true_false'
  | 'fill_blank'
  | 'match'
  | 'assertion_reason'
  | 'numerical'
  | 'passage'
  | 'image_based';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type VerificationStatus = 'verified' | 'pending_verification';

export interface MatchPair {
  left: string;
  right: string;
}

export type AnswerValue = string | string[] | number | Record<string, string>;

export interface TsukuyomiQuestion {
  id: string;
  grade: string;
  board: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  prompt: string;
  passage?: string;
  imageDiagramKey?: 'right_triangle' | 'ray_optics' | 'plant_cell';
  imageCaption?: string;
  options?: string[];
  matchPairs?: MatchPair[];
  correctAnswer: AnswerValue;
  explanation: string;
  source: string;
  isPreviousYear?: boolean;
  verificationStatus: VerificationStatus;
}

export const ASSERTION_REASON_OPTIONS = [
  'Both Assertion (A) and Reason (R) are true, and R is the correct explanation of A.',
  'Both Assertion (A) and Reason (R) are true, but R is NOT the correct explanation of A.',
  'Assertion (A) is true, but Reason (R) is false.',
  'Assertion (A) is false, but Reason (R) is true.',
];

export const VERIFIED_QUESTION_BANK: TsukuyomiQuestion[] = [
  {
    id: 'tq-math-10-mcq-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Mathematics',
    chapter: 'Quadratic Equations',
    topic: 'Discriminant & Nature of Roots',
    difficulty: 'easy',
    questionType: 'mcq',
    prompt: 'For the quadratic equation ax² + bx + c = 0 (a ≠ 0), when does the equation have two distinct real roots?',
    options: ['b² - 4ac > 0', 'b² - 4ac = 0', 'b² - 4ac < 0', 'a + b + c = 0'],
    correctAnswer: 'b² - 4ac > 0',
    explanation: 'The discriminant D = b² - 4ac determines root nature. When D > 0, √D is a positive real number, yielding two distinct real roots.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-math-10-num-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Mathematics',
    chapter: 'Quadratic Equations',
    topic: 'Roots by Factorization',
    difficulty: 'medium',
    questionType: 'numerical',
    prompt: 'Find the positive root of the quadratic equation x² - 5x + 6 = 0 that is greater than 2.',
    correctAnswer: 3,
    explanation: 'Factoring x² - 5x + 6 = (x - 2)(x - 3) = 0 gives roots x = 2 and x = 3. The root greater than 2 is 3.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    isPreviousYear: true,
    verificationStatus: 'verified',
  },
  {
    id: 'tq-math-10-img-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Mathematics',
    chapter: 'Introduction to Trigonometry',
    topic: 'Trigonometric Ratios',
    difficulty: 'medium',
    questionType: 'image_based',
    imageDiagramKey: 'right_triangle',
    imageCaption: 'Right triangle ABC right-angled at B, with AB = 3 cm and BC = 4 cm.',
    prompt: 'Using the diagram of right triangle ABC (AB = 3 cm, BC = 4 cm, ∠B = 90°), what is the value of sin(A)?',
    options: ['4/5', '3/5', '3/4', '4/3'],
    correctAnswer: '4/5',
    explanation: 'By Pythagoras theorem, hypotenuse AC = √(3² + 4²) = 5 cm. sin(A) = opposite / hypotenuse = BC / AC = 4/5.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-phys-10-msq-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Physics',
    chapter: 'Light – Reflection and Refraction',
    topic: 'Concave Mirror Properties',
    difficulty: 'medium',
    questionType: 'multiple_select',
    prompt: 'Select ALL correct statements about a concave mirror:',
    options: [
      'It is a converging mirror for parallel rays.',
      'It can form both real and virtual images depending on object position.',
      'It always forms a diminished virtual image.',
      'Its focal length is taken as negative in the New Cartesian Sign Convention.',
    ],
    correctAnswer: [
      'It is a converging mirror for parallel rays.',
      'It can form both real and virtual images depending on object position.',
      'Its focal length is taken as negative in the New Cartesian Sign Convention.',
    ],
    explanation: 'A concave mirror converges parallel rays, has a negative focal length by sign convention, and forms real images (beyond F) or magnified virtual images (between P and F).',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-phys-10-img-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Physics',
    chapter: 'Light – Reflection and Refraction',
    topic: 'Laws of Reflection',
    difficulty: 'easy',
    questionType: 'image_based',
    imageDiagramKey: 'ray_optics',
    imageCaption: 'Incident ray striking a plane mirror at 35° to the normal.',
    prompt: 'If the angle of incidence shown with the normal is 35°, what is the angle of reflection?',
    options: ['35°', '55°', '70°', '90°'],
    correctAnswer: '35°',
    explanation: 'By the Law of Reflection, the angle of incidence equals the angle of reflection (∠i = ∠r = 35°).',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-phys-11-ar-1',
    grade: 'Grade 11',
    board: 'CBSE',
    subject: 'Physics',
    chapter: 'Laws of Motion',
    topic: 'Newton’s First Law',
    difficulty: 'medium',
    questionType: 'assertion_reason',
    prompt: 'Assertion (A): Passengers fall forward when a moving bus stops suddenly.\nReason (R): The lower part of the body comes to rest with the bus while the upper part continues moving forward due to inertia of motion.',
    options: ASSERTION_REASON_OPTIONS,
    correctAnswer: ASSERTION_REASON_OPTIONS[0],
    explanation: 'Both A and R are true, and inertia of motion explains why the upper body keeps moving forward when the bus stops.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 11)',
    isPreviousYear: true,
    verificationStatus: 'verified',
  },
  {
    id: 'tq-chem-10-match-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Chemistry',
    chapter: 'Chemical Reactions and Equations',
    topic: 'Types of Chemical Reactions',
    difficulty: 'medium',
    questionType: 'match',
    prompt: 'Match each chemical reaction type with its defining characteristic:',
    matchPairs: [
      { left: 'Combination', right: 'Two or more reactants form one product' },
      { left: 'Decomposition', right: 'Single compound breaks into simpler substances' },
      { left: 'Displacement', right: 'More reactive element replaces a less reactive one' },
    ],
    correctAnswer: {
      Combination: 'Two or more reactants form one product',
      Decomposition: 'Single compound breaks into simpler substances',
      Displacement: 'More reactive element replaces a less reactive one',
    },
    explanation: 'Combination builds one product, decomposition splits one reactant, and displacement swaps elements by reactivity.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-chem-10-fib-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Chemistry',
    chapter: 'Acids, Bases and Salts',
    topic: 'pH Scale',
    difficulty: 'easy',
    questionType: 'fill_blank',
    prompt: 'The pH value of pure neutral water at 25°C is ______.',
    correctAnswer: '7',
    explanation: 'At 25°C, pure water has [H⁺] = 10⁻⁷ M, giving pH = -log10(10⁻⁷) = 7.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-bio-10-tf-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Biology',
    chapter: 'Life Processes',
    topic: 'Photosynthesis',
    difficulty: 'easy',
    questionType: 'true_false',
    prompt: 'True or False: During photosynthesis, oxygen gas is released as a by-product from the splitting of water molecules.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'Photolysis of water during the light-dependent reactions splits H₂O, releasing O₂ gas.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-bio-10-pas-1',
    grade: 'Grade 10',
    board: 'CBSE',
    subject: 'Biology',
    chapter: 'Life Processes',
    topic: 'Cellular Respiration',
    difficulty: 'hard',
    questionType: 'passage',
    passage:
      'In living cells, glucose (a 6-carbon molecule) is first broken down in the cytoplasm into pyruvate (a 3-carbon molecule) during glycolysis. In the presence of oxygen inside mitochondria, pyruvate is completely oxidized into carbon dioxide and water, releasing a large amount of ATP. During vigorous exercise in muscle cells when oxygen is scarce, pyruvate converts into lactic acid.',
    prompt: 'Based on the passage, where does the breakdown of glucose into pyruvate take place?',
    options: ['Mitochondria', 'Cytoplasm', 'Chloroplast', 'Nucleus'],
    correctAnswer: 'Cytoplasm',
    explanation: 'The passage explicitly states that glycolysis (glucose to pyruvate) occurs in the cytoplasm of the cell.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 10)',
    isPreviousYear: true,
    verificationStatus: 'verified',
  },
  {
    id: 'tq-bio-8-img-1',
    grade: 'Grade 8',
    board: 'CBSE',
    subject: 'Biology',
    chapter: 'Cell – Structure and Functions',
    topic: 'Plant Cell Organelles',
    difficulty: 'easy',
    questionType: 'image_based',
    imageDiagramKey: 'plant_cell',
    imageCaption: 'Simplified plant cell showing Cell Wall, Nucleus, Chloroplast, and Central Vacuole.',
    prompt: 'Which organelle highlighted in green performs photosynthesis in the plant cell diagram?',
    options: ['Chloroplast', 'Nucleus', 'Cell Wall', 'Vacuole'],
    correctAnswer: 'Chloroplast',
    explanation: 'Chloroplasts contain chlorophyll and carry out photosynthesis in plant cells.',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 8)',
    verificationStatus: 'verified',
  },
  {
    id: 'tq-cs-12-mcq-1',
    grade: 'Grade 12',
    board: 'CBSE',
    subject: 'Computer Science',
    chapter: 'Data Structures',
    topic: 'Stack Operations',
    difficulty: 'easy',
    questionType: 'mcq',
    prompt: 'Which principle governs the insertion and deletion of elements in a Stack data structure?',
    options: ['LIFO (Last In, First Out)', 'FIFO (First In, First Out)', 'Random Access', 'Priority Queueing'],
    correctAnswer: 'LIFO (Last In, First Out)',
    explanation: 'A stack pushes and pops from the same top end, following Last In, First Out (LIFO).',
    source: 'OBITO AI Verified Curriculum Bank (CBSE Grade 12)',
    isPreviousYear: true,
    verificationStatus: 'verified',
  },
];

export function validateQuestionBank(questions: TsukuyomiQuestion[]): {
  validQuestions: TsukuyomiQuestion[];
  duplicateIds: string[];
  invalidIds: string[];
} {
  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();
  const duplicateIds: string[] = [];
  const invalidIds: string[] = [];
  const validQuestions: TsukuyomiQuestion[] = [];

  for (const q of questions) {
    const normPrompt = q.prompt.trim().toLowerCase();
    if (seenIds.has(q.id) || seenPrompts.has(normPrompt)) {
      duplicateIds.push(q.id);
      continue;
    }
    const hasValidAnswer =
      q.correctAnswer !== undefined &&
      q.correctAnswer !== null &&
      (typeof q.correctAnswer === 'number' ||
        (typeof q.correctAnswer === 'string' && q.correctAnswer.trim().length > 0) ||
        (Array.isArray(q.correctAnswer) && q.correctAnswer.length > 0) ||
        (typeof q.correctAnswer === 'object' && Object.keys(q.correctAnswer).length > 0));

    if (!hasValidAnswer || !q.explanation.trim()) {
      invalidIds.push(q.id);
      continue;
    }

    seenIds.add(q.id);
    seenPrompts.add(normPrompt);
    validQuestions.push(q);
  }

  return { validQuestions, duplicateIds, invalidIds };
}
