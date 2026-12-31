# OBITO AI — FIREBASE MIGRATION STAGE 1 REPORT

## 1. Required Firebase Services
1. **Firebase Authentication**: Email/password and future federated identity management mapped to Firebase `uid`.
2. **Cloud Firestore**: Document/subcollection database replacing PostgreSQL tables and in-memory fallback stores.
3. **Firebase Storage**: Private user file storage replacing local `backend/storage/` disk files.
4. **Firebase Admin SDK (`firebase-admin`)**: Server-side ID token verification, privileged XP/rank transactions, and moderation audit writes inside the Express backend.

## 2. Required Environment Variables
- **Frontend (`.env.example`, Expo public)**:
  - `EXPO_PUBLIC_FIREBASE_API_KEY`
  - `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
  - `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
  - `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
  - `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
  - `EXPO_PUBLIC_FIREBASE_APP_ID`
- **Backend (`backend/.env.example`, server-side only)**:
  - `FIREBASE_PROJECT_ID`
  - `FIREBASE_CLIENT_EMAIL`
  - `FIREBASE_PRIVATE_KEY`
  - `FIREBASE_STORAGE_BUCKET`

## 3. Required Packages (To Install in Stage 2)
- **Frontend**: `firebase` (Web + Expo JS SDK)
- **Backend**: `firebase-admin`

## 4. Proposed Firestore Collections & Mapping
- `users/{uid}` — Profile, pseudonymous alias, onboarding preferences (from `users`, `profiles`, `student_onboarding`).
- `users/{uid}/learning_progress/{docId}` — Chapter/topic completion and Kamui Library reading progress (from `learning_progress`).
- `users/{uid}/missions/{missionId}` — Study plans, missions, and focus sessions (from `study_plans`, `study_missions`).
- `users/{uid}/exams/{examId}` — Infinite Tsukuyomi test history & Hokage Exam Hall targets (from `tsukuyomi_tests`, `hokage_profiles`).
- `users/{uid}/ranks/state` & `users/{uid}/xp_transactions/{txId}` — Shinobi Rank System XP, coins, achievements, and cosmetics.
- `users/{uid}/projects/{projectId}` — Training Ground lab/coding/robotics projects and Scrolls notes/flashcards/mind maps.
- `users/{uid}/notifications/{notifId}` — Notification Center items & category preferences (replacing `central_notifications`).
- `community_posts/{postId}`, `community_projects/{projectId}`, `community_reports/{reportId}`, `moderation_audit/{auditId}` — Akatsuki Community & moderation records.

## 5. Files Created in Stage 1 (Preparation Only)
- `.env.example` & `backend/.env.example` (Firebase env var templates)
- `.gitignore` (excludes `.env`, `backend/.env`, `*firebase-adminsdk*.json`, `serviceAccountKey.json`)
- `services/firebase/config.ts`, `services/firebase/client.ts`, `services/firebase/interfaces.ts`
- `backend/src/config/env.ts` (optional `env.firebase` block)
- `backend/src/services/firebaseAdminService.ts`
- `firebase/firestore.rules` & `firebase/storage.rules`

## 6. Files to Modify in Future Stages (Stage 2+)
- `backend/src/middleware/authMiddleware.ts` (verify Firebase Bearer ID tokens via `verifyFirebaseBearerToken` alongside/replacing Argon2id sessions)
- `backend/src/services/rankEngineService.ts`, `missionsService.ts`, `notificationService.ts`, `storageService.ts`, `akatsukiService.ts`, `rinneganService.ts` (swap in Firestore/Firebase Storage adapters)
- `services/api/client.ts` (attach Firebase ID token automatically when signed in)

## 7. Migration Risks
- **UID Alignment**: Existing PostgreSQL UUIDs must be mapped cleanly to Firebase Auth `uid` values without orphaning student XP, missions, or saved projects.
- **Transactional Integrity**: Idempotent XP awards and mission slot conflict checks require Firestore Transactions on the backend via Admin SDK so clients cannot farm XP.
- **Offline Sync Conflict Resolution**: Queued offline actions (`offlineSyncService`) must preserve `idempotencyKey` checks against Firestore transactions.

## 8. Setup Instructions (When Ready for Stage 2)
1. Create a Firebase project in the Firebase Console and enable **Authentication**, **Cloud Firestore**, and **Storage**.
2. Register a Web App in Firebase Console and copy its config into root `.env` (`EXPO_PUBLIC_FIREBASE_*`).
3. Generate a Firebase Admin Service Account key (JSON) and place `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and `FIREBASE_STORAGE_BUCKET` in `backend/.env`.
4. Deploy `firebase/firestore.rules` and `firebase/storage.rules` before enabling client Firestore/Storage writes.
