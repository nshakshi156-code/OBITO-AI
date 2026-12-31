# OBITO AI — BUG FIX & REGRESSION REPORT
**Date:** 2026-12-31

## 1. Bugs Discovered & Fixed Across Phases 1–8
1. **`TS2307` missing `@react-native-async-storage/async-storage`** → Replaced in `stores/useVisualPreferencesStore.ts` with cross-platform `expo-secure-store` (native) + `localStorage` (web) + memory fallback.
2. **`TS2551` `StyleSheet.absoluteFillObject` type error** → Fixed in `components/animations/KamuiIntroSequence.tsx`.
3. **Returning student routed to `/welcome` instead of `/dashboard`** → Fixed in `app/index.tsx`.
4. **Hardcoded `shinobi@obitoai.academy` email** → Verified `0` hits across live source.
5. **Double-JSON encoding bug in Training Ground POST requests** → Fixed in `services/api/trainingGroundService.ts` + defensive guard in `services/api/client.ts`.
6. **16 legacy `AnimatedBackground` screens** → Migrated all 16 to `KamuiCinematicBackground` (`0` remaining).

## 2. Full Backend Regression Results
- **Command:** `Set-Location backend; npm run build; npx tsx --test tests/*.test.ts`
- **Build (`tsc`):** `exit 0`
- **Tests:** `246` total — **`244 PASS`**, **`1 FAIL`**, **`1 SKIPPED`** (`41.47s`).
- **Remaining Failure:** `tests/socrates.test.ts:103` — upstream Gemini returned HTTP `502` on the reflection report step during the test run (external API flakiness, not a local code defect).
