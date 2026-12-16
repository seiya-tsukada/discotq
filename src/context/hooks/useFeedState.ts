import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage, videoApi } from '../../lib/api';
import { sharedVideoIdFrom, withSharedFirst } from '../../lib/shareLink';
import type { FeedVideo } from '../../types/api';
import type { ShowNotification } from './useNotification';

const PAGE_SIZE = 10;
// 残りがこの件数を切ったら次ページを先読みする
const PREFETCH_THRESHOLD = 3;

// /api/videos/feed からの承認済み動画とカーソルページング。
// 共有リンク（/?v=<id>）で開いたときは、最初の読み込みでその動画を先頭に置く
export const useFeedState = ({ showNotification }: { showNotification: ShowNotification }) => {
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [feedStatus, setFeedStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [feedError, setFeedError] = useState<string | null>(null);
  const loadingRef = useRef(false);
  // 共有リンクの動画 ID。最初の読み込みが成功したら使い終わる
  const sharedIdRef = useRef(sharedVideoIdFrom(window.location.search));

  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) return;
    loadingRef.current = true;
    setFeedStatus('loading');
    try {
      const sharedId = cursor === null ? sharedIdRef.current : null;
      const [page, shared] = await Promise.all([
        videoApi.feed(cursor, PAGE_SIZE),
        // 非公開・削除済みなどで取れなくても、フィードは通常どおり表示する
        sharedId ? videoApi.video(sharedId).catch(() => null) : Promise.resolve(null),
      ]);
      if (sharedId) {
        sharedIdRef.current = null;
        if (!shared) showNotification('共有された動画は見つかりませんでした', undefined, 'info');
      }
      setVideos((prev) => {
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...withSharedFirst(shared, page.items).filter((v) => !seen.has(v.id))];
      });
      setCursor(page.next_cursor);
      setHasMore(page.next_cursor !== null);
      setFeedStatus('idle');
      setFeedError(null);
    } catch (e) {
      setFeedStatus('error');
      setFeedError(errorMessage(e));
    } finally {
      loadingRef.current = false;
    }
  }, [cursor, hasMore, showNotification]);

  const reloadFeed = useCallback(() => {
    setVideos([]);
    setCursor(null);
    setHasMore(true);
    setCurrentVideoIndex(0);
  }, []);

  // 初回読み込みと、末尾に近づいたときの先読み
  useEffect(() => {
    if (feedStatus !== 'idle' || !hasMore) return;
    if (videos.length === 0 || videos.length - currentVideoIndex <= PREFETCH_THRESHOLD) {
      // feedStatus が idle のときだけ呼ぶため連鎖的な再実行にはならない
      void loadMore();
    }
  }, [videos.length, currentVideoIndex, hasMore, feedStatus, loadMore]);

  return {
    videos,
    currentVideoIndex,
    setCurrentVideoIndex,
    hasMoreVideos: hasMore,
    feedStatus,
    feedError,
    loadMoreVideos: loadMore,
    reloadFeed,
  };
};
