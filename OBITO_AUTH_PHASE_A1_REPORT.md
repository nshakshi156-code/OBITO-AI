# SHINOBI IDENTITY SYSTEM — PHASE A1 REPORT
## AUTHENTICATION ARCHITECTURE & AUDIT

**Project:** OBITO AI — THE SHINOBI ACADEMY  
**Target Firebase Project:** `obito-ai---the-shinobi-academy`  
**Phase:** Phase A1 — Authentication Architecture & Audit (Audit & Planning Only; Phase A2 not started)

---

## 1. Existing Authentication Audit

- **Expo & App Config (`app.json`)**: `scheme: "obitoai"`, `android.package: "com.obitoai.academy"`, `ios.bundleIdentifier: "com.obitoai.academy"`, plugins `expo-router` and `expo-secure-store`. No Google Sign-in native plugin or OAuth client IDs are configured yet.
- **Frontend Entry & Auth UI (`app/index.tsx`, `app/auth/index.tsx`, `services/auth/authService.ts`)**:
  - `app/index.tsx` currently redirects directly to `/onboarding` or `/dashboard` (guest/onboarding-first UX preserved).
  - `app/auth/index.tsx` and `services/auth/authService.ts` connect to `/api/auth/*`.
- **Backend Auth & Argon2id (`backend/src/routes/authRoutes.ts`, `backend/src/services/authService.ts`, `backend/src/middleware/authMiddleware.ts`)**:
  - Uses Argon2id password hashing + session tokens + `loginRateLimiter` / `resetRateLimiter`.
  - `authMiddleware.ts` supports both legacy session tokens and Firebase Bearer ID tokens (`verifyFirebaseBearerToken` + `resolveOrLinkFirebaseUser`), preserving existing PostgreSQL user IDs via `firebase_uid_mappings`.
  - **Preserved**: Argon2id auth, guest onboarding, and all 18 OBITO AI modules remain untouched.

---

## 2. Firebase Connection Status (Verified)

- **Installed SDKs**: `firebase` (`^13.5.1`) on frontend; `firebase-admin` (`^14.7.0`) on backend.
- **Configuration Status**:
  - Root `.env`: Not present (`False`) → `EXPO_PUBLIC_FIREBASE_*` is unset.
  - Backend `.env`: Present (`True`), but Firebase Admin credentials for `obito-ai---the-shinobi-academy` are not yet populated (`admin.configured: false`, `liveFirestoreConnected: false`).
  - No duplicate Firebase project was created.

---

## 3. Proposed Centralized Authentication Architecture

- **Single Identity Provider**: Firebase Authentication (`Email/Password` + `Google Sign-in`) with **Firebase UID** as the permanent student identity across all 18 modules.
- **Centralized Service**: One frontend `identityService` + backend `requireAuth` middleware verifying Firebase ID tokens via Firebase Admin SDK (`getAuth().verifyIdToken(token, true)`).
- **Session Persistence**: Firebase Auth persistence (`browserLocalPersistence` on web, `AsyncStorage` / `SecureStore`-backed persistence on React Native) + backend Bearer token verification.

---

## 4. Unique Username Architecture (`usernames/{normalizedUsername}`)

- **Normalization & Validation**: Defined in `services/firebase/identityContracts.ts` (`normalizeUsername`, `validateUsernameFormat`, `RESERVED_USERNAMES` protecting academy/system names).
- **Atomic Reservation**:
  - Store reservations in Firestore collection `usernames/{normalizedUsername}` with `{ uid, reservedAt }`.
  - Perform reservation inside a **backend Firestore Transaction** (`runTransaction`) that checks `!doc.exists` and atomically writes `usernames/{normalizedUsername}` + `users/{uid}` + `userProfiles/{uid}`.
  - Safe username change: transactionally create `usernames/{newName}`, update `users/{uid}`, and delete `usernames/{oldName}` only after `newName` succeeds.
  - Backend always re-validates format, reserved list, and uniqueness (never trusting frontend checks alone).

---

## 5. Typed Student Profile Model (`ShinobiStudentProfile`)

Defined in `services/firebase/identityContracts.ts`:
- Required: `uid`, `username`, `fullName`, `email`, `classGrade`, `preferredLanguage`, `favouriteSubjects`, `learningGoals`, `profileCreatedAt`, `profileUpdatedAt`.
- Optional (never compulsory): `schoolName?`, `educationBoard?`, `dateOfBirth?`, `country?`.
- Passwords and password hashes are **never** stored in Firestore.

---

## 6. Google OAuth & Expo Requirements

- **Web**: Configure Authorized JavaScript Origins (`http://localhost:8081` + production domain) and Authorized Redirect URIs in Google Cloud Console / Firebase Console; use `GoogleAuthProvider` (`signInWithPopup` / `signInWithRedirect`).
- **Android**:
  - Register Android SHA-1 & SHA-256 signing fingerprints for `com.obitoai.academy` in Firebase Console (`obito-ai---the-shinobi-academy`).
  - Obtain **Web Client ID** (for `idToken` exchange with Firebase Auth) and **Android OAuth Client ID**.
  - Native Google Sign-in (`@react-native-google-signin/google-signin` or `expo-auth-session` with `obitoai://` scheme) requires an **Expo Development Build (`expo-dev-client`)** for native Android Google Play Services support; Expo Go alone is insufficient for native Google Sign-In.

---

## 7. Security Considerations & Required Firebase Console Configuration

- **Security**:
  - Protected routes enforce `requireAuth` and `request.auth.uid == userId` in Firestore rules.
  - Username reservation collection `usernames/{name}` allows authenticated read, `allow write: if false` on client (managed atomically by backend Admin SDK).
  - Email verification (`sendEmailVerification`), password reset (`sendPasswordResetEmail`), logout (`signOut`), and account deletion (re-authenticate + delete Firestore user data + `deleteUser`) designed cleanly.
- **Required Firebase Console Steps (Project: `obito-ai---the-shinobi-academy`)**:
  1. Enable **Email/Password** and **Google** sign-in providers in Firebase Auth.
  2. Register Web App and Android App (`com.obitoai.academy` + SHA-1/SHA-256).
  3. Populate `.env` (`EXPO_PUBLIC_FIREBASE_*` + `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`) and `backend/.env` (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`).

---

## 8. Phase A2 Implementation Plan

1. Populate Firebase Web & Admin credentials in `.env` / `backend/.env` (provided by user).
2. Implement `services/firebase/identityService.ts` (Email/Password signup/login, Google Sign-in, verification email, password reset, logout, account deletion).
3. Implement backend atomic username reservation & profile endpoints (`/api/auth/username/reserve`, `/api/auth/profile/sync`) using Firebase Admin + Firestore transactions.
4. Connect `app/auth/` screens while preserving guest onboarding and existing Argon2id accounts.
5. Add automated auth, username-race, and Google token tests and run `typecheck`, `lint`, and Expo exports.
