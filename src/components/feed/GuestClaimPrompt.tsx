import React, { useEffect, useState } from 'react';
import { ArrowRight, Wallet } from 'lucide-react';
import { GUEST_CLAIM_PROMPT_DURATION_MS, GUEST_CLAIM_PROMPT_FADE_MS } from '../../constants/timing';

interface GuestClaimPromptProps {
  rewardPoints: number;
  onClaim: (e: React.MouseEvent) => void;
}

// 未ログイン時の受取案内。視聴の邪魔にならないよう数秒で消える（右上のリングからはその後も受け取れる）
export const GuestClaimPrompt: React.FC<GuestClaimPromptProps> = ({ rewardPoints, onClaim }) => {
  const [phase, setPhase] = useState<'shown' | 'fading' | 'hidden'>('shown');

  useEffect(() => {
    const fadeTimer = setTimeout(() => setPhase('fading'), GUEST_CLAIM_PROMPT_DURATION_MS);
    const hideTimer = setTimeout(() => setPhase('hidden'), GUEST_CLAIM_PROMPT_DURATION_MS + GUEST_CLAIM_PROMPT_FADE_MS);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (phase === 'hidden') return null;

  // 外側でフェードアウト、内側で表示時のアニメーション。animate-fadeIn は opacity を固定するため同じ要素に載せない
  return (
    <div
      className={`absolute top-28 right-3.5 left-3.5 z-25 transition-opacity ease-out ${
        phase === 'shown' ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      style={{ transitionDuration: `${GUEST_CLAIM_PROMPT_FADE_MS}ms` }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="animate-fadeIn p-3 rounded-xl bg-slate-900/95 backdrop-blur-md border border-blue-500/40 shadow-xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-white">+{rewardPoints}pt がウォレットに待機中</span>
            </div>
            <p className="text-[11px] text-slate-400">ログインすると受け取ってギフト券と交換できます</p>
          </div>
        </div>

        <button
          onClick={onClaim}
          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition-colors flex items-center gap-1 shrink-0 cursor-pointer shadow-sm"
        >
          <span>受取る</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
