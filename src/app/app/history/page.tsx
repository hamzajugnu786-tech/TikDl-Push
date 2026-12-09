'use client';

// ============================================================================
// TikDL Android app — History screen
// ----------------------------------------------------------------------------
// Reads the SAME local history the website homepage writes:
//   localStorage key 'tiktokHistory', 24h expiry, 10-item cap.
// This is local-only storage on the device — exactly like the website. No
// new cloud history backend is created and no privacy assumption changes.
//
// Tapping an entry hands it to the app home screen via sessionStorage
// (mirrors the website's Recent Downloads tap → show the result card without
// re-fetching).
// ============================================================================

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Clock, Play, Trash2, ChevronRight } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { apiUrl } from '@/lib/api-fetch';

interface VideoInfo {
  id: string;
  title: string;
  author: string;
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
  _timestamp?: number;
}

export default function AppHistoryPage() {
  const router = useRouter();
  const [history, setHistory] = useState<VideoInfo[]>([]);

  // Same load logic as the website homepage (24h expiry filter, cap 10).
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

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem('tiktokHistory');
    toast.success('History cleared');
  }, []);

  const openItem = useCallback((item: VideoInfo) => {
    // Hand off to the home screen — same tap-to-result behavior as the
    // website's Recent Downloads, without re-fetching from the API.
    try {
      sessionStorage.setItem('tikdl_app_history_item', JSON.stringify(item));
    } catch { /* ignore */ }
    router.push('/app');
  }, [router]);

  return (
    <div className="min-h-full">
      <Toaster position="top-center" theme="dark" />
      <main className="px-4 pt-4">
        <div className="max-w-[420px] mx-auto">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-base font-bold flex items-center gap-2">
              <Clock size={17} className="text-[#FE2C55]" /> Download History
            </h1>
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-red-400 transition-colors duration-150"
              >
                <Trash2 size={12} /> Clear
              </button>
            )}
          </div>

          <p className="text-[11px] text-gray-500 mb-4">
            Stored on this device only — kept for 24 hours, up to 10 items. Clearing history does not delete files already saved to your Downloads folder.
          </p>

          {history.length === 0 ? (
            <div className="glass rounded-[16px] p-8 text-center">
              <Clock size={34} className="text-zinc-600 mx-auto mb-3" />
              <h2 className="text-sm font-semibold mb-1">No downloads yet</h2>
              <p className="text-xs text-gray-500 mb-4">Videos you download will appear here.</p>
              <button
                onClick={() => router.push('/app')}
                className="bg-[#FE2C55]/15 hover:bg-[#FE2C55]/25 text-[#FE2C55] px-5 py-2.5 rounded-[12px] text-sm font-medium transition-colors duration-150"
              >
                Start Downloading
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {history.map((item) => (
                <motion.button
                  type="button"
                  key={item.id + (item._timestamp || 0)}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass rounded-[12px] p-3 flex items-center gap-3 hover:bg-white/5 active:bg-white/10 transition-colors duration-150 cursor-pointer text-left w-full"
                  onClick={() => openItem(item)}
                >
                  {item.thumbnail ? (
                    <img
                      src={apiUrl(`/api/proxy?url=${encodeURIComponent(item.thumbnail)}&filename=thumb.jpg&mode=inline`)}
                      alt={item.title}
                      className="w-11 h-11 rounded-[10px] object-cover bg-zinc-800 flex-shrink-0"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-[10px] bg-zinc-800 flex-shrink-0 flex items-center justify-center">
                      <Play size={14} className="text-zinc-600" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{item.title}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {item.author?.startsWith('@') ? item.author : `@${item.author}`}
                    </p>
                    {item._timestamp && (
                      <p className="text-[10px] text-gray-600 mt-0.5">
                        {new Date(item._timestamp).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <ChevronRight size={15} className="text-gray-600 flex-shrink-0" />
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
