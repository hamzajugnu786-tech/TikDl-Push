'use client';

// ============================================================================
// TikDL Android app — floating bottom navigation (v2.3, fourth iteration)
// ----------------------------------------------------------------------------
// Iterated against programmatic measurements + three design-critique rounds.
// The geometry that finally reads as premium:
//
//   - The rail: 252×60 units, narrow so the three anchors compose as one
//     group (a long bar with three items reads as scattered).
//   - The FAB: 50px, centered 4 units below the rail's top edge — ~58%
//     nests inside the dock, 21px protrudes. Not a badge on a strap.
//   - The cradle: a smooth cubic-bezier scoop that leaves a snug ~2px reveal
//     of page background at the top edge, dives 31 units, and meets the
//     rail's flat top edge with a HORIZONTAL tangent (no angular corner) —
//     the "machined" transition, tight around the button (no empty
//     shoulders), with 2px clearance under its lowest point.
//   - Side tabs: 22px icons in 44px touch targets at the 24%/76% lines,
//     vertically centered on the bar; a 4.5px active dot below the icon.
//     Active = brand pink icon + dot (one tab grammar).
//   - Home active = a hairline inner ring on the FAB (same selection
//     family), plus the pink glow.
//   - Hairline border + machined top lip; two-layer shadows; no gradients;
//     no labels; TikDL tokens only. Safe-area aware; every screen pads
//     pb-32 so the END of scrolled content always clears the dock (the
//     dock itself floats OVER content mid-scroll, like every floating nav).
// ============================================================================

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock, Home, HelpCircle } from 'lucide-react';

// Rail silhouette (viewBox 252×60). The cradle: two mirrored cubic beziers
// meeting the top edge horizontally at (99,0) / (153,0), dipping to y=31.
const RAIL_PATH =
  'M 30 0 H 99 ' +
  'C 103 0, 110 31, 126 31 C 142 31, 149 0, 153 0 ' +
  'H 222 A 30 30 0 0 1 252 30 A 30 30 0 0 1 222 60 H 30 ' +
  'A 30 30 0 0 1 0 30 A 30 30 0 0 1 30 0 Z';

const ICON_INACTIVE = 'text-[#B4B4BA]';

export default function BottomNav() {
  const pathname = usePathname();
  const isHome = pathname === '/app';
  const isHistory = pathname === '/app/history';
  const isHowTo = pathname === '/app/how-to-use';

  return (
    <div
      className="fixed left-0 right-0 bottom-0 z-50 flex justify-center pointer-events-none"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
    >
      <nav
        aria-label="App navigation"
        className="pointer-events-auto relative"
        style={{ width: 'min(252px, calc(100vw - 64px))' }}
      >
        {/* The rail — one SVG path: narrow pill with the tangent-blended
            cradle. Ambient + key shadows separate it from scrolled content. */}
        <svg
          viewBox="0 0 252 60"
          className="block w-full h-auto"
          aria-hidden="true"
          focusable="false"
          style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.45)) drop-shadow(0 16px 40px rgba(0,0,0,0.6))' }}
        >
          <path
            d={RAIL_PATH}
            fill="rgba(24, 24, 26, 0.94)"
            stroke="rgba(255, 255, 255, 0.09)"
            strokeWidth="1"
          />
          {/* Inner top-edge highlight — the machined lip (skips the cradle). */}
          <path
            d="M 36 1 H 93 M 159 1 H 216"
            stroke="rgba(255, 255, 255, 0.07)"
            strokeWidth="1"
            strokeLinecap="round"
            fill="none"
          />
        </svg>

        {/* Side tabs — mirrored on the 24% / 76% lines: icon centered on the
            bar's optical middle, 4.5px active dot pinned below it. */}
        <div className="absolute inset-0">
          <Link
            href="/app/history"
            aria-label="History"
            aria-current={isHistory ? 'page' : undefined}
            className="absolute left-[24%] top-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center transition-transform duration-100 active:scale-[0.92]"
          >
            <Clock
              size={22}
              strokeWidth={isHistory ? 2.3 : 1.9}
              className={isHistory ? 'text-[#FE2C55]' : ICON_INACTIVE}
            />
            <span
              className={`absolute bottom-[5px] left-1/2 -translate-x-1/2 w-[4.5px] h-[4.5px] rounded-full transition-opacity duration-150 ${
                isHistory ? 'bg-[#FE2C55] opacity-100' : 'opacity-0'
              }`}
            />
          </Link>
          <Link
            href="/app/how-to-use"
            aria-label="How to use"
            aria-current={isHowTo ? 'page' : undefined}
            className="absolute right-[24%] top-1/2 translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center transition-transform duration-100 active:scale-[0.92]"
          >
            <HelpCircle
              size={22}
              strokeWidth={isHowTo ? 2.3 : 1.9}
              className={isHowTo ? 'text-[#FE2C55]' : ICON_INACTIVE}
            />
            <span
              className={`absolute bottom-[5px] left-1/2 -translate-x-1/2 w-[4.5px] h-[4.5px] rounded-full transition-opacity duration-150 ${
                isHowTo ? 'bg-[#FE2C55] opacity-100' : 'opacity-0'
              }`}
            />
          </Link>
        </div>

        {/* CENTER — 50px Home FAB seated in the cradle: centered 4 units
            below the rail's top edge (top: -21px), ~58% nested, snug against
            the scoop with a hairline inner ring marking the active state. */}
        <Link
          href="/app"
          aria-label="Home"
          aria-current={isHome ? 'page' : undefined}
          className="absolute w-[50px] h-[50px] rounded-full bg-[#FE2C55] flex items-center justify-center transition-transform duration-100 active:scale-95"
          style={{
            left: 'calc(50% - 25px)',
            top: '-21px',
            boxShadow: isHome
              ? '0 3px 10px rgba(254, 44, 85, 0.4), 0 12px 28px rgba(0, 0, 0, 0.45), inset 0 0 0 2.5px rgba(255, 255, 255, 0.42)'
              : '0 3px 10px rgba(254, 44, 85, 0.35), 0 12px 28px rgba(0, 0, 0, 0.45)',
          }}
        >
          <Home size={22} strokeWidth={isHome ? 2.4 : 2.1} className="text-white" />
        </Link>
      </nav>
    </div>
  );
}
