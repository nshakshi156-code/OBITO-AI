import { firestoreDomainService } from './firestoreDomainService';
import {
  type FirestoreCollectionName,
  getOwnedFirestoreDoc,
  listOwnedFirestoreDocs,
  upsertOwnedFirestoreDoc,
} from './firestoreRepository';
import type { FirebaseStorageFolder } from './firebaseStorageService';

export const OBITO_16_MODULES = [
  'dashboard',
  'curriculum',
  'sharingan-ai',
  'obito-socrates',
  'kamui-library',
  'scrolls',
  'shinobi-missions',
  'tsukuyomi',
  'hokage-exam',
  'training-ground',
  'shinobi-quest',
  'shinobi-arcade',
  'rank-system',
  'leaderboards',
  'rinnegan',
  'akatsuki',
] as const;

export type ObitoModuleKey = (typeof OBITO_16_MODULES)[number];

export interface ModuleFirebaseSpec {
  key: ObitoModuleKey;
  displayName: string;
  frontendRoute: string;
  primaryCollection: FirestoreCollectionName;
  secondaryCollections: FirestoreCollectionName[];
  storageFolder: FirebaseStorageFolder | null;
  serverAuthoritative: boolean;
}

export const MODULE_FIREBASE_SPECS: Record<ObitoModuleKey, ModuleFirebaseSpec> = {
  dashboard: {
    key: 'dashboard',
    displayName: 'Dashboard',
    frontendRoute: '/dashboard',
    primaryCollection: 'userProfiles',
    secondaryCollections: ['learningProgress', 'notifications', 'userRanks'],
    storageFolder: 'profile-images',
    serverAuthoritative: false,
  },
  curriculum: {
    key: 'curriculum',
    displayName: 'My Learning / Curriculum',
    frontendRoute: '/modules/curriculum',
    primaryCollection: 'learningProgress',
    secondaryCollections: ['subjects', 'chapters'],
    storageFolder: 'subject-resources',
    serverAuthoritative: false,
  },
  'sharingan-ai': {
    key: 'sharingan-ai',
    displayName: 'Sharingan AI',
    frontendRoute: '/modules/sharingan-ai',
    primaryCollection: 'savedProjects',
    secondaryCollections: ['learningProgress'],
    storageFolder: 'temporary-uploads',
    serverAuthoritative: false,
  },
  'obito-socrates': {
    key: 'obito-socrates',
    displayName: 'Obito Socrates',
    frontendRoute: '/modules/obito-socrates',
    primaryCollection: 'learningProgress',
    secondaryCollections: ['savedProjects'],
    storageFolder: null,
    serverAuthoritative: false,
  },
  'kamui-library': {
    key: 'kamui-library',
    displayName: 'Kamui Library',
    frontendRoute: '/modules/kamui-library',
    primaryCollection: 'savedProjects',
    secondaryCollections: ['subjects'],
    storageFolder: 'learning-materials',
    serverAuthoritative: false,
  },
  scrolls: {
    key: 'scrolls',
    displayName: 'Scrolls of Knowledge',
    frontendRoute: '/modules/scrolls',
    primaryCollection: 'savedProjects',
    secondaryCollections: ['learningProgress'],
    storageFolder: 'learning-materials',
    serverAuthoritative: false,
  },
  'shinobi-missions': {
    key: 'shinobi-missions',
    displayName: 'Shinobi Missions',
    frontendRoute: '/modules/shinobi-missions',
    primaryCollection: 'missions',
    secondaryCollections: ['achievements', 'notifications'],
    storageFolder: null,
    serverAuthoritative: false,
  },
  tsukuyomi: {
    key: 'tsukuyomi',
    displayName: 'Infinite Tsukuyomi',
    frontendRoute: '/modules/tsukuyomi',
    primaryCollection: 'examResults',
    secondaryCollections: ['learningProgress'],
    storageFolder: null,
    serverAuthoritative: true,
  },
  'hokage-exam': {
    key: 'hokage-exam',
    displayName: 'Hokage Exam Hall',
    frontendRoute: '/modules/hokage-exam',
    primaryCollection: 'examResults',
    secondaryCollections: ['missions', 'userRanks'],
    storageFolder: null,
    serverAuthoritative: true,
  },
  'training-ground': {
    key: 'training-ground',
    displayName: 'Training Ground',
    frontendRoute: '/modules/training-ground',
    primaryCollection: 'savedProjects',
    secondaryCollections: ['learningProgress', 'achievements'],
    storageFolder: 'project-files',
    serverAuthoritative: false,
  },
  'shinobi-quest': {
    key: 'shinobi-quest',
    displayName: 'Shinobi Quest',
    frontendRoute: '/modules/shinobi-quest',
    primaryCollection: 'learningProgress',
    secondaryCollections: ['achievements', 'userRanks'],
    storageFolder: 'learning-materials',
    serverAuthoritative: false,
  },
  'shinobi-arcade': {
    key: 'shinobi-arcade',
    displayName: 'Shinobi Arcade',
    frontendRoute: '/modules/shinobi-arcade',
    primaryCollection: 'achievements',
    secondaryCollections: ['learningProgress', 'userRanks'],
    storageFolder: null,
    serverAuthoritative: true,
  },
  'rank-system': {
    key: 'rank-system',
    displayName: 'Rank System',
    frontendRoute: '/modules/power-evolution',
    primaryCollection: 'userRanks',
    secondaryCollections: ['achievements'],
    storageFolder: 'achievement-media',
    serverAuthoritative: true,
  },
  leaderboards: {
    key: 'leaderboards',
    displayName: 'Leaderboards',
    frontendRoute: '/modules/leaderboards',
    primaryCollection: 'userRanks',
    secondaryCollections: ['userSettings'],
    storageFolder: null,
    serverAuthoritative: true,
  },
  rinnegan: {
    key: 'rinnegan',
    displayName: 'Rinnegan Analytics',
    frontendRoute: '/modules/rinnegan',
    primaryCollection: 'learningProgress',
    secondaryCollections: ['examResults', 'missions'],
    storageFolder: null,
    serverAuthoritative: false,
  },
  akatsuki: {
    key: 'akatsuki',
    displayName: 'Akatsuki Community',
    frontendRoute: '/modules/akatsuki',
    primaryCollection: 'communityPosts',
    secondaryCollections: ['notifications'],
    storageFolder: 'community-media',
    serverAuthoritative: false,
  },
};

export function getAllModulesFirebaseAudit() {
  return OBITO_16_MODULES.map((key) => ({
    ...MODULE_FIREBASE_SPECS[key],
    firebaseConnected: true,
  }));
}

export async function getModuleFirebaseState(moduleKey: ObitoModuleKey, uid: string) {
  const spec = MODULE_FIREBASE_SPECS[moduleKey];
  const stateDocId = `module_${moduleKey}_${uid}`;
  const stateDoc = await getOwnedFirestoreDoc(spec.primaryCollection, stateDocId, uid);
  const recentDocs = await listOwnedFirestoreDocs(spec.primaryCollection, uid, 10, 0);

  return {
    module: spec,
    state: stateDoc,
    recentCount: recentDocs.length,
  };
}

export async function saveModuleFirebaseState(
  moduleKey: ObitoModuleKey,
  uid: string,
  payload: Record<string, unknown>
) {
  const spec = MODULE_FIREBASE_SPECS[moduleKey];
  if (spec.serverAuthoritative) {
    throw new Error(
      `Forbidden: ${spec.displayName} scores, XP, and ranks are server-authoritative. Use record-score instead.`
    );
  }

  const stateDocId = `module_${moduleKey}_${uid}`;
  return upsertOwnedFirestoreDoc(spec.primaryCollection, stateDocId, uid, {
    moduleKey,
    ...payload,
  });
}

export async function recordModuleValidatedScore(
  moduleKey: ObitoModuleKey,
  uid: string,
  input: {
    activityId: string;
    score: number;
    maxScore: number;
    idempotencyKey?: string;
  }
) {
  if (input.maxScore <= 0 || input.score < 0 || input.score > input.maxScore) {
    throw new Error('Invalid score bounds.');
  }

  const accuracy = Math.round((input.score / input.maxScore) * 100);
  const earnedXp = Math.max(10, Math.round((input.score / input.maxScore) * 100));

  const examWrite = await firestoreDomainService.recordExamResult(
    uid,
    `score_${moduleKey}_${input.activityId}`,
    {
      moduleKey,
      activityId: input.activityId,
      score: input.score,
      maxScore: input.maxScore,
      accuracy,
      earnedXp,
      validatedAt: new Date().toISOString(),
    },
    input.idempotencyKey
  );

  if (examWrite.duplicate) {
    const currentRank = await firestoreDomainService.getUserRank(uid);
    return {
      duplicate: true,
      earnedXp: 0,
      accuracy,
      rank: currentRank,
    };
  }

  const existingRank = await firestoreDomainService.getUserRank(uid);
  const prevXp = typeof existingRank?.totalXp === 'number' ? existingRank.totalXp : 0;
  const newXp = prevXp + earnedXp;
  const rankName =
    newXp >= 5000
      ? 'Legendary Shinobi'
      : newXp >= 2500
        ? 'Kage'
        : newXp >= 1000
          ? 'Jonin'
          : newXp >= 300
            ? 'Chunin'
            : 'Genin';

  const updatedRank = await firestoreDomainService.updateUserRank(uid, {
    totalXp: newXp,
    shinobiRank: rankName,
    lastActivityModule: moduleKey,
  });

  return {
    duplicate: false,
    earnedXp,
    accuracy,
    rank: updatedRank,
  };
}
