import { describe, expect, it } from 'vitest';
import type { FeedVideo } from '../types/api';
import { sharedVideoIdFrom, videoPath, videoShareUrl, withSharedFirst } from './shareLink';

const ID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

describe('sharedVideoIdFrom', () => {
  it('?v= の UUID を取り出す（小文字にそろえる）', () => {
    expect(sharedVideoIdFrom(`?v=${ID}`)).toBe(ID);
    expect(sharedVideoIdFrom(`?utm_source=x&v=${ID.toUpperCase()}`)).toBe(ID);
  });

  it('無い・UUID でないときは null', () => {
    expect(sharedVideoIdFrom('')).toBeNull();
    expect(sharedVideoIdFrom('?v=')).toBeNull();
    expect(sharedVideoIdFrom('?v=feed')).toBeNull();
    expect(sharedVideoIdFrom(`?v=${ID}x`)).toBeNull();
  });
});

describe('videoPath / videoShareUrl', () => {
  it('/?v=<id> を作る', () => {
    expect(videoPath(ID)).toBe(`/?v=${ID}`);
    expect(videoShareUrl('https://discotq.vercel.app', ID)).toBe(`https://discotq.vercel.app/?v=${ID}`);
  });
});

describe('withSharedFirst', () => {
  const video = (id: string) => ({ id }) as FeedVideo;

  it('共有された動画を先頭にし、重複を除く', () => {
    expect(withSharedFirst(video('b'), [video('a'), video('b'), video('c')]).map((v) => v.id)).toEqual(['b', 'a', 'c']);
  });

  it('共有された動画が無ければそのまま', () => {
    expect(withSharedFirst(null, [video('a')]).map((v) => v.id)).toEqual(['a']);
  });
});
