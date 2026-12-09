import type { CapacitorConfig } from '@capacitor/cli';

// ============================================================================
// TikDL Android app — Capacitor configuration
// ----------------------------------------------------------------------------
// ARCHITECTURE: locally-bundled app UI + live production backend.
//
// The app UI (the three /app screens) is built into www/ by
// scripts/build-android-web.mjs from the SAME sources the website serves
// (src/app/app/**, src/components/app/**). The WebView loads those bundled
// assets from the app's local origin — app-side fixes ship WITH the APK
// instead of waiting for a web deploy. (This is the lesson of v1.1.0: with
// server.url the shell loaded production's /app, so a fix that was only
// pushed to an unmerged branch never reached the phone.)
//
// All data still comes from the EXISTING production backend:
//   - JSON APIs via src/lib/api-fetch.ts — CapacitorHttp (native HTTP, no
//     CORS needed) on device, plain fetch in a normal browser.
//   - File downloads via an <a href> to the absolute /api/proxy URL —
//     allowNavigation (below) keeps that request inside the WebView so
//     MainActivity's DownloadListener routes it to the DownloadManager.
//   - Website pages opened from the app menu also load inside the WebView
//     via allowNavigation.
//
// The website at "/" is a separate, unchanged experience; the app surface
// lives only under /app (locally bundled) and https://…/app (website).
//
// No secrets inside the APK: the backend origin and GA measurement ID are
// public information (visible on every website page).
// ============================================================================

const config: CapacitorConfig = {
  appId: 'site.leadforgeai.tikdl',
  appName: 'TikDL',
  webDir: 'www',
  backgroundColor: '#000000',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    // No server.url: the WebView boots the bundled www/index.html from the
    // app's local origin (https://localhost by default on Android).
    //
    // Keep TikDL's own origin navigating INSIDE the WebView: the download
    // <a href="https://…/api/proxy?..."> must surface as a WebView download
    // (→ DownloadManager), and menu links to website pages (/tools, /about,
    // …) load in-app instead of kicking the user out to Chrome. Every other
    // domain (e.g. tiktok.com) still opens in the external browser by
    // Capacitor's default behavior.
    allowNavigation: ['tikdl.leadforgeai.site'],
    cleartext: false,
  },
};

export default config;
