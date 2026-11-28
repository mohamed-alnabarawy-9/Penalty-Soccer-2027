import React, { useState } from 'react';
import {
  Coins,
  Flame,
  ListOrdered,
  Play,
  Settings,
  Shield,
  Trophy,
  User,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EGYPTIAN_CLUBS, TEXT } from '../data/customization';
import { GameMode, Language, SaveData } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';
import { soundEngine } from '../game/sound';
import { getScheduledOpponent, sortStandings } from '../utils/storage';

interface MainMenuProps {
  saveData: SaveData;
  onStartGame: (mode: GameMode) => void;
  onOpenLocker: () => void;
  onOpenStandings: () => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onStartGame,
  onOpenLocker,
  onOpenStandings,
  onOpenSettings,
  onToggleMute,
}) => {
  const [imgError, setImgError] = useState(false);
  const lang: Language = saveData.language;
  const t = TEXT[lang];

  const activeClub = saveData.selectedClubId
    ? EGYPTIAN_CLUBS.find((c) => c.id === saveData.selectedClubId) || null
    : null;

  const nextOpponentClub = activeClub
    ? EGYPTIAN_CLUBS.find(
        (c) => c.id === getScheduledOpponent(saveData.league, activeClub.id)
      ) || null
    : null;

  const sortedStandings = sortStandings(saveData.league.standings);
  const currentRank = activeClub
    ? sortedStandings.findIndex((r) => r.clubId === activeClub.id) + 1
    : 0;
  const clubStanding = activeClub
    ? sortedStandings.find((r) => r.clubId === activeClub.id) || null
    : null;

  const roundNumber = Math.min(
    saveData.league.matchesPlayed + 1,
    saveData.league.seasonLength
  );

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#07080b] py-2.5 sm:py-4"
      style={{
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Full-Bleed Mohamed Salah Stadium Backdrop */}
      {!imgError && (
        <img
          src="/src/assets/images/salah_stadium_hero_1795803760088.jpg"
          alt="Mohamed Salah - Penalty Soccer 2026/2027"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[76%_20%]"
        />
      )}

      {/* Measured Scrim: crisp contrast on left controls, Salah unobstructed on right */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,8,11,0.90) 0%, rgba(7,8,11,0.78) 54%, rgba(7,8,11,0.22) 100%), linear-gradient(180deg, rgba(7,8,11,0.72) 0%, rgba(7,8,11,0.12) 48%, rgba(7,8,11,0.78) 100%)',
        }}
      />

      {/* Clean Single-Row Header */}
      <header className="relative z-10 flex items-center justify-between gap-4 border-b border-white/12 pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#d4af37]/65 bg-[#0e131d]/90">
            <Trophy className="h-4 w-4 text-[#d4af37]" />
          </div>
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="truncate text-sm font-black tracking-tight text-white sm:text-lg">
              {t.title}
            </h1>
            <span className="hidden text-xs font-semibold text-[#f3d26b]/90 sm:inline whitespace-nowrap">
              · النبراوي · Nabraawy
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-2 py-1 text-sm font-black text-[#f3d26b] tabular-nums">
            <Coins className="h-4 w-4 text-[#d4af37]" />
            <span>{saveData.coins}</span>
          </div>

          <PWAInstallButton lang={lang} />

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={saveData.muted ? t.unmute : t.mute}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-slate-200 hover:bg-white/15 transition backdrop-blur-sm"
          >
            {saveData.muted ? (
              <VolumeX className="h-4 w-4 text-red-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#d4af37]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenSettings();
            }}
            aria-label={t.settings}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#d4af37]/50 bg-black/55 px-3 py-1.5 text-xs font-extrabold text-[#f3d26b] hover:bg-[#d4af37]/20 transition backdrop-blur-sm whitespace-nowrap"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>{t.settings}</span>
          </button>
        </div>
      </header>

      {/* Main Landscape Layout: Left Hub (cols 1-7) + Open Salah Showcase (cols 8-12) */}
      <main className="relative z-10 my-auto grid grid-cols-12 items-center gap-3 py-1.5">
        <div className="col-span-8 flex flex-col gap-2.5 sm:col-span-7">
          {/* Refined Kick-Off Section */}
          <section className="rounded-2xl border border-white/15 bg-[#0b1018]/82 p-3 shadow-xl backdrop-blur-md sm:p-4">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-300">
              <span>{t.kickOffTitle} · {t.subtitle}</span>
              {activeClub && (
                <span className="font-mono text-[#f3d26b] tabular-nums">
                  {t.roundOfLabel} {roundNumber}/{saveData.league.seasonLength}
                </span>
              )}
            </div>

            {/* Matchup Preview or Free Agent Callout */}
            {activeClub && nextOpponentClub ? (
              <div className="my-2 flex items-center justify-between gap-3 border-y border-white/10 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-white/50"
                    style={{ backgroundColor: activeClub.primary }}
                  />
                  <span className="truncate text-sm font-black text-white sm:text-base">
                    {lang === 'ar' ? activeClub.nameAr : activeClub.nameEn}
                  </span>
                </div>

                <span className="shrink-0 font-display text-sm font-black tracking-widest text-[#f3d26b]">
                  VS
                </span>

                <div className="flex items-center justify-end gap-2 min-w-0">
                  <span className="truncate text-sm font-extrabold text-slate-200 sm:text-base">
                    {lang === 'ar'
                      ? nextOpponentClub.nameAr
                      : nextOpponentClub.nameEn}
                  </span>
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                    style={{ backgroundColor: nextOpponentClub.primary }}
                  />
                </div>
              </div>
            ) : (
              <p className="my-2 text-xs font-semibold text-slate-200 sm:text-sm">
                {t.freeAgentPrompt}
              </p>
            )}

            {/* Dominant Primary Kick-Off Action */}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onStartGame('shootout');
              }}
              className="group flex min-h-[48px] w-full items-center justify-between rounded-xl bg-gradient-to-r from-[#d4af37] via-[#e9c85e] to-[#ba9121] px-4 py-2.5 text-start text-[#07080b] shadow-[0_8px_24px_rgba(212,175,55,0.28)] transition active:scale-[0.985]"
            >
              <div className="min-w-0">
                <div className="text-sm font-black sm:text-base">
                  {activeClub ? t.startPlayingNow : t.chooseClubAction}
                </div>
                <div className="text-[11px] font-bold text-[#07080b]/80 truncate">
                  {activeClub ? t.playShootoutDesc : t.freeAgentSubtitle}
                </div>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#07080b] text-[#f3d26b] transition-transform group-hover:scale-105">
                <Play className="h-4 w-4 fill-current" />
              </div>
            </button>

            {/* Clean 3 Secondary Controls */}
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  onStartGame('streak');
                }}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-950/55 px-2.5 py-1.5 text-start text-white hover:border-emerald-400/70 transition active:scale-[0.98]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flame className="h-4 w-4 shrink-0 text-[#4ade80]" />
                  <span className="truncate text-xs font-extrabold">
                    {t.playStreak}
                  </span>
                </div>
                <span className="text-[11px] font-black text-[#86efac] tabular-nums">
                  {saveData.bestStreak}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  onOpenLocker();
                }}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-[#d4af37]/35 bg-white/[0.05] px-2.5 py-1.5 text-start text-white hover:border-[#d4af37] transition active:scale-[0.98]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <UserPlus className="h-4 w-4 shrink-0 text-[#f3d26b]" />
                  <span className="truncate text-xs font-extrabold">
                    {t.kits}
                  </span>
                </div>
                <span className="text-[11px] font-black text-[#f3d26b] tabular-nums">
                  {saveData.unlockedClubs.length}/{EGYPTIAN_CLUBS.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  onOpenStandings();
                }}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-white/15 bg-white/[0.05] px-2.5 py-1.5 text-start text-white hover:border-[#d4af37]/70 transition active:scale-[0.98]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <ListOrdered className="h-4 w-4 shrink-0 text-[#f3d26b]" />
                  <span className="truncate text-xs font-extrabold">
                    {t.standingsTab}
                  </span>
                </div>
                <span className="text-[11px] font-black text-[#f3d26b] tabular-nums">
                  {currentRank > 0 ? `#${currentRank}` : `${saveData.league.matchesPlayed}/${saveData.league.seasonLength}`}
                </span>
              </button>
            </div>
          </section>

          {/* Compact Dedicated Zone: Team Info & My Info */}
          <section className="grid grid-cols-2 divide-x divide-white/12 rtl:divide-x-reverse rounded-2xl border border-white/15 bg-[#0b1018]/80 px-3 py-2.5 backdrop-blur-md">
            {/* Team Info Half */}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onOpenLocker();
              }}
              className="flex flex-col justify-between pe-2.5 text-start hover:opacity-90 transition"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#f3d26b]">
                  <Shield className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.teamInfoTitle}</span>
                </span>
                {activeClub && (
                  <span className="text-[11px] font-black text-white tabular-nums">
                    {t.ratingShort} {activeClub.rating}
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center gap-1.5">
                {activeClub && (
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border"
                    style={{
                      backgroundColor: activeClub.primary,
                      borderColor: activeClub.secondary,
                    }}
                  />
                )}
                <span className="truncate text-xs font-black text-white sm:text-sm">
                  {activeClub
                    ? lang === 'ar'
                      ? activeClub.nameAr
                      : activeClub.nameEn
                    : t.freeAgentTitle}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-slate-300 tabular-nums">
                <span>
                  {t.rankShort}: {currentRank > 0 ? `#${currentRank}` : '-'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {clubStanding ? `${clubStanding.points} ${t.pointsShort}` : t.chooseClubAction}
                </span>
              </div>
            </button>

            {/* Player / My Info Half */}
            <div className="flex flex-col justify-between ps-2.5 text-start">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-sky-300">
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.playerInfoTitle}</span>
                </span>
                <span className="text-[10px] font-bold text-slate-300 truncate">
                  {t.playerRoleLabel}
                </span>
              </div>

              <div className="mt-1.5 grid grid-cols-3 gap-1 text-center tabular-nums">
                <div>
                  <div className="font-display text-base font-black text-white leading-none">
                    {saveData.totalGoals}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {t.goals}
                  </div>
                </div>
                <div>
                  <div className="font-display text-base font-black text-[#4ade80] leading-none">
                    {saveData.totalSaves}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {t.saves}
                  </div>
                </div>
                <div>
                  <div className="font-display text-base font-black text-[#f3d26b] leading-none">
                    {saveData.matchesWon}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {t.wins}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right 5 columns kept open so Mohamed Salah shines cleanly */}
        <div className="hidden sm:block sm:col-span-5" aria-hidden="true" />
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 flex items-center justify-between text-[11px] font-medium text-slate-400">
        <span>
          <strong className="text-[#f3d26b]">النبراوي · Nabraawy</strong> ·{' '}
          {t.brand}
        </span>
        <span>
          {t.seasonLabel} {saveData.league.seasonNumber} ·{' '}
          {saveData.league.matchesPlayed}/{saveData.league.seasonLength}
        </span>
      </footer>
    </div>
  );
};
