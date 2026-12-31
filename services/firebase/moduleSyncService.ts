import type { FirestoreCollectionName } from './firestoreModels';
import { firestoreService } from './firestoreService';
import { MODULE_STORAGE_FOLDERS, type FirebaseStorageFolder } from './storageService';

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

export interface ModuleFirebaseMapping {
  primaryCollection: FirestoreCollectionName;
  storageFolder: FirebaseStorageFolder | null;
  serverAuthoritative: boolean;
}

export const MODULE_FIREBASE_MAP: Record<ObitoModuleKey, ModuleFirebaseMapping> = {
  dashboard: {
    primaryCollection: 'userProfiles',
    storageFolder: MODULE_STORAGE_FOLDERS.dashboard,
    serverAuthoritative: false,
  },
  curriculum: {
    primaryCollection: 'learningProgress',
    storageFolder: MODULE_STORAGE_FOLDERS.curriculum,
    serverAuthoritative: false,
  },
  'sharingan-ai': {
    primaryCollection: 'savedProjects',
    storageFolder: 'temporary-uploads',
    serverAuthoritative: false,
  },
  'obito-socrates': {
    primaryCollection: 'learningProgress',
    storageFolder: null,
    serverAuthoritative: false,
  },
  'kamui-library': {
    primaryCollection: 'savedProjects',
    storageFolder: MODULE_STORAGE_FOLDERS['kamui-library'],
    serverAuthoritative: false,
  },
  scrolls: {
    primaryCollection: 'savedProjects',
    storageFolder: MODULE_STORAGE_FOLDERS.scrolls,
    serverAuthoritative: false,
  },
  'shinobi-missions': {
    primaryCollection: 'missions',
    storageFolder: null,
    serverAuthoritative: false,
  },
  tsukuyomi: {
    primaryCollection: 'examResults',
    storageFolder: null,
    serverAuthoritative: true,
  },
  'hokage-exam': {
    primaryCollection: 'examResults',
    storageFolder: null,
    serverAuthoritative: true,
  },
  'training-ground': {
    primaryCollection: 'savedProjects',
    storageFolder: MODULE_STORAGE_FOLDERS['training-ground'],
    serverAuthoritative: false,
  },
  'shinobi-quest': {
    primaryCollection: 'learningProgress',
    storageFolder: MODULE_STORAGE_FOLDERS['shinobi-quest'],
    serverAuthoritative: false,
  },
  'shinobi-arcade': {
    primaryCollection: 'achievements',
    storageFolder: null,
    serverAuthoritative: true,
  },
  'rank-system': {
    primaryCollection: 'userRanks',
    storageFolder: MODULE_STORAGE_FOLDERS['rank-system'],
    serverAuthoritative: true,
  },
  leaderboards: {
    primaryCollection: 'userRanks',
    storageFolder: null,
    serverAuthoritative: true,
  },
  rinnegan: {
    primaryCollection: 'learningProgress',
    storageFolder: null,
    serverAuthoritative: false,
  },
  akatsuki: {
    primaryCollection: 'communityPosts',
    storageFolder: MODULE_STORAGE_FOLDERS.akatsuki,
    serverAuthoritative: false,
  },
};

export async function syncModuleStateToFirebase(
  moduleKey: ObitoModuleKey,
  uid: string,
  data: Record<string, unknown>
): Promise<{ synced: boolean; reason?: string }> {
  const mapping = MODULE_FIREBASE_MAP[moduleKey];
  if (mapping.serverAuthoritative) {
    return {
      synced: false,
      reason: 'Server-authoritative module must sync via validated backend API.',
    };
  }
  if (!firestoreService.isReady()) {
    return { synced: false, reason: 'Firestore client offline or unconfigured.' };
  }
  await firestoreService.setUserDoc(mapping.primaryCollection, `module_${moduleKey}_${uid}`, uid, {
    moduleKey,
    ...data,
  });
  return { synced: true };
}

export async function fetchModuleStateFromFirebase(
  moduleKey: ObitoModuleKey,
  uid: string
): Promise<Record<string, unknown> | null> {
  const mapping = MODULE_FIREBASE_MAP[moduleKey];
  if (!firestoreService.isReady()) {
    return null;
  }
  return firestoreService.getUserDoc(mapping.primaryCollection, `module_${moduleKey}_${uid}`);
}
