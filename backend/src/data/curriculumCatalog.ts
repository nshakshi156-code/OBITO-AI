export type VerificationStatus = 'verified' | 'pending_verification';

export interface PracticeQuestion {
  question: string;
  answer: string;
}

export interface CurriculumTopicEntry {
  id: string;
  grade: string;
  board: string;
  academicYear: string;
  subject: string;
  chapter: string;
  topic: string;
  subtopics: string[];
  learningObjectives: string[];
  importantConcepts: string[];
  keyDefinitions: string[];
  formulas: string[];
  simpleExplanation: string;
  detailedExplanation: string;
  examples: string[];
  visualSummary: string;
  practiceQuestions: PracticeQuestion[];
  revisionSummary: string;
  source: string;
  verificationStatus: VerificationStatus;
}

export const ALL_GRADES = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

export const GRADE_DESCRIPTIONS: Record<string, string> = {
  'Grade 1': 'Foundational numeracy, phonics, and observation skills.',
  'Grade 2': 'Early arithmetic, reading comprehension, and nature basics.',
  'Grade 3': 'Multiplication, sentence craft, and introductory science.',
  'Grade 4': 'Fractions, ecosystems, and structured problem solving.',
  'Grade 5': 'Decimals, matter & energy, and civic foundations.',
  'Grade 6': 'Ratios, introductory algebra, and middle-school sciences.',
  'Grade 7': 'Integers, geometry, heat, and world history.',
  'Grade 8': 'Linear equations, force & pressure, and cell biology.',
  'Grade 9': 'Coordinate geometry, laws of motion, and atomic structure.',
  'Grade 10': 'Quadratics, trigonometry, optics, and board exam foundations.',
  'Grade 11': 'Calculus prep, mechanics, thermodynamics, and organic basics.',
  'Grade 12': 'Calculus, electromagnetism, genetics, and competitive mastery.',
};

export const ALL_BOARDS = [
  'CBSE',
  'ICSE',
  'Tamil Nadu State Board',
  'Other Indian State Boards',
  'International',
] as const;

export function getSubjectsForGradeAndBoard(grade: string, board: string): string[] {
  const num = Number(grade.replace('Grade ', '')) || 10;

  if (num <= 5) {
    const base = ['Mathematics', 'English', 'Environmental Science'];
    if (board === 'Tamil Nadu State Board') return [...base, 'Tamil'];
    if (board === 'International') return [...base, 'Computing'];
    return [...base, 'Hindi', 'Computer Science'];
  }

  if (num <= 10) {
    const middle = ['Mathematics', 'Science', 'English', 'Social Science', 'Computer Science'];
    if (board === 'ICSE') {
      return ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'History', 'Geography', 'Computer Science'];
    }
    if (board === 'Tamil Nadu State Board') {
      return [...middle, 'Tamil'];
    }
    return middle;
  }

  // Grades 11-12
  return [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'Computer Science',
    'English',
    'Economics',
    'History',
    'Geography',
  ];
}

export const VERIFIED_CURRICULUM_ENTRIES: CurriculumTopicEntry[] = [
  {
    id: 'cbse-g10-math-quadratics',
    grade: 'Grade 10',
    board: 'CBSE',
    academicYear: '2025-2026',
    subject: 'Mathematics',
    chapter: 'Quadratic Equations',
    topic: 'Nature of Roots & Quadratic Formula',
    subtopics: ['Standard Form ax² + bx + c = 0', 'Discriminant D = b² - 4ac', 'Quadratic Formula'],
    learningObjectives: [
      'Identify coefficients a, b, c in a quadratic equation.',
      'Compute the discriminant to classify root types.',
      'Solve quadratic equations using the quadratic formula.',
    ],
    importantConcepts: [
      'A quadratic equation has degree 2 and at most two real roots.',
      'D = b² - 4ac determines whether roots are distinct real, equal real, or non-real.',
    ],
    keyDefinitions: [
      'Discriminant: The expression b² - 4ac under the square root in the quadratic formula.',
    ],
    formulas: [
      'Standard Form: ax² + bx + c = 0 (a ≠ 0)',
      'Quadratic Formula: x = (-b ± √(b² - 4ac)) / (2a)',
      'Discriminant: D = b² - 4ac',
    ],
    simpleExplanation:
      'A quadratic equation is an equation where the highest power of x is x². Think of the discriminant (b² - 4ac) as a quick test that tells you whether the equation has 2 real answers, 1 repeated answer, or no real answers.',
    detailedExplanation:
      'Any equation reducible to ax² + bx + c = 0 with a ≠ 0 is a quadratic equation. Completing the square yields x = (-b ± √(b² - 4ac)) / (2a). When D > 0, the parabola crosses the x-axis twice; when D = 0, it touches the x-axis at its vertex; when D < 0, it has no real x-intercepts.',
    examples: [
      'Solve x² - 5x + 6 = 0 → D = (-5)² - 4(1)(6) = 1 > 0 → x = (5 ± 1)/2 → x = 3 or x = 2.',
    ],
    visualSummary:
      'D > 0  ──► 2 Distinct Real Roots\nD = 0  ──► 2 Equal Real Roots\nD < 0  ──► No Real Roots (Complex)',
    practiceQuestions: [
      {
        question: 'Find the discriminant of 2x² - 4x + 3 = 0 and state the nature of its roots.',
        answer: 'D = (-4)² - 4(2)(3) = 16 - 24 = -8 < 0, so the equation has no real roots.',
      },
      {
        question: 'Solve x² - 7x + 12 = 0 using the quadratic formula.',
        answer: 'x = (7 ± √(49 - 48)) / 2 = (7 ± 1) / 2 → x = 4 or x = 3.',
      },
    ],
    revisionSummary:
      'Always rewrite in standard form ax² + bx + c = 0 first, check D = b² - 4ac, and apply (-b ± √D)/(2a).',
    source: 'CBSE Class 10 Mathematics Syllabus & OpenStax Algebra (CC BY 4.0)',
    verificationStatus: 'verified',
  },
  {
    id: 'cbse-g11-phys-newton',
    grade: 'Grade 11',
    board: 'CBSE',
    academicYear: '2025-2026',
    subject: 'Physics',
    chapter: 'Laws of Motion',
    topic: 'Newton’s Second Law & Momentum',
    subtopics: ['Linear Momentum p = mv', 'F_net = ma', 'Impulse-Momentum Theorem'],
    learningObjectives: [
      'Define linear momentum with SI units (kg·m/s).',
      'Apply F_net = dp/dt = ma to single and multi-force systems.',
    ],
    importantConcepts: [
      'Force is a vector quantity; net force equals the vector sum of all external forces.',
      'Impulse J = F_avg · Δt equals change in momentum Δp.',
    ],
    keyDefinitions: [
      'Linear Momentum: Product of mass and velocity (p = m·v).',
      'Newton (N): Force required to accelerate 1 kg at 1 m/s².',
    ],
    formulas: ['p = m·v', 'F_net = m·a', 'J = Δp = F_avg · Δt'],
    simpleExplanation:
      'Pushing a heavier object requires more force to speed it up at the same rate. Newton’s Second Law captures this simply: Net Force = Mass × Acceleration.',
    detailedExplanation:
      'Newton’s Second Law states that the rate of change of linear momentum of a body is directly proportional to the applied net external force and occurs in the direction of that force: F_net = dp/dt. For constant mass m, this simplifies to F_net = m·a.',
    examples: [
      'A 4 kg block accelerates at 3 m/s² → F_net = 4 kg × 3 m/s² = 12 N.',
    ],
    visualSummary:
      'Net Force (N) = Mass (kg) × Acceleration (m/s²)\nDouble Force ──► Double Acceleration\nDouble Mass  ──► Half Acceleration',
    practiceQuestions: [
      {
        question: 'What net force is needed to accelerate a 10 kg cart at 2.5 m/s²?',
        answer: 'F = m·a = 10 × 2.5 = 25 N.',
      },
    ],
    revisionSummary:
      'Draw a free-body diagram first, resolve components, and apply ΣF = m·a along each axis.',
    source: 'CBSE Class 11 Physics Curriculum & OpenStax University Physics Vol. 1 (CC BY 4.0)',
    verificationStatus: 'verified',
  },
  {
    id: 'icse-g10-bio-photosynthesis',
    grade: 'Grade 10',
    board: 'ICSE',
    academicYear: '2025-2026',
    subject: 'Biology',
    chapter: 'Photosynthesis',
    topic: 'Light & Dark Reactions in Chloroplasts',
    subtopics: ['Chloroplast Structure', 'Light-Dependent Phase', 'Calvin Cycle'],
    learningObjectives: [
      'Write the balanced chemical equation of photosynthesis.',
      'Distinguish light-dependent reactions in thylakoids from the Calvin cycle in stroma.',
    ],
    importantConcepts: [
      'Chlorophyll absorbs red and blue wavelengths most strongly.',
      'Oxygen released comes from photolysis of water, not CO₂.',
    ],
    keyDefinitions: [
      'Photolysis: Splitting of water molecules using light energy inside thylakoids.',
    ],
    formulas: ['6 CO₂ + 6 H₂O + light → C₆H₁₂O₆ + 6 O₂'],
    simpleExplanation:
      'Plants use sunlight as power to turn water and carbon dioxide into sugar (food) and release oxygen.',
    detailedExplanation:
      'In the light-dependent stage (thylakoid membranes), chlorophyll captures photons to split water (releasing O₂) and produce ATP and NADPH. In the light-independent stage (stroma / Calvin cycle), ATP and NADPH reduce CO₂ into glucose.',
    examples: [
      'Destarching a potted plant in darkness for 48 hours before testing a leaf with iodine confirms starch forms only with light.',
    ],
    visualSummary:
      'Light + H₂O ──► [Thylakoid] ──► O₂ + ATP + NADPH\nCO₂ + ATP + NADPH ──► [Stroma] ──► Glucose',
    practiceQuestions: [
      {
        question: 'Where in the chloroplast does the Calvin cycle occur?',
        answer: 'In the stroma of the chloroplast.',
      },
    ],
    revisionSummary:
      'Thylakoid = light reaction + O₂ release; Stroma = Calvin cycle + glucose synthesis.',
    source: 'ICSE Class 10 Biology Syllabus & OpenStax Concepts of Biology (CC BY 4.0)',
    verificationStatus: 'verified',
  },
  {
    id: 'cbse-g12-cs-recursion',
    grade: 'Grade 12',
    board: 'CBSE',
    academicYear: '2025-2026',
    subject: 'Computer Science',
    chapter: 'Functions & Recursion',
    topic: 'Base Case, Recursive Step & Call Stack',
    subtopics: ['Base Condition', 'Stack Frames', 'Factorial & Fibonacci'],
    learningObjectives: [
      'Identify the base case and recursive case in a recursive function.',
      'Trace call-stack execution for small inputs.',
    ],
    importantConcepts: [
      'Every recursive function must progress toward a base case to avoid RecursionError.',
    ],
    keyDefinitions: [
      'Base Case: The terminating condition where the function returns directly without another recursive call.',
    ],
    formulas: ['fact(n) = n × fact(n - 1), fact(0) = 1'],
    simpleExplanation:
      'Recursion is when a function solves a big problem by calling itself on a slightly smaller version of the same problem until it hits a simple stopping rule.',
    detailedExplanation:
      'Each recursive call pushes a new activation frame onto the call stack with its own local parameters. Once the base case returns, frames unwind in LIFO order.',
    examples: ['fact(3) → 3 × fact(2) → 3 × 2 × fact(1) → 3 × 2 × 1 = 6'],
    visualSummary: 'Call: f(3) → f(2) → f(1) [Base Case]\nReturn: 6 ← 2 ← 1',
    practiceQuestions: [
      {
        question: 'What happens if a recursive function has no base case?',
        answer: 'It recurses indefinitely until the call stack overflows (RecursionError).',
      },
    ],
    revisionSummary: 'Always verify two parts: (1) Base Case, (2) Recursive Step moving toward the base case.',
    source: 'CBSE Class 12 CS Syllabus & Think Python (CC BY-NC 3.0)',
    verificationStatus: 'verified',
  },
  {
    id: 'tn-g10-science-optics',
    grade: 'Grade 10',
    board: 'Tamil Nadu State Board',
    academicYear: '2025-2026',
    subject: 'Science',
    chapter: 'Optics',
    topic: 'Refraction & Snell’s Law',
    subtopics: ['Refractive Index', 'Snell’s Law', 'Lens Formula'],
    learningObjectives: [
      'State Snell’s law of refraction.',
      'Calculate refractive index using n = c / v.',
    ],
    importantConcepts: [
      'Light bends toward the normal when entering an optically denser medium.',
    ],
    keyDefinitions: [
      'Refractive Index (n): Ratio of speed of light in vacuum (c) to speed in the medium (v).',
    ],
    formulas: ['n = c / v', 'n₁ sin(i) = n₂ sin(r)', '1/f = 1/v - 1/u'],
    simpleExplanation:
      'When light moves from air into glass or water, it slows down and bends—this bending is called refraction.',
    detailedExplanation:
      'Snell’s Law states that the ratio of the sine of the angle of incidence to the sine of the angle of refraction is constant for a given pair of media: sin(i)/sin(r) = n₂/n₁.',
    examples: ['If light travels at 2 × 10⁸ m/s in glass and c = 3 × 10⁸ m/s, then n = 3/2 = 1.5.'],
    visualSummary: 'Air (faster, n₁) ──► Glass (slower, n₂) ──► Bends toward normal',
    practiceQuestions: [
      {
        question: 'Calculate the refractive index of a medium where light travels at 1.5 × 10⁸ m/s.',
        answer: 'n = c / v = (3 × 10⁸) / (1.5 × 10⁸) = 2.0.',
      },
    ],
    revisionSummary: 'Remember n = c/v (always ≥ 1) and the thin lens sign convention.',
    source: 'Tamil Nadu State Board Class 10 Science Syllabus (Verified Summary)',
    verificationStatus: 'verified',
  },
];
