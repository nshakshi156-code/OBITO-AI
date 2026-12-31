export interface ResourcePage {
  pageNumber: number;
  chapterTitle: string;
  content: string;
}

export interface LibraryResourceRecord {
  id: string;
  title: string;
  description: string;
  subject: string;
  grade: string;
  educationBoard: string;
  language: string;
  fileLocation: string;
  coverAccent: string;
  sourceUrl: string;
  authorOrOrg: string;
  licenseInfo: string;
  downloadPermitted: boolean;
  fileFormat: 'OER-TEXT' | 'PDF-LINK';
  resourceType: 'Textbook' | 'Study Guide' | 'Lab Manual' | 'Official Portal';
  publicationInfo: string;
  chapters: string[];
  keywords: string[];
  pages: ResourcePage[];
  viewCount: number;
  createdAt: string;
}

/**
 * Verified Open Educational Resources (OER) and official educational portal references.
 * Only resources with explicit open licenses (CC BY 4.0 / CC0) permit local download.
 * Copyrighted/portal-only resources have downloadPermitted = false.
 */
export const VERIFIED_LIBRARY_CATALOGUE: LibraryResourceRecord[] = [
  {
    id: 'oer-physics-mechanics-g11',
    title: 'University Physics Vol. 1: Mechanics & Motion',
    description:
      'Open-licensed physics fundamentals covering kinematics, Newton’s laws of motion, work, energy, and conservation laws.',
    subject: 'Physics',
    grade: 'Grade 11',
    educationBoard: 'CBSE',
    language: 'English',
    fileLocation: 'oer/openstax-physics-mechanics-vol1',
    coverAccent: '#FF174F',
    sourceUrl: 'https://openstax.org/details/books/university-physics-volume-1',
    authorOrOrg: 'OpenStax (Rice University)',
    licenseInfo: 'CC BY 4.0 (Open Educational Resource)',
    downloadPermitted: true,
    fileFormat: 'OER-TEXT',
    resourceType: 'Textbook',
    publicationInfo: 'OpenStax • 2024 Open Edition',
    chapters: [
      'Chapter 1: Units and Measurement',
      'Chapter 2: Vectors and Motion in 1D',
      'Chapter 3: Newton’s Laws of Motion',
    ],
    keywords: ['kinematics', 'force', 'newton', 'velocity', 'acceleration', 'SI units'],
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'Chapter 1: Units and Measurement',
        content:
          'Physics relies on standardized SI base units: meter (m) for length, kilogram (kg) for mass, and second (s) for time. Every physical equation must be dimensionally consistent. Velocity has units of m/s, while acceleration has units of m/s².',
      },
      {
        pageNumber: 2,
        chapterTitle: 'Chapter 2: Vectors and Motion in 1D',
        content:
          'Displacement is a vector quantity representing change in position with direction, whereas distance is a scalar. For constant acceleration a, the kinematic equations are: v = v0 + a·t, and x = x0 + v0·t + (1/2)·a·t².',
      },
      {
        pageNumber: 3,
        chapterTitle: 'Chapter 3: Newton’s Laws of Motion',
        content:
          'Newton’s First Law states that an object remains at rest or in uniform motion unless acted on by a net external force. Newton’s Second Law relates net force to mass and acceleration: F_net = m·a (measured in Newtons, 1 N = 1 kg·m/s²). Newton’s Third Law states that every action force has an equal and opposite reaction force.',
      },
    ],
    viewCount: 0,
    createdAt: '2026-01-10T00:00:00.000Z',
  },
  {
    id: 'oer-math-algebra-g10',
    title: 'Algebra & Trigonometry: Quadratic Foundations',
    description:
      'Open-licensed mathematics guide covering linear equations, quadratic functions, factoring, and the quadratic formula.',
    subject: 'Mathematics',
    grade: 'Grade 10',
    educationBoard: 'CBSE',
    language: 'English',
    fileLocation: 'oer/openstax-algebra-quadratics',
    coverAccent: '#812BDB',
    sourceUrl: 'https://openstax.org/details/books/algebra-and-trigonometry-2e',
    authorOrOrg: 'OpenStax (Rice University)',
    licenseInfo: 'CC BY 4.0 (Open Educational Resource)',
    downloadPermitted: true,
    fileFormat: 'OER-TEXT',
    resourceType: 'Textbook',
    publicationInfo: 'OpenStax • 2e Open Edition',
    chapters: [
      'Chapter 1: Linear Equations & Slope',
      'Chapter 2: Quadratic Equations & Discriminant',
    ],
    keywords: ['algebra', 'quadratic', 'discriminant', 'roots', 'slope', 'parabola'],
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'Chapter 1: Linear Equations & Slope',
        content:
          'A linear equation in two variables can be written in slope-intercept form as y = m·x + c, where m is the slope (rise over run) and c is the y-intercept. Parallel lines share the same slope, while perpendicular lines have slopes whose product is -1.',
      },
      {
        pageNumber: 2,
        chapterTitle: 'Chapter 2: Quadratic Equations & Discriminant',
        content:
          'A standard quadratic equation has the form a·x² + b·x + c = 0 (with a ≠ 0). Its roots are given by the quadratic formula: x = (-b ± √(b² - 4ac)) / (2a). The discriminant D = b² - 4ac determines root nature: D > 0 gives two distinct real roots, D = 0 gives one repeated real root, and D < 0 gives complex conjugate roots.',
      },
    ],
    viewCount: 0,
    createdAt: '2026-01-12T00:00:00.000Z',
  },
  {
    id: 'oer-bio-cell-photosynthesis-g10',
    title: 'Concepts of Biology: Cellular Energetics',
    description:
      'Open-licensed biology chapters explaining cell structure, ATP energy currency, photosynthesis, and cellular respiration.',
    subject: 'Biology',
    grade: 'Grade 10',
    educationBoard: 'ICSE',
    language: 'English',
    fileLocation: 'oer/openstax-concepts-biology-energetics',
    coverAccent: '#10B981',
    sourceUrl: 'https://openstax.org/details/books/concepts-of-biology',
    authorOrOrg: 'OpenStax (Rice University)',
    licenseInfo: 'CC BY 4.0 (Open Educational Resource)',
    downloadPermitted: true,
    fileFormat: 'OER-TEXT',
    resourceType: 'Textbook',
    publicationInfo: 'OpenStax • Concepts of Biology',
    chapters: [
      'Chapter 1: Cell Structure & Organelles',
      'Chapter 2: Photosynthesis Overview',
    ],
    keywords: ['biology', 'photosynthesis', 'chloroplast', 'ATP', 'cell', 'glucose'],
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'Chapter 1: Cell Structure & Organelles',
        content:
          'Eukaryotic cells contain membrane-bound organelles. Mitochondria generate ATP through aerobic respiration, while plant cells additionally contain chloroplasts that capture light energy to synthesize carbohydrates.',
      },
      {
        pageNumber: 2,
        chapterTitle: 'Chapter 2: Photosynthesis Overview',
        content:
          'Photosynthesis converts light energy into chemical energy inside chloroplasts. The overall balanced equation is: 6 CO₂ + 6 H₂O + light energy → C₆H₁₂O₆ + 6 O₂. Light-dependent reactions occur in thylakoid membranes, and the Calvin cycle fixes carbon in the stroma.',
      },
    ],
    viewCount: 0,
    createdAt: '2026-01-14T00:00:00.000Z',
  },
  {
    id: 'oer-chem-atomic-g11',
    title: 'Chemistry 2e: Atomic Structure & Bonding',
    description:
      'Open-licensed chemistry resource covering atomic orbitals, periodic trends, ionic bonding, and covalent Lewis structures.',
    subject: 'Chemistry',
    grade: 'Grade 11',
    educationBoard: 'CBSE',
    language: 'English',
    fileLocation: 'oer/openstax-chemistry-2e-bonding',
    coverAccent: '#F97316',
    sourceUrl: 'https://openstax.org/details/books/chemistry-2e',
    authorOrOrg: 'OpenStax (Rice University)',
    licenseInfo: 'CC BY 4.0 (Open Educational Resource)',
    downloadPermitted: true,
    fileFormat: 'OER-TEXT',
    resourceType: 'Textbook',
    publicationInfo: 'OpenStax • Chemistry 2e',
    chapters: [
      'Chapter 1: Atomic Theory & Orbitals',
      'Chapter 2: Chemical Bonding Basics',
    ],
    keywords: ['chemistry', 'atom', 'electron', 'ionic', 'covalent', 'periodic table'],
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'Chapter 1: Atomic Theory & Orbitals',
        content:
          'Atoms consist of a dense nucleus containing protons and neutrons surrounded by electrons occupying quantized orbitals (s, p, d, f). Electron configuration governs an element’s valence and chemical reactivity.',
      },
      {
        pageNumber: 2,
        chapterTitle: 'Chapter 2: Chemical Bonding Basics',
        content:
          'Ionic bonds form via electrostatic attraction after electron transfer between metals and nonmetals (e.g., NaCl). Covalent bonds form when nonmetal atoms share electron pairs to achieve stable octets (e.g., H₂O, CO₂).',
      },
    ],
    viewCount: 0,
    createdAt: '2026-01-16T00:00:00.000Z',
  },
  {
    id: 'oer-cs-python-g12',
    title: 'Foundations of Python & Algorithms',
    description:
      'Open educational computer science guide introducing functions, recursion, time complexity, and core data structures.',
    subject: 'Computer Science',
    grade: 'Grade 12',
    educationBoard: 'CBSE',
    language: 'English',
    fileLocation: 'oer/oer-python-algorithms',
    coverAccent: '#38BDF8',
    sourceUrl: 'https://greenteapress.com/wp/think-python-2e/',
    authorOrOrg: 'Think Python (Green Tea Press)',
    licenseInfo: 'CC BY-NC 3.0 (Open Educational Resource)',
    downloadPermitted: true,
    fileFormat: 'OER-TEXT',
    resourceType: 'Study Guide',
    publicationInfo: 'Green Tea Press • Open Edition',
    chapters: [
      'Chapter 1: Functions & Recursion',
      'Chapter 2: Lists, Dictionaries & Complexity',
    ],
    keywords: ['python', 'recursion', 'algorithms', 'big o', 'data structures'],
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'Chapter 1: Functions & Recursion',
        content:
          'A recursive function solves a problem by calling itself on smaller subproblems until reaching a base case. Every valid recursion requires at least one base case to prevent infinite recursion and stack overflow.',
      },
      {
        pageNumber: 2,
        chapterTitle: 'Chapter 2: Lists, Dictionaries & Complexity',
        content:
          'Python lists provide O(1) indexed lookup, while dictionaries (hash maps) provide O(1) average-case key lookup. Choosing the right data structure dramatically improves algorithmic scalability.',
      },
    ],
    viewCount: 0,
    createdAt: '2026-01-18T00:00:00.000Z',
  },
  {
    id: 'portal-ncert-official-g1-12',
    title: 'NCERT Official Digital Textbooks Portal (Grades 1–12)',
    description:
      'Official Government of India NCERT e-textbook portal. Read online via official portal; external redistribution/download is not hosted by OBITO AI.',
    subject: 'Mathematics',
    grade: 'Grade 12',
    educationBoard: 'CBSE',
    language: 'English',
    fileLocation: '',
    coverAccent: '#F59E0B',
    sourceUrl: 'https://ncert.nic.in/textbook.php',
    authorOrOrg: 'NCERT (Government of India)',
    licenseInfo: 'Official Government Portal (Read Online Only – No Redistribution)',
    downloadPermitted: false,
    fileFormat: 'PDF-LINK',
    resourceType: 'Official Portal',
    publicationInfo: 'NCERT Official Portal',
    chapters: ['Official NCERT Textbook Index'],
    keywords: ['ncert', 'cbse', 'official', 'textbook'],
    pages: [
      {
        pageNumber: 1,
        chapterTitle: 'Official NCERT Portal Notice',
        content:
          'This entry links directly to the official NCERT textbook portal (https://ncert.nic.in/textbook.php). In compliance with copyright and institutional licensing, OBITO AI does not mirror or redistribute copyrighted textbook files for offline download.',
      },
    ],
    viewCount: 0,
    createdAt: '2026-01-20T00:00:00.000Z',
  },
];
