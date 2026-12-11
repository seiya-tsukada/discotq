import React from 'react';
import { X, Construction } from 'lucide-react';
import { useApp } from '../context/AppContext';

// ポイント交換の準備中に、交換所の代わりに表示するポップアップ。
// 開閉は交換所と同じ isPointStoreOpen を使うので、交換所を開くボタンはすべてここに来る
export const RewardComingSoonModal: React.FC = () => {
  const { isPointStoreOpen, setIsPointStoreOpen, user } = useApp();

  if (!isPointStoreOpen) return null;

  const close = () => setIsPointStoreOpen(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reward-coming-soon-title"
        className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={close}
          className="absolute top-3 right-3 p-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
          aria-label="閉じる"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mx-auto w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
          <Construction className="w-6 h-6 text-amber-400" />
        </div>
        <h2 id="reward-coming-soon-title" className="mt-4 text-base font-bold text-white">
          ポイント交換は準備中です
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          貯めたポイントをギフトに交換できる機能を準備しています。
          <br />
          ポイントはそのまま貯まり続けますので、公開までお待ちください。
        </p>

        {user.isLoggedIn && (
          <div className="mt-4 py-2.5 rounded-lg bg-slate-950 border border-slate-800">
            <span className="text-xs text-slate-400">現在のポイント</span>
            <span className="ml-2 text-lg font-bold text-white">{user.points.toLocaleString()}</span>
            <span className="ml-1 text-xs text-slate-400">pt</span>
          </div>
        )}

        <button
          onClick={close}
          className="mt-5 w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          閉じる
        </button>
      </div>
    </div>
  );
};
