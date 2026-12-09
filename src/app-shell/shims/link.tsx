// ============================================================================
// next/link shim for the locally-bundled Android app build.
// ----------------------------------------------------------------------------
// The /app screens import next/link with app-relative hrefs (/app/history).
// In the bundled app there is no Next router, so Link becomes a plain anchor:
//   - /app* hrefs   → intercepted, SPA navigation via the app-shell router.
//   - other local paths (website pages: /tools, /about, …) → resolved to the
//     production origin and loaded in the WebView (Capacitor's
//     allowNavigation keeps tikdl.leadforgeai.site inside the app shell).
// The caller's own onClick (e.g. closing the menu sheet) still runs first.
// ============================================================================

import React from 'react';
import { navigate } from '../router';

const API_BASE: string = process.env.NEXT_PUBLIC_API_BASE ?? '';

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children?: React.ReactNode;
}

export default function Link({ href, onClick, children, ...rest }: LinkProps) {
  const to = String(href ?? '');
  const isAppRoute = to.startsWith('/app');

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      isAppRoute &&
      !e.defaultPrevented &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey &&
      e.button === 0
    ) {
      e.preventDefault();
      navigate(to);
    }
    // Non-app local paths keep their resolved absolute href and navigate for
    // real (the website opens inside the WebView via allowNavigation).
  };

  const resolvedHref = isAppRoute ? to : (to.startsWith('/') ? API_BASE + to : to);

  return (
    <a href={resolvedHref} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
