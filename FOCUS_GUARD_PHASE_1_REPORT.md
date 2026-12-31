# SHINOBI FOCUS GUARD — PHASE 1 REPORT
## ARCHITECTURE & FOUNDATION AUDIT

**Project:** OBITO AI — THE SHINOBI ACADEMY  
**Module:** `SHINOBI FOCUS GUARD` (Independent 18th Module)  
**Phase:** Phase 1 — Architecture & Foundation Audit (Foundation Only; No Phase 2 Implementation)

---

## 1. Existing Architecture Audit

- **Frontend Stack**: React Native `0.88.2`, Expo `~58.1.5`, Expo Router `~58.1.2`, TypeScript `~6.0.3`, NativeWind `^4.2.7`, React Native Reanimated `4.7.1`, Zustand `^5.1.1`.
- **Android Configuration (`app.json`)**: Package `com.obitoai.academy`, `portrait` orientation, `dark` UI style, plugins `expo-router` and `expo-secure-store`. Currently uses managed Expo config without custom `android/` native directory (prebuild / Expo Dev Build required for native Android UsageStats).
- **Theme & UI (`constants/theme.ts`)**: Deep black `#08070D`, charcoal `#120F1B`, glassmorphism `rgba(18, 14, 28, 0.78)`, crimson `#B50932` / `#FF174F`, dimensional purple `#812BDB`, and fonts `Orbitron`, `Rajdhani`, `Exo 2`.
- **Existing Modules**: All 16+ core modules live under `app/modules/` + `app/dashboard/` with domain folders under `modules/` (`akatsuki`, `curriculum`, `hokage-exam`, `kamui-library`, `obito-socrates`, `rinnegan`, `scrolls`, `sharingan-ai`, `shinobi-missions`, `shinobi-quest`, `training-ground`, `tsukuyomi`).

---

## 2. Firebase & AI Integration Status (Verified)

- **Firebase Integration (`services/firebase/`, `backend/src/services/firebaseAdminService.ts`, `firestoreRepository.ts`, `firebaseStorageService.ts`, `moduleFirebaseBridge.ts`)**:
  - Stages 1–8 architecture, rules, and tests are implemented and verified with fallback adapters.
  - **Environment Status**: Root `.env` is not present (`False`), while `backend/.env` is present (`True`). Live Firebase project credentials (`EXPO_PUBLIC_FIREBASE_*` / `FIREBASE_PRIVATE_KEY`) are not yet populated in `.env`, so live Cloud Firestore writes fall back gracefully until configured.
- **AI Question-Generation Services (`services/api/aiService.ts` & `backend/src/routes/aiRoutes.ts`)**:
  - Verified live via `GET http://localhost:4000/api/ai/status`: `{ configured: true, provider: "gemini", model: "gemini-3.5-flash-lite" }`.
  - Supports `practice_questions` study tool via `POST /api/ai/chat` without exposing API keys in frontend code.
- **My Learning & Rinnegan Analytics**:
  - `GET /api/curriculum/*` and `GET /api/rinnegan/*` are active in `backend/src/app.ts` and connected to `moduleFirebaseBridge.ts`.

---

## 3. Module Structure Created (`modules/focus-guard/`)

- `modules/focus-guard/types/index.ts` — TypeScript models (`StudySessionPlan`, `DistractingAppSelection`, `FocusCheckpointQuestion`, `FocusCheckpointResult`, `AndroidUsagePermissionState`, `FocusGuardIntegrationContracts`).
- `modules/focus-guard/config/focusGuardConfig.ts` — Non-punitive guardrails, break presets (`5, 10, 15, 20` min), 10-question checkpoint constant, and OBITO AI visual tokens.
- `modules/focus-guard/android/androidCapabilities.ts` — Android `UsageStatsManager` capability descriptor and emergency package allowlist.
- `modules/focus-guard/services/focusGuardService.ts` — Typed integration contracts for My Learning, Sharingan AI, Rinnegan Analytics, Shinobi Missions, and Firebase (no fake persistent storage).
- Placeholder directories ready for Phase 2: `components/`, `screens/`, `navigation/`, `hooks/`, `utils/`.

---

## 4. Core Feature Architecture

1. **Study Session**: Select subject, chapter, and lesson from My Learning; track session timer, start/end timestamps, and completion state.
2. **Focus Protection**: User selects distracting entertainment apps; transparent, user-approved permissions; emergency calls and essential communication packages (`com.android.dialer`, `com.android.phone`, `com.android.emergency`, etc.) are always excluded.
3. **AI Checkpoint**: Generates 10 lesson-grounded questions (MCQ + short-answer) via Sharingan AI (`practice_questions`), grades answers, and provides explanations/revision support.
4. **Planned Break**: Students pre-select break duration; completing the 10-question checkpoint unlocks the planned break; non-punitive design with an explicit emergency bypass.

---

## 5. Android Technical Feasibility & Privacy Report

- **What IS Supported**:
  - `android.permission.PACKAGE_USAGE_STATS` (`UsageStatsManager`, Android 5.1+ / API 22+) lets the app detect foreground app usage **after** the user explicitly enables **Usage Access** in Android Settings (`Settings.ACTION_USAGE_ACCESS_SETTINGS`).
  - `android.permission.SYSTEM_ALERT_WINDOW` (Display over other apps, user-granted) allows showing a non-intrusive OBITO AI Focus Shield reminder overlay when a selected distracting app is opened during an active study session.
- **What Is NOT Possible / Excluded**:
  - **Expo Go cannot** access `UsageStatsManager` or custom native Android modules; an **Expo Development Build (`expo-dev-client` + `npx expo prebuild`)** is required for native Android enforcement.
  - **Web / iOS** cannot query installed Android packages or usage stats; Focus Guard on Web/iOS operates in timer + AI Checkpoint mode.
  - **Hard system-level app termination** is restricted by Android OS. We explicitly **do not** use `BIND_ACCESSIBILITY_SERVICE`, Device Admin abuse, or hidden background monitoring.
- **Play Store & Privacy Compliance**:
  - Transparent in-app disclosure before requesting Usage Access.
  - Never collect or upload full app-usage history to servers; evaluate selected-app checks locally on-device.

---

## 6. Integration Dependencies, Risks & Limitations

- **Dependencies**: My Learning (`/api/curriculum`), Sharingan AI (`/api/ai/chat`), Rinnegan Analytics (`/api/rinnegan`), Shinobi Missions (`/api/missions`), Firebase (`services/firebase/`), and `expo-dev-client` for Android native module compilation.
- **Risks & Limitations**:
  - Users on Android 11+ (API 30+) face package visibility filtering (`<queries>` / `QUERY_ALL_PACKAGES` Play Store policy); Phase 2 should use category-based `Intent.CATEGORY_LAUNCHER` queries for user-selectable apps rather than broad `QUERY_ALL_PACKAGES` if targeting Play Store distribution.
  - Live Firestore persistence requires populating `.env` / `backend/.env` Firebase keys.

---

## 7. Recommended Phase 2 Implementation Plan

1. Add `/app/modules/focus-guard.tsx` route and sidebar entry (preserving all existing 17 modules).
2. Build UI screens in `modules/focus-guard/screens/` (Session Setup, Active Focus Shield, 10-Question AI Checkpoint, Planned Break & Emergency Bypass) using existing OBITO AI glassmorphism + crimson/purple design tokens.
3. Connect `focusGuardService.ts` to `/api/curriculum`, `/api/ai/chat` (`practice_questions`), `/api/rinnegan`, and `moduleFirebaseBridge.ts`.
4. Implement optional native Android Expo Module (`UsageStatsManager` + transparent permission prompt) for Expo Dev Build, with graceful timer-only fallback on Web/Expo Go.
5. Add unit & integration tests and verify Android Dev Build + Web export.

---

## 8. Phase 1 Validation Results

*(See tool outputs verified in this session: TypeScript `tsc --noEmit`, ESLint `expo lint`, and backend tests.)*
