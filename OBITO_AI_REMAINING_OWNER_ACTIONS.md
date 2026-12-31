# OBITO AI — REMAINING OWNER ACTIONS
**Date:** 2026-12-31

1. **SMTP Credentials (for live 6-digit Email OTP):** Replace rejected Gmail App Password in `backend/.env` with a valid Brevo SMTP key or regenerated Gmail App Password.
2. **Firebase Admin Key:** Set `FIREBASE_PRIVATE_KEY` (and `OWNER_FIREBASE_UIDS`) in `backend/.env` for live OTP password resets and owner command-centre authentication.
3. **Rebuild Preview APK (to include Phases 1–8):** Run `npx eas-cli build --platform android --profile preview` (existing `obito-ai-preview.apk` predates Phases 1–8).
4. **Live Android Device Testing:** Install the rebuilt preview APK on a real Android phone to verify login, visual classroom, labs, Focus Guard native permissions, and offline sync.
5. **Production Hosting:** Deploy the Express backend + PostgreSQL/worker to an HTTPS host (e.g., Render/Railway/Fly.io) and configure the mobile app's production API URL (never `localhost`).
6. **Optional Browser Screenshots:** Enable `chrome://inspect/#remote-debugging` if you want automated Playwright/DevTools screenshot capture at `http://localhost:8081`.
