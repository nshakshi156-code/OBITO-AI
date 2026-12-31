# OBITO AI — SHINOBI IDENTITY SYSTEM: PHASE A7 REPORT
## Firestore Security & Backend Integration

**Firebase Project ID:** `obito-ai---the-shinobi-academy`

---

## 1. Phase A1–A6 Pre-Check
Inspected existing authentication reports and implementation across Phases A1–A6. No blocking code errors were present (frontend typecheck/lint and all 20 prior auth/username/profile tests passed). Verified `.gitignore` excludes `.env`, `.env*.local`, `backend/.env`, `*.pem`, `*firebase-adminsdk*.json`, and `serviceAccountKey.json`.

---

## 2. Files Created & Changed

### Created
- `backend/tests/authPhaseA7.test.ts`: Security integration tests covering Admin SDK startup validation, `/api/health`, missing/invalid/expired token `401` enforcement across protected and module routes, cross-user `403` protection, username conflict protection (`409`), and guest module compatibility.
- `OBITO_AUTH_PHASE_A7_REPORT.md`: This report.

### Modified
- `backend/src/services/firebaseAdminService.ts`: Added `validateFirebaseAdminStartup()` to report missing `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and `FIREBASE_STORAGE_BUCKET` without exposing secrets or crashing local/test runs.
- `backend/src/server.ts`: Added startup validation logging via `validateFirebaseAdminStartup()`.
- `backend/src/middleware/authMiddleware.ts`:
  - Updated `optionalAuth` so explicitly supplied invalid or expired Bearer tokens return `401` (while unauthenticated guest requests without a token continue to work on guest-compatible module routes).
  - Added `requireOwnership(paramKey = 'uid')` returning `403 FORBIDDEN_CROSS_USER_ACCESS` when an authenticated user attempts to access another user's UID-scoped route.
- `backend/src/app.ts`: Attached `optionalAuth` across all 18 OBITO AI module route prefixes (`/api/ai`, `/api/akatsuki`, `/api/arcade`, `/api/curriculum`, `/api/hokage`, `/api/leaderboards`, `/api/library`, `/api/missions`, `/api/notifications`, `/api/ranks`, `/api/rinnegan`, `/api/scrolls`, `/api/quest`, `/api/socrates`, `/api/labs`, `/api/tsukuyomi`), while preserving `requireAuth` on `/api/auth/me`, `/api/auth/username*`, `/api/profile*`, `/api/storage*`, `/api/central*` and keeping `/api/health` public.
- `backend/src/routes/profileRoutes.ts`: Added `GET /api/profile/:uid` protected by `requireAuth` + `requireOwnership('uid')`.
- `services/api/client.ts`: Added consistent `401 SESSION_EXPIRED` and `403 FORBIDDEN` error mapping for frontend API calls.

---

## 3. Firebase Admin Configuration & Middleware

- **Credentials:** Loaded exclusively in backend `backend/src/config/env.ts` from `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and `FIREBASE_STORAGE_BUCKET`. Never placed in frontend code or committed to Git.
- **Token Verification (`authMiddleware.ts`):**
  - `requireAuth`: Extracts Bearer token or HttpOnly session cookie, verifies Firebase ID tokens via `getAuth().verifyIdToken(idToken, true)` (with revocation check), attaches `req.auth = { user, profile, token, firebaseUid, role }`, and rejects missing/invalid/expired tokens with `401`.
  - `optionalAuth`: Verifies supplied tokens (rejecting invalid/expired tokens with `401`) and allows unauthenticated guest access only when no token is present.
  - `requireOwnership('uid')`: Enforces `403` if `req.params.uid !== authenticatedUid`.

---

## 4. Firestore Security Rules (`firebase/firestore.rules`)

- `users/{userId}`: `allow read: if isOwner(userId);`; `allow create` / `allow update` require `isOwner(userId)`, enforce `uid` equality, block `password`/`passwordHash`, and keep `username`, `normalizedUsername`, and `usernameUpdatedAt` server-authoritative.
- `usernames/{normalizedUsername}`: `allow read, write: if false;` — backend Admin SDK transactions only.
- `checkpoints`, `breakHistory`, `examResults`, `achievements`, `userRanks`: owner read only, server write only.
- Default deny (`allow read, write: if false;`) for all unspecified collections.

---

## 5. Protected API Routes

- **Public:** `GET /api/health`, `GET /api/auth/check-username`, `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`.
- **Strictly Protected (`requireAuth` -> `401`):** `GET /api/auth/me`, `POST /api/auth/username/claim`, `PATCH /api/auth/username`, `GET /api/profile`, `GET /api/profile/:uid` (+ `requireOwnership` -> `403`), `PATCH /api/profile`, `POST /api/profile/onboarding`, `/api/storage/*`, `/api/central/*`.
- **18-Module Authenticated/Guest-Compatible (`optionalAuth` -> verifies Firebase tokens & rejects invalid/expired tokens with `401`):** `/api/ai`, `/api/akatsuki`, `/api/arcade`, `/api/curriculum`, `/api/dashboard`, `/api/hokage`, `/api/leaderboards`, `/api/library`, `/api/missions`, `/api/notifications`, `/api/onboarding`, `/api/ranks`, `/api/rinnegan`, `/api/scrolls`, `/api/quest`, `/api/socrates`, `/api/labs`, `/api/tsukuyomi`.

---

## 6. Security Test Results

| Check | Command | Result |
| --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | Exit 0 (0 errors) |
| Frontend Lint | `npm run lint` | Exit 0 (0 errors) |
| Backend TypeScript | `Set-Location backend; npm run typecheck` | Exit 0 (0 errors) |
| Security & Auth Test Suites (Phases A2–A7 + Firebase Stage 2) | `npx tsx --test tests/authPhaseA7.test.ts tests/authPhaseA6.test.ts tests/authPhaseA5.test.ts tests/authPhaseA4.test.ts tests/authPhaseA3.test.ts tests/authPhaseA2.test.ts tests/firebaseAuth.test.ts` | **22 passed, 0 failed, 0 skipped** (7 suites) |
| Firebase Emulator Suite | N/A | **Not run** — Firebase Local Emulator Suite / service account credentials are not configured in this environment. |

---

## 7. Remaining Configuration Steps & Known Issues

1. Populate `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and `FIREBASE_STORAGE_BUCKET` in `backend/.env` (and `EXPO_PUBLIC_FIREBASE_*` in root `.env`).
2. Deploy `firebase/firestore.rules` to Firebase project `obito-ai---the-shinobi-academy` (`firebase deploy --only firestore:rules`).
3. Stopped after **Phase A7** as requested (Phase A8 not started).
