export type VisualStudioKind =
  | 'timeline'
  | 'geography'
  | 'programming'
  | 'concept_map'
  | 'chart';

export type VisualDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type VisualLanguage = 'English' | 'Tamil' | 'Hindi' | 'Telugu';

export interface TimelineEventNode {
  year: string;
  title: string;
  detail: string;
  impact: string;
}

export interface GeographyZoneNode {
  id: string;
  name: string;
  latitudeRange: string;
  color: string;
  climate: string;
  yPercent: number; // 0 = North Pole, 100 = South Pole
}

export interface ProgramTraceFrame {
  step: number;
  line: string;
  variables: Record<string, string | number>;
  arrayState: number[];
  highlightIndices: number[];
  explanation: string;
}

export interface ConceptNode {
  id: string;
  label: string;
  x: number; // 0..320 SVG space
  y: number; // 0..200 SVG space
  definition: string;
  example: string;
  accent: string;
}

export interface ConceptEdge {
  from: string;
  to: string;
  relation: string;
}

export interface ChartDataPoint {
  label: string;
  value: number;
  unit?: string;
}

export interface AdvancedVisualLesson {
  id: string;
  kind: VisualStudioKind;
  subject: 'History' | 'Geography' | 'Computer Science' | 'Science & Systems' | 'Mathematics & Data';
  title: string;
  subtitle: string;
  formulaOrRule: string;
  steps: {
    title: string;
    narration: Record<VisualLanguage, string>;
    noteByLevel: Record<VisualDifficulty, string>;
  }[];
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  timelineEvents?: TimelineEventNode[];
  geoZones?: GeographyZoneNode[];
  traceFrames?: ProgramTraceFrame[];
  conceptNodes?: ConceptNode[];
  conceptEdges?: ConceptEdge[];
  chartPoints?: ChartDataPoint[];
}

export const SPEECH_LANG_MAP: Record<VisualLanguage, string> = {
  English: 'en-IN',
  Tamil: 'ta-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
};

export const ADVANCED_VISUAL_LESSONS: AdvancedVisualLesson[] = [
  {
    id: 'hist-computing-timeline',
    kind: 'timeline',
    subject: 'History',
    title: 'Evolution of Computing & Science',
    subtitle: 'Chronological cause-and-effect timeline from mechanical engines to AI.',
    formulaOrRule: 'Observation → Mechanization → Computation → Intelligence',
    timelineEvents: [
      { year: '1687', title: 'Newton’s Principia', detail: 'Published laws of motion and universal gravitation.', impact: 'Foundation for classical mechanics and engineering.' },
      { year: '1837', title: 'Analytical Engine', detail: 'Charles Babbage designed the first programmable mechanical computer.', impact: 'Introduced loops, memory, and arithmetic units.' },
      { year: '1947', title: 'Transistor Invented', detail: 'Bardeen, Brattain, and Shockley built the solid-state transistor.', impact: 'Enabled miniaturized digital electronics.' },
      { year: '1969', title: 'ARPANET Links', detail: 'First packet-switched computer network connected universities.', impact: 'Direct ancestor of the modern Internet.' },
      { year: '2017', title: 'Transformer Architecture', detail: 'Attention-based neural networks unlocked scalable language models.', impact: 'Powers modern AI tutors and visual learning.' },
    ],
    steps: [
      {
        title: 'Anchor Verified Dates',
        narration: {
          English: 'Start by placing each verified milestone in ascending chronological order from 1687 to 2017.',
          Tamil: '1687 முதல் 2017 வரை ஒவ்வொரு வரலாற்று நிகழ்வையும் காலவரிசையில் அடுக்கவும்.',
          Hindi: '1687 से 2017 तक प्रत्येक प्रमाणित घटना को बढ़ते कालक्रम में रखें।',
          Telugu: '1687 నుండి 2017 వరకు ప్రతి చారిత్రక ఘట్టాన్ని కాలక్రమంలో ఉంచండి.',
        },
        noteByLevel: {
          Beginner: 'Notice each node jumps forward in time from left to right.',
          Intermediate: 'Compare hardware breakthroughs (1947) with software architectures (2017).',
          Advanced: 'Analyze compounding latency and abstraction leaps across each technological epoch.',
        },
      },
      {
        title: 'Connect Cause & Effect',
        narration: {
          English: 'Without the 1947 transistor, modern high-speed networking and AI processors could not exist.',
          Tamil: '1947 டிரான்சிஸ்டர் கண்டுபிடிப்பு இல்லையென்றால் இன்றைய இணையமும் AI சிப்களும் சாத்தியமாகியிருக்காது.',
          Hindi: '1947 के ट्रांजिस्टर के बिना आधुनिक इंटरनेट और AI प्रोसेसर संभव नहीं होते।',
          Telugu: '1947 ట్రాన్సిస్టర్ లేకపోతే ఆధునిక ఇంటర్నెట్ మరియు AI ప్రాసెసర్లు సాధ్యమయ్యేవి కావు.',
        },
        noteByLevel: {
          Beginner: 'Tap any circle on the timeline to inspect what it changed.',
          Intermediate: 'Physical laws (1687) enabled precision electronics (1947).',
          Advanced: 'Map how energy efficiency per FLOP drove the transition from ARPANET to Transformers.',
        },
      },
    ],
    quiz: {
      question: 'Which 1947 invention enabled miniaturized modern electronics?',
      options: ['Analytical Engine', 'Transistor', 'ARPANET', 'Steam Engine'],
      correctIndex: 1,
      explanation: 'The solid-state transistor invented in 1947 replaced bulky vacuum tubes and enabled modern chips.',
    },
  },
  {
    id: 'geo-earth-climate-zones',
    kind: 'geography',
    subject: 'Geography',
    title: 'Earth Latitude & Climate Zones',
    subtitle: 'Interactive spherical-zone projection showing solar angle and thermal belts.',
    formulaOrRule: 'Solar Intensity ∝ cos(latitude)',
    geoZones: [
      { id: 'arctic', name: 'North Frigid Zone', latitudeRange: '66.5°N – 90°N', color: '#38BDF8', climate: 'Polar, extreme winters, low solar angle', yPercent: 10 },
      { id: 'n_temp', name: 'North Temperate', latitudeRange: '23.5°N – 66.5°N', color: '#34D399', climate: 'Four distinct seasons, moderate rainfall', yPercent: 30 },
      { id: 'torrid', name: 'Torrid (Tropical)', latitudeRange: '23.5°S – 23.5°N', color: '#F59E0B', climate: 'Direct overhead sun, warm year-round', yPercent: 50 },
      { id: 's_temp', name: 'South Temperate', latitudeRange: '23.5°S – 66.5°S', color: '#34D399', climate: 'Mild seasonal swings, oceanic influence', yPercent: 70 },
      { id: 'antarctic', name: 'South Frigid Zone', latitudeRange: '66.5°S – 90°S', color: '#60A5FA', climate: 'Antarctic ice sheet, lowest temperatures', yPercent: 90 },
    ],
    steps: [
      {
        title: 'Equator & Axial Tilt',
        narration: {
          English: 'Earth is tilted at 23.5 degrees. That tilt defines the Tropic of Cancer at 23.5°N and Tropic of Capricorn at 23.5°S.',
          Tamil: 'பூமி 23.5 டிகிரி சாய்ந்துள்ளது. இதுவே கடக ரேகை மற்றும் மகர ரேகைகளை உருவாக்குகிறது.',
          Hindi: 'पृथ्वी 23.5 डिग्री झुकी है, जो कर्क रेखा और मकर रेखा को परिभाषित करती है।',
          Telugu: 'భూమి 23.5 డిగ్రీల వంపుతో ఉండటం కర్కట మరియు మకర రేఖలను నిర్ణయిస్తుంది.',
        },
        noteByLevel: {
          Beginner: 'The middle band around 0° (Equator) receives the most direct sunlight.',
          Intermediate: 'Compare Tropic latitudes (±23.5°) with Polar circles (±66.5°).',
          Advanced: 'Earth’s obliquity (23.44° ≈ 23.5°) drives seasonal insolation gradients and Hadley cells.',
        },
      },
      {
        title: 'Solar Angle & Temperature',
        narration: {
          English: 'Near the poles, sunlight spreads over a larger surface area, so Frigid Zones remain cold year-round.',
          Tamil: 'துருவப் பகுதிகளில் சூரியக் கதிர்கள் சாய்வாக விழுவதால் அங்கு ஆண்டு முழுவதும் குளிர் அதிகம்.',
          Hindi: 'ध्रुवों के पास सूर्य की किरणें तिरछी पड़ती हैं, इसलिए शीत कटिबंध ठंडे रहते हैं।',
          Telugu: 'ధృవాల వద్ద సూర్యకిరణాలు వాలుగా పడటం వల్ల శీతల మండలాలు చల్లగా ఉంటాయి.',
        },
        noteByLevel: {
          Beginner: 'Tap any colored climate band on the globe to inspect its weather.',
          Intermediate: 'Check how 90° − 23.5° = 66.5° defines the Arctic and Antarctic circles.',
          Advanced: 'Apply Lambert’s cosine law to explain why equatorial regions have smaller annual ΔT.',
        },
      },
    ],
    quiz: {
      question: 'Which climate zone lies between 23.5°N and 23.5°S?',
      options: ['North Frigid Zone', 'Torrid (Tropical) Zone', 'Temperate Zone', 'Antarctic Zone'],
      correctIndex: 1,
      explanation: 'The Torrid (Tropical) Zone spans from the Tropic of Cancer (23.5°N) to the Tropic of Capricorn (23.5°S).',
    },
  },
  {
    id: 'cs-bubble-sort-trace',
    kind: 'programming',
    subject: 'Computer Science',
    title: 'Loop & Swap Execution Trace (Sort)',
    subtitle: 'Step-by-step memory & array visualizer for sorting [5, 2, 4, 1].',
    formulaOrRule: 'if arr[j] > arr[j+1]: swap(arr[j], arr[j+1])   |   Time: O(n²)',
    traceFrames: [
      { step: 1, line: 'arr = [5, 2, 4, 1]', variables: { i: 0, j: 0, swaps: 0 }, arrayState: [5, 2, 4, 1], highlightIndices: [0, 1], explanation: 'Compare index 0 (5) and index 1 (2). Since 5 > 2, swap them.' },
      { step: 2, line: 'swap(arr[0], arr[1])', variables: { i: 0, j: 1, swaps: 1 }, arrayState: [2, 5, 4, 1], highlightIndices: [1, 2], explanation: 'Compare index 1 (5) and index 2 (4). Since 5 > 4, swap them.' },
      { step: 3, line: 'swap(arr[1], arr[2])', variables: { i: 0, j: 2, swaps: 2 }, arrayState: [2, 4, 5, 1], highlightIndices: [2, 3], explanation: 'Compare index 2 (5) and index 3 (1). Since 5 > 1, swap them.' },
      { step: 4, line: 'end pass 0 → max=5 settled', variables: { i: 1, j: 0, swaps: 3 }, arrayState: [2, 4, 1, 5], highlightIndices: [3], explanation: 'Largest element (5) reached its final sorted position at the end.' },
      { step: 5, line: 'sorted = [1, 2, 4, 5]', variables: { i: 3, j: 0, swaps: 5 }, arrayState: [1, 2, 4, 5], highlightIndices: [0, 1, 2, 3], explanation: 'After completing all passes, every element satisfies arr[k] ≤ arr[k+1].' },
    ],
    steps: [
      {
        title: 'Trace Adjacent Comparisons',
        narration: {
          English: 'Step through the execution trace to watch the largest number bubble to the right on every pass.',
          Tamil: 'ஒவ்வொரு படியிலும் பெரிய எண் வலது பக்கம் நகர்வதை கவனிக்கவும்.',
          Hindi: 'हर पास में सबसे बड़ी संख्या को दाईं ओर जाते हुए देखें।',
          Telugu: 'ప్రతి పాస్‌లో పెద్ద సంఖ్య కుడివైపుకు కదలడాన్ని గమనించండి.',
        },
        noteByLevel: {
          Beginner: 'Highlighted bars are the two numbers being compared right now.',
          Intermediate: 'Track the swaps counter to see how disorder determines runtime.',
          Advanced: 'Worst-case comparisons = n(n−1)/2 = 6 comparisons for n = 4, yielding O(n²).',
        },
      },
    ],
    quiz: {
      question: 'For an array of 4 elements, what is the worst-case number of comparisons in Bubble Sort?',
      options: ['4', '6', '8', '16'],
      correctIndex: 1,
      explanation: 'n(n − 1) / 2 = 4 × 3 / 2 = 6 comparisons in the worst case.',
    },
  },
  {
    id: 'sci-photosynthesis-map',
    kind: 'concept_map',
    subject: 'Science & Systems',
    title: 'Photosynthesis Concept Map',
    subtitle: 'Interactive node-and-edge graph connecting inputs, reactions, and outputs.',
    formulaOrRule: '6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂',
    conceptNodes: [
      { id: 'sun', label: 'Sunlight', x: 160, y: 30, definition: 'Solar photon energy captured by chlorophyll pigments.', example: 'Visible red & blue light wavelengths', accent: '#F59E0B' },
      { id: 'water', label: 'Water (H₂O)', x: 55, y: 95, definition: 'Absorbed by roots and split in light reactions.', example: 'Provides electrons + releases O₂', accent: '#38BDF8' },
      { id: 'co2', label: 'CO₂', x: 265, y: 95, definition: 'Enters leaf stomata from the atmosphere.', example: 'Fixed during the Calvin Cycle', accent: '#A78BFA' },
      { id: 'chloro', label: 'Chloroplast', x: 160, y: 112, definition: 'Organelle hosting thylakoids (light) & stroma (Calvin).', example: 'Contains green chlorophyll', accent: '#10B981' },
      { id: 'glucose', label: 'Glucose', x: 100, y: 175, definition: 'Chemical energy carbohydrate (C₆H₁₂O₆).', example: 'Stored as starch or used in respiration', accent: '#FF3B5C' },
      { id: 'oxygen', label: 'Oxygen (O₂)', x: 225, y: 175, definition: 'Byproduct released through stomata.', example: 'Supports aerobic life on Earth', accent: '#22D3EE' },
    ],
    conceptEdges: [
      { from: 'sun', to: 'chloro', relation: 'energizes' },
      { from: 'water', to: 'chloro', relation: 'splits in' },
      { from: 'co2', to: 'chloro', relation: 'fixed in' },
      { from: 'chloro', to: 'glucose', relation: 'produces' },
      { from: 'chloro', to: 'oxygen', relation: 'releases' },
    ],
    steps: [
      {
        title: 'Explore Inputs & Outputs',
        narration: {
          English: 'Tap any node in the concept map to inspect how sunlight, water, and carbon dioxide form glucose and oxygen.',
          Tamil: 'சூரிய ஒளி, நீர், கார்பன் டை ஆக்சைடு எவ்வாறு குளுக்கோஸ் மற்றும் ஆக்சிஜனை உருவாக்குகின்றன என்பதை பார்க்கவும்.',
          Hindi: 'किसी भी नोड को टैप करके देखें कि सूर्य का प्रकाश, पानी और CO₂ ग्लूकोज़ व ऑक्सीजन कैसे बनाते हैं।',
          Telugu: 'సూర్యకాంతి, నీరు మరియు CO₂ గ్లూకోజ్ మరియు ఆక్సిజన్‌ను ఎలా ఏర్పరుస్తాయో చూడటానికి నోడ్‌ను నొక్కండి.',
        },
        noteByLevel: {
          Beginner: 'Verify balanced equation: 6 carbon atoms on both sides.',
          Intermediate: 'Light reactions happen in thylakoids; Calvin cycle happens in the stroma.',
          Advanced: 'ATP and NADPH produced by photosystems II & I power RuBisCO carbon fixation.',
        },
      },
    ],
    quiz: {
      question: 'Which gas is released as a byproduct of photosynthesis?',
      options: ['Carbon Dioxide (CO₂)', 'Nitrogen (N₂)', 'Oxygen (O₂)', 'Methane (CH₄)'],
      correctIndex: 2,
      explanation: 'Photolysis of water releases Oxygen (O₂) into the atmosphere.',
    },
  },
  {
    id: 'math-quad-chart',
    kind: 'chart',
    subject: 'Mathematics & Data',
    title: 'Quadratic Function Values Chart',
    subtitle: 'Verified bar/line data chart for y = x² sampled across integer points.',
    formulaOrRule: 'f(x) = x²   |   Domain: [-3, 3]   |   Symmetric around x = 0',
    chartPoints: [
      { label: '-3', value: 9 },
      { label: '-2', value: 4 },
      { label: '-1', value: 1 },
      { label: '0', value: 0 },
      { label: '1', value: 1 },
      { label: '2', value: 4 },
      { label: '3', value: 9 },
    ],
    steps: [
      {
        title: 'Inspect Parabolic Symmetry',
        narration: {
          English: 'Notice how f(−3) equals f(3) = 9, and the minimum vertex sits exactly at the origin (0, 0).',
          Tamil: 'f(−3) மற்றும் f(3) இரண்டும் 9 ஆக இருப்பதும், குறைந்தபட்ச புள்ளி (0, 0) இல் இருப்பதும் சமச்சீர் தன்மையைக் காட்டுகிறது.',
          Hindi: 'देखें कि f(−3) और f(3) दोनों 9 हैं, और न्यूनतम बिंदु (0, 0) पर स्थित है।',
          Telugu: 'f(−3) మరియు f(3) రెండూ 9గా ఉండటం మరియు కనిష్ఠ బిందువు (0, 0) వద్ద ఉండటం సౌష్ఠవాన్ని చూపిస్తుంది.',
        },
        noteByLevel: {
          Beginner: 'Squaring any negative number always produces a positive number.',
          Intermediate: 'The first differences increase by a constant second difference of +2.',
          Advanced: 'Derivative f′(x) = 2x = 0 confirms global minimum at x = 0 since f″(x) = 2 > 0.',
        },
      },
    ],
    quiz: {
      question: 'For f(x) = x², what is the value of f(−4)?',
      options: ['-16', '-8', '8', '16'],
      correctIndex: 3,
      explanation: 'Multiplying two negative numbers gives a positive: (−4) × (−4) = 16.',
    },
  },
];

// ---------------------------------------------------------------------------
// Math & Scientific Accuracy Helpers (Unit-Testable)
// ---------------------------------------------------------------------------

export function validateQuadraticPoints(points: ChartDataPoint[]): boolean {
  return points.every((p) => {
    const x = Number(p.label);
    return Number.isFinite(x) && Math.abs(x * x - p.value) < 1e-9;
  });
}

export function validatePhotosynthesisStoichiometry(
  co2 = 6,
  h2o = 6,
  glucose = 1,
  o2 = 6
): { balanced: boolean; atomsIn: Record<string, number>; atomsOut: Record<string, number> } {
  const atomsIn = { C: co2, H: h2o * 2, O: co2 * 2 + h2o };
  const atomsOut = { C: glucose * 6, H: glucose * 12, O: glucose * 6 + o2 * 2 };
  const balanced = atomsIn.C === atomsOut.C && atomsIn.H === atomsOut.H && atomsIn.O === atomsOut.O;
  return { balanced, atomsIn, atomsOut };
}

export function generateVisualLessonFromNotes(rawNotes: string): AdvancedVisualLesson {
  const clean = rawNotes.trim().slice(0, 1500);
  const sentences = clean
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6)
    .slice(0, 5);

  const coreTitle = sentences[0]?.slice(0, 42) || 'Custom Visual Study Lesson';
  const nodes: ConceptNode[] = [
    { id: 'n0', label: coreTitle.slice(0, 18), x: 160, y: 40, definition: sentences[0] || clean || 'Core idea from your notes.', example: 'Main topic anchor', accent: '#FF3B5C' },
  ];
  const edges: ConceptEdge[] = [];
  const positions = [
    { x: 65, y: 120, accent: '#38BDF8' },
    { x: 255, y: 120, accent: '#A78BFA' },
    { x: 100, y: 175, accent: '#34D399' },
    { x: 225, y: 175, accent: '#F59E0B' },
  ];
  sentences.slice(1, 5).forEach((s, idx) => {
    const pos = positions[idx % positions.length];
    const id = `n${idx + 1}`;
    nodes.push({
      id,
      label: s.split(/\s+/).slice(0, 3).join(' ').slice(0, 16),
      x: pos.x,
      y: pos.y,
      definition: s,
      example: `Extracted point #${idx + 1} from your notes`,
      accent: pos.accent,
    });
    edges.push({ from: 'n0', to: id, relation: `point ${idx + 1}` });
  });

  return {
    id: `custom-${Date.now()}`,
    kind: 'concept_map',
    subject: 'Science & Systems',
    title: coreTitle,
    subtitle: `Generated locally from your notes (${sentences.length} structured concepts).`,
    formulaOrRule: 'Core Idea → Supporting Concepts → Active Recall Check',
    conceptNodes: nodes,
    conceptEdges: edges,
    steps: (sentences.length ? sentences : ['Review your pasted notes carefully.']).slice(0, 4).map((s, idx) => ({
      title: `Concept ${idx + 1}`,
      narration: { English: s, Tamil: s, Hindi: s, Telugu: s },
      noteByLevel: {
        Beginner: s,
        Intermediate: `Connect this to the main topic: ${coreTitle}.`,
        Advanced: `Evaluate how this point relates to edge cases or real-world examples.`,
      },
    })),
    quiz: {
      question: `Which statement best anchors "${coreTitle}"?`,
      options: [
        sentences[0]?.slice(0, 48) || 'Main topic definition',
        'Unrelated distractor option',
        'No evidence provided',
      ],
      correctIndex: 0,
      explanation: 'Always anchor your visual concept map around the verified core sentence from your notes.',
    },
  };
}
