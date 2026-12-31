# OBITO AI — FIREBASE MIGRATION STAGE 2 REPORT

## 1. Authentication Architecture
- **Frontend (`services/firebase/client.ts`, `services/firebase/authService.ts`)**:
  - Uses `firebase/app` and `firebase/auth` for Email/Password registration (`createUserWithEmailAndPassword` + `updateProfile`), login (`signInWithEmailAndPassword`), logout (`signOut`), password reset (`sendPasswordResetEmail`), and auth state persistence (`onAuthStateChanged`).
  - Automatically attaches the user's Firebase ID token (`Authorization: Bearer <idToken>`) in `services/api/client.ts` for all backend API requests, falling back cleanly to `tokenStorage` or guest mode when unconfigured.
  - Optional UI screen at `app/auth/index.tsx` (linked from `app/dashboard/profile.tsx`), preserving existing guest-first navigation.
- **Backend (`backend/src/services/firebaseAdminService.ts`, `backend/src/middleware/authMiddleware.ts`)**:
  - Uses `firebase-admin/app` + `firebase-admin/auth` (`getAuth().verifyIdToken(idToken, true)`) to verify Firebase ID tokens and check revocation/expiration on the server.
  - Supports dual-auth compatibility: verifies Firebase Bearer ID tokens first, then falls back to legacy custom Argon2id session tokens/cookies. Invalid or expired JWTs are rejected with `401`.

## 2. Existing Account Migration Strategy
- **Table (`backend/src/database/migrations/002_firebase_uid_mapping.sql`)**: Added `firebase_uid_mappings (firebase_uid PK, legacy_user_id UUID UNIQUE, email, display_name)`.
- **Zero Hash Copying**: Argon2id password hashes are never copied into Firebase. When a user signs into Firebase with a verified email matching an existing PostgreSQL `users` row, `resolveOrLinkFirebaseUser` links `firebase_uid` to `legacy_user_id`, preserving all existing XP, missions, onboarding, and progress without creating duplicate accounts.
- **Migration Status**: Schema and runtime linking logic are implemented; live account linking awaits configuring `FIREBASE_*` credentials in `.env` / `backend/.env`.

## 3. Files Created & Modified
- **Packages Installed**: `firebase` (root), `firebase-admin` (`backend/`)
- **Created**:
  - `backend/src/database/migrations/002_firebase_uid_mapping.sql`
  - `services/firebase/authService.ts`
  - `app/auth/index.tsx`
  - `backend/tests/firebaseAuth.test.ts`
  - `FIREBASE_STAGE_2_REPORT.md`
- **Modified**:
  - `services/firebase/client.ts`, `services/api/client.ts`, `app/_layout.tsx`, `app/dashboard/profile.tsx`
  - `backend/src/services/firebaseAdminService.ts`, `backend/src/middleware/authMiddleware.ts`

## 4. Test Results
- **Frontend TypeScript (`npm run typecheck`)**: Passed (`0` errors).
- **Frontend Lint (`npm run lint`)**: Passed (`0` errors, `0` warnings).
- **Backend TypeScript (`cd backend; npm run typecheck`)**: Passed (`0` errors).
- **Auth Test Suites (`npx tsx --test tests/firebaseAuth.test.ts tests/auth.test.ts`)**:
  - `FIREBASE STAGE 2 AUTHENTICATION Tests`: **2 / 2 passed** (valid Firebase ID token verification on `/api/auth/me` & `/api/profile`, stable `user.id` with zero duplicates, `401` rejection for expired/forged tokens).
  - `OBITO AI Phase 03 Auth & Security Tests`: **5 passed, 0 failed, 1 skipped** (PostgreSQL registration skipped until local Postgres credentials are configured).
- **Live Firebase Email/Password End-to-End**: Pending live `EXPO_PUBLIC_FIREBASE_*` and `FIREBASE_*` credentials in `.env` / `backend/.env` (tested via registered deterministic token verifier on the backend).

## 5. Security Findings & Known Issues
- Server never trusts client-supplied `userId` when `req.auth` is present; `req.auth.user.id` is derived exclusively from verified Firebase ID tokens or verified Argon2id sessions.
- Live Firebase project credentials (`EXPO_PUBLIC_FIREBASE_*` and `FIREBASE_PRIVATE_KEY`) are not yet populated in `.env` / `backend/.env`.
