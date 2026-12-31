# OBITO AI — STUDENT PROFILE, ONBOARDING & PHOTO UPLOAD FINAL REPORT

**Firebase Project ID:** `obito-ai--the-shinobi-academy`

---

## 1. Files Created & Modified

### Created
- `services/firebase/profilePhotoService.ts`: Cross-platform (Android gallery + Web file picker) profile image picker (`expo-image-picker`), MIME/size validation (`JPG`, `JPEG`, `PNG`, `WEBP`, max 5 MB), resumable Firebase Storage uploader (`profile-images/{firebaseUID}/profile-image` with progress callback), and photo removal (`deleteProfilePhotoFromStorage`).
- `backend/tests/studentProfilePhoto.test.ts`: Unit tests for profile image MIME and size validation.
- `OBITO_STUDENT_PROFILE_FINAL_REPORT.md`: This report.

### Modified
- `stores/useAppStore.ts`: Added `photoURL`, `classGrade`, `schoolName`, `educationBoard`, `country`, `preferredLanguage`, `favouriteSubjects`, and `learningGoals` to `StudentProfile` so all 18 modules share the central authenticated student profile.
- `app/onboarding/index.tsx`:
  - Upgraded Step 1 with **Section A: Personal Details & Profile Photo** (`fullName` required, `username` required with Phase A5 availability check if not yet claimed, optional `schoolName` & `country`, plus `pickProfileImage` / preview / remove / upload progress).
  - Added custom subject entry (Step 4) and custom learning goal entry (Step 5).
  - Added incomplete profile resume on mount via `fetchStudentProfile()`.
  - Uploads picked photo to `profile-images/{uid}/profile-image`, saves `users/{uid}` with `onboardingCompleted: true`, syncs `useAppStore`, and routes to `/welcome`.
- `app/dashboard/index.tsx`: Added onboarding & auth guard so unauthenticated users route to `/auth` and authenticated users with `onboardingCompleted === false` route to `/onboarding`.
- `app/dashboard/profile.tsx`: Built the **SHINOBI IDENTITY** profile screen displaying fields in exact order: (1) circular profile photo, (2) `@username` below photo, (3) Full name, (4) Class / Grade, (5) School information, (6) Favourite subjects, (7) Learning goals, (8) Preferred language; plus **CHANGE PROFILE PHOTO**, **Remove**, **EDIT PROFILE** (pre-filled modal with Phase A5 username change, validation, save & refresh), and **LOGOUT** confirmation modal.
- `app/welcome.tsx`: Displays the student's circular profile photo alongside `@username` and `START YOUR SHINOBI JOURNEY`.

---

## 2. Firestore Document & Firebase Storage Structure

### Firestore (`users/{firebaseUID}`)
- `uid`, `fullName`, `username`, `normalizedUsername`, `classGrade`, `schoolName`, `educationBoard`, `country`, `preferredLanguage`, `favouriteSubjects`, `learningGoals`, `photoURL` (download URL only — no binary image data), `onboardingCompleted`, `profileCreatedAt`, `profileUpdatedAt` (`FieldValue.serverTimestamp()`).

### Firebase Storage (`profile-images/{firebaseUID}/profile-image`)
- Actual image file stored in Firebase Storage at `profile-images/{firebaseUID}/profile-image`; download URL saved to `users/{firebaseUID}.photoURL`.

---

## 3. Security Rules (`firebase/firestore.rules` & `firebase/storage.rules`)

- **Firestore (`firebase/firestore.rules`):** `users/{userId}` restricts read/create/update to `request.auth.uid == userId`, blocks `password`/`passwordHash`, enforces `uid` immutability, and keeps `username`/`normalizedUsername`/`usernameUpdatedAt` server-authoritative. `usernames/{normalizedUsername}` is locked (`allow read, write: if false;`).
- **Storage (`firebase/storage.rules`):** `profile-images/{uid}/{fileName}` allows `read` if signed in, `write` only if `request.auth.uid == uid` AND `size <= 5MB` AND `contentType.matches('image/(png|jpeg|webp)')`, and `delete` only if `request.auth.uid == uid`.

---

## 4. Test & Build Results

| Check | Command | Result |
| --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | **Exit 0** (0 errors) |
| Frontend Lint | `npm run lint` | **Exit 0** (0 errors) |
| Backend TypeScript | `Set-Location backend; npm run typecheck` | **Exit 0** (0 errors) |
| Auth, Profile & Photo Validation Suites | `npx tsx --test tests/studentProfilePhoto.test.ts tests/authPhaseA8.test.ts ... tests/firebaseAuth.test.ts` | **25 passed, 0 failed, 0 skipped** (9 suites) |
| Expo Web Export | `npx expo export --platform web` | **Exit 0** (`dist/` exported, 33 web bundles) |
| Expo Android Export | `npx expo export --platform android` | **Exit 0** (`dist/` exported, Android `.hbc` bundle) |

---

## 5. Screenshots, Known Issues & Remaining Verification

- **Screenshots:** Live interactive screenshots of the Profile Form and Profile Page were **not** captured in this pass because Chrome remote debugging (`DevToolsActivePort`) and `adb` are not enabled in this environment.
- **Remaining Live Checks:** Deploy `firebase/firestore.rules` and `firebase/storage.rules` (`firebase deploy --only firestore:rules,storage`), configure `backend/.env` with your Firebase Admin service account, and test live gallery/file photo upload end-to-end on Web and Android Dev Build.
- **Data Safety:** Existing PostgreSQL databases, backups, all 18 modules, and the live animated login screen remain intact.
