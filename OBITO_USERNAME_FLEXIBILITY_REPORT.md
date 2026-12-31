# OBITO AI — Flexible Username System Upgrade

## Status

The flexible username and display-name implementation is complete for the codebase and core tests pass. Live two-device, live PostgreSQL, and live Firebase behavior remain dependent on configured services.

## Files Changed

- `backend/src/services/usernameService.ts`
- `backend/src/services/studentProfileService.ts`
- `backend/src/controllers/authController.ts`
- `backend/src/controllers/profileController.ts`
- `services/firebase/identityContracts.ts`
- `services/firebase/studentProfileService.ts`
- `services/firebase/firebaseAuth.ts`
- `stores/useAppStore.ts`
- `app/auth/register.tsx`
- `app/dashboard/profile.tsx`
- `app/dashboard/index.tsx`
- `app/welcome.tsx`
- `app/onboarding/index.tsx`
- `backend/tests/auth.test.ts`
- `backend/tests/authPhaseA2.test.ts`
- `backend/tests/authPhaseA5.test.ts`

## Username Rules

- 1–64 Unicode code points.
- Leading and trailing whitespace is trimmed.
- Unicode is NFKC-normalized and lower-cased for case-insensitive uniqueness.
- Unicode letters, numbers, spaces, punctuation, and many symbols are supported.
- `/`, `\`, control characters, `.` and `..` are rejected for database/identifier safety.
- Reserved system names are blocked, including common punctuation-obfuscated variants.
- There is no arbitrary 14-day rename cooldown.

## Display Name

- A separate 1–80 character display name is stored in the user profile.
- Spaces, Unicode, nicknames, and creative names are allowed.
- Display names do not need to be unique.
- Profile UI shows the display name and username separately.

## Firebase and Backend Changes

- Firebase UID remains the permanent account identifier.
- `/usernames/{normalizedUsername}` remains the trusted reservation index.
- Firestore reservations and user profile updates use the Admin SDK transaction path.
- The Firestore rules continue to deny direct client writes to the username index.
- The profile username fields remain server-authoritative.
- Username changes preserve the Firebase UID.

## Security Checks

- Username checks and claims are performed server-side.
- Username claim endpoints require authentication.
- Duplicate and case-variant claims are protected by atomic transactions.
- Availability responses do not expose UID or email information.
- Direct Firestore client writes to username mappings remain denied.

## Test Results

- Frontend typecheck: passed.
- Frontend lint: passed.
- Backend typecheck: passed.
- Focused auth/profile suites: 17 passed, 0 failed, 1 PostgreSQL test skipped.
- Full backend suite: 130 passed, 0 failed, 1 PostgreSQL test skipped.

Covered cases include duplicate claims, case variations, Unicode, supported punctuation, spaces, oversized names, reserved names, immediate rename, rename conflicts, and unauthorized HTTP claims.

## Remaining Limitations

- Live PostgreSQL integration is skipped because the local database is not migrated/configured.
- Live cross-account Firestore duplicate testing requires Firebase Admin credentials and live credentials.
- Unicode case-folding is based on JavaScript `normalize`/`toLowerCase`; fully custom Unicode case-fold edge cases may differ across platforms.
