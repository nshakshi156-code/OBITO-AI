export type ArcadeCategory =
  | 'Mathematics'
  | 'Science'
  | 'Memory & Logic'
  | 'Coding'
  | 'Robotics'
  | 'Language'
  | 'General Knowledge';

export type ArcadeEngineType = 'challenge' | 'memory_match' | 'sequence' | 'maze' | 'coding';
export type ArcadeDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ArcadeChallengeItem {
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  difficulty: ArcadeDifficulty;
}

export interface ArcadeGameDef {
  id: string;
  title: string;
  category: ArcadeCategory;
  engine: ArcadeEngineType;
  description: string;
  badgeReward: string;
  timeLimitSeconds: number;
  items?: ArcadeChallengeItem[];
}

export const ARCADE_CATEGORIES: ArcadeCategory[] = [
  'Mathematics',
  'Science',
  'Memory & Logic',
  'Coding',
  'Robotics',
  'Language',
  'General Knowledge',
];

export const ARCADE_GAMES: ArcadeGameDef[] = [
  // MATHEMATICS GAMES
  {
    id: 'number-ninja',
    title: 'Number Ninja',
    category: 'Mathematics',
    engine: 'challenge',
    description: 'Slice through prime numbers, divisibility, and number theory sprints.',
    badgeReward: 'Number Ninja',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'Which of the following is a prime number?', options: ['21', '29', '39', '49'], answer: '29', explanation: '29 has only two positive divisors: 1 and 29.', difficulty: 'beginner' },
      { prompt: 'What is the LCM of 12 and 18?', options: ['24', '36', '48', '72'], answer: '36', explanation: '36 is the smallest positive integer divisible by both 12 and 18.', difficulty: 'intermediate' },
      { prompt: 'What is the remainder when 2⁵ is divided by 7?', options: ['2', '4', '5', '6'], answer: '4', explanation: '2⁵ = 32 = 4 × 7 + 4, so remainder is 4.', difficulty: 'advanced' },
    ],
  },
  {
    id: 'equation-master',
    title: 'Equation Master',
    category: 'Mathematics',
    engine: 'challenge',
    description: 'Solve linear and quadratic equations under timed pressure.',
    badgeReward: 'Equation Tactician',
    timeLimitSeconds: 75,
    items: [
      { prompt: 'Solve for x: 3x + 7 = 22', options: ['3', '4', '5', '6'], answer: '5', explanation: '3x = 15 → x = 5.', difficulty: 'beginner' },
      { prompt: 'Find the positive root of x² - 9 = 0', options: ['2', '3', '4', '9'], answer: '3', explanation: 'x² = 9 → x = ±3, positive root is 3.', difficulty: 'intermediate' },
      { prompt: 'Sum of roots of 2x² - 10x + 8 = 0 is:', options: ['4', '5', '8', '10'], answer: '5', explanation: 'Sum of roots = -b/a = 10/2 = 5.', difficulty: 'advanced' },
    ],
  },
  {
    id: 'geometry-quest',
    title: 'Geometry Quest',
    category: 'Mathematics',
    engine: 'challenge',
    description: 'Conquer angles, triangles, and circle theorems.',
    badgeReward: 'Geometry Sage',
    timeLimitSeconds: 75,
    items: [
      { prompt: 'Sum of interior angles of a triangle is:', options: ['90°', '180°', '270°', '360°'], answer: '180°', explanation: 'Euclidean triangle interior angles always sum to 180°.', difficulty: 'beginner' },
      { prompt: 'Hypotenuse of a right triangle with legs 6 cm and 8 cm:', options: ['10 cm', '12 cm', '14 cm', '48 cm'], answer: '10 cm', explanation: '√(6² + 8²) = √100 = 10 cm.', difficulty: 'intermediate' },
      { prompt: 'Area of a circle with radius 7 cm (take π ≈ 22/7):', options: ['44 cm²', '154 cm²', '308 cm²', '49 cm²'], answer: '154 cm²', explanation: 'πr² = (22/7) × 7 × 7 = 154 cm².', difficulty: 'advanced' },
    ],
  },
  {
    id: 'fraction-battle',
    title: 'Fraction Battle',
    category: 'Mathematics',
    engine: 'challenge',
    description: 'Compare, add, and simplify fractions rapidly.',
    badgeReward: 'Fraction Striker',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'What is 1/2 + 1/4?', options: ['2/6', '3/4', '1/3', '2/4'], answer: '3/4', explanation: '1/2 = 2/4, so 2/4 + 1/4 = 3/4.', difficulty: 'beginner' },
      { prompt: 'Which fraction is largest?', options: ['2/3', '5/8', '7/12', '1/2'], answer: '2/3', explanation: '2/3 ≈ 0.667, which is larger than 5/8 = 0.625.', difficulty: 'intermediate' },
      { prompt: 'Simplify (3/5) ÷ (9/10):', options: ['2/3', '3/2', '27/50', '5/6'], answer: '2/3', explanation: '(3/5) × (10/9) = 30/45 = 2/3.', difficulty: 'advanced' },
    ],
  },
  {
    id: 'mental-math-arena',
    title: 'Mental Math Arena',
    category: 'Mathematics',
    engine: 'challenge',
    description: 'Rapid-fire arithmetic combos.',
    badgeReward: 'Lightning Calculator',
    timeLimitSeconds: 45,
    items: [
      { prompt: '17 × 4 = ?', options: ['58', '64', '68', '72'], answer: '68', explanation: '10×4 + 7×4 = 40 + 28 = 68.', difficulty: 'beginner' },
      { prompt: '15% of 200 = ?', options: ['25', '30', '35', '40'], answer: '30', explanation: '10% is 20, 5% is 10 → 30.', difficulty: 'intermediate' },
      { prompt: '25² - 15² = ?', options: ['300', '400', '450', '500'], answer: '400', explanation: '(25-15)(25+15) = 10 × 40 = 400.', difficulty: 'advanced' },
    ],
  },
  {
    id: 'pattern-hunter',
    title: 'Pattern Hunter',
    category: 'Mathematics',
    engine: 'challenge',
    description: 'Uncover arithmetic, geometric, and Fibonacci sequences.',
    badgeReward: 'Pattern Seeker',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'Next term: 2, 6, 10, 14, __', options: ['16', '18', '20', '22'], answer: '18', explanation: 'Common difference +4 → 14 + 4 = 18.', difficulty: 'beginner' },
      { prompt: 'Next term: 3, 6, 12, 24, __', options: ['36', '42', '48', '54'], answer: '48', explanation: 'Geometric ratio ×2 → 24 × 2 = 48.', difficulty: 'intermediate' },
      { prompt: 'Next term: 1, 1, 2, 3, 5, 8, __', options: ['11', '12', '13', '15'], answer: '13', explanation: 'Fibonacci: 5 + 8 = 13.', difficulty: 'advanced' },
    ],
  },

  // SCIENCE GAMES
  {
    id: 'element-explorer',
    title: 'Element Explorer',
    category: 'Science',
    engine: 'challenge',
    description: 'Identify chemical symbols, atomic numbers, and element families.',
    badgeReward: 'Elemental Alchemist',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'What is the chemical symbol for Sodium?', options: ['So', 'Na', 'S', 'Sd'], answer: 'Na', explanation: 'Sodium comes from Latin Natrium (Na), atomic number 11.', difficulty: 'beginner' },
      { prompt: 'Which gas is most abundant in Earth’s atmosphere?', options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'], answer: 'Nitrogen', explanation: 'Earth’s atmosphere is ~78% Nitrogen (N₂).', difficulty: 'intermediate' },
      { prompt: 'Which element has 6 valence electrons and atomic number 8?', options: ['Carbon', 'Oxygen', 'Sulfur', 'Neon'], answer: 'Oxygen', explanation: 'Oxygen (Z=8) has configuration [2, 6].', difficulty: 'advanced' },
    ],
  },
  {
    id: 'physics-puzzle-arena',
    title: 'Physics Puzzle Arena',
    category: 'Science',
    engine: 'challenge',
    description: 'Solve force, energy, and optics puzzles.',
    badgeReward: 'Force Master',
    timeLimitSeconds: 65,
    items: [
      { prompt: 'SI unit of electrical resistance is:', options: ['Volt', 'Ampere', 'Ohm', 'Watt'], answer: 'Ohm', explanation: 'Resistance R = V/I is measured in Ohms (Ω).', difficulty: 'beginner' },
      { prompt: 'A 4 kg object accelerates at 3 m/s². What is the net force?', options: ['7 N', '12 N', '1.33 N', '36 N'], answer: '12 N', explanation: 'F = m × a = 4 × 3 = 12 N.', difficulty: 'intermediate' },
      { prompt: 'Which lens always forms a virtual, erect, diminished image?', options: ['Convex lens', 'Concave lens', 'Plane glass', 'Prism'], answer: 'Concave lens', explanation: 'A diverging concave lens forms virtual, erect, diminished images for real objects.', difficulty: 'advanced' },
    ],
  },
  {
    id: 'anatomy-explorer',
    title: 'Anatomy Explorer',
    category: 'Science',
    engine: 'challenge',
    description: 'Identify biological organelles and human organ systems.',
    badgeReward: 'Bio Medic',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'Which organelle produces ATP via aerobic respiration?', options: ['Ribosome', 'Mitochondrion', 'Golgi body', 'Lysosome'], answer: 'Mitochondrion', explanation: 'Mitochondria generate cellular ATP.', difficulty: 'beginner' },
      { prompt: 'Where does gas exchange occur in human lungs?', options: ['Bronchi', 'Trachea', 'Alveoli', 'Diaphragm'], answer: 'Alveoli', explanation: 'Thin-walled alveoli allow O₂ and CO₂ diffusion.', difficulty: 'intermediate' },
    ],
  },
  {
    id: 'space-explorer',
    title: 'Space Explorer',
    category: 'Science',
    engine: 'challenge',
    description: 'Test astronomy, orbital physics, and solar system knowledge.',
    badgeReward: 'Astral Navigator',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'Which planet has the highest surface temperature due to runaway greenhouse effect?', options: ['Mercury', 'Venus', 'Mars', 'Jupiter'], answer: 'Venus', explanation: 'Venus has a dense CO₂ atmosphere trapping heat (~465°C).', difficulty: 'beginner' },
      { prompt: 'Approximately how long does sunlight take to reach Earth?', options: ['8 seconds', '8 minutes', '8 hours', '1 day'], answer: '8 minutes', explanation: '1 AU / c ≈ 499 seconds ≈ 8 minutes 20 seconds.', difficulty: 'intermediate' },
    ],
  },
  {
    id: 'science-detective',
    title: 'Science Detective',
    category: 'Science',
    engine: 'challenge',
    description: 'Investigate everyday scientific phenomena.',
    badgeReward: 'Science Sleuth',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'Why does a straw look bent in a glass of water?', options: ['Reflection', 'Refraction', 'Diffraction', 'Polarization'], answer: 'Refraction', explanation: 'Light bends when crossing from water to air due to refractive index change.', difficulty: 'beginner' },
      { prompt: 'Why does ice float on liquid water?', options: ['Ice is denser', 'Ice is less dense due to hydrogen-bond lattice', 'Surface tension only', 'Gravity is weaker'], answer: 'Ice is less dense due to hydrogen-bond lattice', explanation: 'Open hexagonal H-bonding makes solid ice less dense than water.', difficulty: 'intermediate' },
    ],
  },

  // MEMORY & LOGIC GAMES
  {
    id: 'memory-match',
    title: 'Memory Match',
    category: 'Memory & Logic',
    engine: 'memory_match',
    description: 'Flip cards and match scientific symbols & mathematical identities.',
    badgeReward: 'Memory Master',
    timeLimitSeconds: 90,
  },
  {
    id: 'sequence-master',
    title: 'Sequence Master',
    category: 'Memory & Logic',
    engine: 'sequence',
    description: 'Memorize the flashing Shinobi chakra sequence and repeat it accurately.',
    badgeReward: 'Sequence Master',
    timeLimitSeconds: 75,
  },
  {
    id: 'logic-grid',
    title: 'Logic Grid & Spatial Puzzles',
    category: 'Memory & Logic',
    engine: 'challenge',
    description: 'Deductive reasoning, spatial rotation, and word association.',
    badgeReward: 'Logic Tactician',
    timeLimitSeconds: 75,
    items: [
      { prompt: 'If all Shinobi train daily, and Akira is a Shinobi, which conclusion is valid?', options: ['Akira trains daily', 'Everyone is a Shinobi', 'Akira never rests'], answer: 'Akira trains daily', explanation: 'Valid modus ponens deduction.', difficulty: 'beginner' },
      { prompt: 'A cube has 6 faces. If painted red and cut into 27 small cubes, how many have 0 painted faces?', options: ['0', '1', '6', '8'], answer: '1', explanation: 'Only the center 1×1×1 core cube has no exposed painted face.', difficulty: 'advanced' },
    ],
  },

  // CODING GAMES
  {
    id: 'code-ninja',
    title: 'Code Ninja & Debugging',
    category: 'Coding',
    engine: 'coding',
    description: 'Arrange code blocks, debug errors, and run real Python/JS/HTML in sandbox.',
    badgeReward: 'Code Breaker',
    timeLimitSeconds: 120,
  },
  {
    id: 'algorithm-maze',
    title: 'Algorithm Maze',
    category: 'Coding',
    engine: 'maze',
    description: 'Program directional instructions to guide the Shinobi through obstacles.',
    badgeReward: 'Algorithm Pathfinder',
    timeLimitSeconds: 90,
  },

  // ROBOTICS CHALLENGES
  {
    id: 'robot-navigation-maze',
    title: 'Robot Navigation & Sensor Maze',
    category: 'Robotics',
    engine: 'maze',
    description: 'Program movement & sensor-avoidance sequences for the Training Ground robot.',
    badgeReward: 'Mecha Pilot',
    timeLimitSeconds: 90,
  },

  // LANGUAGE GAMES
  {
    id: 'language-arena',
    title: 'Vocabulary, Grammar & Spelling Arena',
    category: 'Language',
    engine: 'challenge',
    description: 'Master vocabulary, spelling, grammar, sentence craft, and comprehension.',
    badgeReward: 'Wordsmith',
    timeLimitSeconds: 70,
    items: [
      { prompt: 'Choose the correctly spelled word:', options: ['Accomodate', 'Accommodate', 'Acommodate', 'Accommadate'], answer: 'Accommodate', explanation: 'Accommodate has double c and double m.', difficulty: 'beginner' },
      { prompt: 'Identify the grammatical error: "Neither the teacher nor the students was late."', options: ['was → were', 'nor → or', 'teacher → teachers', 'No error'], answer: 'was → were', explanation: 'With neither/nor, the verb agrees with the nearer plural subject ("students were").', difficulty: 'intermediate' },
      { prompt: 'Synonym of "ephemeral":', options: ['Permanent', 'Short-lived', 'Ancient', 'Heavy'], answer: 'Short-lived', explanation: 'Ephemeral means lasting for a very short time.', difficulty: 'advanced' },
    ],
  },

  // GENERAL KNOWLEDGE
  {
    id: 'gk-shinobi-trivia',
    title: 'Academy General Knowledge',
    category: 'General Knowledge',
    engine: 'challenge',
    description: 'World geography, inventions, computing history, and civic awareness.',
    badgeReward: 'Grand Scholar',
    timeLimitSeconds: 60,
    items: [
      { prompt: 'Who is widely credited with designing the Analytical Engine?', options: ['Alan Turing', 'Charles Babbage', 'Ada Lovelace', 'Grace Hopper'], answer: 'Charles Babbage', explanation: 'Charles Babbage designed the mechanical Analytical Engine in the 1830s.', difficulty: 'beginner' },
      { prompt: 'Which ocean is the deepest on Earth?', options: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], answer: 'Pacific', explanation: 'The Pacific Ocean contains the Mariana Trench.', difficulty: 'beginner' },
    ],
  },
];
