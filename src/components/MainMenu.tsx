import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Gift,
  HelpCircle,
  ListOrdered,
  Lock,
  Music,
  Newspaper,
  Play,
  RefreshCw,
  Settings,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { LEGENDS } from '../data/legends';
import {
  ACHIEVEMENTS,
  computeTakerLineup,
  DAILY_SEVEN_DAY_REWARDS,
  EGYPTIAN_CLUBS,
  getEffectiveOverall,
  SEASONAL_MISSIONS,
  STARTER_CLUB_IDS,
  TEXT,
  WEEKLY_MISSIONS,
} from '../data/customization';
import { soundEngine } from '../game/sound';
import { GameMode, Language, SaveData } from '../types/game';
import {
  canClaimDailySevenDayReward,
  formatRemaining24h,
  getDailyAttemptRemainingMs,
  getEndOfSeasonNews,
  getNextDailySevenDayAmount,
  getPreTransferNews,
  getScheduledOpponent,
  getUnclaimedMissionsAndAchievementsCount,
  sortStandings,
} from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  saveData: SaveData;
  onStartGame: (mode: GameMode) => void;
  onOpenManagerMode: () => void;
  onOpenLocker: () => void;
  onOpenTraining: () => void;
  onOpenStandings: () => void;
  onOpenFreeKicksTraining: () => void;
  onStartDailyAttempt: () => void;
  onClaimDailySevenDay: () => void;
  onRefreshDailySevenDay: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeMusicTrack: (track: 'arabic' | 'english') => void;
  onToggleFullscreen: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onStartGame,
  onOpenManagerMode,
  onOpenLocker,
  onOpenTraining,
  onOpenStandings,
  onOpenFreeKicksTraining,
  onStartDailyAttempt,
  onClaimDailySevenDay,
  onRefreshDailySevenDay,
  onOpenAchievements,
  onOpenSettings,
  onOpenTutorial,
  onToggleMute,
  onToggleMusic,
  onChangeMusicTrack,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [pausedSlide, setPausedSlide] = useState(false);
  const [selectedLegendIdx, setSelectedLegendIdx] = useState<number | null>(null);
  const [newsIdx, setNewsIdx] = useState(0);
  const [newsModalOpen, setNewsModalOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [newsFade, setNewsFade] = useState<'idle' | 'out' | 'in'>('idle');
  const [nowTick, setNowTick] = useState(() => Date.now());

  const openNewsWithFade = () => {
    setNewsFade('out');
    window.setTimeout(() => {
      setNewsModalOpen(true);
      setNewsFade('in');
      window.setTimeout(() => setNewsFade('idle'), 500);
    }, 500);
  };

  const closeNewsWithFade = () => {
    setNewsFade('out');
    window.setTimeout(() => {
      setNewsModalOpen(false);
      setNewsFade('in');
      window.setTimeout(() => setNewsFade('idle'), 500);
    }, 500);
  };

  const lang: Language = saveData.language;
  const t = TEXT[lang];

  const transferNews = getPreTransferNews(saveData);
  const endSeasonNews = getEndOfSeasonNews(saveData);
  const dailyRemainingMs = getDailyAttemptRemainingMs(saveData, nowTick);
  const dailyUsed = dailyRemainingMs > 0;
  const dailyCountdownText = dailyUsed ? formatRemaining24h(dailyRemainingMs) : '';
  const injuryStatus = saveData.playerProfile.injuryStatus ?? 'healthy';
  const dailyCycle = saveData.dailyRewardCycle ?? {
    dayIndex: 0,
    lastClaimAt: null,
    cycleCompleted: false,
  };
  const canClaim7Day = canClaimDailySevenDayReward(saveData, nowTick);
  const next7DayAmount = getNextDailySevenDayAmount(saveData);

  // Live 1-second timer while 24h Daily Attempt cooldown is active so it auto-unlocks automatically
  useEffect(() => {
    if (!dailyUsed) return;
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [dailyUsed]);

  // Gradual automatic legend showcase rotation every 4.5s (paused when modal open or hovered)
  useEffect(() => {
    if (pausedSlide || selectedLegendIdx !== null) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % LEGENDS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [pausedSlide, selectedLegendIdx]);

  useEffect(() => {
    if (transferNews.items.length <= 1) return;
    const timer = window.setInterval(() => {
      setNewsIdx((prev) => (prev + 1) % transferNews.items.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [transferNews.items.length]);

  const activeClub = saveData.selectedClubId
    ? EGYPTIAN_CLUBS.find((c) => c.id === saveData.selectedClubId) || null
    : null;

  const lineupPreviewClub =
    activeClub ||
    EGYPTIAN_CLUBS.find((c) => STARTER_CLUB_IDS.includes(c.id)) ||
    EGYPTIAN_CLUBS[0];

  const nextOpponentClub = activeClub
    ? EGYPTIAN_CLUBS.find(
        (c) => c.id === getScheduledOpponent(saveData.league, activeClub.id)
      ) || null
    : null;

  const sortedStandings = sortStandings(saveData.league.standings);
  const currentRank = activeClub
    ? sortedStandings.findIndex((r) => r.clubId === activeClub.id) + 1
    : 0;

  const effectiveOvr = getEffectiveOverall(saveData.playerProfile);
  const fitness = Math.round(saveData.playerProfile.fitness);
  const playerSlot =
    computeTakerLineup(
      lineupPreviewClub,
      effectiveOvr,
      saveData.registeredPlayerName
    ).find((e) => e.isPlayer)?.slot ?? 5;
  const offersCount = saveData.league.transferOffers?.length ?? 0;

  const unlockedAchCount = saveData.unlockedAchievements.length;
  const unclaimedMissionsCount = getUnclaimedMissionsAndAchievementsCount(
    saveData,
    WEEKLY_MISSIONS,
    SEASONAL_MISSIONS
  );
  const currentLegend = LEGENDS[activeIdx];
  const prevLegend = LEGENDS[(activeIdx - 1 + LEGENDS.length) % LEGENDS.length];
  const nextLegend = LEGENDS[(activeIdx + 1) % LEGENDS.length];
  const selectedLegend =
    selectedLegendIdx !== null ? LEGENDS[selectedLegendIdx] : null;
  const currentNews =
    transferNews.items.length > 0
      ? transferNews.items[newsIdx % transferNews.items.length]
      : null;

  const goPrevLegend = () => {
    soundEngine.playClick();
    setActiveIdx((prev) => (prev - 1 + LEGENDS.length) % LEGENDS.length);
  };

  const goNextLegend = () => {
    soundEngine.playClick();
    setActiveIdx((prev) => (prev + 1) % LEGENDS.length);
  };

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#040924] via-[#06113a] to-[#04081d]"
      style={{
        paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.45rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* CRISP FLOODLIT STADIUM PLAY AREA BACKDROP (Zero Bottom Banding) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(16, 185, 129, 0.16), transparent 56%)',
        }}
      />
      <div className="pointer-events-none absolute inset-x-4 top-[13%] bottom-[30%] rounded-2xl border border-emerald-400/20 bg-[#051a2e]/55">
        <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/15" />
        <div className="absolute top-1/2 left-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
      </div>

      {/* TOP STATUS BAR: Coins, OVR, Nav, Install, Sound & Settings (NO Tournaments / Trophy) */}
      <header className="relative z-10 flex items-center justify-between gap-2">
        {/* Left Status Cluster: Brand + Currency Pills */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-[#facc15]" />
            <span className="font-display text-xs font-black text-[#f3d26b] tabular-nums sm:text-sm">
              {saveData.coins.toLocaleString()}
            </span>
          </div>

          <div className="hidden items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-950/55 px-2.5 py-1 sm:flex">
            <Activity className="h-3.5 w-3.5 text-cyan-300" />
            <span className="font-display text-xs font-black text-cyan-200 tabular-nums">
              OVR {effectiveOvr}
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/pwa-192x192.png"
              alt={t.title}
              className="h-7 w-7 shrink-0 rounded-lg border border-[#d4af37]/75 object-cover shadow"
            />
            <h1 className="truncate text-xs font-black tracking-tight text-white sm:text-sm">
              {t.title}
            </h1>
          </div>
        </div>

        {/* Center Segmented Nav Strip */}
        <nav
          aria-label="Main Navigation"
          className="flex items-center gap-1 overflow-x-auto rounded-full border border-white/15 bg-white/10 p-1"
        >
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-black text-[#040924] shadow whitespace-nowrap">
            {t.navHome}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenStandings();
            }}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/10 transition whitespace-nowrap"
          >
            <ListOrdered className="h-3.5 w-3.5 text-cyan-300" />
            <span>{t.navStandings}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenFreeKicksTraining();
            }}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/10 transition whitespace-nowrap"
          >
            <Crosshair className="h-3.5 w-3.5 text-emerald-400" />
            <span>{t.navFreeKicksTraining}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenManagerMode();
            }}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-white/10 transition whitespace-nowrap"
          >
            <Briefcase className="h-3.5 w-3.5 text-[#facc15]" />
            <span>{t.navManagerMode}</span>
          </button>
        </nav>

        {/* Right Controls: 7-Day Rewards, PWA Install, Guide, Mute, Settings */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              setDailyModalOpen(true);
            }}
            className={`relative flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-black transition active:scale-95 whitespace-nowrap ${
              canClaim7Day
                ? 'border-[#facc15] bg-[#facc15]/20 text-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.35)]'
                : dailyCycle.cycleCompleted
                ? 'border-amber-400/50 bg-amber-950/60 text-amber-200'
                : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Gift className="h-3.5 w-3.5 text-[#facc15]" />
            <span className="hidden md:inline">{t.dailyCycleTitle}</span>
            {canClaim7Day && (
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>

          <PWAInstallButton lang={lang} />

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenTutorial();
            }}
            aria-label={t.tutorialBtnLabel}
            title={t.tutorialBtnLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-400/35 bg-cyan-950/60 text-cyan-200 hover:bg-cyan-900/70 transition active:scale-95"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          {/* Compact 1-Tap Music Toggle + Arabic/English Song Switch */}
          <div className="flex h-9 items-center overflow-hidden rounded-full border border-[#d4af37]/45 bg-[#091228]">
            <button
              type="button"
              onClick={onToggleMusic}
              aria-label={t.officialAnthemLabel}
              title={
                (saveData.musicTrack || 'arabic') === 'english'
                  ? t.englishSongTitle
                  : t.arabicSongTitle
              }
              className={`flex h-full items-center gap-1 px-2.5 text-[11px] font-black transition active:scale-95 ${
                saveData.musicEnabled !== false && !saveData.muted
                  ? 'bg-[#d4af37]/25 text-[#fde047]'
                  : 'text-slate-400 hover:bg-white/10'
              }`}
            >
              <Music className="h-3.5 w-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                const next =
                  (saveData.musicTrack || 'arabic') === 'arabic'
                    ? 'english'
                    : 'arabic';
                onChangeMusicTrack(next);
              }}
              className="flex h-full items-center border-s border-white/15 px-2 text-[10px] font-black text-cyan-200 hover:bg-white/10 active:scale-95 whitespace-nowrap"
            >
              {(saveData.musicTrack || 'arabic') === 'arabic' ? 'عربي' : 'EN'}
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={saveData.muted ? t.unmute : t.mute}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-slate-100 hover:bg-white/20 transition active:scale-95"
          >
            {saveData.muted ? (
              <VolumeX className="h-4 w-4 text-red-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#facc15]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenSettings();
            }}
            aria-label={t.settings}
            className="flex h-9 items-center gap-1.5 rounded-full border border-[#d4af37]/50 bg-black/60 px-3 text-xs font-extrabold text-[#f3d26b] hover:bg-[#d4af37]/20 transition active:scale-95 whitespace-nowrap"
          >
            <Settings className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{t.settings}</span>
          </button>
        </div>
      </header>

      {/* CENTER GRADUALLY SLIDING LEGEND SPOTLIGHT TRACK (7 Individual Players + Rich Bio Info) */}
      <section
        onMouseEnter={() => setPausedSlide(true)}
        onMouseLeave={() => setPausedSlide(false)}
        className="relative z-10 my-auto flex w-full items-center justify-center gap-2.5 py-1"
      >
        {/* Left Peek Card (Click to Open Legend Page) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSelectedLegendIdx((activeIdx - 1 + LEGENDS.length) % LEGENDS.length);
          }}
          aria-label={lang === 'ar' ? prevLegend.nameAr : prevLegend.nameEn}
          className="relative hidden h-[176px] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#08153f]/80 opacity-75 transition duration-500 hover:opacity-100 hover:border-cyan-400/50 lg:block xl:h-[196px] xl:w-36"
        >
          <img
            src={prevLegend.image}
            alt={lang === 'ar' ? prevLegend.nameAr : prevLegend.nameEn}
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040924] via-[#040924]/35 to-transparent" />
          <div className="absolute inset-x-2 bottom-2 text-start">
            <div className="truncate text-[11px] font-black text-white">
              {lang === 'ar' ? prevLegend.nameAr : prevLegend.nameEn}
            </div>
            <div className="text-[10px] font-bold text-cyan-300">
              OVR {prevLegend.ovr}
            </div>
          </div>
        </button>

        {/* Main Active Legend Spotlight Banner (Click to Open Full-Screen Star Showcase!) */}
        <div
          key={currentLegend.id}
          role="button"
          tabIndex={0}
          onClick={() => {
            soundEngine.playClick();
            setSelectedLegendIdx(activeIdx);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              soundEngine.playClick();
              setSelectedLegendIdx(activeIdx);
            }
          }}
          className="animate-fade-in relative flex h-[156px] w-full max-w-4xl cursor-pointer items-center justify-between overflow-hidden rounded-2xl border border-cyan-400/45 bg-gradient-to-r from-[#09184d]/95 via-[#10296e]/90 to-[#061136]/95 p-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.55)] transition hover:border-[#facc15]/80 sm:h-[182px] sm:p-3.5"
        >
          {/* Dynamic Electric Light Streak */}
          <div
            className="pointer-events-none absolute -top-12 end-24 h-48 w-64 rotate-12 rounded-full opacity-18"
            style={{
              background: `linear-gradient(135deg, ${currentLegend.accentFrom}, ${currentLegend.accentTo})`,
            }}
          />

          {/* Player Solo Portrait Card Frame */}
          <div className="relative h-full w-28 shrink-0 overflow-hidden rounded-xl border-2 border-[#facc15]/80 bg-[#050b21] shadow-2xl sm:w-36">
            <img
              src={currentLegend.image}
              alt={
                lang === 'ar' ? currentLegend.nameAr : currentLegend.nameEn
              }
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/55 to-transparent px-2 py-1.5">
              <div className="flex items-center justify-between text-[10px] font-black">
                <span className="rounded bg-[#facc15] px-1.5 py-0.5 text-[#040924] tabular-nums">
                  {currentLegend.ovr}
                </span>
                <span className="text-white/90">
                  #{currentLegend.number} · {currentLegend.position}
                </span>
              </div>
            </div>
          </div>

          {/* Legend Name + Career Info + Next Fixture Strip */}
          <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col justify-between px-3 sm:px-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="text-[11px] font-black tracking-wide text-cyan-300">
                    {lang === 'ar'
                      ? currentLegend.titleAr
                      : currentLegend.titleEn}
                  </span>
                </div>
                <span className="rounded-md border border-[#facc15]/35 bg-black/40 px-2 py-0.5 text-[10px] font-bold text-[#f3d26b]">
                  {lang === 'ar'
                    ? currentLegend.originAr
                    : currentLegend.originEn}
                </span>
              </div>

              <div className="mt-0.5 flex items-center justify-between gap-2">
                <h2 className="truncate text-lg font-black text-white sm:text-2xl">
                  {lang === 'ar' ? currentLegend.nameAr : currentLegend.nameEn}
                </h2>
                <span className="hidden shrink-0 rounded-full border border-cyan-300/35 bg-cyan-400/15 px-2.5 py-0.5 text-[10px] font-extrabold text-cyan-200 sm:inline-block">
                  {t.legendProfileHint}
                </span>
              </div>

              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed font-medium text-slate-200 sm:line-clamp-3 sm:text-xs">
                {lang === 'ar' ? currentLegend.infoAr : currentLegend.infoEn}
              </p>
            </div>

            {/* Bottom Row Inside Banner: Next Match Tag + Carousel Dots & Arrows */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-bold text-slate-200 sm:text-[11px]">
                {activeClub && nextOpponentClub ? (
                  <>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: activeClub.primary }}
                    />
                    <span className="truncate font-black text-white">
                      {lang === 'ar'
                        ? activeClub.shortAr
                        : activeClub.shortEn}
                    </span>
                    <span className="text-[#facc15]">VS</span>
                    <span className="truncate">
                      {lang === 'ar'
                        ? nextOpponentClub.shortAr
                        : nextOpponentClub.shortEn}
                    </span>
                  </>
                ) : (
                  <span className="truncate text-[#f3d26b]">
                    {t.freeAgentPrompt}
                  </span>
                )}
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="flex shrink-0 items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={goPrevLegend}
                  aria-label="Prev"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white hover:bg-white/15"
                >
                  {lang === 'ar' ? (
                    <ChevronRight className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronLeft className="h-3.5 w-3.5" />
                  )}
                </button>

                <div className="flex items-center gap-1">
                  {LEGENDS.map((leg, idx) => (
                    <button
                      key={leg.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setActiveIdx(idx);
                      }}
                      aria-label={leg.nameEn}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === activeIdx
                          ? 'w-5 bg-cyan-300'
                          : 'w-1.5 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={goNextLegend}
                  aria-label="Next"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white hover:bg-white/15"
                >
                  {lang === 'ar' ? (
                    <ChevronLeft className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Peek Card (Click to Open Legend Page) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSelectedLegendIdx((activeIdx + 1) % LEGENDS.length);
          }}
          aria-label={lang === 'ar' ? nextLegend.nameAr : nextLegend.nameEn}
          className="relative hidden h-[176px] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#08153f]/80 opacity-75 transition duration-500 hover:opacity-100 hover:border-cyan-400/50 lg:block xl:h-[196px] xl:w-36"
        >
          <img
            src={nextLegend.image}
            alt={lang === 'ar' ? nextLegend.nameAr : nextLegend.nameEn}
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040924] via-[#040924]/35 to-transparent" />
          <div className="absolute inset-x-2 bottom-2 text-start">
            <div className="truncate text-[11px] font-black text-white">
              {lang === 'ar' ? nextLegend.nameAr : nextLegend.nameEn}
            </div>
            <div className="text-[10px] font-bold text-cyan-300">
              OVR {nextLegend.ovr}
            </div>
          </div>
        </button>
      </section>

      {/* PRE-TRANSFER RUMORS TICKER (Appears 5 Rounds Before Window Opens) */}
      {currentNews && (
        <div className="relative z-10 mx-auto mb-1 w-full max-w-4xl">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenLocker();
            }}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#d4af37]/55 bg-[#0a132c]/90 px-3 py-1.5 text-start shadow-md hover:border-[#facc15] transition"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded bg-[#d4af37] px-2 py-0.5 text-[10px] font-black text-[#040924]">
                {t.transferRumorsTitle}
              </span>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                style={{ backgroundColor: currentNews.primary }}
              />
              <span className="truncate text-xs font-extrabold text-white">
                {lang === 'ar' ? currentNews.headlineAr : currentNews.headlineEn}
              </span>
            </div>
            <span className="shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200 tabular-nums">
              {t.transferRumorsSub}: {transferNews.roundsRemaining}
            </span>
          </button>
        </div>
      )}

      {/* BOTTOM STRICT MAX 5 ACTION TILES (LTR order puts Tournaments + Match Info at physical bottom-right!) */}
      <footer className="relative z-10 mx-auto w-full max-w-5xl">
        <div dir="ltr" className="grid grid-cols-5 items-end gap-1.5 sm:gap-3">
          {/* 1. End-of-Season News (Slate/Gold Tile) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              openNewsWithFade();
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span className="mb-1 max-w-full truncate rounded-md bg-[#d4af37]/20 px-1.5 py-0.5 text-[9px] font-black text-[#f3d26b] sm:px-2 sm:text-[10px]">
              {saveData.league.division === 2
                ? lang === 'ar'
                  ? 'درجة 2'
                  : 'Div 2'
                : lang === 'ar'
                ? 'درجة 1'
                : 'Div 1'}
            </span>
            <div className="flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#334155] to-[#0f172a] border border-[#d4af37]/40 shadow-[0_8px_22px_rgba(15,23,42,0.5)] transition group-hover:brightness-110 sm:h-13">
              <Newspaper className="h-5 w-5 text-[#f3d26b] sm:h-6 sm:w-6" />
            </div>
            <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
              {t.endSeasonNewsShort}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-amber-200/80 sm:block">
              {endSeasonNews.length} {lang === 'ar' ? 'أخبار' : 'Reports'}
            </span>
          </button>

          {/* 2. Achievements Room & Trophy Vault (Lime/Green Tile) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenAchievements();
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span
              className={`mb-1 max-w-full truncate rounded-md px-1.5 py-0.5 text-[9px] font-bold tabular-nums sm:px-2 sm:text-[10px] ${
                unclaimedMissionsCount > 0
                  ? 'bg-[#d4af37] text-[#040924] font-black'
                  : 'bg-white/10 text-lime-200'
              }`}
            >
              {unclaimedMissionsCount > 0
                ? `${unclaimedMissionsCount} ${t.readyToClaimLabel}`
                : `${unlockedAchCount}/${ACHIEVEMENTS.length}`}
            </span>
            <div className="relative flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#a3e635] to-[#16a34a] shadow-[0_8px_22px_rgba(132,204,22,0.3)] transition group-hover:brightness-110 sm:h-13">
              <Award className="h-5 w-5 text-white sm:h-6 sm:w-6" />
              {unclaimedMissionsCount > 0 && (
                <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-white/60 bg-red-600 px-1.5 text-[10px] font-black text-white shadow tabular-nums">
                  {unclaimedMissionsCount}
                </span>
              )}
            </div>
            <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
              {t.missionsTab}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-slate-300 tabular-nums sm:block">
              {saveData.matchesWon} {t.wins} · {saveData.totalGoals} {t.goals}
            </span>
          </button>

          {/* 3. My Team, Energy & Clinic (Purple/Rose Tile) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenTraining();
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span className="mb-1 max-w-full truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-purple-200 tabular-nums sm:px-2 sm:text-[10px]">
              OVR {effectiveOvr} · {fitness}%
            </span>
            <div className="relative flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#c026d3] to-[#be123c] shadow-[0_8px_22px_rgba(190,18,60,0.32)] transition group-hover:brightness-110 sm:h-13">
              <Activity className="h-5 w-5 text-white sm:h-6 sm:w-6" />
              {injuryStatus !== 'healthy' && (
                <span className="absolute -top-1 -end-1 h-3.5 w-3.5 rounded-full border border-white bg-red-600 shadow" />
              )}
            </div>
            <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
              {t.navMyTeam}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-slate-300 tabular-nums sm:block">
              #{playerSlot} · {offersCount > 0 ? `+${offersCount}` : currentRank > 0 ? `#${currentRank}` : t.clubsTab}
            </span>
          </button>

          {/* 4. Daily Attempt (24h rolling auto-reset · NO club-vs-club) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onStartDailyAttempt();
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span
              className={`mb-1 max-w-full truncate rounded-md px-1.5 py-0.5 text-[9px] font-black tabular-nums sm:px-2 sm:text-[10px] ${
                dailyUsed
                  ? 'bg-white/10 text-slate-300'
                  : 'bg-[#facc15] text-[#040924]'
              }`}
            >
              {dailyUsed ? dailyCountdownText : t.dailyAvailableBadge}
            </span>
            <div
              className={`flex h-11 w-full items-center justify-center rounded-2xl shadow-[0_8px_22px_rgba(245,158,11,0.32)] transition group-hover:brightness-110 sm:h-13 ${
                dailyUsed
                  ? 'bg-gradient-to-br from-slate-600 to-slate-800 opacity-85'
                  : 'bg-gradient-to-br from-[#fbbf24] to-[#d97706]'
              }`}
            >
              <CalendarCheck className="h-5 w-5 text-white sm:h-6 sm:w-6" />
            </div>
            <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
              {t.navDailyAttempt}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-amber-200/80 tabular-nums sm:block">
              {dailyUsed
                ? `${t.dailyCountdownPrefix} ${dailyCountdownText}`
                : lang === 'ar'
                ? 'ركلة واحدة · +10,000 كوينز'
                : '1 Kick · +10,000 Coins'}
            </span>
          </button>

          {/* 5. Physical Bottom-Right: Pre-Match Info Badge RIGHT ABOVE Direct Start Match */}
          <div className="relative flex flex-col items-stretch">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onStartGame('shootout');
              }}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="mb-1 flex flex-col rounded-xl border border-cyan-300/45 bg-[#071538]/95 px-2 py-1 text-start shadow-md hover:border-[#facc15] transition active:scale-95"
            >
              <div className="flex items-center justify-between gap-1 text-[9px] font-black text-[#facc15] truncate">
                <span className="truncate">{t.premierLeagueName}</span>
                <span className="shrink-0 text-cyan-200 tabular-nums">
                  {t.roundOfLabel}{' '}
                  {Math.min(
                    saveData.league.matchesPlayed + 1,
                    saveData.league.seasonLength
                  )}
                  /{saveData.league.seasonLength}
                </span>
              </div>
              <div className="truncate text-[10px] font-black text-white">
                {activeClub && nextOpponentClub
                  ? `${lang === 'ar' ? activeClub.shortAr : activeClub.shortEn} VS ${
                      lang === 'ar' ? nextOpponentClub.shortAr : nextOpponentClub.shortEn
                    }`
                  : t.chooseClubAction}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onStartGame('shootout');
              }}
              className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
            >
              <div className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-[#22d3ee] to-[#0284c7] shadow-[0_8px_22px_rgba(34,211,238,0.38)] transition group-hover:brightness-110 sm:h-13">
                <Play className="h-5 w-5 fill-white text-white sm:h-6 sm:w-6" />
              </div>
              <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                {t.startMatchBtn}
              </span>
              <span className="hidden truncate text-[10px] font-semibold text-cyan-200/85 sm:block">
                {activeClub && nextOpponentClub
                  ? `${lang === 'ar' ? activeClub.shortAr : activeClub.shortEn} VS ${
                      lang === 'ar' ? nextOpponentClub.shortAr : nextOpponentClub.shortEn
                    }`
                  : t.playShootout}
              </span>
            </button>
          </div>
        </div>

        {/* Quiet Attribution Line */}
        <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-400">
          <span>
            <strong className="text-[#f3d26b]">النبراوي · Nabraawy</strong> ·{' '}
            {t.brand}
          </span>
          <span className="tabular-nums">
            {t.seasonLabel} {saveData.league.seasonNumber} · {t.wins}:{' '}
            {saveData.matchesWon}
          </span>
        </div>
      </footer>

      {/* END-OF-SEASON NEWS FULLSCREEN PAGE */}
      {newsModalOpen && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[72] flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#04091a] via-[#091228] to-[#040711]"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[#d4af37]/35 bg-[#081022]/95 px-4 py-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  closeNewsWithFade();
                }}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-black text-white hover:bg-white/20 transition"
              >
                {lang === 'ar' ? (
                  <ArrowRight className="h-4 w-4 text-[#f3d26b]" />
                ) : (
                  <ArrowLeft className="h-4 w-4 text-[#f3d26b]" />
                )}
                <span>{t.back}</span>
              </button>
              <div className="flex items-center gap-2">
                <Newspaper className="h-5 w-5 text-[#f3d26b]" />
                <h3 className="text-base font-black text-white sm:text-lg">
                  {t.endSeasonNewsTitle}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setNewsModalOpen(false);
                onOpenStandings();
              }}
              className="rounded-xl bg-[#d4af37] px-4 py-2 text-xs font-black text-[#040924] hover:bg-[#f0cd5e]"
            >
              {t.viewStandings}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 pb-16 sm:p-6 sm:pb-16">
            <div className="mx-auto max-w-4xl space-y-3">
              {endSeasonNews.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4"
                >
                  <span
                    className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: item.accentColor }}
                  />
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-md bg-white/10 px-2.5 py-0.5 text-[11px] font-black text-cyan-200">
                      {lang === 'ar' ? item.tagAr : item.tagEn}
                    </span>
                    <p className="mt-1.5 text-sm font-bold leading-relaxed text-slate-100">
                      {lang === 'ar' ? item.headlineAr : item.headlineEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              closeNewsWithFade();
            }}
            className="fixed bottom-3 left-3 z-[80] flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-1.5 text-xs font-black text-white shadow-[0_6px_22px_rgba(16,185,129,0.5)] hover:brightness-110 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
        </div>
      )}

      {/* Smooth Gradual Black Fade for Season News Navigation */}
      {newsFade !== 'idle' && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className={`pointer-events-none fixed inset-0 z-[135] flex items-center justify-center bg-gradient-to-b from-black via-[#02050d] to-black transition-opacity duration-500 ${
            newsFade === 'out' ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="rounded-2xl border border-[#d4af37]/65 bg-[#091224]/95 px-6 py-3.5 text-sm font-black text-[#f3d26b] shadow-2xl">
            {lang === 'ar'
              ? `سيتم نقلك إلى ${t.endSeasonNewsShort}...`
              : `Taking you to ${t.endSeasonNewsShort}...`}
          </div>
        </div>
      )}

      {/* FULL-SCREEN LEGEND DETAIL PAGE (Opened on Clicking Any Star Card) */}
      {selectedLegend && (
        <div
          className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#030718] via-[#081542] to-[#04091f]"
          style={{
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
            paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          }}
        >
          {/* Ambient Star Aura */}
          <div
            className="pointer-events-none absolute -top-24 start-1/3 h-96 w-96 rounded-full opacity-18"
            style={{
              background: `linear-gradient(135deg, ${selectedLegend.accentFrom}, ${selectedLegend.accentTo})`,
            }}
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedLegendIdx(null);
              }}
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-white/20 bg-black/50 px-4 text-xs font-black text-white hover:bg-white/15 transition"
            >
              {lang === 'ar' ? (
                <ArrowRight className="h-4 w-4 text-[#facc15]" />
              ) : (
                <ArrowLeft className="h-4 w-4 text-[#facc15]" />
              )}
              <span>{t.back}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLegendIdx((prev) =>
                    prev === null
                      ? 0
                      : (prev - 1 + LEGENDS.length) % LEGENDS.length
                  );
                }}
                aria-label="Previous Star"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white hover:bg-white/15"
              >
                {lang === 'ar' ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
              <span className="rounded-lg bg-black/45 px-3 py-1.5 text-xs font-black text-cyan-200 tabular-nums">
                {(selectedLegendIdx ?? 0) + 1} / {LEGENDS.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLegendIdx((prev) =>
                    prev === null ? 0 : (prev + 1) % LEGENDS.length
                  );
                }}
                aria-label="Next Star"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white hover:bg-white/15"
              >
                {lang === 'ar' ? (
                  <ChevronLeft className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLegendIdx(null);
                }}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-slate-300 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Main Full-Screen Two-Column Showcase */}
          <div className="relative z-10 mx-auto my-auto grid h-full max-h-[calc(100dvh-5rem)] w-full max-w-6xl grid-cols-12 gap-4 py-2">
            {/* Portrait Column */}
            <div className="col-span-5 flex h-full items-center justify-center sm:col-span-4">
              <div className="relative h-full max-h-[380px] w-full overflow-hidden rounded-2xl border-2 border-[#facc15] bg-[#060c20] shadow-[0_20px_60px_rgba(0,0,0,0.75)]">
                <img
                  src={selectedLegend.image}
                  alt={
                    lang === 'ar'
                      ? selectedLegend.nameAr
                      : selectedLegend.nameEn
                  }
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/25" />
                <div className="absolute top-3 start-3 flex items-center gap-1.5 rounded-xl bg-[#facc15] px-3 py-1 text-sm font-black text-[#040924] shadow-lg tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span>OVR {selectedLegend.ovr}</span>
                </div>
                <div className="absolute inset-x-3 bottom-3 flex items-end justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-cyan-300">
                      {lang === 'ar'
                        ? selectedLegend.originAr
                        : selectedLegend.originEn}
                    </div>
                    <div className="text-lg font-black text-white sm:text-xl">
                      {lang === 'ar'
                        ? selectedLegend.nameAr
                        : selectedLegend.nameEn}
                    </div>
                  </div>
                  <span className="font-display text-2xl font-black text-[#facc15] tabular-nums">
                    #{selectedLegend.number}
                  </span>
                </div>
              </div>
            </div>

            {/* Bio, Stats & Highlights Column */}
            <div className="col-span-7 flex flex-col justify-between overflow-y-auto rounded-2xl border border-white/15 bg-black/45 p-4 sm:col-span-8 sm:p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-950/60 px-2.5 py-1 text-xs font-black text-cyan-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    {lang === 'ar'
                      ? selectedLegend.titleAr
                      : selectedLegend.titleEn}
                  </span>
                  <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-black text-[#facc15]">
                    {selectedLegend.position}
                  </span>
                </div>

                <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
                  {lang === 'ar'
                    ? selectedLegend.nameAr
                    : selectedLegend.nameEn}
                </h2>

                <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {lang === 'ar'
                    ? selectedLegend.infoAr
                    : selectedLegend.infoEn}
                </p>

                {/* Career Highlights */}
                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-[#f3d26b]">
                    <Award className="h-3.5 w-3.5" />
                    <span>{t.careerHighlightsLabel}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {(lang === 'ar'
                      ? selectedLegend.highlightsAr
                      : selectedLegend.highlightsEn
                    ).map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-100"
                      >
                        <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Legend Skill Attributes Bars */}
              <div className="mt-3 grid grid-cols-3 gap-2.5 border-t border-white/10 pt-3">
                {[
                  {
                    label: lang === 'ar' ? 'التسديد' : 'Shooting',
                    val: selectedLegend.stats.shooting,
                    color: 'bg-[#facc15]',
                  },
                  {
                    label: lang === 'ar' ? 'المهارة' : 'Technique',
                    val: selectedLegend.stats.technique,
                    color: 'bg-cyan-400',
                  },
                  {
                    label: lang === 'ar' ? 'الحسم' : 'Clutch',
                    val: selectedLegend.stats.clutch,
                    color: 'bg-emerald-400',
                  },
                ].map((st) => (
                  <div
                    key={st.label}
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                      <span>{st.label}</span>
                      <span className="font-display font-black text-white tabular-nums">
                        {st.val}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full ${st.color}`}
                        style={{ width: `${st.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7-DAY DAILY REWARDS MODAL (Decreasing 7,000 -> 1,000, 5:00 AM Reset, Stops at Day 7 Until Manual Refresh) */}
      {dailyModalOpen && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/82 p-3 sm:p-5"
        >
          <div className="animate-modal-in flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#d4af37]/70 bg-gradient-to-b from-[#0c1428] via-[#091022] to-[#060a16] p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setDailyModalOpen(false);
                  }}
                  className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 text-xs font-black text-white hover:bg-white/20"
                >
                  {lang === 'ar' ? (
                    <ArrowRight className="h-3.5 w-3.5 text-[#f3d26b]" />
                  ) : (
                    <ArrowLeft className="h-3.5 w-3.5 text-[#f3d26b]" />
                  )}
                  <span>{t.back}</span>
                </button>
                <div className="flex items-center gap-2">
                  <Gift className="h-5 w-5 text-[#facc15]" />
                  <h3 className="text-sm font-black text-[#f3d26b] sm:text-base">
                    {t.dailyCycleTitle}
                  </h3>
                </div>
              </div>
              <span className="rounded-lg border border-[#d4af37]/40 bg-black/50 px-2.5 py-1 text-[11px] font-black text-amber-200 tabular-nums">
                {lang === 'ar'
                  ? `اليوم ${Math.min(dailyCycle.dayIndex + (canClaim7Day ? 1 : 0), 7)} / 7`
                  : `Day ${Math.min(dailyCycle.dayIndex + (canClaim7Day ? 1 : 0), 7)} / 7`}
              </span>
            </div>

            <p className="mt-2.5 text-xs font-bold text-slate-300">
              {lang === 'ar'
                ? 'تتجدد المكافأة يومياً الساعة 5:00 صباحاً وتبدأ بقيمة أعلى ثم تقل تدريجياً، وتتوقف بعد اليوم السابع حتى تُحدّثها يدوياً.'
                : 'Resets daily at 5:00 AM from highest to lowest, stopping after Day 7 until you manually refresh.'}
            </p>

            {/* Horizontal Scrollable 7-Day Track */}
            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-2">
              {DAILY_SEVEN_DAY_REWARDS.map((amount, idx) => {
                const claimed = idx < dailyCycle.dayIndex;
                const isCurrent = !dailyCycle.cycleCompleted && idx === dailyCycle.dayIndex;
                const locked = idx > dailyCycle.dayIndex || dailyCycle.cycleCompleted;
                return (
                  <div
                    key={idx}
                    className={`flex min-w-[116px] shrink-0 flex-col items-center justify-between rounded-xl border p-3 text-center transition ${
                      claimed
                        ? 'border-emerald-400/50 bg-emerald-950/35'
                        : isCurrent && canClaim7Day
                        ? 'border-[#facc15] bg-[#d4af37]/20 shadow-[0_0_20px_rgba(250,204,21,0.28)]'
                        : isCurrent
                        ? 'border-cyan-400/45 bg-cyan-950/30'
                        : 'border-white/10 bg-white/[0.03] opacity-75'
                    }`}
                  >
                    <span className="text-[11px] font-black text-slate-300">
                      {lang === 'ar' ? `اليوم ${idx + 1}` : `Day ${idx + 1}`}
                    </span>
                    <div className="my-2 flex h-10 w-10 items-center justify-center rounded-xl bg-black/45">
                      {claimed ? (
                        <CalendarCheck className="h-5 w-5 text-emerald-400" />
                      ) : locked && !isCurrent ? (
                        <Lock className="h-4 w-4 text-slate-400" />
                      ) : (
                        <Coins className="h-5 w-5 text-[#facc15]" />
                      )}
                    </div>
                    <div className="font-display text-sm font-black text-[#f3d26b] tabular-nums">
                      +{amount.toLocaleString()}
                    </div>
                    <div className="mt-1 text-[10px] font-extrabold">
                      {claimed ? (
                        <span className="text-emerald-300">{t.claimedDone}</span>
                      ) : isCurrent && canClaim7Day ? (
                        <span className="text-[#fde047]">{t.readyToClaimLabel}</span>
                      ) : isCurrent ? (
                        <span className="text-cyan-300">5:00 AM</span>
                      ) : (
                        <span className="text-slate-500">{t.locked}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {dailyCycle.cycleCompleted && (
              <div className="mt-2 rounded-xl border border-amber-400/45 bg-amber-950/35 px-3 py-2 text-xs font-extrabold text-amber-200">
                {t.dailyCycleStoppedMsg}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDailyModalOpen(false);
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-emerald-600 px-4 text-xs font-black text-white hover:bg-emerald-500"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t.back}</span>
              </button>

              {dailyCycle.cycleCompleted ? (
                <button
                  type="button"
                  onClick={() => {
                    onRefreshDailySevenDay();
                  }}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#facc15] to-[#d97706] px-5 text-xs font-black text-[#07080b] shadow-lg hover:brightness-110 active:scale-95"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>{t.dailyCycleRefreshBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canClaim7Day}
                  onClick={() => {
                    onClaimDailySevenDay();
                  }}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-5 text-xs font-black transition ${
                    canClaim7Day
                      ? 'bg-[#d4af37] text-[#07080b] shadow-lg hover:bg-[#f0cd5e] active:scale-95'
                      : 'cursor-not-allowed bg-white/10 text-slate-400'
                  }`}
                >
                  <Coins className="h-4 w-4" />
                  <span>
                    {canClaim7Day
                      ? `${t.dailyCycleClaimBtn} (+${next7DayAmount.toLocaleString()})`
                      : t.dailyCompletedBadge}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
