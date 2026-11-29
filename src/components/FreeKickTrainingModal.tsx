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
  BALLS,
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
  onBuyOrEquipBall: (ballId: string) => void;
}

export const FreeKickTrainingModal: React.FC<FreeKickTrainingModalProps> = ({
  lang,
  saveData,
  onClose,
  onLaunchChallenge,
  onBuyOrEquipBall,
}) => {
  const [tab, setTab] = useState<'freekicks' | 'drills'>('freekicks');
  const t = TEXT[lang];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3">
      <div className="flex h-full max-h-[490px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#d4af37]/40 bg-[#0c1018] shadow-2xl">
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
              <span>{saveData.coins}</span>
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
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          {tab === 'freekicks' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {FREE_KICK_LEVELS.map((lvl) => {
                const unlocked = lvl.level <= saveData.freeKickLevel;
                const cleared = lvl.level < saveData.freeKickLevel;
                return (
                  <div
                    key={lvl.level}
                    className={`flex flex-col justify-between rounded-xl border p-3 transition ${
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
                          {lang === 'ar' ? 'انفراد فردي' : 'Solo Midfield'}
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
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {/* Crossbar Challenge */}
              <div className="flex flex-col justify-between rounded-xl border border-amber-400/35 bg-amber-950/20 p-3">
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
              <div className="flex flex-col justify-between rounded-xl border border-cyan-400/35 bg-cyan-950/20 p-3">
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
              <div className="flex flex-col justify-between rounded-xl border border-emerald-400/35 bg-emerald-950/20 p-3">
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

          {/* Compact Match Ball Customizer inside Training Hub */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-2 text-xs font-black text-[#f3d26b]">
              {t.matchBallsCustomize}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BALLS.map((ball) => {
                const unlocked = saveData.unlockedBalls.includes(ball.id);
                const selected = saveData.selectedBallId === ball.id;
                const canAfford = saveData.coins >= ball.price;
                return (
                  <button
                    key={ball.id}
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onBuyOrEquipBall(ball.id)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                      selected
                        ? 'border-[#d4af37] bg-[#d4af37]/20 text-white'
                        : unlocked
                        ? 'border-white/15 bg-black/40 text-slate-200 hover:bg-white/10'
                        : canAfford
                        ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-900/50'
                        : 'cursor-not-allowed border-white/5 bg-white/[0.02] text-slate-500'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/50"
                        style={{ backgroundColor: ball.baseColor }}
                      />
                      <span className="truncate">
                        {lang === 'ar' ? ball.nameAr : ball.nameEn}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] font-black tabular-nums">
                      {selected
                        ? '✓'
                        : unlocked
                        ? t.equip
                        : `${ball.price}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
