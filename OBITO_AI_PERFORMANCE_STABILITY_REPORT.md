# OBITO AI — THE SHINOBI ACADEMY
## Performance, Stability & Reliability Engineering Report

**Date:** 2026-12-30  
**Scope:** Application-wide stability checks + targeted timer & SVG drawing optimizations  
**Honesty Rule:** Only real, measured metrics (bundle sizes, test durations, static checks) are recorded. Physical Android FPS, cold-start milliseconds, and device RAM usage are marked **`NOT TESTED`** because no Android emulator, `adb`, or physical device is available in this environment.

---

## 1. Real Optimizations Applied

| File | Problem Found | Fix Applied | Impact |
| --- | --- | --- | --- |
| `components/game-forge/GameBattleLobbyPanel.tsx` | Polling `useEffect` depended on the full `battle` object, causing `setInterval` to be torn down and recreated on every poll response. | Keyed effect strictly on `[battleCode, battleStatus]` with an `active` cancellation guard. | Eliminates timer churn and prevents `setState` on unmounted components. |
| `components/sharingan/SharinganVisualLabPanel.tsx` | Freehand whiteboard recorded every single sub-pixel drag event unboundedly. | Added a **`2px` jitter deadzone** and **`250`-point cap per stroke**. | Prevents unbounded SVG `<Polyline>` vertex growth on long drags on low-end Android phones. |

---

## 2. Actual Verified Measurements

| Metric | Result | Status |
| --- | --- | --- |
| All 18 Unit Test Suites | **56 / 56 passed, 0 failed, 0 skipped** (`577ms`) | **PASS** |
| Frontend TypeScript (`npm run typecheck`) | Exit code 0 | **PASS** |
| ESLint (`npm run lint`) | Exit code 0 | **PASS** |
| Expo Web Export (`dist-web-check`) | `Exported: dist-web-check` | **PASS** |
| Expo Android Hermes Export (`dist-android-check`) | `Exported: dist-android-check` (Hermes `7.8MB`) | **PASS** |
| Android Cold-Start / Frame FPS / Heap RAM | Unavailable without physical device/emulator | **NOT TESTED** |
| Live Firestore Query Latency | Unavailable without live production load | **NOT TESTED** |

---

## 3. Existing Stability Safeguards Confirmed
- `services/api/client.ts`: Uses `AbortController` timeouts (`10000ms` default) and bounded GET retries (`maxAttempts = 2`, non-idempotent POST/DELETE = `1`).
- `firebase/firestore.rules`: Append-only `gameForgeAttempts` (prevents retroactive score tampering) and strict UID isolation on all user collections.
- `services/firebase/gameForgePersistence.ts`: Gracefully degrades when offline or unconfigured instead of crashing.
- `components/labs/KamuiFacilityScene.tsx`: Mounts only **1** lab room interior SVG at a time (lazy single-room switcher).

---

## 4. Remaining Optimization Opportunities
1. Replace 3s HTTP polling in `GameBattleLobbyPanel.tsx` with Firestore `onSnapshot` or WebSockets for lower battery/network usage during live battles.
2. Add a React ErrorBoundary around `/modules/training-ground` and `/modules/game-forge` to catch unexpected SVG/document-parse runtime errors gracefully.
3. Profile actual startup, memory, and scroll FPS on a low-end Android device (`360×800`) once `adb`/emulator is available.
