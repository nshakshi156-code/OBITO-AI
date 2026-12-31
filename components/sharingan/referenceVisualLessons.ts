export type ReferenceSubject =
  | 'Mathematics'
  | 'Physics'
  | 'Chemistry'
  | 'Biology'
  | 'Computer Science';

export interface ReferenceLessonStep {
  title: string;
  narration: string;
  equation?: string;
  highlightNote: string;
}

export interface ReferenceVisualLesson {
  id: string;
  number: number;
  title: string;
  subject: ReferenceSubject;
  difficulty: 'Beginner' | 'Intermediate';
  hasInteractiveControls?: boolean;
  steps: ReferenceLessonStep[];
  checkpointQuestion: string;
  checkpointAnswer: string;
}

export const REFERENCE_VISUAL_LESSONS: ReferenceVisualLesson[] = [
  {
    id: 'pythagorean-theorem',
    number: 1,
    title: 'Pythagorean Theorem',
    subject: 'Mathematics',
    difficulty: 'Beginner',
    steps: [
      {
        title: 'Draw Right-Angled Triangle',
        narration: 'Start with a right-angled triangle where the angle between sides a and b is exactly 90 degrees.',
        highlightNote: 'Right angle = 90° between legs a and b',
      },
      {
        title: 'Label Sides a, b, and Hypotenuse c',
        narration: 'The longest side opposite the right angle is the hypotenuse c. The two perpendicular sides are a and b.',
        equation: 'a = 3,  b = 4,  c = ?',
        highlightNote: 'Hypotenuse c is always opposite 90°',
      },
      {
        title: 'Construct Area Squares',
        narration: 'Build a square on each side: areas are a² = 9, b² = 16, and c² = 25 square units.',
        equation: 'a² + b² = c²',
        highlightNote: '9 + 16 = 25 square units',
      },
      {
        title: 'Solve for Hypotenuse c',
        narration: 'Take the square root of both sides: c = √(9 + 16) = √25 = 5 units.',
        equation: 'c = √(3² + 4²) = √25 = 5',
        highlightNote: 'Classic (3, 4, 5) Pythagorean triple',
      },
    ],
    checkpointQuestion: 'If a = 6 and b = 8, what is hypotenuse c?',
    checkpointAnswer: 'c = √(6² + 8²) = √(36 + 64) = √100 = 10',
  },
  {
    id: 'linear-equation',
    number: 2,
    title: 'Linear Equation (y = mx + c)',
    subject: 'Mathematics',
    difficulty: 'Beginner',
    hasInteractiveControls: true,
    steps: [
      {
        title: 'Draw Cartesian Axes',
        narration: 'Begin with horizontal x-axis and vertical y-axis intersecting at the origin (0, 0).',
        equation: 'y = mx + c',
        highlightNote: 'Origin is at (0, 0)',
      },
      {
        title: 'Understand Slope (m)',
        narration: 'Slope m controls steepness. Positive m rises from left to right; negative m falls.',
        equation: 'm = (y₂ - y₁) / (x₂ - x₁)',
        highlightNote: 'Adjust the m slider below to tilt the line',
      },
      {
        title: 'Understand y-Intercept (c)',
        narration: 'The constant c shifts the entire line up or down along the vertical y-axis.',
        equation: 'At x = 0,  y = c',
        highlightNote: 'Adjust the c slider below to shift vertically',
      },
    ],
    checkpointQuestion: 'Where does y = 2x + 3 cross the y-axis?',
    checkpointAnswer: 'At (0, 3), because c = 3.',
  },
  {
    id: 'quadratic-graph',
    number: 3,
    title: 'Quadratic Graph (y = ax² + bx + c)',
    subject: 'Mathematics',
    difficulty: 'Intermediate',
    hasInteractiveControls: true,
    steps: [
      {
        title: 'Identify the Parabola',
        narration: 'A quadratic equation always forms a smooth U-shaped curve called a parabola.',
        equation: 'y = ax² + bx + c',
        highlightNote: 'a > 0 opens upward; a < 0 opens downward',
      },
      {
        title: 'Locate the Vertex',
        narration: 'The turning point (vertex) sits on the axis of symmetry x = -b / (2a).',
        equation: 'x_vertex = -b / (2a)',
        highlightNote: 'Try flipping coefficient a below',
      },
      {
        title: 'Find the Roots (x-intercepts)',
        narration: 'Roots are points where the curve crosses the x-axis (y = 0).',
        equation: 'x = (-b ± √(b² - 4ac)) / (2a)',
        highlightNote: 'Discriminant Δ = b² - 4ac determines root count',
      },
    ],
    checkpointQuestion: 'Which way does y = -x² + 4 open?',
    checkpointAnswer: 'Downward, because a = -1 < 0.',
  },
  {
    id: 'simple-pendulum',
    number: 4,
    title: 'Simple Pendulum',
    subject: 'Physics',
    difficulty: 'Beginner',
    hasInteractiveControls: true,
    steps: [
      {
        title: 'Set Pivot, String Length L, and Bob',
        narration: 'A simple pendulum consists of a small heavy bob suspended by a light inextensible string of length L.',
        equation: 'T = 2π √(L / g)',
        highlightNote: 'g = 9.8 m/s² on Earth',
      },
      {
        title: 'Effect of String Length',
        narration: 'Increasing length L makes the pendulum swing slower, increasing time period T.',
        equation: 'T ∝ √L',
        highlightNote: 'Adjust string length L below to see exact T',
      },
      {
        title: 'Independence of Mass',
        narration: 'For small angles, the period T does not depend on the mass of the bob.',
        highlightNote: 'Only length L and gravity g determine period T',
      },
    ],
    checkpointQuestion: 'If length L becomes 4 times longer, how does T change?',
    checkpointAnswer: 'T doubles, because √4 = 2.',
  },
  {
    id: 'newtons-second-law',
    number: 5,
    title: "Newton's Second Law (F = ma)",
    subject: 'Physics',
    difficulty: 'Beginner',
    hasInteractiveControls: true,
    steps: [
      {
        title: 'Apply Net Force F to Mass m',
        narration: 'When an unbalanced force F acts on an object of mass m, it accelerates in the direction of the force.',
        equation: 'F = m · a',
        highlightNote: 'Units: N = kg · m/s²',
      },
      {
        title: 'Calculate Acceleration',
        narration: 'Acceleration increases when force increases, and decreases when mass increases.',
        equation: 'a = F / m',
        highlightNote: 'Adjust Force (N) and Mass (kg) below',
      },
      {
        title: 'Zero Net Force Case',
        narration: 'If F = 0, acceleration is 0 — the object stays at rest or moves at constant velocity.',
        highlightNote: 'Consistent with Newton’s First Law',
      },
    ],
    checkpointQuestion: 'A 20 N force pushes a 5 kg box. What is acceleration a?',
    checkpointAnswer: 'a = 20 / 5 = 4 m/s².',
  },
  {
    id: 'convex-lens-ray',
    number: 6,
    title: 'Convex Lens Ray Diagram',
    subject: 'Physics',
    difficulty: 'Intermediate',
    steps: [
      {
        title: 'Draw Principal Axis and Focal Points',
        narration: 'Mark the optical centre O and focal points F on both sides of the convex lens.',
        equation: '1/f = 1/v - 1/u',
        highlightNote: 'Parallel rays converge at focus F',
      },
      {
        title: 'Trace Two Principal Rays',
        narration: 'Ray 1 enters parallel and bends through F. Ray 2 passes straight through optical centre O.',
        highlightNote: 'Intersection marks the real image tip',
      },
      {
        title: 'Identify Image Nature',
        narration: 'When object is beyond 2F, the image is real, inverted, and diminished between F and 2F.',
        highlightNote: 'Used in cameras and human eye lenses',
      },
    ],
    checkpointQuestion: 'Where do rays parallel to the principal axis converge?',
    checkpointAnswer: 'At the principal focus (F).',
  },
  {
    id: 'atomic-structure',
    number: 7,
    title: 'Atomic Structure (Bohr Shells)',
    subject: 'Chemistry',
    difficulty: 'Beginner',
    steps: [
      {
        title: 'Nucleus at the Centre',
        narration: 'The dense nucleus holds positively charged protons and neutral neutrons.',
        highlightNote: 'Atomic number Z = number of protons',
      },
      {
        title: 'Energy Shells (K, L, M)',
        narration: 'Electrons occupy quantised shells around the nucleus with max capacity 2n².',
        equation: 'K: 2,  L: 8,  M: 18 (2n²)',
        highlightNote: 'Carbon (Z=6) arrangement: 2, 4',
      },
      {
        title: 'Valence Electrons',
        narration: 'Electrons in the outermost shell govern chemical bonding and reactivity.',
        highlightNote: 'Carbon has 4 valence electrons',
      },
    ],
    checkpointQuestion: 'Maximum electrons allowed in shell L (n = 2)?',
    checkpointAnswer: '2 × (2²) = 8 electrons.',
  },
  {
    id: 'water-molecule',
    number: 8,
    title: 'Water Molecule (H₂O Geometry)',
    subject: 'Chemistry',
    difficulty: 'Beginner',
    steps: [
      {
        title: 'Oxygen Central Atom',
        narration: 'Oxygen forms two single covalent bonds with two hydrogen atoms.',
        equation: 'H — O — H  (2 bond pairs, 2 lone pairs)',
        highlightNote: 'Electronegativity makes water polar',
      },
      {
        title: 'Bent Molecular Shape',
        narration: 'Lone pairs repel the bonding pairs, bending the H–O–H bond angle to 104.5°.',
        equation: '∠ H–O–H ≈ 104.5°',
        highlightNote: 'Bent shape enables hydrogen bonding',
      },
    ],
    checkpointQuestion: 'Why is H₂O bent instead of straight (180°)?',
    checkpointAnswer: 'Two lone pairs on oxygen repel the bonding pairs.',
  },
  {
    id: 'plant-cell',
    number: 9,
    title: 'Plant Cell Organelles',
    subject: 'Biology',
    difficulty: 'Beginner',
    steps: [
      {
        title: 'Cell Wall & Membrane',
        narration: 'The rigid cellulose cell wall protects the cell and maintains its rectangular shape.',
        highlightNote: 'Outer protective boundary (unique to plants)',
      },
      {
        title: 'Nucleus & Vacuole',
        narration: 'The large central vacuole stores water and maintains turgor pressure. The nucleus stores DNA.',
        highlightNote: 'Central vacuole occupies most volume',
      },
      {
        title: 'Chloroplasts & Mitochondria',
        narration: 'Chloroplasts perform photosynthesis; mitochondria release cellular energy (ATP).',
        highlightNote: 'Chloroplasts contain green chlorophyll',
      },
    ],
    checkpointQuestion: 'Which organelle makes food via photosynthesis?',
    checkpointAnswer: 'Chloroplast.',
  },
  {
    id: 'human-heart',
    number: 10,
    title: 'Human Heart Blood Flow',
    subject: 'Biology',
    difficulty: 'Intermediate',
    steps: [
      {
        title: 'Four Chambers of the Heart',
        narration: 'Right Atrium & Ventricle pump deoxygenated blood to the lungs. Left Atrium & Ventricle pump oxygenated blood to the body.',
        highlightNote: 'Double circulation keeps blood separated',
      },
      {
        title: 'Right Side → Lungs',
        narration: 'Blood arrives via vena cava into Right Atrium, drops to Right Ventricle, and exits through pulmonary artery.',
        highlightNote: 'Blue pathway = deoxygenated blood',
      },
      {
        title: 'Left Side → Body',
        narration: 'Oxygen-rich blood returns via pulmonary vein to Left Atrium, enters Left Ventricle, and exits via aorta.',
        highlightNote: 'Red pathway = oxygenated blood',
      },
    ],
    checkpointQuestion: 'Which chamber pumps oxygenated blood to the entire body?',
    checkpointAnswer: 'Left Ventricle (via the aorta).',
  },
  {
    id: 'bubble-sort',
    number: 11,
    title: 'Bubble Sort Algorithm',
    subject: 'Computer Science',
    difficulty: 'Beginner',
    steps: [
      {
        title: 'Initial Unsorted Array',
        narration: 'Start with [5, 2, 8, 1]. Compare adjacent pairs from left to right.',
        equation: '[5, 2, 8, 1]  →  compare (5, 2)',
        highlightNote: '5 > 2, so swap them!',
      },
      {
        title: 'After Pass 1',
        narration: 'The largest value (8) bubbles to the rightmost position after Pass 1.',
        equation: 'Pass 1 result:  [2, 5, 1, 8]',
        highlightNote: '8 is now locked in its final sorted slot',
      },
      {
        title: 'Sorted Result & Complexity',
        narration: 'Repeat passes until no swaps remain: [1, 2, 5, 8].',
        equation: 'Time: O(n²)  |  Space: O(1)',
        highlightNote: 'Final sorted array: [1, 2, 5, 8]',
      },
    ],
    checkpointQuestion: 'What is the worst-case time complexity of Bubble Sort?',
    checkpointAnswer: 'O(n²).',
  },
  {
    id: 'photosynthesis',
    number: 12,
    title: 'Photosynthesis Process',
    subject: 'Biology',
    difficulty: 'Beginner',
    steps: [
      {
        title: 'Raw Materials Enter Leaf',
        narration: 'Roots absorb water (H₂O), stomata take in carbon dioxide (CO₂), and chlorophyll captures sunlight.',
        equation: '6CO₂ + 6H₂O + Light',
        highlightNote: 'Occurs inside chloroplasts',
      },
      {
        title: 'Light & Dark Reactions',
        narration: 'Light energy converts inputs into chemical energy, synthesising glucose and releasing oxygen.',
        equation: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂',
        highlightNote: 'Oxygen exits through stomata',
      },
    ],
    checkpointQuestion: 'Which gas is released as a byproduct of photosynthesis?',
    checkpointAnswer: 'Oxygen (O₂).',
  },
];
