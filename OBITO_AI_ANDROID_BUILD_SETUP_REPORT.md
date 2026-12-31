# OBITO AI — Android APK + AAB Build Setup Report

## Report Status

The existing Expo project and EAS profiles were audited and prepared. No APK or AAB was generated, and no build was submitted or published.

## Files Changed

- `app.json`
- `eas.json`
- `package.json`
- `.env.example`
- `.env.production.example`
- `.gitignore`

## Android Application Identity

| Item | Value |
|---|---|
| App name | OBITO AI |
| Subtitle | THE SHINOBI ACADEMY |
| Android application ID | `com.obitoai.academy` |
| iOS bundle identifier | `com.obitoai.academy` |
| Expo version | `1.0.0` |
| Android version code | `1` |
| Expo SDK | `58` |
| React Native | `0.88.2` |
| Orientation | Portrait |
| UI | Dark |
| Adaptive icon background | `#08070D` |

The package identifier was not changed because it was already configured. Confirm that `com.obitoai.academy` is not already registered to another application or Play listing before any first production release.

## Existing Assets

Verified asset dimensions:

- Main icon: `1024 x 1024`
- Android foreground: `1024 x 1024`
- Android background: `512 x 512`
- Android monochrome: `432 x 432`
- Favicon: `48 x 48`

The splash currently uses `assets/icon.png` with a `#08070D` background.

## EAS Profiles

Existing profiles remain valid:

| Profile | Distribution | Output |
|---|---|---|
| `development` | Internal | Android APK with development client |
| `preview` | Internal | Signed release APK |
| `production` | Play production | Android App Bundle (AAB) |

`production.autoIncrement` remains enabled and `appVersionSource` remains remote.

The project also exposes package scripts:

- `npm run build:android:preview`
- `npm run build:android:production`

These scripts resolve `npx eas-cli` directly, so a global `eas` installation is not required.

## Release Blockers

1. Not logged into an Expo account in this environment.
2. No Expo project ID has been configured locally through `eas init` or `eas build:configure`.
3. No `google-services.json` exists.
4. Firebase Android registration for `com.obitoai.academy` is not verified.
5. Native Google Sign-In client IDs are not configured.
6. `EXPO_PUBLIC_API_URL` is currently localhost in the local `.env`.
7. No deployed HTTPS backend URL has been provided.
8. Firebase Admin credentials for the backend are not configured.
9. PostgreSQL credentials are not working.
10. No APK or AAB binary exists.
11. No Android SDK/JDK/ADB or connected device was available for local installation testing.

## Firebase and Backend Requirements

Before the preview or production build:

1. Deploy the OBITO AI backend to an HTTPS endpoint.
2. Set `EXPO_PUBLIC_API_URL` to `<HTTPS-ENDPOINT>/api` in EAS environment variables.
3. Set the Firebase web environment variables in EAS.
4. Register an Android app in Firebase using `com.obitoai.academy`.
5. Add the matching SHA-1 and SHA-256 fingerprints.
6. Download `google-services.json`, place it in the project root only for the build, and keep it out of Git.
7. Configure Google OAuth web and Android client IDs.
8. Configure backend-only `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, and `FIREBASE_STORAGE_BUCKET`.
9. Use correct PostgreSQL credentials and run migrations if PostgreSQL is required.

Never place Firebase Admin private keys or service-account JSON in Expo public environment variables or the Android app.

## Android Permission and Privacy Review

Current implemented/platform-requested areas:

- Expo Image Picker for profile/images/documents.
- Firebase networking and secure storage.
- Voice narration through `expo-speech`.
- Optional browser/Android voice recognition.
- Focus Guard usage-statistics and optional overlay capability.

The Focus Guard implementation explicitly excludes:

- Accessibility Service binding.
- Call phone permission.
- Read call log permission.

Usage Access remains sensitive and requires clear user consent and Play Store declaration if the native feature is published. Essential communication and emergency apps are filtered from blocking.

## Privacy and Play Store Readiness

The app requires owner verification for the following:

- Publish a hosted privacy policy and, if required, terms of service.
- Complete Google Play Data Safety declarations for Firebase account/profile data, AI prompts, uploaded media, and module activity.
- Declare the actual target audience and child/family policy status.
- Complete content rating.
- Define account deletion and deletion of associated student data.
- Determine whether camera/photo, microphone, usage access, or contact/phone permissions are truly needed in the published build.
- Provide in-app or Play-listed support contact details.
- Provide an age-appropriate experience if the app targets children.

The existing settings UI currently describes deletion as a request and should be verified against a real server-side deletion process before release.

## Exact Commands

Install EAS CLI:

```powershell
npm install --global eas-cli
```

Authenticate:

```powershell
npx eas-cli login
```

Verify account:

```powershell
npx eas-cli whoami
```

Initialize/link the Expo project:

```powershell
npx eas-cli build:configure
```

If a project link is required, use `npx eas-cli init` only after the owner approves the Expo account and project.

Configure the deployed backend and Firebase values in EAS environment variables before building:

```powershell
npx eas-cli env:create --environment production --name EXPO_PUBLIC_API_URL --value https://api.example.com/api
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --value <FIREBASE_WEB_API_KEY>
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN --value <FIREBASE_AUTH_DOMAIN>
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FIREBASE_PROJECT_ID --value <FIREBASE_PROJECT_ID>
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET --value <FIREBASE_STORAGE_BUCKET>
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID --value <FIREBASE_SENDER_ID>
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FIREBASE_APP_ID --value <FIREBASE_APP_ID>
```

Generate preview APK:

```powershell
npm run build:android:preview
```

Generate production AAB:

```powershell
npm run build:android:production
```

No paid or remote build should be started until the owner approves the Expo account, deployed backend, signing setup, and Firebase configuration.

## Generated Artifact Status

| Artifact | Status |
|---|---|
| Preview APK | Not generated |
| Production AAB | Not generated |
| Development APK | Not claimed |

## Testing Checklist

Before an artifact is accepted:

- Install and launch the signed preview APK.
- Verify splash, icon, fonts, navigation, and responsive layouts.
- Test password registration/login/logout and restart/session restoration.
- Test Firebase profile, username, display name, and Firestore persistence.
- Test Google Sign-In with matching Android OAuth configuration.
- Test image upload and remove photo.
- Open all 18 module routes.
- Test SHARINGAN AI chat and Visual Classroom.
- Test visual lesson generation with a live AI key.
- Test drawing, highlight, eraser, zoom, pan, voice, mute, replay, and next/previous controls.
- Test offline startup and network error/retry states.
- Test Focus Guard usage permission transparently.
- Test low-memory and smaller Android screen layouts.
- Verify no private credentials appear in app bundles or source.

## Google Play Publishing Checklist

- Confirm ownership of `com.obitoai.academy`.
- Upload the production AAB to a closed/internal test track.
- Complete store listing, screenshots, icon, feature graphic, and descriptions.
- Complete privacy policy and Data Safety forms.
- Declare account deletion and data retention behavior.
- Declare target audience and ads.
- Complete content rating.
- Configure app access and test credentials.
- Review sensitive permissions and native Focus Guard declarations.
- Run Play pre-launch reports.
- Promote only after approved internal testing.
