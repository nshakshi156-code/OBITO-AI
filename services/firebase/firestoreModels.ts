export const FIRESTORE_COLLECTIONS = [
  'users',
  'userProfiles',
  'learningProgress',
  'subjects',
  'chapters',
  'missions',
  'examResults',
  'achievements',
  'userRanks',
  'savedProjects',
  'notifications',
  'communityPosts',
  'userSettings',
  'gameForgeDocuments',
  'gameForgeGames',
  'gameForgeAttempts',
  'gameForgePreferences',
  'whiteboardLessons',
] as const;

export type FirestoreCollectionName = (typeof FIRESTORE_COLLECTIONS)[number];

export interface FirestoreUserDoc {
  uid: string;
  email: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export interface FirestoreUserProfileDoc {
  uid: string;
  educationLevel: string;
  educationBoard: string;
  subjects: string[];
  preferredLanguage: string;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface FirestoreLearningProgressDoc {
  id: string;
  uid: string;
  module: string;
  subject: string;
  chapterId: string;
  progressPercent: number;
  updatedAt: string;
}

export interface FirestoreMissionDoc {
  id: string;
  uid: string;
  title: string;
  subject: string;
  status: 'pending' | 'in_progress' | 'completed';
  dueDate: string;
  xpReward: number;
  updatedAt: string;
}

export interface FirestoreExamResultDoc {
  id: string;
  uid: string;
  examType: string;
  subject: string;
  score: number;
  total: number;
  accuracyPercent: number;
  submittedAt: string;
}

export interface FirestoreUserRankDoc {
  uid: string;
  totalXp: number;
  coins: number;
  level: number;
  rankName: string;
  currentStreak: number;
  updatedAt: string;
}

export interface FirestoreSavedProjectDoc {
  id: string;
  uid: string;
  labType: string;
  title: string;
  payload: Record<string, unknown>;
  updatedAt: string;
}
