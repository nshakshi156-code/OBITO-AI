export const EDUCATION_LEVELS = [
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
  'Undergraduate / College',
  'Competitive / Self-Learner',
] as const;

export const EDUCATION_BOARDS = [
  'CBSE',
  'ICSE',
  'Tamil Nadu State Board',
  'Other State Boards',
  'Other / International',
] as const;

export function getSubjectsForLevel(level: string): string[] {
  const gradeMatch = /^Grade (\d+)$/.exec(level);
  const gradeNum = gradeMatch ? Number(gradeMatch[1]) : 12;

  if (gradeNum <= 5) {
    return [
      'Mathematics',
      'Science',
      'English',
      'Environmental Studies',
      'Computer Basics',
      'General Knowledge',
      'Other',
    ];
  }

  if (gradeNum <= 10) {
    return [
      'Mathematics',
      'Physics',
      'Chemistry',
      'Biology',
      'English',
      'Computer Science',
      'Social Science',
      'Second Language',
      'Other',
    ];
  }

  return [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'Computer Science',
    'English',
    'Economics',
    'Accountancy / Commerce',
    'Social Science',
    'Other',
  ];
}

export const LEARNING_GOALS = [
  'Improve school performance',
  'Prepare for school examinations',
  'Build strong fundamentals',
  'Prepare for competitive examinations',
  'Improve problem-solving skills',
  'Learn through interactive activities',
] as const;

export const EXAM_INTERESTS = [
  'JEE',
  'NEET',
  'CUET',
  'Olympiads',
  'Other entrance examinations',
  'Not interested yet',
] as const;

export const PREFERRED_LANGUAGES = [
  'English',
  'Tamil',
  'Hindi',
  'Telugu',
  'Other',
] as const;

export const LEARNING_STYLES = [
  'Learning through explanations',
  'Learning through quizzes',
  'Learning through visual examples',
  'Learning through guided questions',
] as const;

export const STUDY_REMINDERS = [
  'Morning (7:00 AM)',
  'Afternoon (4:00 PM)',
  'Evening (7:00 PM)',
  'Night (9:00 PM)',
  'Off',
] as const;
