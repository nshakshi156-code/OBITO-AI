export type QuestNodeType = 'lesson' | 'checkpoint' | 'revision_gate' | 'boss';

export type QuestCategory =
  | 'Daily Quest'
  | 'Weekly Quest'
  | 'Subject Quest'
  | 'Chapter Quest'
  | 'Revision Quest'
  | 'Coding Quest'
  | 'Robotics Quest'
  | 'Science Quest';

export interface QuestNode {
  id: string;
  worldId: string;
  order: number;
  type: QuestNodeType;
  title: string;
  subject: string;
  chapter: string;
  conceptExplanation: string;
  interactiveExample: string;
  quizQuestion: string;
  quizOptions: string[];
  quizAnswer: string;
  xpReward: number;
  coinReward: number;
  linkedModule: 'curriculum' | 'scrolls' | 'training-ground' | 'tsukuyomi' | 'shinobi-missions';
}

export interface QuestWorld {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  accentColor: string;
  learningObjective: string;
  badgeReward: string;
  collectibleReward: string;
  nodes: QuestNode[];
}

export interface QuestMissionDef {
  id: string;
  category: QuestCategory;
  title: string;
  objective: string;
  targetCount: number;
  xpReward: number;
  coinReward: number;
}

export interface GearItem {
  id: string;
  name: string;
  description: string;
  unlockWorldId: string;
}

export const GEAR_CATALOG: GearItem[] = [
  {
    id: 'academy-headband',
    name: 'Academy Initiate Band',
    description: 'Standard Shinobi Academy emblem.',
    unlockWorldId: 'academy-entrance',
  },
  {
    id: 'kamui-cloak',
    name: 'Dimensional Cloak',
    description: 'Unlocked by mastering Knowledge Forest.',
    unlockWorldId: 'knowledge-forest',
  },
  {
    id: 'sharingan-visor',
    name: 'Crimson Analyst Visor',
    description: 'Unlocked by conquering Mathematics Mountain.',
    unlockWorldId: 'mathematics-mountain',
  },
  {
    id: 'sage-scroll',
    name: 'Sage Lab Scroll',
    description: 'Unlocked by clearing Science Laboratory Zone.',
    unlockWorldId: 'science-lab-zone',
  },
  {
    id: 'cyber-kunai',
    name: 'Cybernetic Kunai',
    description: 'Unlocked by mastering Coding Dimension.',
    unlockWorldId: 'coding-dimension',
  },
  {
    id: 'hokage-mantle',
    name: 'Hokage Mastery Mantle',
    description: 'Awarded for conquering the Final Mastery Temple.',
    unlockWorldId: 'final-mastery-temple',
  },
];

function buildWorldNodes(
  worldId: string,
  subject: string,
  chapter: string,
  lessonTitle: string,
  explanation: string,
  example: string,
  quizQ: string,
  quizOpts: string[],
  quizAns: string,
  linkedModule: QuestNode['linkedModule']
): QuestNode[] {
  return [
    {
      id: `${worldId}-n1`,
      worldId,
      order: 1,
      type: 'lesson',
      title: lessonTitle,
      subject,
      chapter,
      conceptExplanation: explanation,
      interactiveExample: example,
      quizQuestion: quizQ,
      quizOptions: quizOpts,
      quizAnswer: quizAns,
      xpReward: 60,
      coinReward: 25,
      linkedModule,
    },
    {
      id: `${worldId}-n2`,
      worldId,
      order: 2,
      type: 'checkpoint',
      title: `${chapter} Checkpoint`,
      subject,
      chapter,
      conceptExplanation: `Apply ${chapter} concepts in a structured checkpoint drill before advancing.`,
      interactiveExample: `Step-by-step practice: Verify core definitions and formulas in ${chapter}.`,
      quizQuestion: `Checkpoint: Which subject area does "${chapter}" belong to?`,
      quizOptions: [subject, 'Unrelated Field', 'None'],
      quizAnswer: subject,
      xpReward: 80,
      coinReward: 35,
      linkedModule: 'curriculum',
    },
    {
      id: `${worldId}-n3`,
      worldId,
      order: 3,
      type: 'revision_gate',
      title: `${chapter} Revision Gate`,
      subject,
      chapter,
      conceptExplanation: `Consolidate key notes and flashcards for ${chapter} inside Scrolls of Knowledge.`,
      interactiveExample: `Recall check: Summarize the main takeaway of ${lessonTitle} in your own words.`,
      quizQuestion: `Revision Check: Ready to face the ${subject} Boss Challenge?`,
      quizOptions: ['Yes, concepts reviewed!', 'Need more review'],
      quizAnswer: 'Yes, concepts reviewed!',
      xpReward: 70,
      coinReward: 30,
      linkedModule: 'scrolls',
    },
    {
      id: `${worldId}-boss`,
      worldId,
      order: 4,
      type: 'boss',
      title: `${subject} Boss Challenge`,
      subject,
      chapter,
      conceptExplanation: `Timed Infinite Tsukuyomi boss battle testing ${chapter} mastery. Score >= 50% to unlock the next world!`,
      interactiveExample: `Pass the timed exam challenge to claim the world badge and collectible.`,
      quizQuestion: quizQ,
      quizOptions: quizOpts,
      quizAnswer: quizAns,
      xpReward: 150,
      coinReward: 80,
      linkedModule: 'tsukuyomi',
    },
  ];
}

export const SHINOBI_QUEST_WORLDS: QuestWorld[] = [
  {
    id: 'academy-entrance',
    order: 1,
    name: 'Academy Entrance',
    subtitle: 'Foundations of Shinobi Learning',
    accentColor: '#FF174F',
    learningObjective: 'Master scientific thinking, study habits, and core problem-solving.',
    badgeReward: 'Academy Initiate',
    collectibleReward: 'academy-headband',
    nodes: buildWorldNodes(
      'academy-entrance',
      'Mathematics',
      'Quadratic Equations',
      'Discriminant & Root Nature',
      'For ax² + bx + c = 0, the discriminant D = b² - 4ac reveals whether roots are real, equal, or complex.',
      'Example: For x² - 5x + 6 = 0, D = (-5)² - 4(1)(6) = 1 > 0, giving two distinct real roots (2 and 3).',
      'When D = b² - 4ac > 0, how many distinct real roots does a quadratic equation have?',
      ['Two distinct real roots', 'One repeated root', 'Zero real roots'],
      'Two distinct real roots',
      'curriculum'
    ),
  },
  {
    id: 'knowledge-forest',
    order: 2,
    name: 'Knowledge Forest',
    subtitle: 'Living Systems & Inquiry',
    accentColor: '#10B981',
    learningObjective: 'Explore photosynthesis, cellular energy, and ecosystem balance.',
    badgeReward: 'Forest Scholar',
    collectibleReward: 'kamui-cloak',
    nodes: buildWorldNodes(
      'knowledge-forest',
      'Biology',
      'Life Processes',
      'Photosynthesis & Cellular Respiration',
      'Plants capture light in chloroplasts to convert CO₂ and H₂O into glucose and O₂.',
      'Example: 6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂.',
      'Which gas is released during photosynthesis from water photolysis?',
      ['Oxygen (O₂)', 'Nitrogen (N₂)', 'Methane (CH₄)'],
      'Oxygen (O₂)',
      'training-ground'
    ),
  },
  {
    id: 'mathematics-mountain',
    order: 3,
    name: 'Mathematics Mountain',
    subtitle: 'Trigonometry & Analytical Peaks',
    accentColor: '#A45CFF',
    learningObjective: 'Conquer trigonometric ratios, identities, and geometric reasoning.',
    badgeReward: 'Mountain Tactician',
    collectibleReward: 'sharingan-visor',
    nodes: buildWorldNodes(
      'mathematics-mountain',
      'Mathematics',
      'Introduction to Trigonometry',
      'Right-Triangle Ratios',
      'In a right triangle, sin(θ) = Opposite/Hypotenuse, cos(θ) = Adjacent/Hypotenuse, and tan(θ) = Opposite/Adjacent.',
      'Example: In a 3-4-5 right triangle, sin(A) = 4/5 = 0.8.',
      'What is sin²(θ) + cos²(θ) equal to for any angle θ?',
      ['1', '0', '2'],
      '1',
      'curriculum'
    ),
  },
  {
    id: 'science-lab-zone',
    order: 4,
    name: 'Science Laboratory Zone',
    subtitle: 'Forces, Optics & Reactions',
    accentColor: '#38BDF8',
    learningObjective: 'Connect Newton’s laws, optics, and stoichiometry with virtual experiments.',
    badgeReward: 'Lab Alchemist',
    collectibleReward: 'sage-scroll',
    nodes: buildWorldNodes(
      'science-lab-zone',
      'Physics',
      'Light – Reflection and Refraction',
      'Laws of Reflection & Snell’s Law',
      'The angle of incidence equals the angle of reflection, and n₁ sin(θ₁) = n₂ sin(θ₂) governs refraction.',
      'Example: If a ray strikes a plane mirror at 35° to the normal, it reflects at 35°.',
      'According to the Law of Reflection, if ∠i = 40°, what is ∠r?',
      ['40°', '50°', '80°'],
      '40°',
      'training-ground'
    ),
  },
  {
    id: 'language-village',
    order: 5,
    name: 'Language Village',
    subtitle: 'Expression & Comprehension',
    accentColor: '#F59E0B',
    learningObjective: 'Strengthen reading comprehension, grammar, and structured writing.',
    badgeReward: 'Scroll Orator',
    collectibleReward: 'sage-scroll',
    nodes: buildWorldNodes(
      'language-village',
      'English',
      'Reading & Analytical Writing',
      'Structured Argument & Evidence',
      'Strong academic writing pairs a clear claim with concrete evidence and concise reasoning.',
      'Example: State thesis → cite observation → explain why it supports the conclusion.',
      'Which element strengthens an analytical paragraph most effectively?',
      ['Relevant evidence with explanation', 'Unrelated repetition', 'Vague generalizations'],
      'Relevant evidence with explanation',
      'scrolls'
    ),
  },
  {
    id: 'history-kingdom',
    order: 6,
    name: 'History Kingdom',
    subtitle: 'Chronicles & Civilizations',
    accentColor: '#FB923C',
    learningObjective: 'Analyze historical cause-and-effect, civic institutions, and primary sources.',
    badgeReward: 'Chronicle Keeper',
    collectibleReward: 'kamui-cloak',
    nodes: buildWorldNodes(
      'history-kingdom',
      'Social Science',
      'Modern World & Civic Foundations',
      'Primary vs Secondary Sources',
      'Primary sources are firsthand records from a historical era; secondary sources interpret them.',
      'Example: A 1947 constitutional speech is primary; a modern textbook analysis is secondary.',
      'Which of the following is a primary historical source?',
      ['An original letter written during the event', 'A modern encyclopedia summary', 'A fictional movie'],
      'An original letter written during the event',
      'curriculum'
    ),
  },
  {
    id: 'coding-dimension',
    order: 7,
    name: 'Coding Dimension',
    subtitle: 'Algorithms & Data Structures',
    accentColor: '#812BDB',
    learningObjective: 'Build problem-solving mastery with stacks, loops, and clean code.',
    badgeReward: 'Dimension Coder',
    collectibleReward: 'cyber-kunai',
    nodes: buildWorldNodes(
      'coding-dimension',
      'Computer Science',
      'Data Structures',
      'Stacks, Queues & Iteration',
      'A Stack operates on LIFO (Last In, First Out), whereas a Queue operates on FIFO (First In, First Out).',
      'Example: Function call stacks push frames on call and pop them on return.',
      'Which principle governs a Stack data structure?',
      ['LIFO (Last In, First Out)', 'FIFO (First In, First Out)', 'Random Hashing'],
      'LIFO (Last In, First Out)',
      'training-ground'
    ),
  },
  {
    id: 'robotics-arena',
    order: 8,
    name: 'Robotics Arena',
    subtitle: 'Sensors, Circuits & Control',
    accentColor: '#EF4444',
    learningObjective: 'Combine Ohm’s Law circuits with sensor-guided robotic movement.',
    badgeReward: 'Mecha Tactician',
    collectibleReward: 'cyber-kunai',
    nodes: buildWorldNodes(
      'robotics-arena',
      'Physics',
      'Electric Circuits & Sensors',
      'Ohm’s Law & Sensor Feedback',
      'Current I = V / R limits LED safety, while ultrasonic sensors measure obstacle distance for navigation.',
      'Example: A 9V source with a 330Ω resistor limits a 2V LED to ~21 mA.',
      'What happens if an LED is connected directly to a 9V battery with zero series resistance?',
      ['Excessive current damages the LED', 'Current drops to zero', 'Voltage becomes negative'],
      'Excessive current damages the LED',
      'training-ground'
    ),
  },
  {
    id: 'final-mastery-temple',
    order: 9,
    name: 'Final Mastery Temple',
    subtitle: 'Hokage Synthesis Trials',
    accentColor: '#FBBF24',
    learningObjective: 'Synthesize Mathematics, Science, and Computing in final mastery trials.',
    badgeReward: 'Grand Hokage Scholar',
    collectibleReward: 'hokage-mantle',
    nodes: buildWorldNodes(
      'final-mastery-temple',
      'Mathematics',
      'Integrated Mastery',
      'Cross-Disciplinary Problem Solving',
      'True mastery connects mathematical modeling, scientific laws, and algorithmic verification.',
      'Example: Model projectile motion mathematically, then verify trajectory in the Physics Lab.',
      'In projectile motion (ignoring air resistance), which velocity component remains constant?',
      ['Horizontal velocity (vx)', 'Vertical velocity (vy)', 'Resultant speed'],
      'Horizontal velocity (vx)',
      'tsukuyomi'
    ),
  },
];

export const QUEST_MISSIONS: QuestMissionDef[] = [
  { id: 'q-daily', category: 'Daily Quest', title: 'Daily Shinobi Warmup', objective: 'Complete 1 Quest Node today', targetCount: 1, xpReward: 50, coinReward: 20 },
  { id: 'q-weekly', category: 'Weekly Quest', title: 'Weekly Path Explorer', objective: 'Complete 4 Quest Nodes', targetCount: 4, xpReward: 180, coinReward: 75 },
  { id: 'q-subject', category: 'Subject Quest', title: 'Mathematics Tactician', objective: 'Complete 2 Mathematics nodes', targetCount: 2, xpReward: 100, coinReward: 40 },
  { id: 'q-chapter', category: 'Chapter Quest', title: 'Chapter Conqueror', objective: 'Clear 1 World Boss Challenge', targetCount: 1, xpReward: 150, coinReward: 60 },
  { id: 'q-revision', category: 'Revision Quest', title: 'Scroll Reviewer', objective: 'Clear 1 Revision Gate node', targetCount: 1, xpReward: 80, coinReward: 30 },
  { id: 'q-coding', category: 'Coding Quest', title: 'Code Dimension Initiate', objective: 'Reach Coding Dimension or complete CS node', targetCount: 1, xpReward: 120, coinReward: 50 },
  { id: 'q-robotics', category: 'Robotics Quest', title: 'Mecha Engineer', objective: 'Complete a Physics/Robotics Lab node', targetCount: 1, xpReward: 120, coinReward: 50 },
  { id: 'q-science', category: 'Science Quest', title: 'Academy Scientist', objective: 'Complete 2 Science (Physics/Biology) nodes', targetCount: 2, xpReward: 110, coinReward: 45 },
];
