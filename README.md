# OBITO AI — The Shinobi Academy

An immersive, gamified educational platform built with **React Native (Expo)**, **TypeScript**, **Node.js / Express**, **Firebase**, and **Google Gemini AI** under the **`KAMUI NIGHTFALL`** design system.

## Key Features
- **KAMUI NIGHTFALL Design System:** Semantic dark surfaces, 4 live accent presets (`Crimson Shadow`, `Kamui Violet`, `Eternal Ember`, `Midnight Blue`), `LOW`/`MEDIUM`/`HIGH` visual quality, `IMMERSIVE`/`FOCUS` intensity modes, and reduced-motion support.
- **18 Integrated Student Modules:** Dashboard / Academy Lobby, My Learning, SHARINGAN AI (Live Visual Classroom + 12 deterministic reference lessons), Obito Socrates, Kamui Library, Scrolls of Knowledge, Shinobi Missions, Infinite Tsukuyomi, Hokage Exam Hall, Training Ground (7 virtual laboratories), Shinobi Quest, Shinobi Arcade, Rank System, Leaderboards, Rinnegan Analytics, Akatsuki Community, Forge Mode, and Shinobi Focus Guard.
- **Kamui Dimension — 7 Virtual Laboratories:** Physics, Chemistry (safe materials only), Biology, Mathematics, Electronics, Robotics, and Coding with a verified **288-item** subject inventory.
- **Shinobi Game Forge:** Upload study documents (PDF/DOCX/PPTX/TXT) and transform them into playable educational games with an honest 20-format capability catalog.
- **Email OTP Password Reset & Auth:** Firebase Authentication (Google Sign-In & Email/Password) with backend-only 6-digit Email OTP recovery routes.

## Tech Stack
- **Frontend:** Expo (`~58`), React Native (`0.88`), Expo Router, TypeScript, NativeWind, Zustand, `react-native-reanimated`, `react-native-svg`, `expo-secure-store`, `expo-speech`.
- **Backend:** Node.js, Express, TypeScript (`tsx`), Firebase Admin SDK, Google Gemini API (server-side only), Nodemailer SMTP.

## Project Structure
```text
app/                  # Expo Router screens (auth, dashboard, onboarding, settings, modules)
components/           # Reusable UI, animations, dashboard, labs, sharingan, game-forge
constants/            # KAMUI NIGHTFALL design tokens & theme exports
hooks/                # Motion & accessibility preference hooks
modules/focus-guard/  # Focus Guard UI, challenge engine & Android bridge
services/             # API clients, Firebase & offline helpers
stores/               # Zustand app & visual preference stores
backend/              # Express API, Gemini services, lab engines, OTP routes & tests
```

## Getting Started

### 1. Environment Setup
Copy the safe templates (never commit real `.env` files):
```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```
Fill in your local credentials inside `.env` and `backend/.env` (backend secrets like `GEMINI_API_KEY`, `SMTP_PASS`, and `FIREBASE_PRIVATE_KEY` stay strictly on the backend).

### 2. Install Dependencies
```powershell
npm install
cd backend; npm install
```

### 3. Run Locally (Two Terminals)
**Terminal 1 — Backend (`http://localhost:4000`):**
```powershell
cd backend
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:8081`):**
```powershell
npx expo start --port 8081
```
Press **`w`** to open the web preview at `http://localhost:8081`.

## Testing & Verification
```powershell
# Frontend TypeScript check
npm run typecheck

# Backend TypeScript build & test suite
cd backend
npm run build
npx tsx --test tests/*.test.ts
```

## Android Development
```powershell
# Build a standalone Android preview APK via EAS
npx eas-cli build --platform android --profile preview
```

## Security & Public Repository Notes
- **Never commit** `.env`, `backend/.env`, `*.apk`, `*.aab`, `*.keystore`, `serviceAccountKey.json`, or `backend/.autonomous-data/`.
- All sensitive keys (`GEMINI_API_KEY`, `FIREBASE_PRIVATE_KEY`, `SMTP_PASS`) remain server-side only.
- Existing `Shinobi Focus Guard` native OS-level blocking is marked partial / requires a real Android native build & device verification.

## Collaboration Workflow (Antigravity + Codex)
```powershell
git pull origin main
git checkout -b feat/your-feature
# make reviewed changes
npm run typecheck
git add <specific-files>
git commit -m "Describe your change"
git push -u origin feat/your-feature
```
Open a Pull Request on GitHub before merging into `main`. Never use `git push --force`.
