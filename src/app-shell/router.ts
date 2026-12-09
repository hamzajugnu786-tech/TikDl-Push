// ============================================================================
// TikDL Android app-shell — SPA router for the locally-bundled /app screens
// ----------------------------------------------------------------------------
// The APK bundles the three /app screens (home, history, how-to-use) as ONE
// page; this module is the tiny history-based router that connects them.
// It is the single source of truth for the current app route, shared by the
// entry point, the next/navigation shim (usePathname/useRouter) and the
// global anchor interceptor.
// ============================================================================

type Listener = () => void;

/** Map any URL to one of the three app routes (unknown paths → home). */
export function normalizeRoute(p: string): string {
  if (p.startsWith('/app/history')) return '/app/history';
  if (p.startsWith('/app/how-to-use')) return '/app/how-to-use';
  return '/app';
}

let currentRoute = normalizeRoute(
  typeof window !== 'undefined' ? window.location.pathname : '/app'
);

const listeners = new Set<Listener>();

export function getRoute(): string {
  return currentRoute;
}

export function subscribeRoute(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function emit(): void {
  for (const l of listeners) l();
}

/** Navigate between app screens without a document reload. */
export function navigate(to: string): void {
  const target = normalizeRoute(to);
  // Keep the current query string (?debug=1 etc.) across screen changes.
  const url = target + window.location.search;
  if (target === currentRoute) {
    window.history.replaceState({}, '', url);
    return;
  }
  window.history.pushState({}, '', url);
  currentRoute = target;
  emit();
}

window.addEventListener('popstate', () => {
  const next = normalizeRoute(window.location.pathname);
  if (next !== currentRoute) {
    currentRoute = next;
    emit();
  }
});
