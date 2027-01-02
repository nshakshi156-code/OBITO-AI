import { firestoreService } from './firestoreService';
import { getCurrentFirebaseUser } from './firebaseAuth';
import { loadPersistedSession, savePersistedSession } from './nativeSessionPersistence';
import { useAppStore } from '@/stores/useAppStore';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:4000/api';

export interface StudentProfilePayload {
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

export interface StudentProfileApiResponse {
  studentProfile: StudentProfilePayload | null;
  onboardingCompleted: boolean;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 4500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new TypeError('Request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallbackValue?: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve, reject) => {
        timer = setTimeout(() => {
          if (fallbackValue !== undefined) {
            resolve(fallbackValue);
          } else {
            reject(new Error('Operation timed out'));
          }
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const text = await response.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const message =
      (typeof data?.message === 'string' && data.message) ||
      (typeof data?.error === 'string' && data.error) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return (data ?? {}) as T;
}

async function resolveBearerToken(explicitToken?: string): Promise<string | undefined> {
  if (explicitToken) return explicitToken;
  const { getFirebaseIdToken } = await import('./firebaseAuth');
  return (await getFirebaseIdToken()) ?? undefined;
}

function shouldUseFirestoreFallback(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    message.includes('internal server error') ||
    message.includes('authentication required') ||
    message.includes('session is invalid') ||
    message.includes('session has expired') ||
    message.includes('failed to fetch') ||
    message.includes('status 401') ||
    message.includes('status 403')
  );
}

export async function fetchStudentProfile(token?: string): Promise<StudentProfileApiResponse> {
  const authToken = await resolveBearerToken(token);
  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}/profile`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
    });
    return await parseJsonOrThrow<StudentProfileApiResponse>(response);
  } catch (error) {
    if (!shouldUseFirestoreFallback(error) || !firestoreService.isReady()) throw error;
    const uid = getCurrentFirebaseUser()?.uid;
    if (!uid) throw error;
    const raw = await withTimeout(
      firestoreService.getUserDoc<Record<string, unknown>>('users', uid),
      6000
    );
    if (!raw) return { studentProfile: null, onboardingCompleted: false };
    const now = new Date().toISOString();
    const fullName = typeof raw.fullName === 'string' ? raw.fullName : 'Shinobi Student';
    const studentProfile: StudentProfilePayload = {
      uid,
      fullName,
      displayName: typeof raw.displayName === 'string' ? raw.displayName : fullName,
      username: typeof raw.username === 'string' ? raw.username : null,
      normalizedUsername: typeof raw.normalizedUsername === 'string' ? raw.normalizedUsername : null,
      classGrade: typeof raw.classGrade === 'string' ? raw.classGrade : '',
      schoolName: typeof raw.schoolName === 'string' ? raw.schoolName : undefined,
      educationBoard: typeof raw.educationBoard === 'string' ? raw.educationBoard : undefined,
      dateOfBirth: typeof raw.dateOfBirth === 'string' ? raw.dateOfBirth : undefined,
      country: typeof raw.country === 'string' ? raw.country : undefined,
      preferredLanguage: typeof raw.preferredLanguage === 'string' ? raw.preferredLanguage : 'English',
      favouriteSubjects: Array.isArray(raw.favouriteSubjects)
        ? raw.favouriteSubjects.filter((item): item is string => typeof item === 'string')
        : [],
      learningGoals: Array.isArray(raw.learningGoals)
        ? raw.learningGoals.filter((item): item is string => typeof item === 'string')
        : [],
      photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : null,
      onboardingCompleted: raw.onboardingCompleted === true,
      profileCreatedAt: typeof raw.profileCreatedAt === 'string' ? raw.profileCreatedAt : now,
      profileUpdatedAt: typeof raw.profileUpdatedAt === 'string' ? raw.profileUpdatedAt : now,
    };
    return {
      studentProfile,
      onboardingCompleted: studentProfile.onboardingCompleted,
    };
  }
}

export async function updateStudentProfileApi(
  updates: Partial<{
    fullName: string;
    displayName: string;
    classGrade: string;
    preferredLanguage: string;
    schoolName: string;
    educationBoard: string;
    dateOfBirth: string;
    country: string;
    favouriteSubjects: string[];
    learningGoals: string[];
    photoURL: string | null;
  }>,
  token?: string
): Promise<{ studentProfile: StudentProfilePayload }> {
  const authToken = await resolveBearerToken(token);
  try {
    const response = await fetch(`${API_BASE_URL}/profile`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify(updates),
    });
    return await parseJsonOrThrow<{ studentProfile: StudentProfilePayload }>(response);
  } catch (error) {
    if (!shouldUseFirestoreFallback(error) || !firestoreService.isReady()) throw error;
    const uid = getCurrentFirebaseUser()?.uid;
    if (!uid) throw error;
    let existing: Record<string, unknown> | null = null;
    try {
      existing = await firestoreService.getUserDoc<Record<string, unknown>>('users', uid);
    } catch {
      existing = null;
    }
    const now = new Date().toISOString();
    const merged: Record<string, unknown> = {
      ...(existing ?? {}),
      ...updates,
      uid,
      profileCreatedAt:
        typeof existing?.profileCreatedAt === 'string' ? existing.profileCreatedAt : now,
      profileUpdatedAt: now,
    };
    await firestoreService.setUserDoc('users', uid, uid, merged);
    const fullName =
      typeof merged.fullName === 'string' ? merged.fullName : 'Shinobi Student';
    const studentProfile: StudentProfilePayload = {
      uid,
      fullName,
      displayName:
        typeof merged.displayName === 'string' ? merged.displayName : fullName,
      username: typeof merged.username === 'string' ? merged.username : null,
      normalizedUsername:
        typeof merged.normalizedUsername === 'string' ? merged.normalizedUsername : null,
      classGrade: typeof merged.classGrade === 'string' ? merged.classGrade : '',
      schoolName: typeof merged.schoolName === 'string' ? merged.schoolName : undefined,
      educationBoard:
        typeof merged.educationBoard === 'string' ? merged.educationBoard : undefined,
      dateOfBirth: typeof merged.dateOfBirth === 'string' ? merged.dateOfBirth : undefined,
      country: typeof merged.country === 'string' ? merged.country : undefined,
      preferredLanguage:
        typeof merged.preferredLanguage === 'string' ? merged.preferredLanguage : 'English',
      favouriteSubjects: Array.isArray(merged.favouriteSubjects)
        ? merged.favouriteSubjects.filter((item): item is string => typeof item === 'string')
        : [],
      learningGoals: Array.isArray(merged.learningGoals)
        ? merged.learningGoals.filter((item): item is string => typeof item === 'string')
        : [],
      photoURL: typeof merged.photoURL === 'string' ? merged.photoURL : null,
      onboardingCompleted: Boolean(merged.onboardingCompleted),
      profileCreatedAt: String(merged.profileCreatedAt),
      profileUpdatedAt: now,
    };
    return { studentProfile };
  }
}

export async function completeStudentOnboardingApi(
  payload: {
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
  },
  token?: string
): Promise<{ studentProfile: StudentProfilePayload; onboardingCompleted: boolean; nextRoute: '/dashboard' }> {
  const initialUid = getCurrentFirebaseUser()?.uid;
  let receivedResponse = false;
  const authToken = await resolveBearerToken(token);
  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}/profile/onboarding`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify(payload),
    }, 15000);
    receivedResponse = true;
    const result = await parseJsonOrThrow<{
      studentProfile: StudentProfilePayload;
      onboardingCompleted: boolean;
      nextRoute: '/dashboard';
    }>(response);
    if (!result.studentProfile?.uid || result.onboardingCompleted !== true ||
        result.studentProfile.onboardingCompleted !== true ||
        initialUid !== getCurrentFirebaseUser()?.uid ||
        (initialUid && result.studentProfile.uid !== initialUid)) {
      throw new Error('Could not confirm the profile for this account. Please retry.');
    }
    if (initialUid) {
      const profile = result.studentProfile;
      await savePersistedSession({
        uid: initialUid, email: getCurrentFirebaseUser()?.email ?? null,
        displayName: profile.displayName, fullName: profile.fullName,
        username: profile.normalizedUsername || profile.username,
        photoURL: profile.photoURL, onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      });
    }
    return result;
  } catch (error) {
    // Never bypass an explicit backend rejection or username reservation.
    if (receivedResponse || !(error instanceof TypeError)) throw error;
    if (!firestoreService.isReady()) throw new TypeError('Profile server unreachable. Check the connection and retry.');
    const uid = getCurrentFirebaseUser()?.uid;
    if (!uid || uid !== initialUid) throw error;
    let existing: Record<string, unknown> | null = null;
    try {
      existing = await withTimeout(
        firestoreService.getUserDoc<Record<string, unknown>>('users', uid),
        6000,
        null
      );
    } catch {
      existing = null;
    }
    const requested = payload.username?.trim().toLowerCase();
    const reserved = existing?.normalizedUsername ?? existing?.username;
    if (requested && (typeof reserved !== 'string' || reserved.toLowerCase() !== requested)) {
      throw new TypeError('The profile server could not confirm your username. Keep this screen open and retry when connected.');
    }
    const now = new Date().toISOString();
    const fullName = payload.fullName.trim();
    const merged: Record<string, unknown> = {
      // setUserDoc merges fields. Avoid writing a stale copy of the entire user document.
      uid,
      fullName,
      displayName: payload.displayName?.trim() || fullName,
      classGrade: payload.classGrade,
      preferredLanguage: payload.preferredLanguage,
      schoolName: payload.schoolName,
      educationBoard: payload.educationBoard,
      dateOfBirth: payload.dateOfBirth,
      country: payload.country,
      favouriteSubjects: payload.favouriteSubjects ?? [],
      learningGoals: payload.learningGoals ?? [],
      photoURL: payload.photoURL ?? null,
      onboardingCompleted: true,
      profileCreatedAt:
        typeof existing?.profileCreatedAt === 'string' ? existing.profileCreatedAt : now,
      profileUpdatedAt: now,
    };
    if (!existing) delete merged.profileCreatedAt;
    const confirmed = await withTimeout(
      firestoreService.setUserDoc('users', uid, uid, merged), 20000, false
    );
    if (!confirmed || getCurrentFirebaseUser()?.uid !== uid) {
      throw new Error('Firebase has not confirmed the save. Keep this screen open, check your connection and retry.');
    }
    const studentProfile: StudentProfilePayload = {
      uid,
      fullName,
      displayName: String(merged.displayName),
      username: typeof existing?.username === 'string' ? existing.username : payload.username ?? null,
      normalizedUsername:
        typeof existing?.normalizedUsername === 'string'
          ? existing.normalizedUsername
          : payload.username?.trim().toLowerCase() ?? null,
      classGrade: payload.classGrade,
      schoolName: payload.schoolName,
      educationBoard: payload.educationBoard,
      dateOfBirth: payload.dateOfBirth,
      country: payload.country,
      preferredLanguage: payload.preferredLanguage,
      favouriteSubjects: payload.favouriteSubjects ?? [],
      learningGoals: payload.learningGoals ?? [],
      photoURL: payload.photoURL ?? null,
      onboardingCompleted: true,
      profileCreatedAt: String(merged.profileCreatedAt ?? now),
      profileUpdatedAt: now,
    };
    await savePersistedSession({
      uid,
      email: getCurrentFirebaseUser()?.email ?? null,
      displayName: studentProfile.displayName,
      fullName: studentProfile.fullName,
      username: studentProfile.normalizedUsername || studentProfile.username,
      photoURL: studentProfile.photoURL,
      onboardingCompleted: true,
      updatedAt: now,
    });
    return { studentProfile, onboardingCompleted: true, nextRoute: '/dashboard' };
  }
}

export async function resolveAuthenticatedHomeRoute(
  uid?: string
): Promise<'/welcome' | '/onboarding' | '/retry'> {
  const applyProfileToStore = (profile: {
    fullName?: string;
    displayName?: string | null;
    username?: string | null;
    normalizedUsername?: string | null;
    photoURL?: string | null;
    classGrade?: string;
    educationBoard?: string;
    schoolName?: string;
    country?: string;
    preferredLanguage?: string;
    onboardingCompleted?: boolean;
  }) => {
    const completed = profile.onboardingCompleted === true;
    useAppStore.setState((state) => ({
      onboardingCompleted: completed,
      student: {
        ...state.student,
        fullName: profile.fullName || state.student.fullName,
        displayName: profile.displayName || profile.fullName || state.student.displayName,
        username: profile.normalizedUsername || profile.username || state.student.username,
        photoURL: profile.photoURL !== undefined ? profile.photoURL : state.student.photoURL,
        classGrade: profile.classGrade || state.student.classGrade,
        educationBoard: profile.educationBoard || state.student.educationBoard,
        schoolName: profile.schoolName || state.student.schoolName,
        country: profile.country || state.student.country,
        preferredLanguage: profile.preferredLanguage || state.student.preferredLanguage,
      },
    }));
    return completed;
  };

  const currentUid = uid ?? getCurrentFirebaseUser()?.uid;
  if (!currentUid) return '/retry';
  const isCurrent = () => getCurrentFirebaseUser()?.uid === currentUid;
  if (!isCurrent()) return '/retry';

  type RestoredProfile = Parameters<typeof applyProfileToStore>[0];
  const restore = async (profile: RestoredProfile): Promise<'/welcome' | '/retry'> => {
    if (!isCurrent()) return '/retry';
    applyProfileToStore(profile);
    await savePersistedSession({
      uid: currentUid,
      email: getCurrentFirebaseUser()?.email ?? null,
      displayName: profile.displayName ?? null,
      fullName: profile.fullName,
      username: profile.normalizedUsername || profile.username,
      photoURL: profile.photoURL,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    });
    return isCurrent() ? '/welcome' : '/retry';
  };

  // A Firebase account document can exist before a student profile is synced.
  // Never overwrite a completed session with that partial document.
  let lookupFailed = false;
  if (firestoreService.isReady()) {
    try {
      const doc = await withTimeout(
        firestoreService.getUserDoc<Record<string, unknown>>('users', currentUid),
        3000
      );
      if (doc?.uid != null && doc.uid !== currentUid) return '/retry';
      if (doc?.onboardingCompleted === true) {
        return restore({
          fullName: typeof doc.fullName === 'string' ? doc.fullName : undefined,
          displayName: typeof doc.displayName === 'string' ? doc.displayName : undefined,
          username: typeof doc.username === 'string' ? doc.username : null,
          normalizedUsername: typeof doc.normalizedUsername === 'string' ? doc.normalizedUsername : null,
          photoURL: typeof doc.photoURL === 'string' ? doc.photoURL : null,
          classGrade: typeof doc.classGrade === 'string' ? doc.classGrade : undefined,
          educationBoard: typeof doc.educationBoard === 'string' ? doc.educationBoard : undefined,
          schoolName: typeof doc.schoolName === 'string' ? doc.schoolName : undefined,
          country: typeof doc.country === 'string' ? doc.country : undefined,
          preferredLanguage: typeof doc.preferredLanguage === 'string' ? doc.preferredLanguage : undefined,
          onboardingCompleted: doc.onboardingCompleted === true,
        });
      }
    } catch {
      lookupFailed = true;
    }
  }

  if (!isCurrent()) return '/retry';
  try {
    const result = await withTimeout(fetchStudentProfile(), 12000);
    const profile = result.studentProfile;
    if (profile && profile.uid !== currentUid) return '/retry';
    if (profile?.onboardingCompleted === true) return restore(profile);
    if (result.onboardingCompleted !== false ||
        !(profile === null || profile?.onboardingCompleted === false)) {
      lookupFailed = true;
    }
  } catch {
    lookupFailed = true;
  }

  const cached = await loadPersistedSession(currentUid);
  if (!isCurrent()) return '/retry';
  if (cached?.uid === currentUid && cached.onboardingCompleted === true) {
    applyProfileToStore(cached);
    return '/welcome';
  }
  return lookupFailed ? '/retry' : '/onboarding';
}
