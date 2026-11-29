import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Play, Sparkles, X } from 'lucide-react';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';
import { EgyptianClub, Language } from '../types/game';

interface TransferCeremonyModalProps {
  lang: Language;
  club: EgyptianClub;
  playerName: string;
  onClose: () => void;
  onStartMatch: () => void;
}

export const TransferCeremonyModal: React.FC<TransferCeremonyModalProps> = ({
  lang,
  club,
  playerName,
  onClose,
  onStartMatch,
}) => {
  const t = TEXT[lang];
  const [flashIdx, setFlashIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFlashIdx((n) => (n + 1) % 4);
    }, 680);
    return () => window.clearInterval(timer);
  }, []);

  const clubName = lang === 'ar' ? club.nameAr : club.nameEn;
  const jerseyBackClubName = lang === 'ar' ? club.shortAr : club.shortEn;
  const safePlayerName = playerName.trim() || 'النبراوي';

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/88 p-3 sm:p-4">
      <div className="animate-banner-pop relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-[#d4af37] bg-gradient-to-b from-[#0b1120] via-[#0e172c] to-[#080d18] p-4 text-center shadow-[0_0_60px_rgba(212,175,55,0.35)] sm:p-5">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          aria-label={t.back}
          className="absolute top-3 end-3 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/45 text-slate-300 hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top Official Press Conference Tag */}
        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/55 bg-[#d4af37]/15 px-3 py-0.5 text-[11px] font-black text-[#f3d26b]">
          <Camera className="h-3.5 w-3.5" />
          <span>{t.welcomeClubTitle}</span>
          <Sparkles className="h-3.5 w-3.5" />
        </div>

        <h2 className="mt-2 text-lg font-black text-white sm:text-2xl">
          {t.transferCeremonyHeadline}{' '}
          <span className="text-[#f3d26b]">{clubName}</span>
        </h2>

        <p className="mt-0.5 text-[11px] font-medium text-slate-300 sm:text-xs">
          {t.transferPressNote}
        </p>

        {/* Illustrated Press Unveiling Stage: Older Fuller Director + Player Holding Club Jersey + Journalists & Flashes */}
        <div className="relative my-3 overflow-hidden rounded-xl border border-white/15 bg-[#060a14] shadow-inner">
          <svg
            viewBox="0 0 640 270"
            className="h-44 w-full sm:h-52"
            role="img"
            aria-label={clubName}
          >
            <defs>
              <linearGradient id="pressBg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0e1b38" />
                <stop offset="65%" stopColor="#091124" />
                <stop offset="100%" stopColor="#050811" />
              </linearGradient>
              <radialGradient id="flashGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="35%" stopColor="#bae6fd" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Press Wall Backdrop */}
            <rect width="640" height="270" fill="url(#pressBg)" />

            {/* Sponsor & Club Step-and-Repeat Banner */}
            <rect
              x="48"
              y="18"
              width="544"
              height="168"
              rx="10"
              fill="#0b152b"
              stroke={club.primary}
              strokeWidth="2.5"
              opacity="0.95"
            />
            <rect
              x="48"
              y="18"
              width="544"
              height="34"
              rx="10"
              fill={club.primary}
              opacity="0.88"
            />
            <text
              x="320"
              y="40"
              textAnchor="middle"
              fill={club.secondary}
              fontSize="15"
              fontWeight="900"
            >
              {clubName} · {club.rating} OVR
            </text>

            {/* Subtle Watermark Pattern on Press Wall */}
            {[120, 250, 390, 520].map((wx, i) => (
              <text
                key={i}
                x={wx}
                y={i % 2 === 0 ? 86 : 120}
                textAnchor="middle"
                fill="#ffffff"
                opacity="0.06"
                fontSize="13"
                fontWeight="800"
              >
                {jerseyBackClubName}
              </text>
            ))}

            {/* Stage Platform Desk / Carpet */}
            <rect x="0" y="182" width="640" height="88" fill="#0d1424" />
            <rect x="30" y="182" width="580" height="5" fill="#d4af37" opacity="0.7" />

            {/* === OLDER, SLIGHTLY FULLER-BUILT CLUB DIRECTOR (LEFT) === */}
            <g transform="translate(185, 48)">
              {/* Broader suited torso */}
              <path
                d="M-48 136 C-54 88, -42 64, 0 64 C42 64, 54 88, 48 136 Z"
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="2"
              />
              {/* Rounded jacket belly lapel & buttons */}
              <path
                d="M-12 64 L0 105 L12 64 Z"
                fill="#f8fafc"
              />
              {/* Gold Tie */}
              <polygon points="-4,68 4,68 6,110 0,118 -6,110" fill="#d4af37" />
              {/* Suit lapels */}
              <polygon points="-14,64 -26,86 -4,104 -12,64" fill="#334155" />
              <polygon points="14,64 26,86 4,104 12,64" fill="#334155" />
              {/* Neck */}
              <rect x="-10" y="50" width="20" height="18" rx="6" fill="#d9a17c" />
              {/* Head (older fuller face) */}
              <ellipse cx="0" cy="34" rx="21" ry="23" fill="#e0ab87" />
              {/* Silver / grey hair */}
              <path
                d="M-21 28 C-21 10, 21 10, 21 28 C16 18, -16 18, -21 28 Z"
                fill="#cbd5e1"
              />
              {/* Silver mustache & light beard */}
              <path
                d="M-10 43 Q0 39 10 43"
                stroke="#cbd5e1"
                strokeWidth="3.2"
                fill="none"
                strokeLinecap="round"
              />
              {/* Glasses */}
              <rect
                x="-14"
                y="27"
                width="11"
                height="7"
                rx="2"
                fill="none"
                stroke="#f3d26b"
                strokeWidth="1.6"
              />
              <rect
                x="3"
                y="27"
                width="11"
                height="7"
                rx="2"
                fill="none"
                stroke="#f3d26b"
                strokeWidth="1.6"
              />
              <line x1="-3" y1="30" x2="3" y2="30" stroke="#f3d26b" strokeWidth="1.4" />
              {/* Extended Arm holding left shoulder of jersey */}
              <path
                d="M36 74 L76 92"
                stroke="#1e293b"
                strokeWidth="18"
                strokeLinecap="round"
              />
              <circle cx="80" cy="94" r="7.5" fill="#e0ab87" />
            </g>

            {/* === NEW SIGNED PLAYER (RIGHT) === */}
            <g transform="translate(452, 54)">
              {/* Athletic Torso */}
              <path
                d="M-32 130 C-36 86, -28 64, 0 64 C28 64, 36 86, 32 130 Z"
                fill={club.primary}
                stroke={club.secondary}
                strokeWidth="2"
              />
              {/* Club accent stripe */}
              <rect x="-5" y="64" width="10" height="66" fill={club.accent} opacity="0.85" />
              {/* Neck */}
              <rect x="-8" y="49" width="16" height="17" rx="5" fill="#cfa07e" />
              {/* Head */}
              <ellipse cx="0" cy="33" rx="18" ry="21" fill="#d7a785" />
              {/* Athletic dark hair */}
              <path
                d="M-18 28 C-19 10, 19 10, 18 28 C12 19, -12 19, -18 28 Z"
                fill="#111827"
              />
              {/* Smile */}
              <path
                d="M-6 42 Q0 47 6 42"
                stroke="#7c2d12"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
              {/* Extended Arm holding right shoulder of jersey */}
              <path
                d="M-28 74 L-72 90"
                stroke={club.primary}
                strokeWidth="15"
                strokeLinecap="round"
              />
              <circle cx="-75" cy="91" r="7" fill="#d7a785" />
              {/* Player Name Badge below player */}
              <rect x="-48" y="132" width="96" height="20" rx="5" fill="#070b14" stroke="#d4af37" strokeWidth="1" />
              <text
                x="0"
                y="146"
                textAnchor="middle"
                fill="#f3d26b"
                fontSize="11"
                fontWeight="800"
              >
                {safePlayerName}
              </text>
            </g>

            {/* === HELD NEW CLUB JERSEY (CENTER, SHOWING BACK WITH CLUB NAME ONLY) === */}
            <g transform="translate(320, 126)">
              {/* Jersey Body + Sleeves */}
              <path
                d="M-30 -24 L-66 -4 L-52 24 L-34 14 L-34 78 L34 78 L34 14 L52 24 L66 -4 L30 -24 C18 -17, -18 -17, -30 -24 Z"
                fill={club.primary}
                stroke={club.secondary}
                strokeWidth="3.2"
              />
              {/* Accent Trim */}
              <path
                d="M-24 -22 Q0 -11 24 -22"
                fill="none"
                stroke={club.accent}
                strokeWidth="4"
              />
              <line x1="-34" y1="68" x2="34" y2="68" stroke={club.accent} strokeWidth="4" />
              {/* Club Name printed across the back of the jersey */}
              <rect
                x="-30"
                y="-2"
                width="60"
                height="24"
                rx="5"
                fill="#000000"
                opacity="0.32"
              />
              <text
                x="0"
                y="15"
                textAnchor="middle"
                fill={club.secondary}
                fontSize="14"
                fontWeight="900"
              >
                {jerseyBackClubName}
              </text>
              {/* Player Hands gripping the jersey shoulders */}
              <circle cx="-55" cy="-10" r="8" fill="#e0ab87" stroke="#0f172a" strokeWidth="1.2" />
              <circle cx="55" cy="-10" r="8" fill="#d7a785" stroke="#0f172a" strokeWidth="1.2" />
            </g>

            {/* === FOREGROUND JOURNALISTS & PHOTOGRAPHERS + CAMERA FLASHES === */}
            {[
              { x: 75, camX: 88, camY: 205, active: flashIdx === 0 },
              { x: 165, camX: 175, camY: 212, active: flashIdx === 2 },
              { x: 475, camX: 465, camY: 212, active: flashIdx === 1 },
              { x: 565, camX: 552, camY: 205, active: flashIdx === 3 },
            ].map((j, idx) => (
              <g key={idx}>
                {/* Journalist Silhouette */}
                <circle cx={j.x} cy="236" r="14" fill="#02050c" />
                <path
                  d={`M${j.x - 24} 270 C${j.x - 22} 246, ${j.x + 22} 246, ${j.x + 24} 270 Z`}
                  fill="#02050c"
                />
                {/* Camera Body */}
                <rect
                  x={j.camX - 11}
                  y={j.camY}
                  width="22"
                  height="14"
                  rx="3"
                  fill="#1e293b"
                  stroke="#64748b"
                  strokeWidth="1.2"
                />
                <circle cx={j.camX} cy={j.camY + 7} r="4.5" fill="#0ea5e9" />
                {/* Camera Flash Burst */}
                {j.active && (
                  <>
                    <circle cx={j.camX} cy={j.camY - 4} r="36" fill="url(#flashGlow)" />
                    <polygon
                      points={`${j.camX},${j.camY - 22} ${j.camX + 4},${j.camY - 6} ${j.camX + 20},${j.camY - 4} ${j.camX + 4},${j.camY} ${j.camX},${j.camY + 14} ${j.camX - 4},${j.camY} ${j.camX - 20},${j.camY - 4} ${j.camX - 4},${j.camY - 6}`}
                      fill="#ffffff"
                    />
                  </>
                )}
              </g>
            ))}
          </svg>
        </div>

        {/* Club Meta Badges */}
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-slate-200">
          <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1">
            {t.clubRatingLabel}:{' '}
            <strong className="text-[#f3d26b] tabular-nums">{club.rating}</strong>
          </span>
          <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1">
            {safePlayerName}
          </span>
        </div>

        {/* CTA Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onStartMatch();
            }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 text-sm font-black text-[#07080b] shadow-lg hover:bg-[#f0cd5e] active:scale-95 transition"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{t.startPlayingNow}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
          >
            {lang === 'ar' ? (
              <ArrowRight className="h-3.5 w-3.5 text-[#f3d26b]" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5 text-[#f3d26b]" />
            )}
            <span>{t.back}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
