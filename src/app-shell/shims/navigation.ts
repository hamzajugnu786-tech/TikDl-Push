// ============================================================================
// next/navigation shim for the locally-bundled Android app build.
// ----------------------------------------------------------------------------
// The /app screens use useRouter (history page) and usePathname (bottom nav).
// Both are backed by the app-shell router so active states and pushes behave
// exactly like their Next.js counterparts on the website.
// ============================================================================

import { useSyncExternalStore } from 'react';
import { getRoute, subscribeRoute, navigate } from '../router';

export function usePathname(): string {
  return useSyncExternalStore(subscribeRoute, getRoute);
}

export function useRouter() {
  return {
    push: (path: string) => navigate(path),
    replace: (path: string) => navigate(path),
    back: () => window.history.back(),
    forward: () => window.history.forward(),
    refresh: () => { /* no-op: pages manage their own state */ },
    prefetch: () => { /* no-op: everything is already bundled */ },
  };
}
