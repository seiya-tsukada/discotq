import React, { useEffect, useRef } from 'react';
import { ChevronUp, ChevronDown, AlertCircle, Loader2, Upload, RotateCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Link } from '../router';
import { VideoCard } from './VideoCard';
import { FeedMove, nextMove, prevMove } from '../lib/feedNavigation';
import { videoPath } from '../lib/shareLink';

const MIN_SWIPE_DISTANCE = 50;

export const VideoFeed: React.FC = () => {
  const {
    videos,
    currentVideo,
    currentVideoIndex,
    setCurrentVideoIndex,
    hasMoreVideos,
    feedStatus,
    feedError,
    loadMoreVideos,
    reloadFeed,
  } = useApp();

  // 前後移動のルール（端でのループなど）は lib/feedNavigation.ts にまとめている
  const position = { index: currentVideoIndex, count: videos.length, hasMore: hasMoreVideos };
  const next = nextMove(position);
  const prev = prevMove(position);

  const apply = (move: FeedMove) => {
    if (move.type === 'go') setCurrentVideoIndex(move.index);
    else if (move.type === 'loadMore') void loadMoreVideos();
  };
  const goToNext = () => apply(next);
  const goToPrev = () => apply(prev);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        goToNext();
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        goToPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // goToNext/goToPrev は currentVideoIndex・videos.length・hasMoreVideos にのみ依存する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVideoIndex, videos.length, hasMoreVideos]);

  // 表示中の動画をアドレスバーに反映する（/?v=<id>）。そのままコピーしても共有リンクになる。
  // 履歴は積まない（戻るボタンで 1 本ずつ戻らせない）
  const currentVideoId = currentVideo?.id;
  useEffect(() => {
    if (!currentVideoId || window.location.pathname !== '/') return;
    const path = videoPath(currentVideoId);
    if (window.location.pathname + window.location.search !== path) {
      window.history.replaceState(window.history.state, '', path);
    }
  }, [currentVideoId]);

  const touchStartY = useRef(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStartY.current - e.changedTouches[0].clientY;
    if (diff > MIN_SWIPE_DISTANCE) goToNext();
    else if (diff < -MIN_SWIPE_DISTANCE) goToPrev();
  };

  const renderBody = () => {
    if (currentVideo) return <VideoCard key={currentVideo.id} video={currentVideo} isActive={true} />;
    if (feedStatus === 'loading' || (feedStatus === 'idle' && hasMoreVideos)) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2">
          <Loader2 className="w-6 h-6 animate-spin" />
          <p className="text-xs">動画を読み込んでいます…</p>
        </div>
      );
    }
    if (feedStatus === 'error') {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400 gap-3">
          <AlertCircle className="w-10 h-10 text-rose-400" />
          <p className="text-sm text-slate-200">{feedError}</p>
          <button
            onClick={reloadFeed}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            再読み込み
          </button>
        </div>
      );
    }
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400 gap-2">
        <AlertCircle className="w-10 h-10 text-slate-500" />
        <p className="font-semibold text-slate-200">公開中の動画はまだありません</p>
        <Link
          to="/user"
          className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs text-white"
        >
          <Upload className="w-3.5 h-3.5" />
          最初の動画を投稿する
        </Link>
      </div>
    );
  };

  return (
    <div className="relative w-full h-[calc(100dvh-3.75rem)] flex items-center justify-center bg-slate-950 overflow-hidden select-none">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full h-full max-w-[420px] max-h-[860px] sm:rounded-2xl overflow-hidden shadow-xl border-0 sm:border border-slate-800 bg-slate-900 flex flex-col"
      >
        {renderBody()}
      </div>

      {/* Side Navigation Controls (Desktop) */}
      {videos.length > 0 && (
        <div className="hidden sm:flex flex-col gap-2.5 absolute right-6 md:right-12 top-1/2 -translate-y-1/2 z-30">
          <button
            onClick={goToPrev}
            disabled={prev.type === 'none'}
            className="w-10 h-10 rounded-lg flex items-center justify-center transition-all shadow-md bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 active:scale-95 disabled:bg-slate-900/40 disabled:text-slate-600 disabled:border-slate-800/40 disabled:cursor-not-allowed"
            title="前の動画 (↑キー)"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            onClick={goToNext}
            disabled={next.type === 'none'}
            className="w-10 h-10 rounded-lg flex items-center justify-center transition-all shadow-md bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 active:scale-95 disabled:bg-slate-900/40 disabled:text-slate-600 disabled:border-slate-800/40 disabled:cursor-not-allowed"
            title="次の動画 (↓キー)"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};
