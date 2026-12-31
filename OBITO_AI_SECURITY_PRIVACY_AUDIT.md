# OBITO AI — THE SHINOBI ACADEMY
## Complete Application Security & Privacy Audit Report

**Date:** 2026-12-30  
**Scope:** Authentication, Firestore Rules, Document/Storage Security, Express Backend, AI/Document Privacy, Android Privacy, Dependencies, and Automated Secret Scan  
**Honesty Rule:** Findings are strictly derived from real code inspection and executed commands. No secret values are printed. Live cross-account penetration tests against production Firebase were **not** executed in this environment.

---

## 1. Executive Summary

| Domain | Status | Key Finding |
| --- | --- | --- |
| Hardcoded Secrets Scan (`app/`, `components/`, `services/`, `backend/src/`) | **PASS** | `0` private keys, `0` hardcoded `sk-` keys, `0` hardcoded `AIza` keys in source files. |
| Authentication & Token Protection | **PASS** | `moduleAuthGuard` protects `/api/ai`, `/api/game-forge`, `/api/labs`, and all module endpoints. |
| Firestore Security Rules (`firebase/firestore.rules`) | **PASS** | Default deny (`/{document=**}`); strict UID ownership; `usernames`, `examResults`, `achievements`, `userRanks` locked from client writes; `gameForgeAttempts` append-only. |
| Document Upload Security (`gameForgeRoutes.ts`) | **PASS** | `multer` 10 MB memory limit, strict extension check (`pdf`, `docx`, `pptx`, `txt`, `md`), path-traversal blocked in Coding Lab (`sanitizeNewFileName`). |
| Multiplayer Privacy (`gameForgeBattleService.ts`) | **PASS** | Non-members receive `403 Access denied`; `PublicBattleView` strips private `userId`; answers hidden pre-submission; duplicate submissions blocked. |
| Android Permissions (`app.json`) | **PASS** | Minimal configuration; no hidden SMS, call-log, location, or background tracking permissions. |
| Frontend Dependencies (`npm audit --omit=dev`) | **HIGH (Transitive)** | `8` vulnerabilities (`5 moderate`, `3 high`): `node-forge` (non-breaking fix available), `css-what`/`domutils` via `react-native-svg`, `minimatch` via `@expo/fingerprint`. |
| Backend Dependencies (`backend: npm audit --omit=dev`) | **HIGH** | `2 high` vulnerabilities: `nodemailer <=10.1.3` and `zod <4.6.6`. Breaking major upgrades available (`nodemailer@11`, `zod@4`); do **not** run `npm audit fix --force` blindly. |
| Live Cross-User Firebase Penetration Test | **NOT TESTED** | Requires two live authenticated Firebase test accounts / emulator suite. |

---

## 2. Prioritized Findings & Severity

### HIGH
1. **`nodemailer <=10.1.3` (Backend Dependency)** — Multiple SMTP/addressparser advisories.
   - *Mitigation / Action*: Plan a tested upgrade to `nodemailer@11.x` and validate email templates.
2. **`zod <4.6.6` (Backend Dependency)** — Memory exhaustion on oversized constrained collections (`GHSA-mrhx-c7xc-m3w5`).
   - *Mitigation / Action*: Express `express.json({ limit: '1mb' })` mitigates giant payloads; plan tested migration to `zod@4`.
3. **`node-forge <=1.4.6` (Frontend Transitive via `expo`)** — X.509 certificate parsing issues.
   - *Mitigation / Action*: Non-breaking update flagged by `npm audit fix` (test Expo build after updating).

### MEDIUM
4. **File Extension Validation Alone** — `gameForgeService.ts` routes parsers primarily by file extension (`.pdf`, `.docx`, `.pptx`, `.txt`).
   - *Mitigation / Action*: Add magic-byte signature verification (`%PDF-` for PDF, `PK\x03\x04` for DOCX/PPTX) alongside extension checks.
5. **In-Memory Backend Maps (`memoryDocs`, `memoryGames`, `rooms`)** — Uploaded document content and battle rooms do not persist across server restarts and are not bounded by an LRU eviction cap.
   - *Mitigation / Action*: Move document metadata & files to Cloud Firestore + Firebase Storage.

### LOW / INFORMATIONAL
6. **Sandbox `iframe` (`CodingLabView.tsx`)** — Uses `sandbox="allow-scripts"` (no `allow-same-origin`, preventing parent DOM/cookie access).
7. **Default-Deny Firestore Rules** — Verified intact in `firebase/firestore.rules`.
8. **Zero Hardcoded Secrets** — Verified via regex scan across `app/`, `components/`, `services/`, and `backend/src/`.

---

## 3. Test Evidence Summary

| Test / Check | Command | Result |
| --- | --- | --- |
| Secret Scan | PowerShell `Select-String` across source dirs | **PASS** (0 matches) |
| Frontend Dependency Audit | `npm audit --omit=dev` | **8 vulnerabilities** (5 mod, 3 high) |
| Backend Dependency Audit | `backend: npm audit --omit=dev` | **2 high vulnerabilities** |
| All 18 Unit Test Suites | Previously verified in session (`task-5034`) | **PASS** (56/56 passed) |
| Live Cross-Account Firestore Rules Test | Emulator / test accounts | **NOT TESTED** |
