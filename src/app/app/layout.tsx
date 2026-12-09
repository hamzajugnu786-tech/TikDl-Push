import type { Metadata, Viewport } from 'next';
import AppHeader from '@/components/app/AppHeader';
import BottomNav from '@/components/app/BottomNav';

// ============================================================================
// TikDL Android app — nested layout for the /app route tree
// ----------------------------------------------------------------------------
// This layout exists ONLY for the Android app interface served at /app.
// The original website (/, /about, /tools, SEO pages, admin …) does NOT use
// this layout and is completely unaffected by it — /app is an isolated
// parallel experience sharing the same root layout (fonts, GA4, theme),
// the same APIs and the same backend.
//
// Viewport: portrait-first, no user zoom (app feel) and viewport-fit=cover so
// env(safe-area-inset-*) works for the floating bottom navigation.
//
// Indexing: noindex — /app is a private app surface, NOT website content.
// Keeping it out of Google protects the existing SEO pages from a thin
// near-duplicate of the homepage downloader UI. sitemap.xml / robots.txt are
// untouched; they simply do not list /app.
// ============================================================================

export const metadata: Metadata = {
  title: 'TikDL — Downloader',
  description: 'Download TikTok videos and audio without watermark.',
  robots: 'noindex, nofollow',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#000000',
};

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh flex flex-col bg-black text-white">
      <AppHeader />
      {/* pb-32 (128px) clears the floating bottom navigation + raised center
          button on every screen so no content is ever covered. */}
      <div className="flex-1 pb-32">{children}</div>
      <BottomNav />
    </div>
  );
}
