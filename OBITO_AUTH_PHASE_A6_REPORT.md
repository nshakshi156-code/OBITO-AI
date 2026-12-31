# OBITO AI — SHINOBI IDENTITY SYSTEM: PHASE A6 REPORT
## Student Registration & Profile System

**Firebase Project ID:** `obito-ai---the-shinobi-academy`

---

## 1. Phase A5 Pre-Check
Inspected `OBITO_AUTH_PHASE_A5_REPORT.md` and existing authentication/username services prior to Phase A6. No blocking errors were found (frontend typecheck/lint and all 18 backend auth/username tests passed).

---

## 2. Files Created & Changed

### Created
- `backend/src/services/studentProfileService.ts`: Student profile persistence service targeting `users/{uid}` (live Firebase Admin Firestore with `FieldValue.serverTimestamp()` + serialized local/test fallback store), supporting `getStudentProfile`, `updateStudentProfile`, and `completeStudentOnboarding` (idempotent per `uid`, integrates A5 `claimOrChangeUsername`, never duplicates profiles).
- `services/firebase/studentProfileService.ts`: Frontend API and routing service (`fetchStudentProfile`, `updateStudentProfileApi`, `completeStudentOnboardingApi`, `resolveAuthenticatedHomeRoute`).
- `backend/tests/authPhaseA6.test.ts`: Unit and HTTP integration tests for onboarding completion, duplicate profile prevention, field validation, forbidden mutation blocking, unauthorized access, and profile editing.
- `OBITO_AUTH_PHASE_A6_REPORT.md`: This report.

### Modified
- `backend/src/controllers/profileController.ts`: Added Zod strict validation for permitted profile fields, `GET /api/profile`, `PATCH /api/profile`, and `POST /api/profile/onboarding` (`completeOnboardingProfile`).
- `backend/src/routes/profileRoutes.ts`: Mounted `POST /api/profile/onboarding` with `requireAuth`.
- `firebase/firestore.rules`: Hardened `users/{userId}` rules to enforce `uid == userId`, reject `password`/`passwordHash` fields, and keep `username`/`normalizedUsername`/`usernameUpdatedAt` server-authoritative.
- `services/firebase/googleAuth.ts`: Updated `resolvePostGoogleProfile` to check `users/{uid}` and `onboardingCompleted` (routing incomplete/new profiles to `/onboarding` and completed profiles to `/dashboard` without duplicating records).
- `app/auth/index.tsx`: Updated email login flow (`handleLogin`) to route via `resolveAuthenticatedHomeRoute(signedIn.uid)`.
- `app/auth/verify-email.tsx`: Updated verified-user continuation button to route via `resolveAuthenticatedHomeRoute(user.uid)`.
- `app/onboarding/index.tsx`: Connected `handleCompleteOnboarding` to `completeStudentOnboardingApi` while preserving the existing 8-screen Shinobi Awakening UI and `useAppStore` state.
- `app/dashboard/profile.tsx`: Added **Edit Student Profile** form (`fullName`, `classGrade`, `preferredLanguage`, optional `schoolName`, `country`, `photoURL`) with loading, success, and error states, syncing back to `useAppStore` for all 18 OBITO AI modules.

---

## 3. Registration & Onboarding Flow

1. **Email or Google Sign-In:**
   - Email registration creates the Firebase Auth user, creates the initial `users/{uid}` record (never storing passwords), atomically reserves the unique username via Phase A5, and sends email verification.
   - Google Sign-In checks `users/{uid}` via `resolvePostGoogleProfile`: if missing, initializes `users/{uid}` with `onboardingCompleted: false` and routes to `/onboarding`; if present, routes to `/dashboard` when `onboardingCompleted === true` or `/onboarding` otherwise.
   - Email login (`app/auth/index.tsx`) and post-verification continuation (`app/auth/verify-email.tsx`) check `resolveAuthenticatedHomeRoute(uid)` so incomplete onboarding opens `/onboarding` and completed onboarding opens `/dashboard`.
2. **Minimum Required Fields:** `fullName`, `classGrade`, `preferredLanguage` (plus unique `username` via Phase A5). Optional fields (`schoolName`, `educationBoard`, `dateOfBirth`, `country`, `favouriteSubjects`, `learningGoals`, `photoURL`) are never forced.
3. **Duplicate Profile Prevention:** Every operation keys strictly on the verified Firebase `uid` (`users/{uid}`) and merges/updates idempotently.

---

## 4. Firestore Schema (`users/{uid}`)

- `uid`: `string`
- `fullName`: `string`
- `username`: `string | null` (managed via A5)
- `normalizedUsername`: `string | null` (managed via A5)
- `classGrade`: `string`
- `schoolName`: `string` (optional)
- `educationBoard`: `string` (optional)
- `dateOfBirth`: `string` (optional, only if collected)
- `country`: `string` (optional)
- `preferredLanguage`: `string`
- `favouriteSubjects`: `string[]`
- `learningGoals`: `string[]`
- `photoURL`: `string | null`
- `onboardingCompleted`: `boolean`
- `profileCreatedAt`: `string` / `FieldValue.serverTimestamp()`
- `profileUpdatedAt`: `string` / `FieldValue.serverTimestamp()`

No passwords or sensitive authentication credentials are stored in Firestore.

---

## 5. Security Rules & Backend Validation

- **Firestore Rules (`firebase/firestore.rules`):**
  - `users/{userId}` allows read/create/update only when `request.auth.uid == userId`, rejects `password` and `passwordHash`, enforces `uid` immutability, and blocks client-side mutation of `username`, `normalizedUsername`, and `usernameUpdatedAt`.
  - `usernames/{normalizedUsername}` remains `allow read, write: if false;`.
- **Backend (`profileController.ts`):**
  - All `/api/profile*` endpoints require `requireAuth` (verified Firebase ID token or valid session).
  - `PATCH /api/profile` uses `.strict()` Zod validation so attempts to inject `username`, `normalizedUsername`, or `uid` fail with `400`.
  - `photoURL` is validated as `http://`, `https://`, or `data:image/`.

---

## 6. UI Verification & Test Results

- **UI Verification:** Preserved the existing OBITO AI dark/crimson/purple glassmorphism design in `app/onboarding/index.tsx` and `app/dashboard/profile.tsx`; verified clean TypeScript compilation and Expo lint across all screens. Interactive browser/device screenshots were not captured in this pass because live Firebase `.env` credentials and `adb` are not configured in this environment.
- **Automated Checks (all run after final edit):**

| Check | Command | Result |
| --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | Exit 0 (0 errors) |
| Frontend Lint | `npm run lint` | Exit 0 (0 errors) |
| Backend TypeScript | `Set-Location backend; npm run typecheck` | Exit 0 (0 errors) |
| Auth & Profile Test Suites (Phases A2–A6 + Firebase Stage 2) | `npx tsx --test tests/authPhaseA6.test.ts tests/authPhaseA5.test.ts tests/authPhaseA4.test.ts tests/authPhaseA3.test.ts tests/authPhaseA2.test.ts tests/firebaseAuth.test.ts` | **20 passed, 0 failed, 0 skipped** (6 suites) |

---

## 7. Known Issues & Next Steps

- Live Firebase Console credentials (`EXPO_PUBLIC_FIREBASE_*` in root `.env` and `FIREBASE_*` service account in `backend/.env`) and Firestore rules deployment (`firebase deploy --only firestore:rules`) are required for end-to-end cloud persistence.
- Stopped after **Phase A6** as requested (Phase A7 not started).
