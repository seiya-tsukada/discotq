import { getAnonymousId } from './anonymousId';
import type {
  ActivateRewardsResponse,
  AdminStats,
  AdminVideoDetail,
  AdminVideo,
  AdminVideosResponse,
  AuthUser,
  BookmarkResponse,
  ClaimRewardResponse,
  CommentsResponse,
  ExchangeResponse,
  ApiGift,
  FeedResponse,
  FeedVideo,
  LikeResponse,
  MyEngagementResponse,
  MyRewardsResponse,
  MyVideo,
  MyVideosResponse,
  PresignedPut,
  PreviewUrlResponse,
  RewardHistoryResponse,
  StartViewResponse,
  UploadConfig,
  UploadIntentRequest,
  UploadIntentResponse,
  VideoComment,
  VideoSource,
  VideoStatus,
} from '../types/api';

// 同一ドメイン（Vercel）では空文字で /api を使う。ローカルでは Vite の proxy が /api を FastAPI に流す
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    // Vercel の Function ログを検索するための ID（x-vercel-id）
    readonly requestId?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

const buildUrl = (path: string, query?: Query) => {
  const url = `${API_BASE_URL}/api${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  });
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
};

export const request = async <T>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  options: { body?: unknown; query?: Query } = {}
): Promise<T> => {
  const headers: Record<string, string> = {
    // バックエンドの CSRF 対策で更新系に必須
    'X-Requested-With': 'discotq',
    'X-Anonymous-Id': getAnonymousId(),
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'network_error', 'サーバーに接続できませんでした。通信環境を確認してください');
  }

  const text = await res.text();
  const data: unknown = text ? safeJson(text) : null;
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: unknown; request_id?: string } } | null)
      ?.error;
    const requestId = err?.request_id ?? res.headers.get('x-request-id') ?? res.headers.get('x-vercel-id') ?? undefined;
    // API が起動できない場合などは Vercel 自身のエラー（例: FUNCTION_INVOCATION_FAILED）が返る
    const platformError = res.headers.get('x-vercel-error');
    const base =
      err?.message ??
      (platformError
        ? `サーバーが応答できませんでした (${res.status} ${platformError})`
        : `エラーが発生しました (${res.status})`);
    throw new ApiError(
      res.status,
      err?.code ?? platformError?.toLowerCase() ?? 'http_error',
      requestId ? `${base}（エラーID: ${requestId}）` : base,
      err?.details,
      requestId
    );
  }
  return data as T;
};

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

export const errorMessage = (e: unknown): string =>
  e instanceof ApiError ? e.message : e instanceof Error ? e.message : '予期しないエラーが発生しました';

// ---------------------------------------------------------------- auth

export const authApi = {
  me: () => request<{ user: AuthUser | null }>('GET', '/auth/me'),
  signup: (body: { email: string; password: string; display_name?: string }) =>
    request<{ user: AuthUser }>('POST', '/auth/signup', { body }),
  login: (body: { email: string; password: string }) => request<{ user: AuthUser }>('POST', '/auth/login', { body }),
  logout: () => request<{ ok: boolean }>('POST', '/auth/logout'),
  verifyEmail: (token: string) => request<{ ok: boolean }>('POST', '/auth/verify-email', { body: { token } }),
  resendVerification: () => request<{ ok: boolean }>('POST', '/auth/resend-verification'),
  requestPasswordReset: (email: string) =>
    request<{ ok: boolean }>('POST', '/auth/password-reset/request', { body: { email } }),
  confirmPasswordReset: (token: string, password: string) =>
    request<{ ok: boolean }>('POST', '/auth/password-reset/confirm', { body: { token, password } }),
};

// ---------------------------------------------------------------- videos

export const videoApi = {
  feed: (cursor?: string | null, limit = 10) =>
    request<FeedResponse>('GET', '/videos/feed', { query: { cursor, limit } }),
  // 承認済みの動画 1 件（共有リンク用）。承認済みでなければ 404
  video: (videoId: string) => request<FeedVideo>('GET', `/videos/${encodeURIComponent(videoId)}`),
  uploadConfig: () => request<UploadConfig>('GET', '/uploads/config'),
  createIntent: (body: UploadIntentRequest) => request<UploadIntentResponse>('POST', '/uploads/intent', { body }),
  complete: (videoId: string) => request<MyVideo>('POST', `/uploads/${videoId}/complete`),
  myVideos: () => request<MyVideosResponse>('GET', '/me/videos'),
  deleteMyVideo: (videoId: string) => request<{ ok: boolean }>('DELETE', `/me/videos/${videoId}`),
  claim: () => request<{ claimed: number }>('POST', '/me/claim'),
};

// いいね・保存。ログイン中はアカウント、未ログインは X-Anonymous-Id で記録される
export const engagementApi = {
  mine: () => request<MyEngagementResponse>('GET', '/me/engagement'),
  like: (videoId: string) => request<LikeResponse>('POST', `/videos/${videoId}/like`),
  unlike: (videoId: string) => request<LikeResponse>('DELETE', `/videos/${videoId}/like`),
  bookmark: (videoId: string) => request<BookmarkResponse>('POST', `/videos/${videoId}/bookmark`),
  unbookmark: (videoId: string) => request<BookmarkResponse>('DELETE', `/videos/${videoId}/bookmark`),
};

// 視聴リワード。未ログインは X-Anonymous-Id に貯まり、ログイン後の activate でアカウントに引き継ぐ
export const rewardsApi = {
  mine: () => request<MyRewardsResponse>('GET', '/me/rewards'),
  history: (cursor?: string | null, limit = 20) =>
    request<RewardHistoryResponse>('GET', '/me/rewards/history', { query: { cursor, limit } }),
  startView: (videoId: string) => request<StartViewResponse>('POST', `/videos/${videoId}/views`),
  claim: (viewSessionId: string) => request<ClaimRewardResponse>('POST', `/views/${viewSessionId}/claim`),
  activate: () => request<ActivateRewardsResponse>('POST', '/me/rewards/activate'),
  gifts: () => request<{ items: ApiGift[] }>('GET', '/rewards/gifts'),
  exchange: (giftId: string, idempotencyKey: string) =>
    request<ExchangeResponse>('POST', '/me/rewards/exchange', {
      body: { gift_id: giftId, idempotency_key: idempotencyKey },
    }),
};

// コメント。一覧は誰でも、投稿はメール確認済みのログインユーザー、削除は本人か管理者
export const COMMENT_MAX_LENGTH = 500;

export const commentApi = {
  list: (videoId: string, cursor?: string | null, limit = 20) =>
    request<CommentsResponse>('GET', `/videos/${videoId}/comments`, { query: { cursor, limit } }),
  create: (videoId: string, body: string) =>
    request<VideoComment>('POST', `/videos/${videoId}/comments`, { body: { body } }),
  remove: (commentId: string) => request<{ ok: boolean }>('DELETE', `/comments/${commentId}`),
};

export const adminApi = {
  stats: () => request<AdminStats>('GET', '/admin/stats'),
  list: (query: { status?: VideoStatus | ''; source?: VideoSource | ''; limit?: number; offset?: number }) =>
    request<AdminVideosResponse>('GET', '/admin/videos', { query }),
  get: (id: string) => request<AdminVideoDetail>('GET', `/admin/videos/${id}`),
  previewUrl: (id: string) => request<PreviewUrlResponse>('GET', `/admin/videos/${id}/preview-url`),
  approve: (id: string) => request<AdminVideo>('POST', `/admin/videos/${id}/approve`),
  reject: (id: string, reason: string) =>
    request<AdminVideo>('POST', `/admin/videos/${id}/reject`, { body: { reason } }),
  unpublish: (id: string, reason?: string) =>
    request<AdminVideo>('POST', `/admin/videos/${id}/unpublish`, { body: { reason: reason || null } }),
  setPickup: (id: string, pickedUp: boolean) =>
    request<AdminVideo>('POST', `/admin/videos/${id}/pickup`, { body: { picked_up: pickedUp } }),
  remove: (id: string) => request<AdminVideo>('POST', `/admin/videos/${id}/delete`),
  createIntent: (body: UploadIntentRequest) => request<UploadIntentResponse>('POST', '/admin/uploads/intent', { body }),
};

// ---------------------------------------------------------------- direct upload

// 署名付き URL へ直接 PUT する。fetch では進捗が取れないため XHR を使う
export const putToSignedUrl = (
  target: PresignedPut,
  body: Blob,
  onProgress?: (loaded: number, total: number) => void,
  signal?: AbortSignal
): Promise<void> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(target.method, target.url);
    Object.entries(target.headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded, e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new ApiError(
              xhr.status,
              'storage_upload_failed',
              `ストレージへのアップロードに失敗しました (${xhr.status})`
            )
          );
    xhr.onerror = () =>
      reject(new ApiError(0, 'storage_network_error', 'ストレージへのアップロード中に通信エラーが発生しました'));
    xhr.onabort = () => reject(new ApiError(0, 'aborted', 'アップロードを中止しました'));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(body);
  });
