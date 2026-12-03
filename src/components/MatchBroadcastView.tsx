import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  FastForward,
  Pause,
  Play,
  Shield,
  SkipForward,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { EgyptianClub, Language } from '../types/game';
import { ManagerPlayer } from '../types/manager';
import { soundEngine } from '../game/sound';

type BroadcastKind = 'goal' | 'miss' | 'save' | 'yellow' | 'red';

interface MatchBroadcastViewProps {
  lang: Language;
  homeClub: EgyptianClub;
  awayClub: EgyptianClub;
  managerName: string;
  squad: ManagerPlayer[];
  opponentRating: number;
  teamMentality: string;
  playStyle: string;
  secretTacticsActive: boolean;
  secretTrainingActive: boolean;
  opponentAnalysisActive: boolean;
  matchday: number;
  onExitBack: () => void;
  onCompleteMatch: (
    homeScore: number,
    awayScore: number,
    mvpId: string,
    homeScorerIds?: string[]
  ) => void;
}

interface BroadcastTimelineItem {
  id: string;
  minute: number;
  side: 'home' | 'away';
  kind: BroadcastKind;
  isDangerous: boolean;
  playerId?: string;
  playerNameAr: string;
  playerNameEn: string;
  playerNumber: number;
  rating: number;
}

function generateMatchTimeline(
  squad: ManagerPlayer[],
  opponentRating: number,
  homeClub: EgyptianClub,
  awayClub: EgyptianClub,
  teamMentality: string,
  playStyle: string,
  secretTacticsActive: boolean,
  secretTrainingActive: boolean,
  opponentAnalysisActive: boolean
): { items: BroadcastTimelineItem[]; mvpId: string } {
  const starters = squad.filter((p) => p.starter);
  const attackers = starters.filter(
    (p) => p.position === 'FWD' || p.position === 'MID'
  );
  const homePool = attackers.length > 0 ? attackers : starters;
  const gk = starters.find((p) => p.position === 'GK') || starters[0];

  const homeAvg =
    starters.reduce((acc, p) => acc + p.rating, 0) /
    Math.max(1, starters.length);
  const tacticalBoost =
    (secretTacticsActive ? 4 : 0) +
    (secretTrainingActive ? 3.5 : 0) +
    (opponentAnalysisActive ? 3.5 : 0) +
    (teamMentality === 'attacking' ? 2 : 0) +
    (playStyle === 'pressing' ? 1.5 : 0);

  const edge = (homeAvg + tacticalBoost - opponentRating) / 14;
  const homeGoalProb = Math.max(0.24, Math.min(0.68, 0.43 + edge * 0.16));
  const awayGoalProb = Math.max(0.16, Math.min(0.56, 0.34 - edge * 0.14));

  const minutes = [4, 9, 15, 22, 29, 36, 42, 48, 55, 63, 71, 79, 86, 90];
  const items: BroadcastTimelineItem[] = [];
  const awayNamesAr = ['كريم فتحي', 'عمر جمال', 'حسام شريف', 'محمود توفيق', 'أحمد عادل'];
  const awayNamesEn = ['K. Fathy', 'O. Gamal', 'H. Sherif', 'M. Tawfik', 'A. Adel'];

  let nonGoalDangerousCount = 0;

  minutes.forEach((minute, idx) => {
    const isHome = Math.random() < Math.max(0.35, Math.min(0.68, 0.52 + edge * 0.08));
    const chosenHome =
      homePool[Math.floor(Math.random() * Math.max(1, homePool.length))] ||
      starters[0];
    const awayIdx = idx % awayNamesAr.length;

    const r = Math.random();
    let kind: BroadcastKind = 'miss';
    if (isHome) {
      if (r < homeGoalProb * 0.56) kind = 'goal';
      else if (r < 0.72) kind = 'miss';
      else if (r < 0.88) kind = 'save';
      else if (r < 0.97) kind = 'yellow';
      else kind = 'red';
    } else {
      if (r < awayGoalProb * 0.52) kind = 'goal';
      else if (r < 0.7) kind = 'miss';
      else if (r < 0.88) kind = 'save';
      else if (r < 0.97) kind = 'yellow';
      else kind = 'red';
    }

    const actor = kind === 'save' && isHome ? gk || chosenHome : chosenHome;
    let isDangerous = false;
    if (kind === 'goal') {
      isDangerous = true;
    } else if (
      (kind === 'miss' || kind === 'save') &&
      nonGoalDangerousCount < 2 &&
      (idx === 3 || idx === 9 || r < 0.22)
    ) {
      isDangerous = true;
      nonGoalDangerousCount += 1;
    }
    items.push({
      id: `ev-${minute}-${idx}`,
      minute,
      side: isHome ? 'home' : 'away',
      kind,
      isDangerous,
      playerId: isHome ? actor?.id : undefined,
      playerNameAr: isHome
        ? actor?.nameAr || homeClub.shortAr
        : awayNamesAr[awayIdx],
      playerNameEn: isHome
        ? actor?.nameEn || homeClub.shortEn
        : awayNamesEn[awayIdx],
      playerNumber: isHome ? actor?.number ?? 10 : 7 + awayIdx * 2,
      rating: isHome ? actor?.rating ?? 78 : Math.round(opponentRating),
    });
  });

  const scorers = items.filter((i) => i.side === 'home' && i.kind === 'goal' && i.playerId);
  const mvpId =
    scorers[0]?.playerId ||
    homePool[0]?.id ||
    starters[0]?.id ||
    '';

  return { items, mvpId };
}

export const MatchBroadcastView: React.FC<MatchBroadcastViewProps> = ({
  lang,
  homeClub,
  awayClub,
  managerName,
  squad,
  opponentRating,
  teamMentality,
  playStyle,
  secretTacticsActive,
  secretTrainingActive,
  opponentAnalysisActive,
  matchday,
  onExitBack,
  onCompleteMatch,
}) => {
  const isRtl = lang === 'ar';
  const [minute, setMinute] = useState(1);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [paused, setPaused] = useState(false);
  const [attackHold, setAttackHold] = useState(false);
  const [goalFlashTeam, setGoalFlashTeam] = useState<'home' | 'away' | null>(null);
  const [activeAttack, setActiveAttack] = useState<BroadcastTimelineItem | null>(null);
  const [revealedGoalIds, setRevealedGoalIds] = useState<Record<string, boolean>>({});
  const completedRef = useRef(false);
  const goalBannerTimerRef = useRef<number | null>(null);
  const goalImpactTimerRef = useRef<number | null>(null);
  const attackTimerRef = useRef<number | null>(null);

  const script = useMemo(
    () =>
      generateMatchTimeline(
        squad,
        opponentRating,
        homeClub,
        awayClub,
        teamMentality,
        playStyle,
        secretTacticsActive,
        secretTrainingActive,
        opponentAnalysisActive
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matchday, homeClub.id, awayClub.id]
  );

  const visibleEvents = useMemo(
    () =>
      script.items
        .filter(
          (ev) =>
            ev.minute <= minute &&
            (ev.kind !== 'goal' || Boolean(revealedGoalIds[ev.id]))
        )
        .sort((a, b) => b.minute - a.minute),
    [script.items, minute, revealedGoalIds]
  );

  const homeScore = useMemo(
    () =>
      visibleEvents.filter((e) => e.side === 'home' && e.kind === 'goal').length,
    [visibleEvents]
  );
  const awayScore = useMemo(
    () =>
      visibleEvents.filter((e) => e.side === 'away' && e.kind === 'goal').length,
    [visibleEvents]
  );

  useEffect(() => {
    return () => {
      if (goalBannerTimerRef.current) window.clearTimeout(goalBannerTimerRef.current);
      if (goalImpactTimerRef.current) window.clearTimeout(goalImpactTimerRef.current);
      if (attackTimerRef.current) window.clearTimeout(attackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const eventsNow = script.items.filter((ev) => ev.minute === minute);
    if (eventsNow.length === 0) return;

    const goalEv = eventsNow.find((ev) => ev.kind === 'goal');
    const dangerousEv = goalEv || eventsNow.find((ev) => ev.isDangerous);

    if (dangerousEv) {
      setAttackHold(true);
      setActiveAttack(dangerousEv);

      if (goalImpactTimerRef.current) window.clearTimeout(goalImpactTimerRef.current);
      if (goalBannerTimerRef.current) window.clearTimeout(goalBannerTimerRef.current);
      if (attackTimerRef.current) window.clearTimeout(attackTimerRef.current);

      if (goalEv) {
        goalImpactTimerRef.current = window.setTimeout(() => {
          setRevealedGoalIds((prev) => ({ ...prev, [goalEv.id]: true }));
          soundEngine.playGoal?.();
          setGoalFlashTeam(goalEv.side);
          goalBannerTimerRef.current = window.setTimeout(() => {
            setGoalFlashTeam(null);
          }, 2000);
        }, 1150);
      }

      // Hold the simulation clock for ~1.4s slow-to-fast shot + ~2.0s result pause
      attackTimerRef.current = window.setTimeout(() => {
        setActiveAttack(null);
        setAttackHold(false);
      }, 3350);
    }
  }, [minute, script.items]);

  useEffect(() => {
    if (paused || attackHold || minute >= 90) return;
    // 1X = 1 tick per second (1000ms), 2X = 500ms, 4X = 250ms
    const msPerMinute = speed === 4 ? 250 : speed === 2 ? 500 : 1000;
    const timer = window.setInterval(() => {
      setMinute((m) => {
        if (m >= 90) return 90;
        return m + 1;
      });
    }, msPerMinute);
    return () => window.clearInterval(timer);
  }, [paused, attackHold, speed, minute]);

  useEffect(() => {
    if (minute >= 90 && !attackHold && !completedRef.current) {
      const doneTimer = window.setTimeout(() => {
        if (completedRef.current) return;
        completedRef.current = true;
        const homeGoals = script.items.filter(
          (e) => e.side === 'home' && e.kind === 'goal'
        );
        const totalHome = homeGoals.length;
        const totalAway = script.items.filter(
          (e) => e.side === 'away' && e.kind === 'goal'
        ).length;
        const scorerIds = homeGoals
          .map((g) => g.playerId)
          .filter((id): id is string => Boolean(id));
        onCompleteMatch(totalHome, totalAway, script.mvpId, scorerIds);
      }, 1000);
      return () => window.clearTimeout(doneTimer);
    }
  }, [minute, attackHold, onCompleteMatch, script]);

  const handleSkip = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    soundEngine.playClick();
    const homeGoals = script.items.filter(
      (e) => e.side === 'home' && e.kind === 'goal'
    );
    const totalHome = homeGoals.length;
    const totalAway = script.items.filter(
      (e) => e.side === 'away' && e.kind === 'goal'
    ).length;
    const scorerIds = homeGoals
      .map((g) => g.playerId)
      .filter((id): id is string => Boolean(id));
    onCompleteMatch(totalHome, totalAway, script.mvpId, scorerIds);
  };

  const renderEventLabel = (kind: BroadcastKind) => {
    if (kind === 'goal') {
      return isRtl ? 'هدف رائع ⚽' : 'GOAL ⚽';
    }
    if (kind === 'miss') {
      return isRtl ? 'فرصة ضائعة' : 'Missed Chance';
    }
    if (kind === 'save') {
      return isRtl ? 'تصدي حاسم 🧤' : 'Crucial Save 🧤';
    }
    if (kind === 'yellow') {
      return isRtl ? 'بطاقة صفراء 🟨' : 'Yellow Card 🟨';
    }
    return isRtl ? 'بطاقة حمراء 🟥' : 'Red Card 🟥';
  };

  const renderEventBadge = (kind: BroadcastKind) => {
    if (kind === 'goal') return 'bg-emerald-500 text-[#031c0f]';
    if (kind === 'miss') return 'bg-sky-400 text-[#04182a]';
    if (kind === 'save') return 'bg-cyan-400 text-[#04182a]';
    if (kind === 'yellow') return 'bg-amber-400 text-[#1b1202]';
    return 'bg-red-500 text-white';
  };

  const cycleSpeed = () => {
    soundEngine.playClick();
    setSpeed((prev) => (prev === 1 ? 2 : prev === 2 ? 4 : 1));
  };

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-[90] flex h-full w-full flex-col justify-between overflow-hidden bg-[#040c1e] text-white"
    >
      {/* Stadium Lights & Pitch Perspective Backdrop (Ref Image 1) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 18%, rgba(30, 144, 255, 0.34), transparent 55%), radial-gradient(ellipse at 50% 85%, rgba(16, 185, 129, 0.36), rgba(4, 16, 26, 0.94) 68%)',
        }}
      />
      {/* Stadium Side Tunnel Gates */}
      <div className="pointer-events-none absolute inset-y-[26%] left-0 w-10 border-y-2 border-r-2 border-cyan-300/35 bg-gradient-to-r from-cyan-400/20 to-transparent" />
      <div className="pointer-events-none absolute inset-y-[26%] right-0 w-10 border-y-2 border-l-2 border-cyan-300/35 bg-gradient-to-l from-cyan-400/20 to-transparent" />
      {/* Crisp Pitch Horizon Turf Floor (Zero Bottom Banding) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] border-t border-emerald-400/30 bg-[#051a14]" />

      {/* Goal Celebration Flash Banner (Exact 2 Seconds) */}
      {goalFlashTeam && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center">
          <div className="animate-banner-pop flex items-center gap-2 rounded-2xl border-2 border-[#facc15] bg-gradient-to-r from-emerald-700 via-emerald-500 to-emerald-700 px-6 py-2 text-base font-black text-white shadow-[0_0_40px_rgba(16,185,129,0.85)]">
            <Trophy className="h-5 w-5 text-[#fde047]" />
            <span>
              {isRtl
                ? `هدف ${
                    goalFlashTeam === 'home' ? homeClub.nameAr : awayClub.nameAr
                  }!`
                : `GOAL ${
                    goalFlashTeam === 'home' ? homeClub.nameEn : awayClub.nameEn
                  }!`}
            </span>
          </div>
        </div>
      )}

      {/* TOP BROADCAST SCOREBOARD HEADER (Matches Ref Image 1) */}
      <header className="relative z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-[#061533]/95 via-[#071c44]/85 to-transparent px-4 pt-3 pb-4">
        {/* Left: Away / Opponent or Home Team */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#d4af37]/80 shadow-lg"
            style={{
              background: `linear-gradient(135deg, ${awayClub.primary}, ${awayClub.secondary})`,
            }}
          >
            <Shield className="h-6 w-6 text-white drop-shadow" />
          </div>
          <div className="min-w-0 text-start">
            <div className="truncate text-xs font-black text-white sm:text-sm">
              {isRtl ? awayClub.nameAr : awayClub.nameEn}
            </div>
            <div className="truncate text-[10px] font-bold text-cyan-200/80">
              {isRtl ? `الجولة ${matchday} · ${awayClub.rating}` : `MD ${matchday} · OVR ${awayClub.rating}`}
            </div>
          </div>
        </div>

        {/* Center Score + Minute Circle Badge */}
        <div className="flex shrink-0 flex-col items-center">
          <span className="text-[10px] font-black tracking-wide text-cyan-200/85">
            {isRtl ? 'الدوري المصري الممتاز' : 'Egyptian Premier League'}
          </span>
          <div className="font-display text-2xl font-black tracking-wider text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] tabular-nums sm:text-3xl">
            {awayScore} - {homeScore}
          </div>
          <div className="mt-1 flex h-11 w-11 items-center justify-center rounded-full border-2 border-cyan-300/90 bg-gradient-to-b from-[#0f4c81] to-[#062447] font-display text-sm font-black text-white shadow-[0_0_20px_rgba(56,189,248,0.55)] tabular-nums">
            &apos;{minute}
          </div>
        </div>

        {/* Right: User Club + Manager Name */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5">
          <div className="min-w-0 text-end">
            <div className="truncate text-xs font-black text-white sm:text-sm">
              {isRtl ? homeClub.nameAr : homeClub.nameEn}
            </div>
            <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold text-cyan-200/85">
              <span className="rounded bg-cyan-500/30 px-1.5 py-0.5 text-[9px] font-black text-cyan-100">
                {isRtl ? 'نادي' : 'CLUB'}
              </span>
              <span className="truncate">{managerName || 'النبراوي'}</span>
            </div>
          </div>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#facc15] shadow-lg"
            style={{
              background: `linear-gradient(135deg, ${homeClub.primary}, ${homeClub.secondary})`,
            }}
          >
            <Shield className="h-6 w-6 text-white drop-shadow" />
          </div>
        </div>
      </header>

      {/* CENTER VERTICAL MINUTE TIMELINE + ALTERNATING PLAYER EVENT CARDS */}
      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center overflow-y-auto px-3 py-1">
        <div className="relative flex w-full flex-col items-center gap-2.5 py-2">
          {/* Center vertical timeline spine */}
          <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-gradient-to-b from-cyan-300/75 via-cyan-400/35 to-transparent" />

          {visibleEvents.length === 0 && (
            <div className="relative z-10 mt-6 rounded-xl border border-cyan-300/30 bg-[#06183a]/95 px-4 py-2 text-xs font-bold text-cyan-100">
              {isRtl
                ? 'صافرة البداية! انطلاق المباراة...'
                : 'Kick-off! Match underway...'}
            </div>
          )}

          {visibleEvents.map((ev) => {
            const isHome = ev.side === 'home';
            const clubColor = isHome ? homeClub.primary : awayClub.primary;
            return (
              <div
                key={ev.id}
                className="relative z-10 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3"
              >
                {/* Left Card (Away Team) */}
                <div className="flex justify-end">
                  {!isHome && (
                    <div
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className="animate-fade-in flex max-w-[230px] items-center gap-2 rounded-2xl border border-white/15 bg-[#071936]/95 px-2.5 py-1.5 shadow-xl"
                    >
                      <div
                        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white/75 text-xs font-black text-white shadow"
                        style={{ backgroundColor: clubColor }}
                      >
                        #{ev.playerNumber}
                        <span
                          className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black shadow ${renderEventBadge(
                            ev.kind
                          )}`}
                        >
                          {ev.kind === 'goal'
                            ? '⚽'
                            : ev.kind === 'miss'
                            ? '✕'
                            : ev.kind === 'save'
                            ? '🧤'
                            : '▮'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-white">
                          {isRtl ? ev.playerNameAr : ev.playerNameEn}
                        </div>
                        <div className="truncate text-[10px] font-bold text-cyan-200/85">
                          {renderEventLabel(ev.kind)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Center Minute Circle */}
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-300/80 bg-[#0b3a6a] font-display text-[10px] font-black text-white shadow-md tabular-nums">
                  &apos;{ev.minute}
                </div>

                {/* Right Card (Home Team) */}
                <div className="flex justify-start">
                  {isHome && (
                    <div
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className="animate-fade-in flex max-w-[230px] items-center gap-2 rounded-2xl border border-cyan-300/30 bg-[#071936]/95 px-2.5 py-1.5 shadow-xl"
                    >
                      <div
                        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#facc15] text-xs font-black text-white shadow"
                        style={{ backgroundColor: clubColor }}
                      >
                        #{ev.playerNumber}
                        <span
                          className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black shadow ${renderEventBadge(
                            ev.kind
                          )}`}
                        >
                          {ev.kind === 'goal'
                            ? '⚽'
                            : ev.kind === 'miss'
                            ? '✕'
                            : ev.kind === 'save'
                            ? '🧤'
                            : '▮'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-white">
                          {isRtl ? ev.playerNameAr : ev.playerNameEn}
                        </div>
                        <div className="truncate text-[10px] font-bold text-cyan-200/90">
                          {renderEventLabel(ev.kind)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* OSM-STYLE DANGEROUS ATTACK STAGE (Lives Directly Inside Broadcast Turf) */}
      {activeAttack && (
        <div
          key={activeAttack.id}
          className="animate-fade-in relative z-20 mx-auto my-1 w-full max-w-xl shrink-0 px-3"
        >
          <div className="relative flex h-[106px] items-center justify-between overflow-hidden rounded-2xl border border-emerald-300/45 bg-gradient-to-b from-[#06291a]/95 via-[#0a3c24]/95 to-[#041b0f]/98 px-3 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
            {/* Pitch Turf Lines */}
            <div className="pointer-events-none absolute inset-x-0 bottom-2 h-px bg-white/20" />
            <div className="pointer-events-none absolute top-1/2 left-1/2 h-16 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />

            {/* Left Origin (Away Team) */}
            <div
              className={`relative z-10 flex w-[112px] flex-col items-start gap-1 transition-opacity ${
                activeAttack.side === 'away' ? 'opacity-100' : 'opacity-30'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[10px] font-black text-white shadow"
                  style={{ backgroundColor: awayClub.primary }}
                >
                  #{activeAttack.side === 'away' ? activeAttack.playerNumber : ''}
                </span>
                <span className="max-w-[78px] truncate text-[10px] font-black text-white">
                  {activeAttack.side === 'away'
                    ? isRtl
                      ? activeAttack.playerNameAr
                      : activeAttack.playerNameEn
                    : isRtl
                    ? awayClub.shortAr
                    : awayClub.shortEn}
                </span>
              </div>
              {activeAttack.side === 'away' && (
                <span className="text-[9px] font-black text-amber-300">
                  {isRtl ? 'هجمة خطيرة ➔' : 'Dangerous Attack ➔'}
                </span>
              )}
            </div>

            {/* Center SVG Goal Net + Animated Ball + Goal/Miss Feedback */}
            <div className="relative z-10 flex h-full flex-1 items-center justify-center">
              <div
                className={`relative flex items-center justify-center ${
                  activeAttack.kind === 'goal' ? 'animate-net-ripple' : ''
                }`}
              >
                <svg
                  width="124"
                  height="64"
                  viewBox="0 0 124 64"
                  className="drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
                >
                  {/* Goal Box Shadow Turf */}
                  <polygon
                    points="12,58 112,58 102,48 22,48"
                    fill="rgba(16, 185, 129, 0.22)"
                  />
                  {/* Back Net Polygon */}
                  <polygon
                    points="22,18 102,18 96,48 28,48"
                    fill={
                      activeAttack.kind === 'goal'
                        ? 'rgba(16, 185, 129, 0.24)'
                        : 'rgba(255, 255, 255, 0.08)'
                    }
                    stroke="rgba(255,255,255,0.4)"
                    strokeWidth="1.2"
                  />
                  {/* Mesh Diagonal Lines */}
                  <path
                    d="M32 18 L28 48 M46 18 L43 48 M62 18 L62 48 M78 18 L81 48 M92 18 L96 48 M24 27 L100 27 M26 37 L98 37"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="1"
                  />
                  {/* White Goalposts & Crossbar */}
                  <polyline
                    points="14,58 14,12 110,12 110,58"
                    fill="none"
                    stroke={activeAttack.kind === 'goal' ? '#fde047' : '#ffffff'}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                {/* Animated Flying Ball from Shooter's Team Side */}
                <div
                  className={`pointer-events-none absolute top-7 left-1/2 -ml-3 flex h-6 w-6 items-center justify-center rounded-full bg-white text-sm shadow-[0_0_14px_rgba(255,255,255,0.95)] ${
                    activeAttack.side === 'away'
                      ? activeAttack.kind === 'goal'
                        ? 'animate-ball-left-goal'
                        : 'animate-ball-left-miss'
                      : activeAttack.kind === 'goal'
                      ? 'animate-ball-right-goal'
                      : 'animate-ball-right-miss'
                  }`}
                >
                  ⚽
                </div>

                {/* Red X Badge when Miss / Saved (Ball Goes Out) */}
                {activeAttack.kind !== 'goal' && (
                  <div
                    className={`animate-miss-x pointer-events-none absolute -top-1 flex items-center gap-1 rounded-full border border-red-300 bg-red-600 px-2 py-0.5 text-[10px] font-black text-white shadow-lg ${
                      activeAttack.side === 'away' ? '-right-5' : '-left-5'
                    }`}
                  >
                    <span>✕</span>
                    <span>
                      {activeAttack.kind === 'save'
                        ? isRtl
                          ? 'تصدي'
                          : 'Saved'
                        : isRtl
                        ? 'خارج المرمى'
                        : 'Wide'}
                    </span>
                  </div>
                )}

                {/* Goal Net Burst Badge */}
                {activeAttack.kind === 'goal' && (
                  <div className="animate-miss-x pointer-events-none absolute -bottom-1 rounded-full border border-[#facc15] bg-emerald-500 px-2.5 py-0.5 text-[10px] font-black text-[#031c0f] shadow-lg">
                    {isRtl ? 'في الشباك! ⚽' : 'IN THE NET! ⚽'}
                  </div>
                )}
              </div>
            </div>

            {/* Right Origin (Home Team) */}
            <div
              className={`relative z-10 flex w-[112px] flex-col items-end gap-1 transition-opacity ${
                activeAttack.side === 'home' ? 'opacity-100' : 'opacity-30'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="max-w-[78px] truncate text-end text-[10px] font-black text-white">
                  {activeAttack.side === 'home'
                    ? isRtl
                      ? activeAttack.playerNameAr
                      : activeAttack.playerNameEn
                    : isRtl
                    ? homeClub.shortAr
                    : homeClub.shortEn}
                </span>
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#facc15] text-[10px] font-black text-white shadow"
                  style={{ backgroundColor: homeClub.primary }}
                >
                  #{activeAttack.side === 'home' ? activeAttack.playerNumber : ''}
                </span>
              </div>
              {activeAttack.side === 'home' && (
                <span className="text-[9px] font-black text-emerald-300">
                  {isRtl ? '⬅ هجمة خطيرة' : '⬅ Dangerous Attack'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM BROADCAST FOOTER: Half Label + 1X/2X/4X + Pause + Skip ("تخطي") + Back */}
      <footer className="relative z-20 flex flex-col items-center gap-2 border-t border-white/10 bg-[#040c1e]/96 pb-3 pt-2 px-4">
        <div className="flex items-center gap-2 rounded-full bg-[#061124]/90 px-3.5 py-1 text-xs font-black text-emerald-100">
          <Sparkles className="h-3.5 w-3.5 text-[#facc15]" />
          <span>
            {minute >= 90
              ? isRtl
                ? 'نهاية المباراة'
                : 'Full Time'
              : minute <= 45
              ? isRtl
                ? 'الشوط الأول'
                : 'First Half'
              : isRtl
              ? 'الشوط الثاني'
              : 'Second Half'}
          </span>
        </div>

        <div className="flex w-full items-center justify-between gap-2">
          {/* Left: Back Button ("العودة") */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onExitBack();
            }}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-600 px-3.5 text-xs font-black text-white shadow-lg hover:brightness-110 active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{isRtl ? 'العودة' : 'Back'}</span>
          </button>

          {/* Center: Speed Toggle (1X/2X/4X) + Pause */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cycleSpeed}
              className="flex h-9 min-w-[54px] items-center justify-center gap-1 rounded-xl border border-cyan-300/70 bg-[#1493e6] px-3 font-display text-xs font-black text-white shadow-lg hover:brightness-110 active:scale-95"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>{speed}X</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setPaused((p) => !p);
              }}
              aria-label={paused ? 'Play' : 'Pause'}
              className="flex h-9 w-10 items-center justify-center rounded-xl border border-cyan-300/70 bg-[#1493e6] text-white shadow-lg hover:brightness-110 active:scale-95"
            >
              {paused ? (
                <Play className="h-4 w-4 fill-white" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Right: Skip ("تخطي") */}
          <button
            type="button"
            onClick={handleSkip}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-cyan-300/50 bg-[#0d3b66]/90 px-4 text-xs font-black text-white shadow-lg hover:bg-[#14528a] active:scale-95"
          >
            <span>{isRtl ? 'تخطي' : 'Skip'}</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </footer>
    </div>
  );
};
