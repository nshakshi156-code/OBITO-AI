# OBITO AI — SHINOBI IDENTITY SYSTEM: PHASE A5 REPORT
## Globally Unique Username System

**Firebase Project ID:** `obito-ai---the-shinobi-academy`

---

## 1. Phase A4 Pre-Check
Inspected `OBITO_AUTH_PHASE_A4_REPORT.md` and existing authentication services prior to Phase A5. No blocking code errors were present in A4 (typecheck, lint, unit tests, and Expo Web/Android exports all passed; only live Firebase Console OAuth configuration and `.env` population remain for live Google OAuth).

---

## 2. Files Created or Changed

### Created
- `backend/src/services/usernameService.ts`: Core username validation, normalization, atomic transaction engine (`db.runTransaction` for live Firebase Admin Firestore + serialized atomic transaction adapter for local/test fallback), 14-day rename cooldown policy, safe old-username release, and PostgreSQL sync.
- `services/firebase/usernameService.ts`: Frontend username availability (`checkUsernameAvailability`) and authenticated claim/update (`claimOrChangeUsername`) client.
- `backend/tests/authPhaseA5.test.ts`: Comprehensive unit and HTTP integration tests for Phase A5.
- `OBITO_AUTH_PHASE_A5_REPORT.md`: This report.

### Modified
- `services/firebase/identityContracts.ts`: Unified username rules (`3–20` characters, `/^[a-z0-9_]{3,20}$/`, expanded `RESERVED_USERNAMES` including `admin`, `support`, `system`, `obito`) and updated `UsernameReservationRecord` (`{ uid, createdAt }`).
- `firebase/firestore.rules`: Added server-authoritative protection for `usernames/{normalizedUsername}` (`allow read, write: if false;`) and locked `username`, `normalizedUsername`, `usernameUpdatedAt` on `users/{userId}` against direct client writes.
- `backend/src/middleware/rateLimiters.ts`: Added `usernameCheckRateLimiter` (30 req/min) and `usernameClaimRateLimiter` (10 req/15 min).
- `backend/src/controllers/authController.ts`: Updated `checkUsername` to return only `{ valid, available, normalizedUsername, message? }` (no `uid` or `email`), added `claimUsername` controller, and aligned `registerSchema` to 3–20 characters.
- `backend/src/routes/authRoutes.ts`: Mounted `usernameCheckRateLimiter` on `GET /api/auth/check-username`, and added `POST /api/auth/username/claim` and `PATCH /api/auth/username` protected by `requireAuth` + `usernameClaimRateLimiter`.
- `services/firebase/firebaseAuth.ts`: Updated `registerWithEmail` to atomically reserve the student's username via `claimOrChangeUsername` using the new Firebase ID token instead of writing `pendingUsername` directly to Firestore.
- `services/api/client.ts`: Switched `@/services/...` imports to relative imports for Node/tsx compatibility.
- `app/auth/register.tsx`: Added live debounced username availability checking with clear available/taken/invalid feedback and pre-submit validation.
- `app/dashboard/profile.tsx`: Added a **Unique Shinobi Username** section with live availability checking, 14-day cooldown notice, and `claimOrChangeUsername` integration.
- `backend/tests/authPhaseA2.test.ts`: Updated username format assertion to reflect Phase A5's letters/numbers/underscores-only rule (`itachi_study99` valid, `itachi.study99` invalid).

---

## 3. Firestore Schema

### `usernames/{normalizedUsername}`
Stores **only**:
- `uid`: `string` (Firebase UID)
- `createdAt`: `string` (ISO timestamp)

No private student profile fields, emails, or display names are stored or exposed through username lookups.

### `users/{uid}`
Stores:
- `username`: `string` (trimmed handle)
- `normalizedUsername`: `string` (lowercase handle)
- `usernameUpdatedAt`: `string` (ISO timestamp)

---

## 4. Security Rules & Backend Protection

- **Firestore Security Rules (`firebase/firestore.rules`):**
  - `usernames/{normalizedUsername}`: `allow read, write: if false;` — clients cannot enumerate `uid`s or write arbitrary username mappings. All reads/writes occur exclusively via trusted backend Firebase Admin transactions.
  - `users/{userId}`: Clients cannot create or mutate `username`, `normalizedUsername`, or `usernameUpdatedAt` directly; those fields are server-authoritative.
- **Backend Protection (`backend/src/routes/authRoutes.ts`, `authController.ts`, `usernameService.ts`):**
  - `POST /api/auth/username/claim` and `PATCH /api/auth/username` require a verified Firebase ID token (or valid session) via `requireAuth`.
  - Server-side validation & lowercase normalization before every check/claim.
  - Availability endpoint (`GET /api/auth/check-username`) never leaks `uid` or `email`.
  - Rate limiting via `usernameCheckRateLimiter` and `usernameClaimRateLimiter`.
  - Atomic transaction ensures concurrent claims never overwrite another user's mapping, and old usernames are released only when owned by the same `uid` after the 14-day rename cooldown.

---

## 5. Username Validation Rules

- **Length:** `3` to `20` characters after `.trim()`.
- **Allowed Characters:** Letters (`a-z`, `A-Z`), numbers (`0-9`), and underscores (`_`) only (`/^[a-z0-9_]{3,20}$/` after lowercase normalization).
- **Normalization:** Trimmed and lowercased (`raw.trim().toLowerCase()`) for all uniqueness checks and document keys.
- **Reserved Handles:** `admin`, `administrator`, `obito`, `obitoai`, `shinobi`, `hokage`, `sharingan`, `rinnegan`, `kamui`, `akatsuki`, `support`, `system`, `root`, `moderator`, `mod`, `staff`, `official`, `academy`, `null`, `undefined`.
- **Rename Cooldown:** `14` days (`USERNAME_RENAME_COOLDOWN_DAYS = 14`) between username changes (initial claim has no cooldown).

---

## 6. Tests & Results

| Check | Command | Result |
| --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | Exit 0 (0 errors) |
| Frontend Lint | `npm run lint` | Exit 0 (0 errors) |
| Backend TypeScript | `Set-Location backend; npm run typecheck` | Exit 0 (0 errors) |
| Auth Test Suites (Phases A2–A5 + Firebase Stage 2) | `npx tsx --test tests/authPhaseA5.test.ts tests/authPhaseA4.test.ts tests/authPhaseA3.test.ts tests/authPhaseA2.test.ts tests/firebaseAuth.test.ts` | **18 passed, 0 failed, 0 skipped** (5 suites) |
| Firestore Emulator Rules Tests | N/A | **Not run** — Firebase Local Emulator Suite / live Firestore credentials are not configured in this environment. |

---

## 7. Known Issues & Required Firebase Console Configuration

1. **Firebase Console & Rules Deployment:** Deploy the updated `firebase/firestore.rules` to Firebase project `obito-ai---the-shinobi-academy` (`firebase deploy --only firestore:rules`).
2. **Backend Service Account:** Configure `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in `backend/.env` so `usernameService.ts` uses live Firestore `db.runTransaction(...)` instead of the local atomic fallback store.
3. **Firestore Emulator:** Not running in this workspace; rule enforcement should be verified against the Firebase Emulator or staging project once rules are deployed.
4. **Phase A6:** Not started (stopped after Phase A5 as instructed).
