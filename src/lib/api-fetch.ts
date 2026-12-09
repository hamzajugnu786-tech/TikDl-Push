// ============================================================================
// TikDL — API fetch helper for the /app surface (website + Android APK)
// ----------------------------------------------------------------------------
// WHY THIS EXISTS
// The /app downloader UI is compiled TWICE from the SAME source files:
//   1. By Next.js for the website route https://tikdl.leadforgeai.site/app
//      (API_BASE = ''  → all URLs stay relative/same-origin, exactly as before).
//   2. By the Android app build (scripts/build-android-web.mjs → esbuild),
//      which bundles the SAME pages INSIDE the APK (Capacitor local mode) so
//      app fixes ship with the APK instead of depending on a web deploy.
//      There API_BASE is defined to the production origin.
//
// WHY THE NATIVE BRIDGE
// The production APIs do not send CORS headers (verified: OPTIONS preflight
// returns 204 with no Access-Control-Allow-Origin). That is irrelevant for
// the website (same-origin), but a locally-bundled app would be blocked by
// the WebView's CORS rules. Capacitor's built-in CapacitorHttp plugin
// performs the request through the NATIVE Android HTTP stack, where CORS
// does not apply — no server-side changes needed. In a normal browser
// (website, Playwright tests) window.Capacitor is absent, so apiFetch falls
// back to the standard fetch() and behavior is 100% identical to before.
//
// Downloads are deliberately NOT routed through this helper: they use an
// <a href> to /api/proxy, which the WebView's DownloadListener hands to the
// Android DownloadManager (a native download — also unaffected by CORS).
// ============================================================================

// '' on the website build (relative URLs, unchanged behavior);
// 'https://tikdl.leadforgeai.site' when the Android app build defines it.
const API_BASE: string = process.env.NEXT_PUBLIC_API_BASE ?? '';

/** Absolute-or-relative URL for an API path. Identity for the website build. */
export function apiUrl(path: string): string {
  return API_BASE + path;
}

/**
 * Origin used for share links. On the website this is window.location.origin
 * (same as before); in the Android app bundle it is the production origin so
 * shared links open the real website, not the app's local WebView origin.
 */
export function shareOrigin(): string {
  return API_BASE || (typeof window !== 'undefined' ? window.location.origin : '');
}

interface CapacitorHttpLike {
  request(options: {
    url: string;
    method: string;
    headers?: Record<string, string>;
    data?: unknown;
  }): Promise<{ status: number; data: unknown }>;
}

/**
 * Fetch-like helper for the app's own JSON APIs.
 * Returns a real Response object on both paths, so callers (page.tsx) work
 * unchanged: res.ok / res.status / res.json() behave identically.
 */
export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const cap = (typeof window !== 'undefined'
    ? (window as unknown as { Capacitor?: { isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, CapacitorHttpLike> } }).Capacitor
    : undefined);
  const http = cap?.isPluginAvailable?.('CapacitorHttp') ? cap.Plugins?.CapacitorHttp : undefined;

  if (!http) {
    // Normal browser / website — plain fetch, exactly as before.
    return fetch(url, init);
  }

  // Android WebView — native HTTP (no CORS), wrapped back into a Response.
  const method = (init?.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {};
  if (init?.headers) {
    const h = init.headers as Record<string, string>;
    for (const key of Object.keys(h)) headers[key.toLowerCase()] = h[key];
  }
  let data: unknown;
  const contentType = headers['content-type'] || '';
  if (typeof init?.body === 'string' && contentType.includes('application/json')) {
    data = JSON.parse(init.body);
  } else if (typeof init?.body === 'string') {
    data = init.body;
  }
  const res = await http.request({ url, method, headers, data });
  const body = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  return new Response(body, {
    status: res.status,
    headers: { 'Content-Type': 'application/json' },
  });
}
