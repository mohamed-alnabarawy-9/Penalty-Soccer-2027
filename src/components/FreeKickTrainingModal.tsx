import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Coins,
  Crosshair,
  Lock,
  Play,
  Shield,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import {
  FREE_KICK_LEVELS,
  TEXT,
} from '../data/customization';
import { soundEngine } from '../game/sound';
import {
  ChallengeLaunchConfig,
  GameMode,
  Language,
  SaveData,
} from '../types/game';

interface FreeKickTrainingModalProps {
  lang: Language;
  saveData: SaveData;
  onClose: () => void;
  onLaunchChallenge: (mode: GameMode, config?: ChallengeLaunchConfig) => void;
}

export const FreeKickTrainingModal: React.FC<FreeKickTrainingModalProps> = ({
  lang,
  saveData,
  onClose,
  onLaunchChallenge,
}) => {
  const [tab, setTab] = useState<'freekicks' | 'drills' | 'free_place'>('freekicks');
  const [freeSpotX, setFreeSpotX] = useState<number>(-4.5);
  const [freeDistZ, setFreeDistZ] = useState<number>(18.5);
  const [freeHasWall, setFreeHasWall] = useState<boolean>(true);
  const [freeKicksTotal, setFreeKicksTotal] = useState<number>(3);
  const t = TEXT[lang];

  const handlePitchPick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.06, Math.min(0.94, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.18, Math.min(0.94, (e.clientY - rect.top) / rect.height));
    const xMeters = Number(((nx - 0.5) * 24).toFixed(1));
    const zMeters = Number((10.5 + ny * 20).toFixed(1));
    setFreeSpotX(xMeters);
    setFreeDistZ(zMeters);
  };

  return (
    <div className="fixed inset-0 z-50 flex h-full w-full flex-col overflow-hidden bg-[#080d18]">
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#0c1018]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-extrabold text-white hover:bg-white/15 transition"
            >
              {lang === 'ar' ? (
                <ArrowRight className="h-3.5 w-3.5 text-[#f3d26b]" />
              ) : (
                <ArrowLeft className="h-3.5 w-3.5 text-[#f3d26b]" />
              )}
              <span>{t.back}</span>
            </button>
            <h2 className="text-sm font-black text-white sm:text-base">
              {t.freeKicksHubTitle}
            </h2>
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#f3d26b] tabular-nums">
              <Coins className="h-4 w-4 text-[#d4af37]" />
              <span>{saveData.coins.toLocaleString()}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('freekicks');
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === 'freekicks'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>{t.freeKicksTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('free_place');
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === 'free_place'
                  ? 'bg-emerald-400 text-[#07080b]'
                  : 'text-emerald-300 hover:text-white'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>{t.freeKickFreePlaceBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('drills');
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === 'drills'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>{t.drillsTab}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 pb-16 space-y-3.5">
          {tab === 'free_place' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.4fr_1fr] items-stretch">
              {/* Interactive Half-Pitch Spot Picker */}
              <div
                onClick={handlePitchPick}
                className="relative min-h-[250px] cursor-crosshair overflow-hidden rounded-xl border-2 border-emerald-400/50 bg-gradient-to-b from-emerald-950 via-emerald-900 to-emerald-950 select-none shadow-inner"
              >
                {/* Goal */}
                <div className="absolute top-2 left-1/2 h-4 w-28 -translate-x-1/2 border-2 border-white/85 border-t-0 bg-white/10" />
                {/* 18-yard box */}
                <div className="absolute top-2 left-1/2 h-24 w-64 -translate-x-1/2 border-2 border-white/50 border-t-0" />
                {/* 6-yard box */}
                <div className="absolute top-2 left-1/2 h-10 w-36 -translate-x-1/2 border-2 border-white/50 border-t-0" />
                {/* Penalty Spot */}
                <div className="absolute top-16 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white/80" />

                {/* Defender Wall preview */}
                {freeHasWall && (
                  <div
                    className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 gap-1"
                    style={{
                      left: `${((freeSpotX * 0.55) / 24 + 0.5) * 100}%`,
                      top: `${Math.max(12, ((freeDistZ * 0.54 - 10.5) / 20) * 100)}%`,
                    }}
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-3.5 w-3.5 rounded-full border border-white bg-rose-500 shadow"
                      />
                    ))}
                  </div>
                )}

                {/* Placed Ball Marker */}
                <div
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                  style={{
                    left: `${(freeSpotX / 24 + 0.5) * 100}%`,
                    top: `${((freeDistZ - 10.5) / 20) * 100}%`,
                  }}
                >
                  <div className="h-5 w-5 rounded-full border-2 border-[#facc15] bg-white shadow-[0_0_14px_rgba(250,204,21,0.9)]" />
                  <span className="mt-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-black text-[#facc15] tabular-nums">
                    {freeDistZ}m · {freeSpotX >= 0 ? `+${freeSpotX}m` : `${freeSpotX}m`}
                  </span>
                </div>

                <div className="pointer-events-none absolute bottom-2 inset-x-0 text-center text-[11px] font-bold text-emerald-100/90">
                  {lang === 'ar'
                    ? 'اضغط في أي مكان بالملعب لوضع الكرة'
                    : 'Tap anywhere on the pitch to place the ball'}
                </div>
              </div>

              {/* Controls Panel */}
              <div className="flex flex-col justify-between rounded-xl border border-white/15 bg-white/[0.03] p-3.5 space-y-3">
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-black text-[#f3d26b]">
                      {lang === 'ar' ? 'إعدادات التدريب الحر' : 'Free Training Setup'}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-300">
                      {lang === 'ar'
                        ? `المسافة: ${freeDistZ} متر · الانحراف: ${freeSpotX} متر`
                        : `Distance: ${freeDistZ}m · Offset: ${freeSpotX}m`}
                    </div>
                  </div>

                  {/* Wall Toggle */}
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-slate-300">
                      {lang === 'ar' ? 'الحائط البشري (4 مدافعين)' : 'Defensive Wall (4 Players)'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFreeHasWall(true);
                        }}
                        className={`rounded-lg py-2 text-xs font-black border transition ${
                          freeHasWall
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                            : 'border-white/10 bg-white/5 text-slate-400'
                        }`}
                      >
                        {lang === 'ar' ? 'مع حائط بشري' : 'With Wall'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFreeHasWall(false);
                        }}
                        className={`rounded-lg py-2 text-xs font-black border transition ${
                          !freeHasWall
                            ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                            : 'border-white/10 bg-white/5 text-slate-400'
                        }`}
                      >
                        {t.wallOffLabel}
                      </button>
                    </div>
                  </div>

                  {/* Kicks Count */}
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-slate-300">
                      {lang === 'ar' ? 'عدد الكرات' : 'Number of Kicks'}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[1, 3, 5].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setFreeKicksTotal(cnt);
                          }}
                          className={`rounded-lg py-2 text-xs font-black border tabular-nums transition ${
                            freeKicksTotal === cnt
                              ? 'border-[#d4af37] bg-[#d4af37]/25 text-[#f3d26b]'
                              : 'border-white/10 bg-white/5 text-slate-300'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onLaunchChallenge('freekick', {
                      freeKick: {
                        level: saveData.freeKickLevel || 1,
                        distanceZ: freeDistZ,
                        offsetX: freeSpotX,
                        hasWall: freeHasWall,
                        kicksTotal: freeKicksTotal,
                        isCustom: true,
                      },
                    });
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-sm font-black text-[#07080b] shadow-lg hover:bg-emerald-300 active:scale-95 transition"
                >
                  <Check className="h-4 w-4" />
                  <span>{t.freeKickDoneBtn}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'freekicks' && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {FREE_KICK_LEVELS.map((lvl) => {
                const unlocked = lvl.level <= saveData.freeKickLevel;
                const cleared = lvl.level < saveData.freeKickLevel;
                return (
                  <div
                    key={lvl.level}
                    className={`flex min-w-[230px] max-w-[260px] shrink-0 flex-col justify-between rounded-xl border p-3 transition ${
                      unlocked
                        ? 'border-emerald-400/40 bg-emerald-950/20'
                        : 'border-white/10 bg-white/[0.02] opacity-75'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-[#d4af37]/20 px-2 py-0.5 text-[10px] font-black text-[#f3d26b] tabular-nums">
                          Lv.{lvl.level} · {Math.round(lvl.distanceZ)}m
                        </span>
                        <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-black text-sky-300">
                          {lvl.hasWall
                            ? lang === 'ar'
                              ? 'حائط بشري'
                              : 'Wall'
                            : lang === 'ar'
                            ? 'مفتوح'
                            : 'Open'}
                        </span>
                      </div>

                      <h3 className="mt-2 text-xs font-black text-white sm:text-sm">
                        {lang === 'ar' ? lvl.titleAr : lvl.titleEn}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                        {lang === 'ar' ? lvl.descAr : lvl.descEn}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        soundEngine.playClick();
                        onLaunchChallenge('freekick', { freeKick: lvl });
                      }}
                      className={`mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg text-xs font-black transition ${
                        unlocked
                          ? 'bg-[#d4af37] text-[#07080b] hover:bg-[#f0cd5e] active:scale-95'
                          : 'cursor-not-allowed bg-white/5 text-slate-500'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          {cleared ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 fill-current" />
                          )}
                          <span>{t.startPlayingNow}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>{t.locked}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'drills' && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {/* Crossbar Challenge */}
              <div className="flex min-w-[240px] flex-1 shrink-0 flex-col justify-between rounded-xl border border-amber-400/35 bg-amber-950/20 p-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
                      <Target className="h-3 w-3" />
                      {saveData.challengeStats?.crossbarHits ?? 0} 🎯
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-black text-white">
                    {t.crossbarChallengeTitle}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-300">
                    {t.crossbarChallengeDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onLaunchChallenge('crossbar');
                  }}
                  className="mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 text-xs font-black text-[#07080b] hover:bg-amber-300 active:scale-95 transition"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{t.startPlayingNow}</span>
                </button>
              </div>

              {/* Timed Targets */}
              <div className="flex min-w-[240px] flex-1 shrink-0 flex-col justify-between rounded-xl border border-cyan-400/35 bg-cyan-950/20 p-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-black text-cyan-200">
                      <Timer className="h-3 w-3" />
                      45s · {saveData.challengeStats?.targetHits ?? 0} 🎯
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-black text-white">
                    {t.timedTargetsTitle}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-300">
                    {t.timedTargetsDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onLaunchChallenge('timed_targets');
                  }}
                  className="mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-400 text-xs font-black text-[#07080b] hover:bg-cyan-300 active:scale-95 transition"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{t.startPlayingNow}</span>
                </button>
              </div>

              {/* Goalkeeper Duel */}
              <div className="flex min-w-[240px] flex-1 shrink-0 flex-col justify-between rounded-xl border border-emerald-400/35 bg-emerald-950/20 p-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                      <Shield className="h-3 w-3" />
                      {saveData.challengeStats?.keeperDuelWins ?? 0} 🧤
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-black text-white">
                    {t.keeperDuelTitle}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-300">
                    {t.keeperDuelDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onLaunchChallenge('keeper_duel');
                  }}
                  className="mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-400 text-xs font-black text-[#07080b] hover:bg-emerald-300 active:scale-95 transition"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>{t.startPlayingNow}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="fixed bottom-3 left-3 z-[60] flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-1.5 text-xs font-black text-white shadow-[0_6px_22px_rgba(16,185,129,0.5)] hover:brightness-110 active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
      </div>
    </div>
  );
};
