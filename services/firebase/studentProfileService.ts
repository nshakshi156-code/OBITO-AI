import { API_BASE_URL, fetchWithTimeout } from '../api/network';
import { firestoreService } from './firestoreService';
import { getCurrentFirebaseUser } from './firebaseAuth';
import { loadPersistedSession, savePersistedSession } from './nativeSessionPersistence';
import { useAppStore } from '@/stores/useAppStore';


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
    const response = await fetchWithTimeout(`${API_BASE_URL}/profile`, {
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
    if (!(error instanceof TypeError)) throw error;
    throw new Error('Profile not saved. Check your connection and retry.');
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
    throw new Error('Setup was not confirmed. Keep this screen open and retry when connected.');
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
    lookupFailed = !(result.onboardingCompleted === false &&
      (profile === null || profile?.onboardingCompleted === false));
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
