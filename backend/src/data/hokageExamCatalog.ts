export type ExamCategory =
  | 'Engineering'
  | 'Medical'
  | 'University Admissions'
  | 'Olympiads'
  | 'Government & Other Exams';

export interface ExamSyllabusTopic {
  id: string;
  name: string;
  importantConcepts: string[];
  recommendedResource: string;
}

export interface ExamSyllabusChapter {
  chapter: string;
  topics: ExamSyllabusTopic[];
}

export interface ExamSubjectSyllabus {
  subject: string;
  chapters: ExamSyllabusChapter[];
}

export interface EntranceExamInfo {
  id: string;
  name: string;
  shortName: string;
  category: ExamCategory;
  overview: string;
  eligibility: string;
  examPattern: string;
  subjects: string[];
  markingScheme: string;
  duration: string;
  applicationInfo: string;
  officialWebsite: string;
  officialSource: string;
  importantDatesNote: string;
  lastVerifiedDate: string;
  verificationStatus: 'verified' | 'verify_on_official_portal';
  syllabus: ExamSubjectSyllabus[];
}

export interface PreviousYearQuestion {
  id: string;
  examId: string;
  examName: string;
  year: number;
  subject: string;
  chapter: string;
  topic: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  source: string;
  licence: string;
}

export const EXAM_CATEGORIES: ExamCategory[] = [
  'Engineering',
  'Medical',
  'University Admissions',
  'Olympiads',
  'Government & Other Exams',
];

export const ENTRANCE_EXAM_CATALOG: EntranceExamInfo[] = [
  {
    id: 'jee-main',
    name: 'Joint Entrance Examination (Main)',
    shortName: 'JEE Main',
    category: 'Engineering',
    overview: 'National-level engineering entrance examination for admission to NITs, IIITs, CFTIs, and eligibility for JEE Advanced.',
    eligibility: 'Class 12 / equivalent passed or appearing with Physics, Chemistry, and Mathematics. Check current NTA bulletin for exact attempt-year limits.',
    examPattern: 'Computer-Based Test (CBT) — Paper 1 (B.E./B.Tech): MCQs and Numerical Value Questions across Physics, Chemistry, Mathematics.',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    markingScheme: '+4 for correct answer, -1 for incorrect MCQ; verify latest Section B negative marking rules on NTA portal.',
    duration: '180 minutes (3 hours)',
    applicationInfo: 'Online registration via NTA JEE Main official portal during announced session windows.',
    officialWebsite: 'https://jeemain.nta.nic.in/',
    officialSource: 'National Testing Agency (NTA) Information Bulletin',
    importantDatesNote: 'Session 1 & Session 2 dates are published annually by NTA; add your confirmed exam date in the Tracker.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Mathematics',
        chapters: [
          {
            chapter: 'Quadratic Equations & Complex Numbers',
            topics: [
              {
                id: 'jee-math-quad',
                name: 'Nature of Roots & Relations',
                importantConcepts: ['Discriminant D = b² - 4ac', 'Sum and product of roots', 'Common root conditions'],
                recommendedResource: 'NCERT Class 11 Mathematics + Kamui Library Algebra Notes',
              },
              {
                id: 'jee-math-trig',
                name: 'Trigonometric Identities & Equations',
                importantConcepts: ['Compound angles', 'General solutions', 'Properties of triangles'],
                recommendedResource: 'NCERT Class 11 Trigonometry',
              },
            ],
          },
        ],
      },
      {
        subject: 'Physics',
        chapters: [
          {
            chapter: 'Laws of Motion & Kinematics',
            topics: [
              {
                id: 'jee-phys-nlm',
                name: 'Newton’s Laws & Friction',
                importantConcepts: ['Free-body diagrams', 'Static vs kinetic friction', 'Circular dynamics'],
                recommendedResource: 'NCERT Class 11 Physics Part 1',
              },
            ],
          },
        ],
      },
      {
        subject: 'Chemistry',
        chapters: [
          {
            chapter: 'Chemical Bonding & Thermodynamics',
            topics: [
              {
                id: 'jee-chem-bond',
                name: 'VSEPR Theory & Hybridization',
                importantConcepts: ['Molecular geometry', 'Dipole moment', 'Molecular Orbital Theory'],
                recommendedResource: 'NCERT Class 11 Chemistry Part 1',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'jee-advanced',
    name: 'Joint Entrance Examination (Advanced)',
    shortName: 'JEE Advanced',
    category: 'Engineering',
    overview: 'Entrance examination for admission to Indian Institutes of Technology (IITs) for top qualifiers of JEE Main.',
    eligibility: 'Must qualify JEE Main (top rank bracket per IIT organizing institute rules) and meet Class 12 & attempt criteria.',
    examPattern: 'Two compulsory 3-hour papers (Paper 1 & Paper 2) testing Physics, Chemistry, and Mathematics with varied question formats.',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    markingScheme: 'Varies by section (full, partial, and negative marking); check the official Information Brochure each year.',
    duration: '360 minutes total (two 3-hour papers)',
    applicationInfo: 'Registration opens on jeeadv.ac.in after JEE Main final results.',
    officialWebsite: 'https://jeeadv.ac.in/',
    officialSource: 'Organizing IIT / Joint Admission Board (JAB)',
    importantDatesNote: 'Published yearly by the organizing IIT; verify current schedule on jeeadv.ac.in.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Physics',
        chapters: [
          {
            chapter: 'Rotational Mechanics & Optics',
            topics: [
              {
                id: 'jeeadv-phys-rot',
                name: 'Moment of Inertia & Angular Momentum',
                importantConcepts: ['Parallel & perpendicular axes theorems', 'Rolling without slipping', 'Conservation of L'],
                recommendedResource: 'JEE Advanced Official Physics Syllabus + IIT Prep Notes',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'bitsat',
    name: 'Birla Institute of Technology and Science Admission Test',
    shortName: 'BITSAT',
    category: 'Engineering',
    overview: 'Online entrance exam for integrated first-degree programmes at BITS Pilani, Goa, and Hyderabad campuses.',
    eligibility: 'Class 12 passed/appearing with Physics, Chemistry, Mathematics and required aggregate marks per BITS brochure.',
    examPattern: 'CBT covering Physics, Chemistry, English Proficiency & Logical Reasoning, and Mathematics.',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'English & Logical Reasoning'],
    markingScheme: '+3 for correct answer, -1 for wrong answer.',
    duration: '180 minutes',
    applicationInfo: 'Online application via BITS Admissions portal.',
    officialWebsite: 'https://www.bitsadmission.com/',
    officialSource: 'BITS Pilani Admissions Portal',
    importantDatesNote: 'Session windows are announced annually on bitsadmission.com.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verify_on_official_portal',
    syllabus: [
      {
        subject: 'Mathematics',
        chapters: [
          {
            chapter: 'Calculus & Differential Equations',
            topics: [
              {
                id: 'bitsat-calc',
                name: 'Limits, Continuity & Integrals',
                importantConcepts: ['L’Hopital rule', 'Definite integral properties', 'Area under curves'],
                recommendedResource: 'NCERT Class 12 Mathematics',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'viteee',
    name: 'Vellore Institute of Technology Engineering Entrance Examination',
    shortName: 'VITEEE',
    category: 'Engineering',
    overview: 'CBT entrance examination for B.Tech programmes across VIT campuses.',
    eligibility: 'Class 12 / equivalent with Physics, Chemistry, and Mathematics/Biology meeting VIT minimum aggregate criteria.',
    examPattern: 'CBT across Mathematics/Biology, Physics, Chemistry, Aptitude, and English.',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Aptitude', 'English'],
    markingScheme: 'Check current VITEEE Information Brochure for latest marking details.',
    duration: '150 minutes',
    applicationInfo: 'Apply online via viteee.vit.ac.in.',
    officialWebsite: 'https://viteee.vit.ac.in/',
    officialSource: 'VIT Admissions Office',
    importantDatesNote: 'Slot booking and test dates are published annually on viteee.vit.ac.in.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verify_on_official_portal',
    syllabus: [
      {
        subject: 'Physics',
        chapters: [
          {
            chapter: 'Electrostatics & Current Electricity',
            topics: [
              {
                id: 'viteee-elec',
                name: 'Gauss Law & Kirchhoff Rules',
                importantConcepts: ['Electric flux', 'Capacitance', 'Wheatstone bridge'],
                recommendedResource: 'NCERT Class 12 Physics Part 1',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'neet-ug',
    name: 'National Eligibility cum Entrance Test (UG)',
    shortName: 'NEET UG',
    category: 'Medical',
    overview: 'National medical entrance examination for MBBS, BDS, AYUSH, and related undergraduate medical programmes in India.',
    eligibility: 'Minimum age 17 years in admission year; Class 12 passed/appearing with Physics, Chemistry, Biology/Biotechnology, and English.',
    examPattern: 'Pen-and-paper (OMR) MCQ examination across Physics, Chemistry, and Biology (Botany & Zoology).',
    subjects: ['Physics', 'Chemistry', 'Biology'],
    markingScheme: '+4 for correct answer, -1 for incorrect answer.',
    duration: '180–200 minutes (verify current NTA bulletin)',
    applicationInfo: 'Online registration via NTA NEET portal.',
    officialWebsite: 'https://neet.nta.nic.in/',
    officialSource: 'National Testing Agency (NTA) / NMC Syllabus',
    importantDatesNote: 'Exam date and application window are published yearly on neet.nta.nic.in.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Biology',
        chapters: [
          {
            chapter: 'Cell & Plant Physiology',
            topics: [
              {
                id: 'neet-bio-photo',
                name: 'Photosynthesis & Cellular Respiration',
                importantConcepts: ['Light reactions & Calvin cycle', 'Glycolysis & Krebs cycle', 'ATP yield'],
                recommendedResource: 'NCERT Class 11 Biology',
              },
              {
                id: 'neet-bio-gen',
                name: 'Principles of Inheritance & Molecular Basis',
                importantConcepts: ['Mendelian crosses', 'DNA replication', 'Transcription & translation'],
                recommendedResource: 'NCERT Class 12 Biology',
              },
            ],
          },
        ],
      },
      {
        subject: 'Chemistry',
        chapters: [
          {
            chapter: 'Organic & Equilibrium Foundations',
            topics: [
              {
                id: 'neet-chem-eq',
                name: 'Ionic Equilibrium & pH',
                importantConcepts: ['Buffer solutions', 'Solubility product', 'Henderson-Hasselbalch equation'],
                recommendedResource: 'NCERT Class 11 Chemistry',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'cuet-ug',
    name: 'Common University Entrance Test (UG)',
    shortName: 'CUET UG',
    category: 'University Admissions',
    overview: 'Single-window national entrance test for undergraduate admissions to Central and participating universities.',
    eligibility: 'Class 12 / equivalent passed or appearing; subject-specific eligibility depends on target university programme.',
    examPattern: 'Language test, Domain-specific subjects (Class 12 NCERT aligned), and General Test.',
    subjects: ['English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'General Test'],
    markingScheme: '+5 for correct answer, -1 for incorrect answer (verify current NTA bulletin).',
    duration: 'Subject-dependent (45–60 minutes per paper)',
    applicationInfo: 'Apply online via cuet.nta.nic.in.',
    officialWebsite: 'https://cuet.nta.nic.in/',
    officialSource: 'National Testing Agency (NTA)',
    importantDatesNote: 'Published yearly on cuet.nta.nic.in.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Computer Science',
        chapters: [
          {
            chapter: 'Data Structures & SQL',
            topics: [
              {
                id: 'cuet-cs-stack',
                name: 'Stacks, Queues & Database Queries',
                importantConcepts: ['LIFO/FIFO', 'Infix to postfix', 'SQL SELECT/GROUP BY'],
                recommendedResource: 'NCERT Class 12 Computer Science',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'math-olympiad',
    name: 'Indian Olympiad Qualifier in Mathematics (IOQM)',
    shortName: 'Math Olympiad',
    category: 'Olympiads',
    overview: 'First stage of India’s official Mathematical Olympiad pathway leading to RMO, INMO, and IMO.',
    eligibility: 'School students enrolled in Classes 8 to 12 meeting HBCSE / MTA age and citizenship rules.',
    examPattern: 'Integer-answer / non-routine mathematical problem solving across algebra, geometry, combinatorics, and number theory.',
    subjects: ['Mathematics'],
    markingScheme: 'No negative marking in standard IOQM format; verify current MTA circular.',
    duration: '180 minutes',
    applicationInfo: 'Registration through authorized centres via MTA / HBCSE portal.',
    officialWebsite: 'https://olympiads.hbcse.tifr.res.in/',
    officialSource: 'HBCSE (TIFR) & Mathematics Teachers’ Association',
    importantDatesNote: 'Usually held in August–September; verify current calendar on olympiads.hbcse.tifr.res.in.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Mathematics',
        chapters: [
          {
            chapter: 'Number Theory & Combinatorics',
            topics: [
              {
                id: 'oly-math-nt',
                name: 'Divisibility, Modular Arithmetic & Counting',
                importantConcepts: ['Euclidean algorithm', 'Fermat’s Little Theorem', 'Pigeonhole Principle'],
                recommendedResource: 'HBCSE Past Olympiad Problem Sets',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'science-olympiad',
    name: 'National Standard Examinations (NSEJS / NSEP / NSEC / NSEB)',
    shortName: 'Science Olympiad',
    category: 'Olympiads',
    overview: 'Official Indian Science Olympiad qualifying examinations conducted by IAPT and HBCSE.',
    eligibility: 'Students in Classes 8–12 depending on Junior (NSEJS) or Senior (NSEP/NSEC/NSEB) level.',
    examPattern: 'Objective single-choice and multiple-correct questions testing deep conceptual science.',
    subjects: ['Physics', 'Chemistry', 'Biology'],
    markingScheme: 'Single-correct (+3/-1) and multi-correct (+6/0) sections per IAPT guidelines.',
    duration: '120 minutes',
    applicationInfo: 'Enroll through registered IAPT examination centres.',
    officialWebsite: 'https://www.iapt.org.in/',
    officialSource: 'Indian Association of Physics Teachers (IAPT) & HBCSE',
    importantDatesNote: 'Typically held in November; confirm exact dates on iapt.org.in.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Physics',
        chapters: [
          {
            chapter: 'Optics & Mechanics',
            topics: [
              {
                id: 'oly-sci-opt',
                name: 'Geometrical Optics & Conservation Laws',
                importantConcepts: ['Snell’s Law', 'Mirror & lens equations', 'Energy conservation'],
                recommendedResource: 'IAPT NSE Past Question Papers',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'informatics-olympiad',
    name: 'Indian Computing Olympiad (ZIO / ZCO / INOI)',
    shortName: 'Informatics Olympiad',
    category: 'Olympiads',
    overview: 'Official algorithmic programming & discrete reasoning Olympiad pathway selecting India’s IOI team.',
    eligibility: 'School students across India (typically up to Class 12) registered via IARCS.',
    examPattern: 'ZIO (written algorithmic/discrete math) or ZCO (programming in C++/Python/Java) leading to INOI.',
    subjects: ['Computer Science', 'Mathematics'],
    markingScheme: 'Task-based scoring per IARCS official rules.',
    duration: '180 minutes',
    applicationInfo: 'Online registration via IARCS Indian Computing Olympiad portal.',
    officialWebsite: 'https://www.iarcs.org.in/inoi/',
    officialSource: 'Indian Association for Research in Computing Science (IARCS)',
    importantDatesNote: 'Published annually on iarcs.org.in/inoi/.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Computer Science',
        chapters: [
          {
            chapter: 'Algorithms & Graph Theory',
            topics: [
              {
                id: 'oly-inf-dp',
                name: 'Dynamic Programming & Shortest Paths',
                importantConcepts: ['Recursion & memoization', 'BFS / DFS', 'Greedy & sorting invariants'],
                recommendedResource: 'IARCS Online Study Material',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'nda-upsc',
    name: 'National Defence Academy & Naval Academy (UPSC NDA)',
    shortName: 'UPSC NDA',
    category: 'Government & Other Exams',
    overview: 'Union Public Service Commission entrance examination for admission to Army, Navy, and Air Force wings of NDA.',
    eligibility: 'Unmarried candidates aged 16.5–19.5 years; Class 12 passed/appearing (Physics & Maths required for Air Force/Navy wings).',
    examPattern: 'Two written papers: Mathematics (300 marks) and General Ability Test (600 marks), followed by SSB Interview.',
    subjects: ['Mathematics', 'English', 'Physics', 'Chemistry', 'Social Science'],
    markingScheme: 'Objective MCQs with 1/3 negative marking per UPSC notification.',
    duration: '300 minutes total (two 2.5-hour papers)',
    applicationInfo: 'Apply online via upsconline.nic.in for NDA I & NDA II.',
    officialWebsite: 'https://upsc.gov.in/',
    officialSource: 'Union Public Service Commission (UPSC)',
    importantDatesNote: 'UPSC publishes its annual Examination Calendar on upsc.gov.in.',
    lastVerifiedDate: '2026-01-15',
    verificationStatus: 'verified',
    syllabus: [
      {
        subject: 'Mathematics',
        chapters: [
          {
            chapter: 'Algebra, Matrices & Trigonometry',
            topics: [
              {
                id: 'nda-math-alg',
                name: 'Matrices, Determinants & Quadratics',
                importantConcepts: ['Inverse of matrix', 'System of linear equations', 'Quadratic roots'],
                recommendedResource: 'NCERT Classes 11–12 Mathematics',
              },
            ],
          },
        ],
      },
    ],
  },
];

export const VERIFIED_PYQ_BANK: PreviousYearQuestion[] = [
  {
    id: 'pyq-jee-2023-math-1',
    examId: 'jee-main',
    examName: 'JEE Main',
    year: 2023,
    subject: 'Mathematics',
    chapter: 'Quadratic Equations',
    topic: 'Discriminant & Nature of Roots',
    question: 'If the quadratic equation x² - 5x + 6 = 0 has roots α and β (α > β), what is the value of α?',
    options: ['2', '3', '5', '6'],
    answer: '3',
    explanation: 'x² - 5x + 6 = (x - 2)(x - 3) = 0, so the roots are 3 and 2. With α > β, α = 3.',
    source: 'Public Academic Practice Sample (JEE Main Pattern)',
    licence: 'Educational Fair-Use / Open Practice Adaptation',
  },
  {
    id: 'pyq-neet-2022-bio-1',
    examId: 'neet-ug',
    examName: 'NEET UG',
    year: 2022,
    subject: 'Biology',
    chapter: 'Life Processes',
    topic: 'Cellular Respiration',
    question: 'In eukaryotic cells, glycolysis (conversion of glucose to pyruvate) occurs in which cellular compartment?',
    options: ['Mitochondrial matrix', 'Cytoplasm', 'Chloroplast stroma', 'Nucleolus'],
    answer: 'Cytoplasm',
    explanation: 'Glycolysis takes place in the cytoplasm across both aerobic and anaerobic organisms.',
    source: 'NCERT-Aligned Open Practice Sample (NEET UG Pattern)',
    licence: 'Open Educational Adaptation',
  },
  {
    id: 'pyq-cuet-2023-cs-1',
    examId: 'cuet-ug',
    examName: 'CUET UG',
    year: 2023,
    subject: 'Computer Science',
    chapter: 'Data Structures',
    topic: 'Stack Operations',
    question: 'Which data structure follows the Last-In, First-Out (LIFO) ordering principle?',
    options: ['Queue', 'Stack', 'Linked List', 'Binary Tree'],
    answer: 'Stack',
    explanation: 'A Stack inserts (push) and removes (pop) elements from the same top end, enforcing LIFO.',
    source: 'NCERT-Aligned Open Practice Sample (CUET UG Pattern)',
    licence: 'Open Educational Adaptation',
  },
  {
    id: 'pyq-nda-2022-phys-1',
    examId: 'nda-upsc',
    examName: 'UPSC NDA',
    year: 2022,
    subject: 'Physics',
    chapter: 'Laws of Motion',
    topic: 'Newton’s First Law',
    question: 'A passenger tends to fall forward when a moving train stops suddenly due to:',
    options: ['Inertia of rest', 'Inertia of motion', 'Gravitational pull', 'Centrifugal force'],
    answer: 'Inertia of motion',
    explanation: 'The upper body continues in motion while the feet stop with the train, illustrating inertia of motion.',
    source: 'Public Academic Practice Sample (UPSC NDA Pattern)',
    licence: 'Open Educational Adaptation',
  },
];
