# SHINOBI FOCUS GUARD — PHASE 4 REPORT
## ANDROID FOCUS PROTECTION

**Project:** OBITO AI — THE SHINOBI ACADEMY  
**Module:** `SHINOBI FOCUS GUARD`  
**Phase:** Phase 4 — Android Focus Protection  
**Status:** Bridge, on-device storage, permission disclosure UI, and Kotlin `UsageStatsManager` helper implemented. **Not tested on a live Android device/emulator** (`adb` is not installed/connected in this environment). Hard OS-level app blocking is **not** claimed.

---

## 1. Android Implementation Details

- **Kotlin Native Helper (`modules/focus-guard/android/ShinobiFocusGuardModule.kt`)**:
  - `hasUsageStatsPermission()`: checks `AppOpsManager.OPSTR_GET_USAGE_STATS` cleanly for API 29+ (`unsafeCheckOpNoThrow`) and API 22–28 (`checkOpNoThrow`).
  - `openUsageAccessSettings()`: opens `Settings.ACTION_USAGE_ACCESS_SETTINGS` transparently when requested by the user.
  - `getLaunchableApps()`: queries `Intent.CATEGORY_LAUNCHER` for user-installed apps while filtering out system apps and essential dialer/phone/emergency packages.
  - `detectForegroundDistractingApp(selectedPackages)`: uses `UsageStatsManager.queryEvents()` over the last 10s only when `hasUsageStatsPermission()` is true and a study session is active.
- **React Native Bridge (`modules/focus-guard/android/focusProtectionBridge.ts`)**:
  - `inspectAndroidPermissionState()`: detects Web/iOS vs. Expo Go vs. Expo Dev Build (`NativeModules.ShinobiFocusGuard`).
  - `saveSelectedAppsOnDevice()` / `loadSelectedAppsOnDevice()`: stores distracting-app selections strictly on-device (`expo-secure-store` on native, `localStorage` on web) — never transmitting installed-app lists to the backend.
  - `filterEssentialCommunicationApps()`: ensures emergency dialer/phone/settings packages can never be added to the distracting list.
- **Protection Lifecycle Hook (`modules/focus-guard/hooks/useFocusProtection.ts`)**:
  - Activates detection **only** when `sessionStatus === 'active'` and Usage Access is granted.
  - Re-checks permissions on `AppState` `'active'` transitions to detect permission grant or revocation.
  - Stops protection immediately when the session ends, pauses, or uses the non-punitive Emergency Bypass.

---

## 2. Permissions Required & Privacy Policy

- **Required (Android Dev Build only)**: `android.permission.PACKAGE_USAGE_STATS` (user-granted in Android Settings).
- **Explicitly Excluded**: `BIND_ACCESSIBILITY_SERVICE`, `CALL_PHONE`, `READ_CALL_LOG`, hidden background monitoring, or deceptive overlays.
- **Essential Access**: `com.android.dialer`, `com.google.android.dialer`, `com.android.phone`, `com.android.emergency`, `com.android.settings`, and `com.obitoai.academy` are always allowed.

---

## 3. Actual Capabilities vs. Limitations

- **Implemented**: Transparent permission disclosure UI, Android Settings deep-link, permission revocation detection, on-device app selection persistence, and Kotlin `UsageStatsManager` detection helper ready for `npx expo prebuild` / Expo Development Build.
- **Limitations**:
  - Expo Go and Web cannot load custom native Kotlin modules (`NativeModules.ShinobiFocusGuard` is `null`), so Focus Guard runs in **Timer-Only Mode** there.
  - Hard OS-level app blocking is **not** implemented and **not** claimed.
  - **Device/Emulator Tested**: None in this environment (`ADB_NOT_FOUND`). Live Android device testing (permission grant/deny/revoke, foreground app detection) remains to be executed on a physical Android device or Android Studio Emulator with an Expo Dev Build.

---

## 4. Validation Results

- **Frontend TypeScript (`npm run typecheck`)**: Passed (0 errors).
- **Frontend ESLint (`npm run lint`)**: Passed (0 errors).
- **Phase 3 Unit Tests (`npx tsx --test tests/focusGuardPhase3.test.ts`)**: 2 passed, 0 failed.
- **Expo Web Export (`npx expo export --platform web`)**: Passed (1534 modules).
- **Expo Android Export (`npx expo export --platform android`)**: Passed (1968 modules).

---

## 5. Remaining Work

- Run `npx expo prebuild --platform android` + `expo-dev-client` build and test `ShinobiFocusGuardHelper` on a physical Android device / Android Studio Emulator for grant/deny/revoke and foreground detection.
- Proceed to **Phase 5** (AI Checkpoint & Break Unlock) upon your approval.
