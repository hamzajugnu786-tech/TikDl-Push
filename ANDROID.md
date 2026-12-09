# TikDL Android App — Architecture & Build Guide

First installable Android APK for TikDL. The app shares the EXISTING
production backend — there is no second backend, database, provider stack
or user system.

## Architecture (why it looks like this)

The Android app is a thin **Capacitor 7** native shell that loads the
dedicated app interface served by the existing Next.js production server:

```
┌────────────────────────── Android app (site.leadforgeai.tikdl) ──┐
│  Native shell: splash, status bar, back button, DownloadManager   │
│  WebView → https://tikdl.leadforgeai.site/app                     │
└───────────────────────────────────────────────────────────────────┘
              │ same origin — no CORS, no CSP change
              ▼
   Existing TikDL Next.js server (Vercel)
   ├── /app            ← NEW: app-only UI (downloader-first, bottom nav)
   ├── /api/download   ← existing extraction API + provider fallback
   ├── /api/proxy      ← existing streaming download proxy
   ├── /api/config/ads ← existing interstitial ad config
   └── everything else ← the website, 100% unchanged
```

Why `server.url` (remote) instead of bundling the web app in the APK:

1. The site is SSR (`output: "standalone"`, `force-dynamic`, API routes,
   middleware) — it cannot be statically exported into the APK.
2. Loading `/app` from the same origin keeps every API call same-origin:
   zero CORS/CSP/security changes, zero provider keys in the APK
   (the APK contains only the public site URL).
3. App updates ship with website deploys — one repo, one maintenance path.

## What lives where

| Path | Purpose |
| --- | --- |
| `src/app/app/` | App-only screens: home (downloader), `/app/history`, `/app/how-to-use`. `noindex` — kept out of Google to protect existing SEO. |
| `src/components/app/` | `AppHeader` (brand + menu linking to EXISTING website pages) and `BottomNav` (floating 3-button bar, raised circular Home). |
| `capacitor.config.ts` | App ID `site.leadforgeai.tikdl`, name "TikDL", `server.url = https://tikdl.leadforgeai.site/app`. |
| `android/` | The Capacitor Android project (MainActivity adds a `DownloadListener` → system `DownloadManager`: files land in the public Downloads folder with a progress notification, no storage permission needed on Android 10+). |
| `www/` | Placeholder required by the Capacitor CLI — unused at runtime because `server.url` is set. |

Shared with the website (no duplication): history uses the same
`localStorage['tiktokHistory']` key with the same 24h expiry; GA4 events
use the same `src/lib/analytics` taxonomy; the interstitial ad flow uses the
same `/api/config/ads` config.

## Deploy dependency (important)

The APK loads `https://tikdl.leadforgeai.site/app`. The `/app` route ships
on the `feature/tikdl-android-app` branch — **the app shows the website's
404 page until this branch is merged and deployed**. After the owner
approves, merge to `main` and the app works immediately (no APK change
needed).

## Build from a fresh clone

Requirements: Node 20+, JDK 21 (Temurin), Android SDK (platform 35,
build-tools 35.0.0).

```bash
npm ci                      # web deps incl. @capacitor/android (devDep)
npx cap sync android        # regenerates android/app/src/main/assets/*
cd android
echo "sdk.dir=$ANDROID_HOME" > local.properties
JAVA_HOME=<path-to-jdk21> ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

The debug APK is debug-signed and installable directly on any Android phone
(enable "install from unknown sources"). A Play Store release APK requires
a release keystore that does not exist yet — generate one when Play
publishing is planned.

## Release checklist (future)

- [ ] Merge `feature/tikdl-android-app` to `main` (owner approval)
- [ ] `keytool -genkeypair` → `android/key.properties` (NEVER commit it)
- [ ] Add a `release` signingConfig in `android/app/build.gradle`
- [ ] `./gradlew assembleRelease`
