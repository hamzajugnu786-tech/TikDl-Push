'use client';

// ============================================================================
// TikDL Android app — floating bottom navigation
// ----------------------------------------------------------------------------
// Owner-supplied reference: a floating, rounded navigation bar with a raised
// circular center button. Implemented here with EXACTLY THREE icon-only
// buttons (per spec — the 5-button reference was not copied literally):
//
//   LEFT   History  → /app/history
//   CENTER Home     → /app        (raised circular button, main action)
//   RIGHT  How-to   → /app/how-to-use
//
// Design rules from the spec, all applied:
//   - floating rounded container, no visible text labels (aria-labels kept
//     for accessibility)
//   - even horizontal spacing (3-column grid; center button is absolutely
//     centered on top of the bar)
//   - raised circular center button that integrates into the bar via a
//     page-background-colored ring (curved-dock look, no extra shadows)
//   - active state visually distinct (pink vs gray)
//   - TikDL brand colors, no gradients, compact size
//   - respects Android bottom safe-area insets via env(safe-area-inset-bottom)
//   - fixed overlay that never covers page content — every /app screen pads
//     its bottom by at least h-28 (see AppScreenPad usage in the pages)
// ============================================================================

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock, Home, HelpCircle } from 'lucide-react';

export default function BottomNav() {
  const pathname = usePathname();
  const isHome = pathname === '/app';
  const isHistory = pathname === '/app/history';
  const isHowTo = pathname === '/app/how-to-use';

  return (
    <div
      className="fixed left-0 right-0 bottom-0 z-50 flex justify-center pointer-events-none"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)' }}
    >
      <nav
        aria-label="App navigation"
        className="pointer-events-auto relative w-full max-w-[340px] mx-4 h-[60px] rounded-full bg-[#161616]/95 backdrop-blur border border-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.65)]"
      >
        {/* Left / right buttons — 3-col grid keeps spacing even; the middle
            column is only a spacer because the Home button is rendered as an
            absolutely-positioned raised circle on top of the bar. */}
        <div className="grid grid-cols-3 h-full items-center px-2">
          <div className="flex justify-center">
            <Link
              href="/app/history"
              aria-label="History"
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors duration-150 ${
                isHistory ? 'text-[#FE2C55] bg-[#FE2C55]/10' : 'text-gray-400 hover:text-white active:bg-white/10'
              }`}
            >
              <Clock size={22} strokeWidth={isHistory ? 2.4 : 2} />
            </Link>
          </div>
          <span aria-hidden="true" />
          <div className="flex justify-center">
            <Link
              href="/app/how-to-use"
              aria-label="How to use"
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors duration-150 ${
                isHowTo ? 'text-[#FE2C55] bg-[#FE2C55]/10' : 'text-gray-400 hover:text-white active:bg-white/10'
              }`}
            >
              <HelpCircle size={22} strokeWidth={isHowTo ? 2.4 : 2} />
            </Link>
          </div>
        </div>

        {/* CENTER — raised circular Home button. The black ring (border-4
            border-black) matches the page background so the button looks
            punched out of the bar rather than pasted on top of it. */}
        <Link
          href="/app"
          aria-label="Home"
          aria-current={isHome ? 'page' : undefined}
          className="absolute left-1/2 -translate-x-1/2 -top-6 w-[62px] h-[62px] rounded-full bg-[#FE2C55] border-[5px] border-black flex items-center justify-center active:scale-95 transition-transform duration-100"
        >
          <Home size={26} strokeWidth={2.4} className="text-white" />
        </Link>
      </nav>
    </div>
  );
}
