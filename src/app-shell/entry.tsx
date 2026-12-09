// ============================================================================
// TikDL Android app-shell — entry point for the locally-bundled build.
// ----------------------------------------------------------------------------
// This file is ONLY used by the APK bundle build (scripts/build-android-web.mjs).
// The website keeps using the real Next.js layout (src/app/app/layout.tsx),
// which renders the SAME components (AppHeader, pages, BottomNav) server-side.
// The two builds share all page/component sources — a fix compiled here is
// the same fix served on the website.
// ============================================================================

import React, { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import AppHeader from '../components/app/AppHeader';
import BottomNav from '../components/app/BottomNav';
import AppHomePage from '../app/app/page';
import HistoryPage from '../app/app/history/page';
import HowToUsePage from '../app/app/how-to-use/page';
import { getRoute, subscribeRoute, navigate } from './router';

// ─── GA4 bootstrap (same public measurement ID the website loads) ───
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '';
if (GA_ID) {
  const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag(...args: unknown[]) { w.dataLayer!.push(args); };
  w.gtag('js', new Date());
  w.gtag('config', GA_ID);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

// ─── Shell: header + current screen + floating navbar — mirrors the Next.js
// layout at src/app/app/layout.tsx (including its pb-32 bottom clearance so
// no content is ever covered by the floating navigation). ───
function Shell() {
  const route = useSyncExternalStore(subscribeRoute, getRoute);
  return (
    <div className="min-h-dvh flex flex-col bg-black text-white">
      <AppHeader />
      {/* pb-32 (128px) clears the floating bottom navigation + raised center
          button on every screen so no content is ever covered. */}
      <div className="flex-1 pb-32">
        {route === '/app/history' ? (
          <HistoryPage />
        ) : route === '/app/how-to-use' ? (
          <HowToUsePage />
        ) : (
          <AppHomePage />
        )}
      </div>
      <BottomNav />
    </div>
  );
}

// page_view on SPA route changes (equivalent of GA4RouteTracker on the site).
subscribeRoute(() => {
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  try { w.gtag?.('event', 'page_view', { page_path: getRoute() }); } catch { /* non-blocking */ }
});

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Shell />
  </React.StrictMode>
);

// ─── Global interceptor for plain <a> links (e.g. the "How to use TikDL"
// hint on the home screen). React-synthetic handlers (the Link shim) run
// before this and call preventDefault, so this only catches bare anchors. ───
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (e.button !== 0) return;
  const target = e.target as HTMLElement | null;
  const a = target?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a) return;
  const href = a.getAttribute('href') || '';
  if (href.startsWith('/app')) {
    e.preventDefault();
    navigate(href);
  } else if (href.startsWith('/') && !href.startsWith('//')) {
    // Website path (not part of the bundled app) → load the real website
    // page inside the WebView via allowNavigation.
    e.preventDefault();
    window.location.href = (process.env.NEXT_PUBLIC_API_BASE ?? '') + href;
  }
});
