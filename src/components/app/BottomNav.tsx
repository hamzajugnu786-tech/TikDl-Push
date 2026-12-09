'use client';

// ============================================================================
// TikDL Android app — premium floating bottom navigation (curved dock)
// ----------------------------------------------------------------------------
// Redesign per owner spec. EXACTLY THREE icon-only buttons:
//
//   LEFT   History  → /app/history
//   CENTER Home     → /app          (raised circle, set into a concave notch)
//   RIGHT  How-to   → /app/how-to-use
//
// How the curved dock works: the bar is a single SVG path — a slim pill
// (54 units tall) with a concave circular arc cut into its top edge. The
// center Home button (56px circle) sits in that notch with a hairline gap
// of page background around it, so it reads as punched out of the bar, not
// pasted on top. All colors are the existing TikDL app tokens
// (#161616 bar, #FE2C55 brand pink, #9CA3AF inactive gray) — no new palette,
// no gradients.
//
// Spec rules applied:
//   - slim bar, smaller proportional icons (19px sides, 22px center) with
//     consistent stroke weight
//   - comfortable 44px+ touch targets despite the smaller icons
//   - balanced left/right spacing via an even flex split
//   - refined rounded floating container, subtle shadow, no labels
//   - raised center button visibly above the bar, integrated via the notch
//   - active/inactive states (pink + thicker stroke vs. muted gray)
//   - Android safe-area respected via env(safe-area-inset-bottom)
//   - fixed overlay; /app screens keep ≥ h-28 bottom padding so content
//     is never covered (see the pages)
// ============================================================================

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock, Home, HelpCircle } from 'lucide-react';

// Dock geometry (SVG viewBox units, width 320 × height 54):
//   - pill end-cap radius: 27 (half of the bar height)
//   - center notch: arc of radius 32 from x=128 to x=192, dipping 32 units
//     into the bar — the 56px (r≈28) Home button centers on the notch so a
//     ~4-unit crescent of page background frames it.
const DOCK_PATH =
  'M 27 0 H 128 A 32 32 0 0 0 192 0 H 293 A 27 27 0 0 1 320 27 A 27 27 0 0 1 293 54 H 27 A 27 27 0 0 1 0 27 A 27 27 0 0 1 27 0 Z';

export default function BottomNav() {
  const pathname = usePathname();
  const isHome = pathname === '/app';
  const isHistory = pathname === '/app/history';
  const isHowTo = pathname === '/app/how-to-use';

  return (
    <div
      className="fixed left-0 right-0 bottom-0 z-50 flex justify-center pointer-events-none"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
    >
      <nav
        aria-label="App navigation"
        className="pointer-events-auto relative"
        style={{ width: 'min(320px, calc(100vw - 48px))' }}
      >
        {/* The dock itself — one path: slim pill with a concave notch.
            drop-shadow follows the SVG silhouette (pill + raised button),
            giving a single soft, tasteful shadow with no extra layers. */}
        <div style={{ filter: 'drop-shadow(0 8px 24px rgba(0, 0, 0, 0.5))' }}>
          <svg
            viewBox="0 0 320 54"
            className="block w-full h-auto"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d={DOCK_PATH}
              fill="#161616"
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth="1"
            />
          </svg>
        </div>

        {/* Left / right buttons — even flex split keeps spacing balanced;
            44×44 hit targets with compact 19px icons inside. */}
        <div className="absolute inset-0 flex items-center justify-between px-6">
          <Link
            href="/app/history"
            aria-label="History"
            aria-current={isHistory ? 'page' : undefined}
            className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center transition-colors duration-150 active:bg-white/10"
          >
            <Clock
              size={19}
              strokeWidth={isHistory ? 2.35 : 2}
              className={isHistory ? 'text-[#FE2C55]' : 'text-[#9CA3AF]'}
            />
          </Link>
          <Link
            href="/app/how-to-use"
            aria-label="How to use"
            aria-current={isHowTo ? 'page' : undefined}
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center transition-colors duration-150 active:bg-white/10"
          >
            <HelpCircle
              size={19}
              strokeWidth={isHowTo ? 2.35 : 2}
              className={isHowTo ? 'text-[#FE2C55]' : 'text-[#9CA3AF]'}
            />
          </Link>
        </div>

        {/* CENTER — raised circular Home button seated in the notch: the
            button's center aligns with the bar's top edge (top-0,
            -translate-y-1/2) which is the notch circle center, so the
            crescent gap frames it evenly on both sides. */}
        <Link
          href="/app"
          aria-label="Home"
          aria-current={isHome ? 'page' : undefined}
          className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-[#FE2C55] flex items-center justify-center transition-transform duration-100 active:scale-95"
          style={{ boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)' }}
        >
          <Home size={22} strokeWidth={isHome ? 2.3 : 2.1} className="text-white" />
        </Link>
      </nav>
    </div>
  );
}
