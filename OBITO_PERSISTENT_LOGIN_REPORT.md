# OBITO AI — PERSISTENT AUTHENTICATION & AUTOMATIC LOBBY NAVIGATION REPORT

**Firebase Project ID:** `obito-ai--the-shinobi-academy`

---

## 1. Implementation Status

- **Automatic Routing (`app/index.tsx`):**
  - `status === 'loading'` or resolving profile → displays dark loading spinner (prevents login-screen flicker).
  - Unauthenticated (`status !== 'authenticated' || !user`) → `<Redirect href="/auth" />`.
  - Authenticated + unverified email → `<Redirect href="/auth/verify-email" />`.
  - Authenticated + incomplete profile (`onboardingCompleted === false`) → `<Redirect href="/onboarding" />`.
  - Authenticated + completed profile (`onboardingCompleted === true`) → `<Redirect href="/welcome" />` (direct to **Welcome Lobby**).
- **Encrypted Session & Profile Cache (`services/firebase/nativeSessionPersistence.ts`):**
  - Uses `expo-secure-store` on Android/iOS and `localStorage` on Web to persist `{ uid, email, displayName, fullName, username, photoURL, onboardingCompleted }`.
  - Prevents completed students from being kicked back to `/onboarding` when Firestore/backend is temporarily offline during app launch.
- **Profile Hydration & Offline Fallback (`services/firebase/studentProfileService.ts`):**
  - `resolveAuthenticatedHomeRoute(uid)` checks (1) live Firestore `users/{uid}` (with `3s` timeout), (2) backend `GET /api/profile`, and (3) UID-matched encrypted `loadPersistedSession()` cache.
  - Hydrates `username`, `photoURL`, `fullName`, `classGrade`, `educationBoard`, `schoolName`, `country`, `preferredLanguage`, and `onboardingCompleted` directly into `useAppStore` so the Welcome Lobby renders real identity data immediately.
  - `completeStudentOnboardingApi` persists the verified `onboardingCompleted: true` session cache upon completion.
- **Clean Logout (`services/firebase/AuthProvider.tsx`):**
  - `signOut()` calls `signOutFirebase()`, clears `clearPersistedSession()`, and resets `useAppStore` (`onboardingCompleted: false`, `hasEnteredAcademy: false`), ensuring reopening after logout always routes to `/auth`.
- **Zero Duplicate Profiles / Modules:** Existing 18 modules, Welcome Lobby (`app/welcome.tsx`), Dashboard (`app/dashboard/index.tsx`), and Firestore UID-keyed `users/{uid}` profile model remain untouched.

---

## 2. Files Created & Modified

- **Created:** `services/firebase/nativeSessionPersistence.ts`
- **Modified:** `services/firebase/studentProfileService.ts`
- **Modified:** `services/firebase/AuthProvider.tsx`
- **Created:** `OBITO_PERSISTENT_LOGIN_REPORT.md`

---

## 3. Verification & Test Results

| Check | Command | Result |
| --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | **Exit 0** (0 errors) |
| Frontend Lint | `npm run lint` | **Exit 0** (0 errors) |
| Backend Firebase Auth Suites | `npx tsx --test tests/authPhaseA2.test.ts tests/authPhaseA3.test.ts tests/authPhaseA7.test.ts tests/authPhaseA8.test.ts tests/firebaseAuth.test.ts` | **12 passed, 0 failed, 0 skipped** (5 suites) |
| Expo Web Export | `npx expo export --platform web` | **Exit 0** (`dist/`, 1571 modules) |
| Expo Android Export | `npx expo export --platform android` | **Exit 0** (`dist/_expo/static/js/android/entry-*.hbc`, `7.5 MB`) |

---

## 4. Test Matrix Status (Code vs. Live Device)

1. **First-time registration:** Implemented & validated by `authPhaseA3.test.ts` (live email confirmation requires Firebase Inbox).
2. **First-time login:** Implemented & RS256-verified on backend (`authPhaseA7`, `authPhaseA8`, `firebaseAuth` pass).
3. **Close & reopen app (Web):** `browserLocalPersistence` + `localStorage` session cache active.
4. **Restart device & reopen app (Android):** **Pending live physical Android device test** (requires rebuilding APK with `eas build --platform android --profile preview` because `expo-secure-store` cache + Firebase JS SDK persistence must be verified on device; `adb` unavailable here).
5. **Logout & reopen app:** `signOut()` clears Firebase Auth, `clearPersistedSession()`, and `useAppStore`.
6. **Incomplete profile:** Routes to `/onboarding` when `onboardingCompleted !== true`.
7. **Existing user with completed profile:** Routes directly to `/welcome` without showing `/auth` or `/onboarding`.

---

## 5. Remaining Note

- On **Android/iOS**, Firebase JS SDK `v13.5.1` does not export `getReactNativePersistence` from the default `firebase/auth` entrypoint. While `nativeSessionPersistence.ts` now safely persists the student's `onboardingCompleted` + profile metadata in `expo-secure-store`, verify on a rebuilt Android APK whether Firebase Auth retains `auth.currentUser` across a full cold device reboot (if not, install `@react-native-async-storage/async-storage` and wire React Native `getReactNativePersistence(AsyncStorage)`).
