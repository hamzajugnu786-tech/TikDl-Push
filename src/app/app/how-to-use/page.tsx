import Link from 'next/link';
import {
  Link as LinkIcon, ClipboardPaste, Zap, Download,
  ChevronRight, Smartphone, ArrowLeft,
} from 'lucide-react';

// ============================================================================
// TikDL Android app — How To Use screen
// ----------------------------------------------------------------------------
// Compact app-native rendering of the SAME instructions that exist on the
// website (the /how-to-download-tiktok-videos page and the homepage "How To
// Use" section). The wording follows the existing website copy so no new
// claims are introduced; only presentation is adapted to the app shell.
// The full web guide remains available via the menu → guide links.
// ============================================================================

// Mirrors the website's how-to steps (copy adapted from
// src/app/how-to-download-tiktok-videos/page.tsx STEPS + homepage section).
const STEPS = [
  {
    icon: LinkIcon,
    title: 'Copy the TikTok link',
    desc: 'In the TikTok app, open the video you want to save. Tap the Share button (the arrow on the right side of the screen) and choose "Copy Link". The URL is now in your clipboard.',
  },
  {
    icon: ClipboardPaste,
    title: 'Paste the link in TikDL',
    desc: 'Open TikDL and tap the input field on the Home screen. Paste the link, or use the clipboard button on the right of the input to paste automatically.',
  },
  {
    icon: Zap,
    title: 'Fetch the video',
    desc: 'Tap Download. TikDL fetches the video from TikTok — title, author, thumbnail and available formats. A brief ad countdown runs before the download starts; this keeps the service free.',
  },
  {
    icon: Download,
    title: 'Save the video or audio',
    desc: 'Tap Download Video for the no-watermark MP4, or Download Audio for the sound. The file is saved to your Downloads folder with a system progress notification.',
  },
];

export default function AppHowToUsePage() {
  return (
    <main className="px-4 pt-4">
      <div className="max-w-[420px] mx-auto">
        <h1 className="text-base font-bold mb-1">How To Use TikDL</h1>
        <p className="text-xs text-[#9CA3AF] mb-4">
          Four steps — from the TikTok app to your gallery-ready file.
        </p>

        <div className="space-y-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="glass rounded-[16px] p-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/5 shrink-0">
                  <step.icon size={17} className="text-[#A78BFA]" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-[#FE2C55] tracking-wider">STEP {i + 1}</span>
                  <h2 className="font-semibold text-sm">{step.title}</h2>
                </div>
              </div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>

        {/* Troubleshooting — mirrors the website guide's troubleshooting intro */}
        <div className="glass rounded-[16px] p-4 mt-3">
          <h2 className="flex items-center gap-2 font-semibold text-sm mb-2">
            <Smartphone size={15} className="text-[#38BDF8]" /> If a download fails
          </h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            The video may have been deleted, age-restricted, region-locked, or the share
            link may have expired. TikDL cannot bypass TikTok&apos;s own access controls —
            if the video is not viewable in the TikTok app itself, it cannot be fetched
            here either. Trying a different video is the fastest check.
          </p>
        </div>

        {/* Back to the downloader */}
        <Link
          href="/app"
          className="mt-4 w-full h-12 bg-[#FE2C55] hover:bg-[#FE2C55]/95 rounded-[12px] font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-150 shadow-[0_4px_16px_rgba(254,44,85,0.25)]"
        >
          <ArrowLeft size={16} /> Start Downloading
        </Link>

        {/* Link to the existing website guide (no duplicate content page) */}
        <Link
          href="/how-to-download-tiktok-videos"
          className="mt-3 mb-2 w-full glass rounded-[12px] px-4 py-3 flex items-center justify-between text-sm font-medium text-gray-200 hover:bg-white/5 transition-colors duration-150"
        >
          <span>Full guide on the website</span>
          <ChevronRight size={15} className="text-gray-500" />
        </Link>
      </div>
    </main>
  );
}
