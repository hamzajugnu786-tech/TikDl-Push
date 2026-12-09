import type { CapacitorConfig } from '@capacitor/cli';

// ============================================================================
// TikDL Android app — Capacitor configuration
// ----------------------------------------------------------------------------
// ARCHITECTURE: remote-URL shell. The app loads the dedicated /app interface
// served by the EXISTING TikDL Next.js production server. All APIs
// (/api/download, /api/proxy, /api/config/ads, /api/thumbnail) are called
// same-origin from the WebView — zero CORS/CSP changes, zero duplicated
// backend, zero secrets inside the APK (this URL is public information).
//
// The website at "/" is a separate, unchanged experience; the app surface
// lives only under /app.
//
// webDir points to a placeholder because no web assets are bundled — the
// Capacitor CLI requires the key to exist, but with server.url set the
// WebView never reads from it.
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
    // The dedicated app interface on the existing production backend.
    url: 'https://tikdl.leadforgeai.site/app',
    // Only TikDL's own origin navigates inside the app. Every other link
    // (e.g. tiktok.com) is opened in the external browser by Capacitor's
    // default behavior.
    allowNavigation: ['tikdl.leadforgeai.site'],
    cleartext: false,
  },
};

export default config;
