# OBITO AI — SHINOBI IDENTITY SYSTEM: PHASE A4 REPORT
## Google Sign-In Integration

**Firebase Project ID:** `obito-ai---the-shinobi-academy`  
**Android Package Name:** `com.obitoai.academy` (`app.json`)  
**App Deep-Link Scheme:** `obitoai` (`app.json`)

---

## 1. Firebase Console & Environment Audit

- **Root `.env` status:** Not present in workspace (`ROOT_ENV=False`).
- **Google OAuth Environment Variables:**
  - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: **Unset**
  - `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`: **Unset**
- **Device/Emulator Tooling:** `adb` is not installed (`ADB_NOT_FOUND`), and no physical Android device or emulator is attached in this environment.
- **Implication:** Live Google OAuth sign-in on Web and Android Development Builds has **not** been executed against Firebase Console yet. All code paths, error handling, account-linking logic, and profile routing are implemented and unit-tested, while end-to-end OAuth sign-in requires configuring the Google provider and OAuth client IDs in Firebase Console + `.env`.

---

## 2. Implemented Files & Architecture

### `services/firebase/googleAuth.ts`
- `readGoogleOAuthConfig()`: Reads `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` from `process.env`.
- `validateGoogleOAuthConfig(config)`: Validates presence of required OAuth client IDs before initiating sign-in.
- `mapGoogleAuthError(error)`: Maps Firebase Auth errors (including popup closed / user cancellation, invalid OAuth config, and `auth/account-exists-with-different-credential`) into clear user-facing errors.
- `resolvePostGoogleProfile(...)`:
  - Checks whether a student profile already exists for the authenticated Firebase UID.
  - Preserves existing profiles and routes to `/dashboard`.
  - Routes new students to `/onboarding` without auto-assigning `displayName` as a unique username (preserving Phase A5 username reservation).
- `signInWithGoogleWeb()`: Executes Firebase `GoogleAuthProvider` + `signInWithPopup` on web.
- `signInWithGoogleIdToken(idToken)`: Exchanges a native Google ID token into a Firebase credential via `GoogleAuthProvider.credential` + `signInWithCredential`.
- `linkGoogleToCurrentAccount(idToken)`: Links a Google credential to an already-signed-in Firebase user via `linkWithCredential` without silently merging unverified accounts.

### `app/auth/index.tsx`
- Connected the **"Continue with Google"** button (`handleGoogleSignIn`) to `signInWithGoogleWeb()`.
- Displays loading state, handles cancellation gracefully, surfaces account-linking errors without silent merges, and navigates to the resolved `nextRoute` (`/onboarding` or `/dashboard`).

### `backend/tests/authPhaseA4.test.ts`
- Added unit tests covering OAuth config validation, error mapping (cancellation & account-exists-with-different-credential), and `resolvePostGoogleProfile` routing (`/onboarding` vs `/dashboard`, preserving existing profile and never auto-claiming `displayName` as username).

---

## 3. Expo & Android Development Build Requirements

Google Sign-In with Firebase on Android **does not work in Expo Go**. A custom **Expo Development Build** (`expo-dev-client` / EAS Build / `expo run:android`) is required.

Before testing on Android:
1. Ensure `android.package` in `app.json` (`com.obitoai.academy`) matches the Android app registered in Firebase Console (`obito-ai---the-shinobi-academy`).
2. Generate debug and release **SHA-1** and **SHA-256** signing certificate fingerprints from your Android keystore (`keytool` or `./gradlew signingReport`).
3. Add both SHA-1 and SHA-256 fingerprints to the Android app in **Firebase Console → Project Settings**.
4. Enable **Google** as a sign-in provider in **Firebase Console → Authentication → Sign-in method** and set the authorized support email.
5. Download/update `google-services.json` if using native Google Sign-In, and set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` in root `.env`.
6. Ensure redirect URIs and deep linking (`scheme: "obitoai"`) are registered in Google Cloud Console OAuth 2.0 Client settings.

---

## 4. Verification Results

All automated checks passed after the final code changes:

| Check | Command | Result |
| --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | Exit 0 (0 errors) |
| Frontend Lint | `npm run lint` | Exit 0 (0 errors) |
| Backend TypeScript | `cd backend; npm run typecheck` | Exit 0 (0 errors) |
| Auth Test Suite (Phases A2–A4) | `npx tsx --test tests/authPhaseA4.test.ts tests/authPhaseA3.test.ts tests/authPhaseA2.test.ts tests/firebaseAuth.test.ts` | 12 passed, 0 failed, 0 skipped (4 suites) |
| Expo Web Export | `npx expo export --platform web` | Exit 0 (`dist/` exported, 32 web bundles) |
| Expo Android Export | `npx expo export --platform android` | Exit 0 (`dist/` exported, Android `.hbc` bundle) |

---

## 5. Known Limitations & Remaining Manual Steps

- **Live OAuth Sign-In Not Yet Tested:** `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` are unset in this environment, and no `.env` file or Android device/emulator (`adb`) is available.
- **Phase A5 Not Started:** Unique username enforcement and atomic reservation are intentionally deferred to Phase A5 as requested.
- **Preserved Functionality:** Existing Argon2id authentication, Email/Password auth (Phase A3), and all 18 OBITO AI modules remain intact.
