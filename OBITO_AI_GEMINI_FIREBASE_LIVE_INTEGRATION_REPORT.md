# OBITO AI — GEMINI & FIREBASE LIVE INTEGRATION REPORT
**Date:** 2026-12-31

| Integration | Status | Evidence |
| --- | --- | --- |
| **Gemini Backend AI Service** | **CONFIGURED / MIXED** | `GEMINI_API_KEY` stays backend-only; `tsukuyomi` AI Analyst test passed live (`3651ms`), `socrates.test.ts:103` hit upstream `502` on 1 run |
| **Firebase Client Auth** | **CONFIGURED** | Client Auth flow wired cleanly; `shinobi@obitoai.academy` removed (`0` hits) |
| **Firebase Admin SDK (`FIREBASE_PRIVATE_KEY`)** | **BLOCKED** | Unset in `backend/.env` — blocks live server-side OTP password resets & custom claims |
| **Email OTP SMTP Delivery** | **BLOCKED** | Gmail rejected configured `SMTP_PASS` (`EAUTH 535`); mocked OTP test suite passes **`4/4`** |
| **Secrets in Frontend Bundles** | **PASS** | `GEMINI_API_KEY`, `SMTP_PASS`, `FIREBASE_PRIVATE_KEY` are backend-only |
