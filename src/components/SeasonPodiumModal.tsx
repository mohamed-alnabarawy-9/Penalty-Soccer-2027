import React from 'react';
import { Award, Coins, Flame, Medal, RotateCw, Shield, Trophy, X } from 'lucide-react';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';
import { EgyptianClub, Language, SeasonRewardRecord } from '../types/game';

interface SeasonPodiumModalProps {
  lang: Language;
  club: EgyptianClub;
  playerName: string;
  reward: SeasonRewardRecord;
  hasTransferOffers: boolean;
  onClose: () => void;
  onOpenTransfers: () => void;
  onStartNewSeason: () => void;
}

export const SeasonPodiumModal: React.FC<SeasonPodiumModalProps> = ({
  lang,
  club,
  playerName,
  reward,
  hasTransferOffers,
  onClose,
  onOpenTransfers,
  onStartNewSeason,
}) => {
  const t = TEXT[lang];
  const isChampion = reward.rank === 1;
  const isRunnerUp = reward.rank === 2;
  const clubName = lang === 'ar' ? club.nameAr : club.nameEn;
  const safePlayerName = playerName.trim() || 'النبراوي';

  return (
    <div className="fixed inset-0 z-[78] flex items-center justify-center bg-black/90 p-3 sm:p-4">
      <div
        className={`animate-banner-pop relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 p-4 text-center shadow-2xl sm:p-5 ${
          isChampion
            ? 'border-[#d4af37] bg-gradient-to-b from-[#171204] via-[#0e131e] to-[#080b12] shadow-[0_0_70px_rgba(212,175,55,0.4)]'
            : isRunnerUp
            ? 'border-slate-300 bg-gradient-to-b from-[#111827] via-[#0d1421] to-[#080b12] shadow-[0_0_50px_rgba(203,213,225,0.28)]'
            : 'border-white/25 bg-[#0c111b]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          aria-label={t.back}
          className="absolute top-3 end-3 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/50 text-slate-300 hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top Crown / Medal Pill */}
        <div
          className={`mx-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-black ${
            isChampion
              ? 'border-[#d4af37] bg-[#d4af37]/20 text-[#f3d26b]'
              : isRunnerUp
              ? 'border-slate-300/60 bg-slate-200/15 text-slate-100'
              : 'border-white/20 bg-white/10 text-slate-200'
          }`}
        >
          {isChampion ? (
            <Trophy className="h-3.5 w-3.5" />
          ) : (
            <Medal className="h-3.5 w-3.5" />
          )}
          <span>
            {t.seasonLabel} {reward.seasonNumber} · #{reward.rank} · {clubName}
          </span>
        </div>

        {/* Required Exact Headlines */}
        <h2
          className={`mt-2 text-xl font-black sm:text-3xl ${
            isChampion
              ? 'text-[#f3d26b]'
              : isRunnerUp
              ? 'text-slate-100'
              : 'text-white'
          }`}
        >
          {isChampion
            ? t.championHeadline
            : isRunnerUp
            ? t.runnerUpHeadline
            : `${t.seasonCompleteTitle} (#${reward.rank})`}
        </h2>

        <p className="mt-0.5 text-[11px] font-medium text-slate-300 sm:text-xs">
          {isChampion
            ? t.championSub
            : isRunnerUp
            ? t.runnerUpSub
            : `${clubName} · ${t.yourFinalRank}: #${reward.rank}`}
        </p>

        {/* Celebratory Trophy Podium SVG (1st Place lifts trophy together with team, 2nd Place Silver Stage) */}
        <div className="my-3 overflow-hidden rounded-xl border border-white/15 bg-[#050914]">
          <svg viewBox="0 0 640 245" className="h-40 w-full sm:h-48">
            <defs>
              <radialGradient id="podiumSpot" cx="50%" cy="22%" r="68%">
                <stop
                  offset="0%"
                  stopColor={isChampion ? '#fde047' : isRunnerUp ? '#cbd5e1' : '#38bdf8'}
                  stopOpacity="0.28"
                />
                <stop offset="100%" stopColor="#050914" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="goldCup" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#d4af37" />
                <stop offset="100%" stopColor="#9a6e10" />
              </linearGradient>
            </defs>

            <rect width="640" height="245" fill="#050914" />
            <rect width="640" height="245" fill="url(#podiumSpot)" />

            {/* Confetti particles for 1st/2nd */}
            {(isChampion || isRunnerUp) &&
              [
                [70, 35, '#d4af37'],
                [130, 58, '#38bdf8'],
                [195, 28, '#f8fafc'],
                [265, 46, '#d4af37'],
                [385, 32, '#22c55e'],
                [445, 55, '#d4af37'],
                [510, 26, '#38bdf8'],
                [570, 52, '#f8fafc'],
              ].map(([cx, cy, fill], i) => (
                <rect
                  key={i}
                  x={cx as number}
                  y={cy as number}
                  width="7"
                  height="4"
                  rx="1"
                  transform={`rotate(${i * 28} ${cx} ${cy})`}
                  fill={fill as string}
                  opacity="0.85"
                />
              ))}

            {/* Podium Steps */}
            {/* 2nd Place Step */}
            <rect x="110" y="182" width="130" height="58" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
            <text x="175" y="216" textAnchor="middle" fill="#e2e8f0" fontSize="22" fontWeight="900">
              2
            </text>

            {/* 1st Place Center Step */}
            <rect x="245" y="156" width="150" height="84" rx="5" fill="#27210a" stroke="#d4af37" strokeWidth="2.5" />
            <text x="320" y="206" textAnchor="middle" fill="#f3d26b" fontSize="28" fontWeight="900">
              1
            </text>

            {/* 3rd Place Step */}
            <rect x="400" y="196" width="130" height="44" rx="4" fill="#1c1917" stroke="#b45309" strokeWidth="1.5" />
            <text x="465" y="224" textAnchor="middle" fill="#fdba74" fontSize="20" fontWeight="900">
              3
            </text>

            {isChampion ? (
              <>
                {/* Squad & Player Lifting the League Cup Together on 1st Step */}
                {/* Teammate Left */}
                <g transform="translate(274, 86)">
                  <rect x="-13" y="24" width="26" height="46" rx="6" fill={club.primary} stroke={club.secondary} strokeWidth="1.5" />
                  <circle cx="0" cy="11" r="10" fill="#d7a785" />
                  <path d="M10 28 L34 6" stroke={club.primary} strokeWidth="7" strokeLinecap="round" />
                </g>

                {/* Teammate Right */}
                <g transform="translate(366, 86)">
                  <rect x="-13" y="24" width="26" height="46" rx="6" fill={club.primary} stroke={club.secondary} strokeWidth="1.5" />
                  <circle cx="0" cy="11" r="10" fill="#cfa07e" />
                  <path d="M-10 28 L-34 6" stroke={club.primary} strokeWidth="7" strokeLinecap="round" />
                </g>

                {/* Player Center Captain Lifting Trophy */}
                <g transform="translate(320, 82)">
                  <rect x="-16" y="24" width="32" height="50" rx="7" fill={club.primary} stroke="#d4af37" strokeWidth="2" />
                  <circle cx="0" cy="10" r="12" fill="#e0ab87" />
                  <path d="M-12 28 L-18 -8" stroke={club.primary} strokeWidth="7" strokeLinecap="round" />
                  <path d="M12 28 L18 -8" stroke={club.primary} strokeWidth="7" strokeLinecap="round" />
                  {/* Egyptian League Trophy Held High */}
                  <g transform="translate(0, -34)">
                    <path
                      d="M-20 -18 L20 -18 C20 4, 10 14, 0 18 C-10 14, -20 4, -20 -18 Z"
                      fill="url(#goldCup)"
                      stroke="#fef08a"
                      strokeWidth="1.5"
                    />
                    <path d="M-20 -13 C-30 -13, -30 4, -14 6" fill="none" stroke="#f3d26b" strokeWidth="3.5" />
                    <path d="M20 -13 C30 -13, 30 4, 14 6" fill="none" stroke="#f3d26b" strokeWidth="3.5" />
                    <rect x="-4" y="17" width="8" height="12" fill="#d4af37" />
                    <rect x="-14" y="28" width="28" height="6" rx="2" fill="#9a6e10" />
                  </g>
                </g>
              </>
            ) : isRunnerUp ? (
              <>
                {/* Player Standing on 2nd Step with Silver Runner-Up Medal */}
                <g transform="translate(175, 104)">
                  <rect x="-16" y="26" width="32" height="52" rx="7" fill={club.primary} stroke={club.secondary} strokeWidth="2" />
                  <circle cx="0" cy="11" r="12" fill="#d7a785" />
                  <circle cx="0" cy="46" r="9" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
                  <text x="0" y="50" textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="900">
                    2
                  </text>
                </g>
                {/* Silhouette Trophy on #1 */}
                <g transform="translate(320, 122)" opacity="0.35">
                  <path d="M-14 -14 L14 -14 C14 2, 7 10, 0 13 C-7 10, -14 2, -14 -14 Z" fill="#d4af37" />
                  <rect x="-8" y="13" width="16" height="18" fill="#d4af37" />
                </g>
              </>
            ) : (
              <g transform="translate(320, 122)" opacity="0.45">
                <path d="M-16 -16 L16 -16 C16 4, 8 12, 0 16 C-8 12, -16 4, -16 -16 Z" fill="#64748b" />
                <rect x="-10" y="16" width="20" height="18" fill="#475569" />
              </g>
            )}
          </svg>
        </div>

        {/* Season Rewards Summary */}
        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/10 px-3 py-2 text-xs">
            <span className="font-bold text-slate-200">{safePlayerName}</span>
            <span className="flex items-center gap-1 font-display font-black text-[#f3d26b] tabular-nums">
              <Coins className="h-3.5 w-3.5" />+{reward.coins}
            </span>
          </div>
          <div
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
              reward.goldenBootWinner
                ? 'border-[#d4af37]/60 bg-[#d4af37]/15 text-white'
                : 'border-white/10 bg-white/[0.03] text-slate-400'
            }`}
          >
            <span className="flex items-center gap-1 font-bold">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span>{t.goldenBootAward}</span>
            </span>
            <span className="font-display font-black tabular-nums">
              {reward.goldenBootWinner ? `✓` : `${reward.seasonGoals}/12`}
            </span>
          </div>
          <div
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
              reward.bestSaveWinner
                ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                : 'border-white/10 bg-white/[0.03] text-slate-400'
            }`}
          >
            <span className="flex items-center gap-1 font-bold">
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t.bestSaveAward}</span>
            </span>
            <span className="font-display font-black tabular-nums">
              {reward.bestSaveWinner ? `✓` : `${reward.seasonSaves}/10`}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {hasTransferOffers && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenTransfers();
              }}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-400/70 bg-emerald-950/75 px-4 text-xs font-black text-emerald-200 hover:bg-emerald-900 transition"
            >
              <Award className="h-4 w-4" />
              <span>{t.transferMarketTitle}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onStartNewSeason();
            }}
            className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 text-sm font-black text-[#07080b] hover:bg-[#f0cd5e] transition ${
              hasTransferOffers ? '' : 'sm:col-span-2'
            }`}
          >
            <RotateCw className="h-4 w-4" />
            <span>{t.startNewSeason}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
