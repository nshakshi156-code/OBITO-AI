import { getApps } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

import { getFirebaseAdminStatus } from './firebaseAdminService';
import { claimOrChangeUsername } from './usernameService';

export interface StudentProfileDoc {
  uid: string;
  fullName: string;
  displayName: string;
  username: string | null;
  normalizedUsername: string | null;
  classGrade: string;
  schoolName?: string;
  educationBoard?: string;
  dateOfBirth?: string;
  country?: string;
  preferredLanguage: string;
  favouriteSubjects: string[];
  learningGoals: string[];
  photoURL: string | null;
  onboardingCompleted: boolean;
  profileCreatedAt: string;
  profileUpdatedAt: string;
}

export interface StudentProfileUpdateInput {
  fullName?: string;
  displayName?: string;
  classGrade?: string;
  preferredLanguage?: string;
  schoolName?: string;
  educationBoard?: string;
  dateOfBirth?: string;
  country?: string;
  favouriteSubjects?: string[];
  learningGoals?: string[];
  photoURL?: string | null;
}

export interface CompleteOnboardingInput {
  fullName: string;
  displayName?: string;
  classGrade: string;
  preferredLanguage: string;
  username?: string;
  schoolName?: string;
  educationBoard?: string;
  dateOfBirth?: string;
  country?: string;
  favouriteSubjects?: string[];
  learningGoals?: string[];
  photoURL?: string | null;
}

export class StudentProfileError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = 'PROFILE_ERROR') {
    super(message);
    this.name = 'StudentProfileError';
    this.status = status;
    this.code = code;
  }
}

export interface IStudentProfileStore {
  getProfile(uid: string): Promise<StudentProfileDoc | null>;
  upsertProfile(uid: string, doc: StudentProfileDoc, useServerTimestamp?: boolean): Promise<StudentProfileDoc>;
}

const memoryProfiles = new Map<string, StudentProfileDoc>();

const memoryStore: IStudentProfileStore = {
  async getProfile(uid) {
    return memoryProfiles.get(uid) ?? null;
  },
  async upsertProfile(uid, doc) {
    const existing = memoryProfiles.get(uid);
    const merged: StudentProfileDoc = {
      ...(existing ?? {}),
      ...doc,
      uid,
      profileCreatedAt: existing?.profileCreatedAt || doc.profileCreatedAt,
    };
    memoryProfiles.set(uid, merged);
    return merged;
  },
};

function createLiveFirestoreProfileStore(): IStudentProfileStore | null {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !getApps().length) {
    return null;
  }

  const db = getFirestore();
  return {
    async getProfile(uid) {
      const snap = await db.collection('users').doc(uid).get();
      if (!snap.exists) return null;
      const data = snap.data() as Record<string, unknown>;
      return normalizeProfileDoc(uid, data);
    },
    async upsertProfile(uid, doc, useServerTimestamp = true) {
      const ref = db.collection('users').doc(uid);
      const existingSnap = await ref.get();
      const payload: Record<string, unknown> = {
        ...doc,
        uid,
      };
      // Optional fields may be absent on first save. Keep explicit nulls and empty arrays.
      for (const key of Object.keys(payload)) {
        if (payload[key] === undefined) delete payload[key];
      }
      if (useServerTimestamp) {
        payload.profileUpdatedAt = FieldValue.serverTimestamp();
        if (!existingSnap.exists) {
          payload.profileCreatedAt = FieldValue.serverTimestamp();
        } else {
          delete payload.profileCreatedAt;
        }
      }
      await ref.set(payload, { merge: true });
      const updatedSnap = await ref.get();
      return normalizeProfileDoc(uid, (updatedSnap.data() as Record<string, unknown>) || payload);
    },
  };
}

let customProfileStore: IStudentProfileStore | null = null;

export function setStudentProfileStoreForTests(store: IStudentProfileStore | null): void {
  customProfileStore = store;
}

export function resetStudentProfileMemoryStoreForTests(): void {
  memoryProfiles.clear();
}

function getProfileStore(): IStudentProfileStore {
  if (customProfileStore) return customProfileStore;
  const live = createLiveFirestoreProfileStore();
  if (live) return live;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return memoryStore;
  throw new StudentProfileError('Profile storage is unavailable. Please retry later.', 503, 'PROFILE_STORAGE_UNAVAILABLE');
}

function toIsoString(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.length > 0) return value;
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return fallback;
}

function normalizeProfileDoc(uid: string, raw: Record<string, unknown>): StudentProfileDoc {
  const now = new Date().toISOString();
  const fullName = typeof raw.fullName === 'string' ? raw.fullName : 'Shinobi Student';
  return {
    uid,
    fullName,
    displayName: typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName
      : fullName,
    username: typeof raw.username === 'string' ? raw.username : null,
    normalizedUsername: typeof raw.normalizedUsername === 'string' ? raw.normalizedUsername : null,
    classGrade: typeof raw.classGrade === 'string' ? raw.classGrade : '',
    schoolName: typeof raw.schoolName === 'string' && raw.schoolName ? raw.schoolName : undefined,
    educationBoard: typeof raw.educationBoard === 'string' && raw.educationBoard ? raw.educationBoard : undefined,
    dateOfBirth: typeof raw.dateOfBirth === 'string' && raw.dateOfBirth ? raw.dateOfBirth : undefined,
    country: typeof raw.country === 'string' && raw.country ? raw.country : undefined,
    preferredLanguage: typeof raw.preferredLanguage === 'string' && raw.preferredLanguage ? raw.preferredLanguage : 'English',
    favouriteSubjects: Array.isArray(raw.favouriteSubjects)
      ? raw.favouriteSubjects.filter((s): s is string => typeof s === 'string')
      : [],
    learningGoals: Array.isArray(raw.learningGoals)
      ? raw.learningGoals.filter((s): s is string => typeof s === 'string')
      : [],
    photoURL: typeof raw.photoURL === 'string' && raw.photoURL ? raw.photoURL : null,
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    profileCreatedAt: toIsoString(raw.profileCreatedAt, now),
    profileUpdatedAt: toIsoString(raw.profileUpdatedAt, now),
  };
}

export async function getStudentProfile(uid: string): Promise<StudentProfileDoc | null> {
  if (!uid.trim()) {
    throw new StudentProfileError('Authenticated user ID is required.', 401, 'UNAUTHORIZED');
  }
  return getProfileStore().getProfile(uid.trim());
}

export async function updateStudentProfile(
  uid: string,
  updates: StudentProfileUpdateInput
): Promise<StudentProfileDoc> {
  if (!uid.trim()) {
    throw new StudentProfileError('Authenticated user ID is required.', 401, 'UNAUTHORIZED');
  }

  const store = getProfileStore();
  const existing = await store.getProfile(uid.trim());
  const now = new Date().toISOString();

  const base: StudentProfileDoc = existing ?? {
    uid: uid.trim(),
    fullName: updates.fullName?.trim() || 'Shinobi Student',
    displayName: updates.displayName?.trim() || updates.fullName?.trim() || 'Shinobi Student',
    username: null,
    normalizedUsername: null,
    classGrade: updates.classGrade?.trim() || '',
    preferredLanguage: updates.preferredLanguage?.trim() || 'English',
    favouriteSubjects: [],
    learningGoals: [],
    photoURL: null,
    onboardingCompleted: false,
    profileCreatedAt: now,
    profileUpdatedAt: now,
  };

  const next: StudentProfileDoc = {
    ...base,
    ...(updates.fullName !== undefined ? { fullName: updates.fullName.trim() } : {}),
    ...(updates.displayName !== undefined ? { displayName: updates.displayName.trim() } : {}),
    ...(updates.classGrade !== undefined ? { classGrade: updates.classGrade.trim() } : {}),
    ...(updates.preferredLanguage !== undefined
      ? { preferredLanguage: updates.preferredLanguage.trim() }
      : {}),
    ...(updates.schoolName !== undefined
      ? { schoolName: updates.schoolName.trim() || undefined }
      : {}),
    ...(updates.educationBoard !== undefined
      ? { educationBoard: updates.educationBoard.trim() || undefined }
      : {}),
    ...(updates.dateOfBirth !== undefined
      ? { dateOfBirth: updates.dateOfBirth.trim() || undefined }
      : {}),
    ...(updates.country !== undefined ? { country: updates.country.trim() || undefined } : {}),
    ...(updates.favouriteSubjects !== undefined
      ? { favouriteSubjects: updates.favouriteSubjects }
      : {}),
    ...(updates.learningGoals !== undefined ? { learningGoals: updates.learningGoals } : {}),
    ...(updates.photoURL !== undefined ? { photoURL: updates.photoURL } : {}),
    profileUpdatedAt: now,
  };

  return store.upsertProfile(uid.trim(), next, true);
}

export async function completeStudentOnboarding(
  uid: string,
  input: CompleteOnboardingInput
): Promise<StudentProfileDoc> {
  if (!uid.trim()) {
    throw new StudentProfileError('Authenticated user ID is required.', 401, 'UNAUTHORIZED');
  }

  const cleanUid = uid.trim();
  const store = getProfileStore();
  const existing = await store.getProfile(cleanUid);
  const now = new Date().toISOString();

  let username = existing?.username ?? null;
  let normalizedUsername = existing?.normalizedUsername ?? null;

  if (!normalizedUsername && input.username && input.username.trim().length > 0) {
    const claimed = await claimOrChangeUsername({
      uid: cleanUid,
      rawUsername: input.username.trim(),
    });
    username = claimed.username;
    normalizedUsername = claimed.normalizedUsername;
  }

  const doc: StudentProfileDoc = {
    uid: cleanUid,
    fullName: input.fullName.trim(),
    displayName: input.displayName?.trim() || input.fullName.trim(),
    username,
    normalizedUsername,
    classGrade: input.classGrade.trim(),
    preferredLanguage: input.preferredLanguage.trim(),
    schoolName: input.schoolName?.trim() || existing?.schoolName,
    educationBoard: input.educationBoard?.trim() || existing?.educationBoard,
    dateOfBirth: input.dateOfBirth?.trim() || existing?.dateOfBirth,
    country: input.country?.trim() || existing?.country,
    favouriteSubjects: input.favouriteSubjects ?? existing?.favouriteSubjects ?? [],
    learningGoals: input.learningGoals ?? existing?.learningGoals ?? [],
    photoURL: input.photoURL !== undefined ? input.photoURL : existing?.photoURL ?? null,
    onboardingCompleted: true,
    profileCreatedAt: existing?.profileCreatedAt || now,
    profileUpdatedAt: now,
  };

  return store.upsertProfile(cleanUid, doc, true);
}
