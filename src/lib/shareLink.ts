// 個別動画の共有リンク（/?v=<動画ID>）。開くとその動画から再生し、続きは通常のフィードを流す

import type { FeedVideo } from '../types/api';

export const SHARE_VIDEO_PARAM = 'v';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// URL のクエリから共有された動画 ID を取り出す。UUID の形でなければ無視する（API に無駄な問い合わせをしない）
export const sharedVideoIdFrom = (search: string): string | null => {
  const id = new URLSearchParams(search).get(SHARE_VIDEO_PARAM)?.trim() ?? '';
  return UUID_PATTERN.test(id) ? id.toLowerCase() : null;
};

// 動画を指すパス（アドレスバーの書き換えと共有 URL に使う）
export const videoPath = (videoId: string) => `/?${SHARE_VIDEO_PARAM}=${encodeURIComponent(videoId)}`;

export const videoShareUrl = (origin: string, videoId: string) => `${origin}${videoPath(videoId)}`;

// 共有された動画を先頭に置き、フィードの 1 ページ目から同じ動画を除く
export const withSharedFirst = (shared: FeedVideo | null, items: FeedVideo[]): FeedVideo[] =>
  shared ? [shared, ...items.filter((v) => v.id !== shared.id)] : items;
