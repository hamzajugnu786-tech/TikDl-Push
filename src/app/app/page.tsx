'use client';

// ============================================================================
// TikDL Android app — Home (downloader-first interface)
// ----------------------------------------------------------------------------
// A dedicated app surface served at /app. It is NOT the website homepage:
// the long SEO content, FAQ, how-to marketing sections, history section and
// banner ads of the website homepage are intentionally absent here (they stay
// on the website at /, untouched). What remains is the core downloader
// experience in the site's existing design language.
//
// SHARED INFRASTRUCTURE (nothing duplicated, nothing new):
//   - POST /api/download       — existing extraction API + provider fallback
//   - /api/proxy               — existing streaming download proxy
//   - /api/config/ads          — existing interstitial ad config
//   - src/lib/analytics        — existing GA4 event taxonomy
//   - localStorage 'tiktokHistory' — same key, same 24h expiry, same 10-item
//     cap as the website homepage (the app History screen reads the same
//     data; behavior preserved, no new backend).
//
// The preview keeps the site's 9:16 treatment but is height-constrained so
// the stacked Download Video / Download Audio buttons sit directly below it
// and stay visible with minimal scrolling on a normal Android screen.
// ============================================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download, X, Play, Music, RefreshCw, ClipboardPaste,
  Clock, User, Heart, ChevronDown, Share2, Zap, HelpCircle,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { sanitizeAdHtml } from '@/lib/sanitize';
import { analytics } from '@/lib/analytics';
import { apiFetch, apiUrl, shareOrigin } from '@/lib/api-fetch';

// Same shape as the website homepage's VideoInfo (src/app/page.tsx) — the
// /api/download response is consumed identically.
interface VideoInfo {
  id: string;
  title: string;
  author: string;
  avatar: string;
  thumbnail: string;
  duration: string;
  views: string;
  likes: string;
  noWatermarkUrl: string;
  withWatermarkUrl: string;
  audioUrl: string;
  cover: string;
  postType?: 'video' | 'images';
  slideImages?: string[];
  comments?: string;
  shares?: string;
  followers?: string;
  _timestamp?: number;
  // The TikTok URL this result was extracted from — captured at extraction
  // time so the result card is self-contained and never depends on the
  // paste field still containing text (see _sourceUrl usage in Share and in
  // the History handoff).
  _sourceUrl?: string;
}

interface InterstitialAd {
  dimensions?: string;
  adCode?: string;
}

export default function AppHomePage() {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<VideoInfo[]>([]);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [unavailableReason, setUnavailableReason] = useState('');
  const [selectedImages, setSelectedImages] = useState<Set<number>>(new Set());
  const [currentSlide, setCurrentSlide] = useState(0);
  // Interstitial ad state — same flow as the website homepage.
  const [showAdPopup, setShowAdPopup] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [pendingDownload, setPendingDownload] = useState<{ url: string; filename: string } | null>(null);
  const [interstitialConfig, setInterstitialConfig] = useState({
    enabled: true,
    countdownDuration: 5,
    autoDownload: true,
    popupTitle: 'Support free downloads',
    popupDescription: 'Your download will start automatically...',
  });
  const [interstitialAd, setInterstitialAd] = useState<InterstitialAd | null>(null);

  const adTimerRef = useRef<number | null>(null);
  const countdownRef = useRef<number>(5);
  const autoProceedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultCardRef = useRef<HTMLDivElement>(null);
  const [slideTouchStart, setSlideTouchStart] = useState<number | null>(null);

  // ─── Development diagnostics (?debug=1, or long-press the heading) ───
  // A tiny read-only event tracer for the URL input, so that if a download
  // ever fails again on a real Android WebView we can see the EXACT event
  // sequence from a single screenshot (which events fired, and whether the
  // DOM value and React state diverged). Enabled with ?debug=1 in the URL
  // (website) or by long-pressing the heading for 700ms (in the APK there is
  // no URL bar, so the query param alone would be unreachable). Logs event
  // types and value LENGTHS only — never the URL itself.
  const [debugMode, setDebugMode] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')
  );
  const debugLongPress = useRef<number | null>(null);
  const startDebugLongPress = useCallback(() => {
    debugLongPress.current = window.setTimeout(() => { setDebugMode(true); }, 700);
  }, []);
  const cancelDebugLongPress = useCallback(() => {
    if (debugLongPress.current) { window.clearTimeout(debugLongPress.current); debugLongPress.current = null; }
  }, []);
  const [debugLog, setDebugLog] = useState<string[]>([]);
  useEffect(() => {
    if (!debugMode) return;
    const input = inputRef.current;
    if (!input) return;
    const log = (type: string, stateVal: string) => {
      const domLen = input.value.length;
      const stateLen = stateVal.length;
      const t = new Date().toTimeString().slice(0, 8);
      setDebugLog(prev => [...prev.slice(-13), `${t} ${type} dom=${domLen} state=${stateLen}${domLen === stateLen ? '' : ' ✗DIVERGED'}`]);
    };
    const events: Array<[string, EventListener]> = [
      ['beforeinput', () => log('beforeinput', url)],
      ['input', () => log('input', url)],
      ['change', () => log('change', url)],
      ['paste', () => log('paste', url)],
      ['compositionstart', () => log('compStart', url)],
      ['compositionend', () => log('compEnd', url)],
      ['keydown', () => log('keydown', url)],
      ['focus', () => log('focus', url)],
      ['blur', () => log('blur', url)],
    ];
    for (const [type, fn] of events) input.addEventListener(type, fn, true);
    return () => { for (const [type, fn] of events) input.removeEventListener(type, fn, true); };
  }, [debugMode, url]);

  // ─── Capacitor Android hardware back button ───
  // Registered only inside the Capacitor WebView (window.Capacitor is absent
  // in a normal browser, so the website is never affected). Once registered,
  // this listener OWNS the back-button behavior, so it must handle every
  // case: close the ad interstitial (same skip-and-proceed path as Escape on
  // the website), return to the app home screen from other app screens, and
  // exit the app from home.
  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: { Plugins?: { App?: any } } }).Capacitor;
    const appPlugin = cap?.Plugins?.App;
    if (!appPlugin?.addListener) return;
    let handle: { remove?: () => void } | undefined;
    try {
      handle = appPlugin.addListener('backButton', (data: { canGoBack?: boolean }) => {
        if (showAdPopup) {
          // Mirror the website's Escape behavior: skip interstitial + proceed.
          if (!autoProceedRef.current) {
            autoProceedRef.current = true;
            analytics.adInterstitialSkipped();
            proceedAfterAd();
          }
          return;
        }
        if (window.location.pathname !== '/app') {
          window.location.assign('/app');
          return;
        }
        // On home with nothing open — if the webview can go back in history
        // (e.g. arrived from a website page), go back; otherwise exit.
        if (data?.canGoBack) {
          window.history.back();
        } else {
          appPlugin.exitApp?.();
        }
      });
    } catch { /* WebView without the bridge — ignore */ }
    return () => { handle?.remove?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAdPopup]);

  // Scroll to top on mount (app feel)
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0 });
  }, []);

  // Fetch the SAME interstitial ad config the website uses.
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await apiFetch(apiUrl('/api/config/ads'));
        const data = await res.json();
        if (data.success) {
          if (data.interstitial) setInterstitialConfig(data.interstitial);
          if (data.interstitialAd) setInterstitialAd(data.interstitialAd);
        }
      } catch { /* use defaults */ }
    };
    fetchConfig();
  }, []);

  // History persistence — IDENTICAL key, shape, expiry and cap as the website
  // homepage (localStorage 'tiktokHistory', 24h expiry, 10 items). The app
  // writes; the History screen reads. No new backend.
  useEffect(() => {
    try {
      const saved = localStorage.getItem('tiktokHistory');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const now = Date.now();
          const DAY = 24 * 60 * 60 * 1000;
          const fresh = parsed.filter((item: VideoInfo) => {
            if (!item._timestamp) return true;
            return (now - item._timestamp) < DAY;
          });
          setHistory(fresh.slice(0, 10));
        }
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('tiktokHistory', JSON.stringify(history)); } catch { /* ignore */ }
  }, [history]);

  // History screen handoff — when the user taps a history entry on
  // /app/history, the item is passed via sessionStorage and loaded here
  // (same as the website's Recent Downloads tap → show result card).
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('tikdl_app_history_item');
      if (raw) {
        sessionStorage.removeItem('tikdl_app_history_item');
        const item = JSON.parse(raw) as VideoInfo;
        setVideoInfo(item);
        setIsUnavailable(false);
        if (item.postType === 'images' && item.slideImages && item.slideImages.length > 0) {
          setSelectedImages(new Set(item.slideImages.map((_, i) => i)));
          setCurrentSlide(0);
        }
        toast.success('Loaded from history');
        // Bring the result card to the top so the download buttons clear
        // the floating bottom navigation (same scroll the fetch path uses).
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resultCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        });
      }
    } catch { /* ignore */ }
  }, []);

  const isValidTikTokUrl = (inputUrl: string): boolean => {
    const regex = /^https?:\/\/(?:www\.|vm\.|vt\.|m\.)?tiktok\.com\/.+/i;
    return regex.test(inputUrl.trim());
  };

  const resetInterface = useCallback(() => {
    setSelectedImages(new Set());
    setIsUnavailable(false);
    setUnavailableReason('');
    setError('');
    setVideoInfo(null);
  }, []);

  // ─── Extract: same API, same error taxonomy, same GA4 events ───
  const fetchVideo = useCallback(async (videoUrl: string) => {
    setIsLoading(true);
    resetInterface();
    analytics.downloadSubmit();

    try {
      const response = await apiFetch(apiUrl('/api/download'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: videoUrl }),
      });

      if (!response.ok && response.status !== 200) {
        let parsedResult: any = null;
        try { parsedResult = await response.json(); } catch { /* non-JSON */ }
        if (parsedResult?.errorCode) {
          const unavailableCodes = ['PRIVATE_CONTENT', 'DELETED_CONTENT', 'AGE_RESTRICTED', 'GEO_BLOCKED'];
          if (unavailableCodes.includes(parsedResult.errorCode)) {
            analytics.downloadError();
            setIsUnavailable(true);
            setUnavailableReason('This video is unavailable. It was removed by the creator or is no longer available on TikTok.');
            setVideoInfo(null);
            return;
          }
        }
        analytics.downloadError();
        setIsUnavailable(true);
        setUnavailableReason('This video is unavailable. It was removed by the creator or is no longer available on TikTok.');
        setVideoInfo(null);
        return;
      }

      const result = await response.json();

      if (!result.success) {
        analytics.downloadError();
        setIsUnavailable(true);
        setUnavailableReason('This video is unavailable. The video was removed by the creator or is no longer available on TikTok.');
        setVideoInfo(null);
        return;
      }

      const data: VideoInfo = result.data;

      const hasAnyMedia = data.noWatermarkUrl || data.withWatermarkUrl || data.audioUrl ||
        (data.slideImages && data.slideImages.length > 0);
      if (!hasAnyMedia) {
        analytics.downloadError();
        setIsUnavailable(true);
        setUnavailableReason('This video is unavailable. The video was removed by the creator or is no longer available on TikTok.');
        setVideoInfo(null);
        return;
      }

      // Carry the source TikTok URL with the result so the card is fully
      // self-contained: the download buttons, Share and the History handoff
      // never need the paste field to still contain text.
      setVideoInfo({ ...data, _sourceUrl: videoUrl });
      analytics.downloadSuccess();
      if (data.postType === 'images' && data.slideImages && data.slideImages.length > 0) {
        setSelectedImages(new Set(data.slideImages.map((_, i) => i)));
        setCurrentSlide(0);
      }
      const fetchedUrl = videoUrl;
      setHistory(prev => [{ ...data, _sourceUrl: videoUrl, _timestamp: Date.now() }, ...prev.slice(0, 9)]);

      // Async non-blocking thumbnail enrichment — same as the website (Bug #6).
      if (!data.thumbnail && fetchedUrl) {
        (async () => {
          try {
            const thumbRes = await apiFetch(apiUrl('/api/thumbnail'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url: fetchedUrl }),
              cache: 'no-store',
            });
            if (!thumbRes.ok) return;
            const thumbData = await thumbRes.json();
            if (!thumbData?.success || typeof thumbData.thumbnail !== 'string') return;
            const newThumb = thumbData.thumbnail as string;
            setVideoInfo(prev => {
              if (!prev || prev.id !== data.id) return prev;
              if (prev.thumbnail) return prev;
              return { ...prev, thumbnail: newThumb };
            });
            setHistory(prev => prev.map(item =>
              item.id === data.id && !item.thumbnail
                ? { ...item, thumbnail: newThumb }
                : item
            ));
          } catch { /* silent */ }
        })();
      }

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resultCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    } catch (err: unknown) {
      analytics.downloadError();
      let errorMessage = err instanceof Error ? err.message : 'Video unavailable';
      const internalKeywords = ['quota', 'tikhub', 'rapidapi', 'provider', 'spi ', 'rate limit', 'offline', 'circuit', 'fallback', 'timeout', 'retry', 'v1 ', 'v2 ', 'v3 ', 'ssstik', 'musicaldown', 'tikcdn', 'error code', 'status:', 'http', 'api key', 'unauthorized', 'forbidden', 'internal', '502', '500', '503', '429', 'server returned', 'network'];
      const isInternalError = internalKeywords.some(k => errorMessage.toLowerCase().includes(k));
      if (isInternalError) {
        errorMessage = 'Video unavailable';
      }
      if (errorMessage.toLowerCase().includes('failed to fetch')) {
        toast.error('Network error. Please check your connection and try again.');
      } else {
        setIsUnavailable(true);
        setUnavailableReason('This video is unavailable. The video was removed by the creator or is no longer available on TikTok.');
        setVideoInfo(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, [resetInterface]);

  // Auto-fetch from URL parameter (share links: /app?v=<tiktok_url>)
  const hasAutoFetched = useRef(false);
  useEffect(() => {
    if (hasAutoFetched.current) return;
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get('v');
    if (sharedUrl && isValidTikTokUrl(sharedUrl)) {
      hasAutoFetched.current = true;
      setUrl(sharedUrl);
      fetchVideo(sharedUrl);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [fetchVideo]);

  // ─── Interstitial ad timer — same rAF countdown as the website ───
  const startAdTimer = useCallback((downloadUrl: string, filename: string) => {
    const duration = interstitialConfig.countdownDuration || 5;
    setCountdown(duration);
    setAutoProceedDone(false);
    autoProceedRef.current = false;
    setShowAdPopup(true);
    analytics.adInterstitialShown();
    setPendingDownload({ url: downloadUrl, filename });
    countdownRef.current = duration;
    if (adTimerRef.current) cancelAnimationFrame(adTimerRef.current);
    const targetTime = Date.now() + duration * 1000;
    const tick = () => {
      const remaining = Math.max(0, (targetTime - Date.now()) / 1000);
      countdownRef.current = remaining;
      setCountdown(remaining);
      if (remaining <= 0) {
        adTimerRef.current = null;
        return;
      }
      adTimerRef.current = requestAnimationFrame(tick);
    };
    adTimerRef.current = requestAnimationFrame(tick);
  }, [interstitialConfig.countdownDuration]);

  const [autoProceedDone, setAutoProceedDone] = useState(false);

  // ─── Streaming download — same <a> → /api/proxy path as the website ───
  // In the Capacitor WebView the anchor click surfaces as a download request
  // which MainActivity routes to the Android DownloadManager (native progress
  // notification, file saved to the public Downloads folder).
  const triggerProxyDownload = useCallback((downloadUrl: string, filename: string) => {
    if (!downloadUrl || downloadUrl.startsWith('#')) {
      toast.error('Download URL not available');
      return;
    }
    const proxyUrl = apiUrl(`/api/proxy?url=${encodeURIComponent(downloadUrl)}&filename=${encodeURIComponent(filename)}`);
    const a = document.createElement('a');
    a.href = proxyUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 100);
    toast.success(`Downloading ${filename}`);
  }, []);

  const proceedAfterAd = useCallback(() => {
    setShowAdPopup(false);
    if (pendingDownload) {
      analytics.adInterstitialCompleted();
      triggerProxyDownload(pendingDownload.url, pendingDownload.filename);
      setPendingDownload(null);
    }
  }, [pendingDownload, triggerProxyDownload]);

  useEffect(() => {
    if (countdown <= 0 && showAdPopup && interstitialConfig.autoDownload && !autoProceedRef.current) {
      autoProceedRef.current = true;
      setAutoProceedDone(true);
      const timeout = setTimeout(() => { proceedAfterAd(); }, 800);
      return () => clearTimeout(timeout);
    }
  }, [countdown, showAdPopup, interstitialConfig.autoDownload, proceedAfterAd]);

  // ─── Submit logic (shared by the on-screen button and the keyboard's
  // Enter key — the input lives outside the <form>, so Enter needs its own
  // path into this function). ───
  const submitUrl = useCallback(() => {
    // Prefer the live DOM value — it is what the user sees. If a WebView
    // paste path bypassed onChange, this adopts the visible URL; in the
    // normal case (state and DOM agree) nothing changes. Validation is
    // untouched: an actually-empty field still shows the same message and
    // the server-side checks are exactly as before.
    const liveValue = (inputRef.current?.value ?? '').trim();
    const trimmed = liveValue || url.trim();
    if (trimmed && trimmed !== url) setUrl(trimmed);
    if (!trimmed) { toast.error('Enter a TikTok URL'); return; }
    if (!isValidTikTokUrl(trimmed)) {
      setError('Invalid TikTok URL format. Please use a valid TikTok link.');
      toast.error('Please use a valid TikTok link');
      return;
    }
    setError('');
    fetchVideo(trimmed);
  }, [url, fetchVideo]);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    submitUrl();
  }, [submitUrl]);

  // ─── Download click — same GA4 taxonomy (video vs audio via extension) ───
  const handleDownload = useCallback((downloadUrl: string, filename: string) => {
    if (!downloadUrl || downloadUrl.startsWith('#')) {
      toast.error('Download URL not available for this video.');
      return;
    }
    if (/\.(?:m4a|mp3|aac|wav|opus)$/i.test(filename)) {
      analytics.audioDownloadClick();
    } else if (/\.mp4$/i.test(filename)) {
      analytics.videoDownloadClick();
    }
    if (interstitialConfig.enabled) {
      startAdTimer(downloadUrl, filename);
    } else {
      triggerProxyDownload(downloadUrl, filename);
    }
  }, [interstitialConfig.enabled, startAdTimer, triggerProxyDownload]);

  // ─── Filename helpers — verbatim from the website homepage ───
  const sanitizeFilename = useCallback((name: string): string => {
    let safe = name.replace(/#[\p{L}\p{N}_]+/gu, '');
    safe = safe.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '');
    safe = safe.replace(/#/g, '');
    safe = safe.replace(/[\\/:*?"<>|\x00-\x1f]/g, '');
    safe = safe.replace(/\s+/g, ' ').trim();
    safe = safe.replace(/^[.]+|[.]+$/g, '');
    if (safe.length > 80) safe = safe.slice(0, 80).trim();
    if (!safe) safe = 'TikTok_Video';
    return safe;
  }, []);

  const getDownloadFilename = useCallback((type: 'video' | 'audio' | 'image', info: VideoInfo, idx?: number, audioExt?: string): string => {
    const author = sanitizeFilename((info.author || 'tiktok').replace(/^@/, ''));
    const rawTitle = info.title || info.id;
    const cleanTitle = sanitizeFilename(rawTitle);
    const base = `${cleanTitle}-@${author}-tikdl`;
    switch (type) {
      case 'video': return `${base}.mp4`;
      case 'audio': return `${base}.${audioExt || 'm4a'}`;
      case 'image': return `${base}-slide${String((idx ?? 0) + 1).padStart(2, '0')}.jpg`;
    }
  }, [sanitizeFilename]);

  // ─── WebView input-state reconciliation (download-button bug fix) ───
  // In the Android WebView, some IME paste paths (Gboard clipboard chip,
  // long-press paste with certain keyboards) can write text into the DOM
  // input WITHOUT dispatching the input/change events React's onChange
  // listens for. The field then VISIBLY contains a URL while React state
  // stays empty — so pressing Download shows "Enter a TikTok URL" even
  // though the user pasted a link. (In Chrome the same paths always fire
  // input events, which is why the website never showed this.)
  // syncInputFromDom adopts the live DOM value into state so state always
  // matches what the user actually sees. It is called after paste events,
  // on blur, and at submit — all no-ops when state and DOM already agree.
  const syncInputFromDom = useCallback(() => {
    const live = inputRef.current?.value ?? '';
    setUrl(prev => (prev !== live ? live : prev));
  }, []);

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
      setError('');
      toast.success('Link pasted from clipboard');
      inputRef.current?.blur();
    } catch { toast.error('Cannot read clipboard — please paste manually'); }
  }, []);

  const handleClearInput = useCallback(() => {
    setUrl('');
    setError('');
    inputRef.current?.focus();
  }, []);

  // Slide carousel swipe
  const handleSlideTouchStart = useCallback((e: React.TouchEvent) => {
    setSlideTouchStart(e.touches[0].clientX);
  }, []);
  const handleSlideTouchEnd = useCallback((e: React.TouchEvent) => {
    if (slideTouchStart === null) return;
    const diff = slideTouchStart - e.changedTouches[0].clientX;
    const max = (videoInfo?.slideImages?.length ?? 1) - 1;
    if (Math.abs(diff) > 40) {
      if (diff > 0) setCurrentSlide(prev => Math.min(prev + 1, max));
      else setCurrentSlide(prev => Math.max(prev - 1, 0));
    }
    setSlideTouchStart(null);
  }, [slideTouchStart, videoInfo]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => { if (adTimerRef.current) cancelAnimationFrame(adTimerRef.current); };
  }, []);

  return (
    <div className="min-h-full flex flex-col">
      <Toaster position="top-center" theme="dark" />

      <main className="flex-1 px-4 pt-4">
        <div className="max-w-[420px] mx-auto">
          {/* ─── Downloader — first screen, no scrolling needed ─── */}
          <section className="text-center">
            <h1
              className="text-[19px] font-extrabold tracking-tight leading-tight mb-1 select-none"
              onPointerDown={startDebugLongPress}
              onPointerUp={cancelDebugLongPress}
              onPointerLeave={cancelDebugLongPress}
              onContextMenu={(e) => e.preventDefault()}
            >
              Download TikTok Videos <span className="text-[#FE2C55]">Without Watermark</span>
            </h1>
            <p className="text-xs text-[#9CA3AF] mb-4">Fast, free, no signup, no limits.</p>

            {/* Paste field — same design as the website homepage */}
            <div className="relative">
              <input
                ref={inputRef}
                type="text"
                inputMode="url"
                autoComplete="off"
                value={url}
                onChange={(e) => { setUrl(e.target.value); setError(''); }}
                onPaste={() => {
                  // IME pastes that skip React's onChange still land in the
                  // DOM — re-sync state on the next frame (no-op normally).
                  requestAnimationFrame(() => { syncInputFromDom(); setError(''); });
                }}
                onBlur={syncInputFromDom}
                onKeyDown={(e) => {
                  // Keyboard submit (soft-keyboard Enter) — the input sits
                  // outside the <form>, so route Enter into the same submit
                  // logic the on-screen button uses.
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submitUrl();
                  }
                }}
                placeholder="Paste TikTok link here..."
                aria-label="TikTok video URL"
                className="w-full h-12 bg-[#1a1a1a] border border-[#333] rounded-[12px] pl-4 pr-10 text-sm placeholder:text-[#666] outline-none input-focus-ring disabled:opacity-50"
                disabled={isLoading}
              />
              {url ? (
                <button type="button" onClick={handleClearInput} aria-label="Clear input" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors duration-150" title="Clear input" disabled={isLoading}>
                  <X size={14} className="text-[#888] hover:text-red-400 transition-colors" />
                </button>
              ) : (
                <button type="button" onClick={handlePaste} aria-label="Paste from clipboard" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors duration-150" title="Paste from clipboard" disabled={isLoading}>
                  <ClipboardPaste size={14} className="text-[#888] hover:text-white transition-colors" />
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="mt-2.5">
              <motion.button
                type="submit"
                disabled={isLoading}
                whileTap={{ scale: 0.98 }}
                className="w-full h-12 bg-[#FE2C55] hover:bg-[#FE2C55]/95 rounded-[12px] font-semibold text-base flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-70 shadow-[0_4px_16px_rgba(254,44,85,0.25)]"
              >
                {isLoading ? (
                  <RefreshCw className="animate-spin" size={16} />
                ) : (
                  <Download size={16} />
                )}
                {isLoading ? 'Processing...' : 'Download'}
              </motion.button>
            </form>

            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-red-400 text-sm">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>
          </section>

          {/* ─── Result: compact preview + stacked buttons ─── */}
          <AnimatePresence>
            {isUnavailable && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="pt-4"
              >
                <div className="glass rounded-[16px] p-6 text-center">
                  <div className="text-4xl mb-3">😕</div>
                  <h3 className="text-base font-semibold mb-2">Video unavailable</h3>
                  <p className="text-gray-400 text-sm mb-5">{unavailableReason}</p>
                  <button
                    onClick={() => { resetInterface(); setUrl(''); }}
                    className="bg-[#FE2C55]/15 hover:bg-[#FE2C55]/25 text-[#FE2C55] px-5 py-2.5 rounded-[12px] text-sm font-medium transition-colors duration-150"
                  >
                    Try Another URL
                  </button>
                </div>
              </motion.section>
            )}

            {videoInfo && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="pt-4"
              >
                <div ref={resultCardRef} className="glass rounded-[16px] p-4">

                  {/* Compact 9:16 preview — height-constrained so the download
                      buttons below are always within one small scroll. */}
                  {videoInfo.postType !== 'images' ? (
                    <div className="flex justify-center mb-3">
                      <div className="relative rounded-[12px] overflow-hidden bg-zinc-900 aspect-[9/16] h-[min(38vh,320px)] w-auto">
                        {videoInfo.thumbnail ? (
                          <img
                            src={apiUrl(`/api/proxy?url=${encodeURIComponent(videoInfo.thumbnail)}&filename=thumbnail.jpg&mode=inline`)}
                            alt={videoInfo.title}
                            className="w-full h-full object-cover"
                            onError={(e) => { const img = e.target as HTMLImageElement; img.style.display = 'none'; }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-zinc-800">
                            <Play size={40} className="text-zinc-600" />
                          </div>
                        )}
                        {videoInfo.duration && (
                          <div className="absolute bottom-2 right-2 bg-black/70 px-2 py-1 rounded-lg text-xs flex items-center gap-1">
                            <Clock size={12} /> {videoInfo.duration}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Photo post — compact swipeable carousel (same behavior
                       as the website: swipe, counter, per-slide selection). */
                    <div className="flex justify-center mb-2">
                      <div
                        className="relative rounded-[12px] overflow-hidden bg-zinc-900 aspect-[3/4] h-[min(38vh,320px)] w-auto touch-pan-y select-none"
                        onTouchStart={handleSlideTouchStart}
                        onTouchEnd={handleSlideTouchEnd}
                      >
                        {videoInfo.slideImages && videoInfo.slideImages.length > 0 && (
                          <img
                            src={apiUrl(`/api/proxy?url=${encodeURIComponent(videoInfo.slideImages[currentSlide])}&filename=image_${currentSlide + 1}.jpg&mode=inline`)}
                            alt={`Slide ${currentSlide + 1}`}
                            className="w-full h-full object-contain pointer-events-none"
                            draggable={false}
                            onError={(e) => { const img = e.target as HTMLImageElement; img.style.opacity = '0.3'; }}
                          />
                        )}
                        {currentSlide > 0 && (
                          <button type="button" onClick={() => setCurrentSlide(i => Math.max(i - 1, 0))} aria-label="Previous slide" className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center">
                            <ChevronDown size={16} className="text-white rotate-90" />
                          </button>
                        )}
                        {videoInfo.slideImages && currentSlide < videoInfo.slideImages.length - 1 && (
                          <button type="button" onClick={() => setCurrentSlide(i => Math.min(i + 1, (videoInfo.slideImages?.length ?? 1) - 1))} aria-label="Next slide" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center">
                            <ChevronDown size={16} className="text-white -rotate-90" />
                          </button>
                        )}
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/70 px-3 py-1 rounded-full text-xs text-white font-medium">
                          {currentSlide + 1} / {videoInfo.slideImages?.length ?? 1}
                        </div>
                        <div className="absolute top-2 left-2">
                          <input
                            type="checkbox"
                            checked={selectedImages.has(currentSlide)}
                            onChange={() => {
                              setSelectedImages(prev => {
                                const next = new Set(prev);
                                if (next.has(currentSlide)) next.delete(currentSlide); else next.add(currentSlide);
                                return next;
                              });
                            }}
                            className="accent-[#FE2C55] w-4 h-4"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Meta — one compact line */}
                  <h3 className="text-sm font-semibold line-clamp-1 mb-1">{videoInfo.title}</h3>
                  <div className="flex items-center gap-2 mb-3">
                    {videoInfo.avatar && (
                      <img
                        src={apiUrl(`/api/proxy?url=${encodeURIComponent(videoInfo.avatar)}&filename=avatar.jpg&mode=inline`)}
                        alt={videoInfo.author}
                        className="w-7 h-7 rounded-full object-cover bg-zinc-800"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium text-xs truncate">{videoInfo.author}</div>
                      {videoInfo.views && (
                        <div className="text-[10px] text-gray-500 flex items-center gap-1">
                          <User size={10} /> {videoInfo.views} views
                          {videoInfo.likes && <> · <Heart size={10} /> {videoInfo.likes}</>}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ─── Download actions — VERTICALLY STACKED, directly
                       below the preview, always visible ─── */}
                  <div className="space-y-2">
                    {videoInfo.postType === 'images' && videoInfo.slideImages ? (
                      <>
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={() => {
                            if (selectedImages.size === 0) {
                              toast.error('Select at least one slide to download');
                              return;
                            }
                            const imgs = videoInfo.slideImages!;
                            const indices = Array.from(selectedImages).sort((a, b) => a - b);
                            if (interstitialConfig.enabled) {
                              const downloads = indices.map(idx => ({
                                url: imgs[idx],
                                filename: getDownloadFilename('image', videoInfo, idx),
                              }));
                              setPendingDownload(downloads[0]);
                              startAdTimer(downloads[0].url, downloads[0].filename);
                              downloads.slice(1).forEach((dl, i) => {
                                setTimeout(() => triggerProxyDownload(dl.url, dl.filename), (i + 1) * 500);
                              });
                            } else {
                              indices.forEach((idx, i) => {
                                setTimeout(() => triggerProxyDownload(imgs[idx], getDownloadFilename('image', videoInfo, idx)), i * 300);
                              });
                            }
                          }}
                          disabled={selectedImages.size === 0}
                          className="w-full bg-[#FE2C55] hover:bg-[#FE2C55]/90 text-white py-3 rounded-[12px] font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-150 shadow-[0_4px_16px_rgba(254,44,85,0.25)] disabled:opacity-50"
                        >
                          <Download size={16} /> Download Slides ({selectedImages.size})
                        </motion.button>
                        {videoInfo.noWatermarkUrl && !videoInfo.noWatermarkUrl.startsWith('#') && (
                          <motion.button
                            whileTap={{ scale: 0.98 }}
                            onClick={() => handleDownload(videoInfo.noWatermarkUrl, getDownloadFilename('video', videoInfo))}
                            className="w-full bg-white/10 hover:bg-white/15 text-white py-3 rounded-[12px] font-medium text-sm flex items-center justify-center gap-2 transition-colors duration-150"
                          >
                            <Play size={16} /> Download As Video
                          </motion.button>
                        )}
                      </>
                    ) : (
                      <>
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleDownload(videoInfo.noWatermarkUrl, getDownloadFilename('video', videoInfo))}
                          disabled={!videoInfo.noWatermarkUrl || videoInfo.noWatermarkUrl.startsWith('#')}
                          className="w-full bg-[#FE2C55] hover:bg-[#FE2C55]/95 text-white py-3 rounded-[12px] font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-150 shadow-[0_4px_16px_rgba(254,44,85,0.25)] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Download size={16} /> Download Video
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleDownload(videoInfo.audioUrl, getDownloadFilename('audio', videoInfo))}
                          disabled={!videoInfo.audioUrl || videoInfo.audioUrl.startsWith('#')}
                          className="w-full bg-[#38BDF8] hover:bg-[#38BDF8]/90 text-black py-3 rounded-[12px] font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-150 shadow-[0_4px_16px_rgba(56,189,248,0.25)] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Music size={16} /> Download Audio
                        </motion.button>
                      </>
                    )}

                    {/* Share — same behavior as the website */}
                    <button
                      onClick={() => {
                        const tikdlShareUrl = `${shareOrigin()}/app?v=${encodeURIComponent(videoInfo._sourceUrl || url || videoInfo.id)}`;
                        if (navigator.share) {
                          navigator.share({
                            title: videoInfo.title,
                            text: `Download: ${videoInfo.title}`,
                            url: tikdlShareUrl,
                          }).catch(() => {});
                        } else {
                          navigator.clipboard.writeText(tikdlShareUrl).then(() => {
                            toast.success('Share link copied!');
                          }).catch(() => {
                            toast.error('Failed to copy');
                          });
                        }
                      }}
                      className="w-full bg-white/5 hover:bg-white/10 py-2.5 rounded-[10px] text-sm flex items-center justify-center gap-1.5 transition-colors duration-150"
                    >
                      <Share2 size={14} /> Share
                    </button>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* ─── Minimal helper strip (no long content — app stays compact) ─── */}
          {!videoInfo && !isUnavailable && (
            <section className="pt-5">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#FE2C55]/10 text-[#FE2C55] border border-[#FE2C55]/20">
                  <Play size={10} /> MP4 HD
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/20">
                  <Music size={10} /> MP3 Audio
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#25F4EE]/10 text-[#25F4EE] border border-[#25F4EE]/20">
                  <Zap size={10} /> No Watermark
                </span>
              </div>
              <HowToHint />
            </section>
          )}
        </div>
      </main>

      {/* ─── Ad interstitial — same flow, config and GA4 events ─── */}
      <AnimatePresence>
        {showAdPopup && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-ad-popup-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="glass w-full max-w-[380px] rounded-[16px] p-5 text-center"
            >
              <div className="text-[#9CA3AF] mb-1 text-xs font-medium tracking-wider uppercase">
                Sponsored
              </div>
              <h3 id="app-ad-popup-title" className="text-base font-semibold mb-4">
                {interstitialConfig.popupTitle}
              </h3>
              {(() => {
                const dims = interstitialAd?.dimensions || '300x250';
                const dw = parseInt(dims.split('x')[0]) || 300;
                const dh = parseInt(dims.split('x')[1]) || 250;
                const maxW = Math.min(dw, 330);
                const maxH = Math.min(dh, 250);
                if (interstitialAd?.adCode) {
                  const safeInterstitialHtml = sanitizeAdHtml(interstitialAd.adCode);
                  return (
                    <div className="mx-auto mb-4 overflow-hidden rounded-lg" style={{ maxWidth: maxW, height: maxH }} dangerouslySetInnerHTML={{ __html: safeInterstitialHtml }} />
                  );
                }
                return (
                  <div className="ad-placeholder mx-auto mb-4 flex items-center justify-center text-gray-500 text-sm overflow-hidden" style={{ maxWidth: maxW, height: maxH }}>
                    Advertisement
                  </div>
                );
              })()}

              <div className="mb-3">
                <div className="text-xs text-[#9CA3AF] mb-2">
                  {autoProceedDone || countdown <= 0
                    ? interstitialConfig.popupDescription
                    : `Your download starts in ${Math.ceil(countdown)}s`}
                </div>
                <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#FE2C55] rounded-full transition-[width] duration-150"
                    style={{ width: `${100 - (countdown / (interstitialConfig.countdownDuration || 5)) * 100}%` }}
                  />
                </div>
              </div>

              <button
                onClick={() => {
                  if (!autoProceedRef.current) {
                    autoProceedRef.current = true;
                    analytics.adInterstitialSkipped();
                    proceedAfterAd();
                  }
                }}
                disabled={!autoProceedDone && countdown > 0}
                className="w-full bg-[#FE2C55] hover:bg-[#FE2C55]/95 text-white py-2.5 rounded-[12px] font-semibold text-sm transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {autoProceedDone || countdown <= 0 ? 'Download Now' : `Please wait ${Math.ceil(countdown)}s`}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ?debug=1 / long-press the heading — read-only input event tracer
          (see declaration above). Tap the panel to close it. */}
      {debugMode && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => { setDebugMode(false); setDebugLog([]); }}
          onKeyDown={(e) => { if (e.key === 'Escape') { setDebugMode(false); setDebugLog([]); } }}
          className="fixed left-2 z-[200] max-w-[290px] cursor-pointer rounded-lg border border-[#FE2C55]/40 bg-black/90 p-2 font-mono text-[10px] leading-relaxed text-gray-300"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 122px)' }}
        >
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[#FE2C55]">TikDL debug · input events</span>
            <span className="text-gray-500">tap ×</span>
          </div>
          {debugLog.length === 0 ? (
            <div className="text-gray-500">waiting for events…</div>
          ) : (
            debugLog.map((line, i) => <div key={i}>{line}</div>)
          )}
        </div>
      )}
    </div>
  );
}

// Tiny inline link to How-to-Use so first-time users can find instructions
// without the long homepage content.
function HowToHint() {
  return (
    <div className="text-center mt-5">
      <a
        href="/app/how-to-use"
        className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors"
      >
        <HelpCircle size={13} /> How to use TikDL
      </a>
    </div>
  );
}
