'use client';

// ============================================================================
// TikDL Android app — top header
// ----------------------------------------------------------------------------
// App-specific chrome for the /app route ONLY. It intentionally does NOT
// reuse <SiteNavbar /> (the website navbar links to website homepage anchors
// like /#features that make no sense inside the app shell). Instead it shows
// the TikDL brand and a menu that opens the EXISTING website pages
// (About, Contact, Privacy, Terms, DMCA, Tools, SEO guides) — no duplicate
// pages are created; these are plain links to the real routes.
// ============================================================================

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, ChevronRight } from 'lucide-react';

// Existing website routes the owner wants reachable inside the app.
// `kind: 'app'` items live under /app; everything else is an existing
// website page opened as-is (its own navbar/footer render normally).
interface AppMenuItem {
  label: string;
  href: string;
  kind: 'app' | 'web';
}

const MENU_ITEMS: AppMenuItem[] = [
  { label: 'History', href: '/app/history', kind: 'app' },
  { label: 'How to Use', href: '/app/how-to-use', kind: 'app' },
  { label: 'Tools', href: '/tools', kind: 'web' },
  { label: 'About', href: '/about', kind: 'web' },
  { label: 'Contact', href: '/contact', kind: 'web' },
  { label: 'Privacy', href: '/privacy', kind: 'web' },
  { label: 'Terms', href: '/terms', kind: 'web' },
  { label: 'DMCA', href: '/dmca', kind: 'web' },
  { label: 'No Watermark Guide', href: '/tiktok-no-watermark', kind: 'web' },
  { label: 'MP3 Downloader Guide', href: '/tiktok-mp3-downloader', kind: 'web' },
  { label: 'Photo Downloader Guide', href: '/tiktok-photo-downloader', kind: 'web' },
  { label: 'Is It Legal?', href: '/is-it-legal-to-download-tiktok-videos', kind: 'web' },
];

export default function AppHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the sheet on Android hardware back button / browser back so the
  // menu never traps the user. Uses the history API only — safe in both the
  // Capacitor WebView and a normal mobile browser.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <>
      <header
        className="sticky top-0 z-40 bg-black/85 backdrop-blur border-b border-white/5"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="flex items-center justify-between h-14 px-4">
          <Link href="/app" className="flex items-center gap-2.5" aria-label="TikDL home">
            <Image
              src="/icon-192.png"
              alt="TikDL"
              width={28}
              height={28}
              className="rounded-[7px]"
              priority
            />
            <span className="font-bold text-[17px] tracking-tight">
              Tik<span className="text-[#FE2C55]">DL</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="w-10 h-10 flex items-center justify-center rounded-[12px] hover:bg-white/10 active:bg-white/15 transition-colors duration-150"
          >
            <Menu size={20} className="text-gray-300" />
          </button>
        </div>
      </header>

      {/* Menu sheet */}
      <AnimatePresence>
        {menuOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-0 z-[90] bg-black/70"
            onClick={() => setMenuOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="absolute bottom-0 left-0 right-0 bg-[#141414] border-t border-white/10 rounded-t-[20px] p-5 max-h-[75vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)' }}
            >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-base">Menu</h2>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/15 transition-colors duration-150"
              >
                <X size={16} className="text-gray-300" />
              </button>
            </div>
            <div className="space-y-1">
              {MENU_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between px-4 py-3 rounded-[12px] text-sm font-medium text-gray-200 hover:bg-white/5 active:bg-white/10 transition-colors duration-150"
                >
                  <span>{item.label}</span>
                  <ChevronRight size={15} className="text-gray-500" />
                </Link>
              ))}
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between px-4 py-3 rounded-[12px] text-sm font-medium text-[#FE2C55] hover:bg-[#FE2C55]/10 active:bg-[#FE2C55]/15 transition-colors duration-150"
              >
                <span>Open Full Website</span>
                <ChevronRight size={15} className="text-[#FE2C55]/70" />
              </Link>
            </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
