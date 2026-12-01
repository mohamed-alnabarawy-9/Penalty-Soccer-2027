import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Cpu,
  Dumbbell,
  Eye,
  FastForward,
  Flame,
  Lock,
  Megaphone,
  MessageSquare,
  Move,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Shirt,
  Sparkles,
  Star,
  TrendingUp,
  Unlock,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { EGYPTIAN_CLUBS, TEXT } from '../data/customization';
import { LEGENDS } from '../data/legends';
import {
  buildQuestionForPlayer,
  computeTransferWindowForMatchday,
  FORMATION_PRESETS,
  getSearchableLeaguePlayers,
  MANAGER_INITIAL_OFFERS,
  MANAGER_PRESS_CHOICES,
  pickHarderClubOffer,
  STARTER_MANAGER_MAX_RATING,
} from '../data/managerData';
import { soundEngine } from '../game/sound';
import { Language, WeatherType } from '../types/game';
import {
  ManagerCareerState,
  ManagerCompetitionKey,
  ManagerMatchEvent,
  ManagerPerformanceEntry,
  ManagerPlayer,
  ManagerPlayerInstruction,
  ManagerPlayStyle,
  ManagerPosition,
  ManagerTransferTarget,
} from '../types/manager';
import {
  analyzeHalftimeSpeech,
  analyzeLiveTouchlineCommand,
  analyzePlayerDialogue,
  analyzePressStatement,
  analyzeTrainingDirective,
} from '../utils/managerNlu';
import { ManagerPitchCanvas } from './ManagerPitchCanvas';
import { PlayerHouseNegotiationModal } from './PlayerHouseNegotiationModal';

interface ManagerModeViewProps {
  lang: Language;
  career: ManagerCareerState;
  onUpdateCareer: (career: ManagerCareerState) => void;
  onResetCareer: (clubId: string, managerName?: string) => void;
  onExit: () => void;
}

type ManagerTopSection =
  | 'home'
  | 'lineup'
  | 'tactics'
  | 'training'
  | 'performance'
  | 'market';
type ManagerScreen = 'hub' | 'match' | 'training' | 'report';

function getPosBadgeClass(pos: ManagerPosition): string {
  switch (pos) {
    case 'GK':
      return 'bg-amber-500 text-[#07080b]';
    case 'DEF':
      return 'bg-sky-500 text-white';
    case 'MID':
      return 'bg-emerald-500 text-white';
    case 'FWD':
      return 'bg-red-500 text-white';
  }
}

export const ManagerModeView: React.FC<ManagerModeViewProps> = ({
  lang,
  career,
  onUpdateCareer,
  onResetCareer,
  onExit,
}) => {
  const isRtl = lang === 'ar';
  const t = TEXT[lang];

  const club =
    EGYPTIAN_CLUBS.find((c) => c.id === career.clubId) || EGYPTIAN_CLUBS[0];

  const [onboardingStep, setOnboardingStep] = useState<'name' | 'offers'>('name');
  const [managerNameInput, setManagerNameInput] = useState<string>(
    career.managerName || ''
  );

  const [section, setSection] = useState<ManagerTopSection>('home');
  const [screen, setScreen] = useState<ManagerScreen>('hub');
  const [legendIdx, setLegendIdx] = useState(0);
  const [pausedLegendSlide, setPausedLegendSlide] = useState(false);
  const [selectedLegendIdx, setSelectedLegendIdx] = useState<number | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(
    () => career.squad.find((p) => p.starter)?.id || career.squad[0]?.id || ''
  );
  const [moveSelectId, setMoveSelectId] = useState<string | null>(null);
  const [presetIdx, setPresetIdx] = useState(0);
  const [lineupEditUnlocked, setLineupEditUnlocked] = useState(true);
  const [benchDrawerOpen, setBenchDrawerOpen] = useState(false);
  const [trainingFade, setTrainingFade] = useState<'idle' | 'out' | 'in'>('idle');
  const [sectionFade, setSectionFade] = useState<'idle' | 'out' | 'in'>('idle');
  const [sectionFadeLabel, setSectionFadeLabel] = useState<string | null>(null);
  const sectionOutTimerRef = useRef<number | null>(null);
  const sectionInTimerRef = useRef<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showClubSwitcher, setShowClubSwitcher] = useState(false);

  useEffect(() => {
    if (section !== 'home' || screen !== 'hub' || pausedLegendSlide || selectedLegendIdx !== null) {
      return;
    }
    const timer = window.setInterval(() => {
      setLegendIdx((prev) => (prev + 1) % LEGENDS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [section, screen, pausedLegendSlide, selectedLegendIdx]);

  const navigateManagerSection = (nextSection: ManagerTopSection, label: string) => {
    if (nextSection === section && sectionFade === 'idle') return;
    setMoveSelectId(null);
    setBenchDrawerOpen(false);
    if (sectionOutTimerRef.current !== null) {
      window.clearTimeout(sectionOutTimerRef.current);
      sectionOutTimerRef.current = null;
    }
    if (sectionInTimerRef.current !== null) {
      window.clearTimeout(sectionInTimerRef.current);
      sectionInTimerRef.current = null;
    }
    setSectionFadeLabel(label);
    setSectionFade('out');
    sectionOutTimerRef.current = window.setTimeout(() => {
      sectionOutTimerRef.current = null;
      setSection(nextSection);
      setSectionFade('in');
      sectionInTimerRef.current = window.setTimeout(() => {
        sectionInTimerRef.current = null;
        setSectionFade('idle');
        setSectionFadeLabel(null);
      }, 450);
    }, 450);
  };

  // Zero-Lag GPU translate3d PES Drag & Tap-to-Move State (No layout reflow on move!)
  const pitchBoardRef = useRef<HTMLDivElement | null>(null);
  const benchRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const starterCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragGhostRef = useRef<HTMLDivElement | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const dragMetaRef = useRef<{
    playerId: string;
    name: string;
    pos: ManagerPosition;
    fromStarter: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    origPitchX: number;
    origPitchY: number;
    pitchRect: DOMRect | null;
  } | null>(null);
  const [activeDragGhost, setActiveDragGhost] = useState<{
    playerId: string;
    name: string;
    pos: ManagerPosition;
    x: number;
    y: number;
  } | null>(null);

  // Free-Text Dialogue & Training State
  const [dialogueInput, setDialogueInput] = useState('');
  const [trainingPrompt, setTrainingPrompt] = useState('');
  const [refInput, setRefInput] = useState({ x: 0, y: 0 });
  const [whistleCount, setWhistleCount] = useState(0);
  const [drillsDone, setDrillsDone] = useState(0);

  // Market Search & Club Filter
  const [marketSearch, setMarketSearch] = useState('');
  const [marketClubFilter, setMarketClubFilter] = useState<string>('all');
  const [negotiateTarget, setNegotiateTarget] =
    useState<ManagerTransferTarget | null>(null);

  // Match Simulation State
  const [matchPaused, setMatchPaused] = useState(false);
  const [matchSpeed, setMatchSpeed] = useState<1 | 2>(1);
  const [liveSideTab, setLiveSideTab] = useState<'tactics' | 'formation' | 'feed'>('tactics');
  const [liveOrderInput, setLiveOrderInput] = useState('');
  const [liveOrderBanner, setLiveOrderBanner] = useState<{
    text: string;
    nonce: number;
  } | null>(null);
  const [breakOpen, setBreakOpen] = useState(false);
  const [halftimeOpen, setHalftimeOpen] = useState(false);
  const [halftimeSpeechInput, setHalftimeSpeechInput] = useState('');
  const [halftimeResumedNonce, setHalftimeResumedNonce] = useState(0);
  const [breakSubOutId, setBreakSubOutId] = useState<string>('');
  const [breakSubInId, setBreakSubInId] = useState<string>('');
  const [breakChatInput, setBreakChatInput] = useState('');
  const [matchMinute, setMatchMinute] = useState(0);
  const [stoppageExtra, setStoppageExtra] = useState(0);
  const [matchHomeScore, setMatchHomeScore] = useState(0);
  const [matchAwayScore, setMatchAwayScore] = useState(0);
  const [matchWeather, setMatchWeather] = useState<WeatherType>('clear');
  const [matchEvents, setMatchEvents] = useState<ManagerMatchEvent[]>([]);
  const [crucialPrompt, setCrucialPrompt] = useState<{
    minute: number;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
  } | null>(null);
  const [pressFreeInput, setPressFreeInput] = useState('');
  const [lastReport, setLastReport] = useState<{
    homeScore: number;
    awayScore: number;
    mvpName: string;
    budgetEarned: number;
    pressAnswered: boolean;
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  const starters = useMemo(
    () =>
      career.squad
        .filter((p) => p.starter)
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .slice(0, 11),
    [career.squad]
  );

  const bench = useMemo(
    () => career.squad.filter((p) => !p.starter),
    [career.squad]
  );

  const selectedPlayer =
    career.squad.find((p) => p.id === selectedPlayerId) ||
    starters[0] ||
    career.squad[0];

  const opponent = useMemo(() => {
    const others = EGYPTIAN_CLUBS.filter((c) => c.id !== club.id);
    return others[(career.matchday + 2) % others.length] || EGYPTIAN_CLUBS[1];
  }, [club.id, career.matchday]);

  const leaguePlayers = useMemo(
    () => getSearchableLeaguePlayers(career.clubId),
    [career.clubId]
  );

  const filteredMarketPlayers = useMemo(() => {
    const q = marketSearch.trim().toLowerCase();
    const signedIds = new Set(career.signedMarketPlayerIds || []);
    const existingNames = new Set(career.squad.map((p) => p.nameAr));
    return leaguePlayers.filter((item) => {
      if (signedIds.has(item.id) || existingNames.has(item.nameAr)) {
        return false;
      }
      if (marketClubFilter !== 'all' && item.clubId !== marketClubFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.nameAr.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.clubNameAr.toLowerCase().includes(q) ||
        item.clubNameEn.toLowerCase().includes(q)
      );
    });
  }, [leaguePlayers, marketSearch, marketClubFilter, career.signedMarketPlayerIds, career.squad]);

  const currentWindow =
    career.transferWindow === 'closed'
      ? computeTransferWindowForMatchday(career.matchday)
      : career.transferWindow;

  // Sequential Participating Tournaments (only one competition turn is active at a time)
  const activeSequentialComp: ManagerCompetitionKey = useMemo(() => {
    if (
      career.competitions.superCupStage === 'available' &&
      (career.matchday === 1 || career.matchday === 17)
    ) {
      return 'super_cup';
    }
    if (
      (career.competitions.cupStage === 'qf' ||
        career.competitions.cupStage === 'sf' ||
        career.competitions.cupStage === 'final') &&
      career.matchday % 8 === 0
    ) {
      return 'cup';
    }
    if (
      (career.competitions.leagueCupStage === 'qf' ||
        career.competitions.leagueCupStage === 'sf' ||
        career.competitions.leagueCupStage === 'final') &&
      career.matchday % 6 === 0
    ) {
      return 'league_cup';
    }
    return 'league';
  }, [career.competitions, career.matchday]);

  // Free PES-Style GPU Zero-Lag Drag & Tap-to-Place across Pitch & Bench
  const getPitchNormalizedPoint = (
    clientX: number,
    clientY: number,
    cachedRect?: DOMRect | null
  ): { px: number; py: number } | null => {
    const rect = cachedRect || pitchBoardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const px = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    const py = Math.max(10, Math.min(90, ((clientY - rect.top) / rect.height) * 100));
    return { px, py };
  };

  const findBenchDropTarget = (clientX: number, clientY: number): string | null => {
    if (!benchDrawerOpen) return null;
    for (const b of bench) {
      const el = benchRefs.current[b.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (
        clientX >= r.left &&
        clientX <= r.right &&
        clientY >= r.top &&
        clientY <= r.bottom
      ) {
        return b.id;
      }
    }
    return null;
  };

  const startDragPlayer = (
    e: React.PointerEvent<HTMLElement>,
    player: ManagerPlayer
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    if (player.starter && !lineupEditUnlocked) {
      setMoveSelectId((prev) => (prev === player.id ? null : player.id));
      setSelectedPlayerId(player.id);
      return;
    }
    const cachedRect = pitchBoardRef.current?.getBoundingClientRect() || null;
    dragMetaRef.current = {
      playerId: player.id,
      name: isRtl ? player.nameAr : player.nameEn,
      pos: player.position,
      fromStarter: player.starter,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
      origPitchX: player.pitchX,
      origPitchY: player.pitchY,
      pitchRect: cachedRect,
    };
  };

  const handleSwapBenchWithSelected = (benchPlayer: ManagerPlayer) => {
    const targetStarter =
      starters.find((s) => s.id === (moveSelectId || selectedPlayer?.id)) ||
      starters[starters.length - 1];
    if (!targetStarter || benchPlayer.starter) return;
    const updatedSquad = career.squad.map((p): ManagerPlayer => {
      if (p.id === benchPlayer.id) {
        return {
          ...p,
          starter: true,
          slotIndex: targetStarter.slotIndex,
          pitchX: targetStarter.pitchX,
          pitchY: targetStarter.pitchY,
        };
      }
      if (p.id === targetStarter.id) {
        return { ...p, starter: false, slotIndex: -1 };
      }
      return p;
    });
    soundEngine.playClick();
    onUpdateCareer({ ...career, squad: updatedSquad });
    setSelectedPlayerId(benchPlayer.id);
    setMoveSelectId(null);
    showToast(
      isRtl
        ? `دخل ${benchPlayer.nameAr} مكان ${targetStarter.nameAr}`
        : `${benchPlayer.nameEn} replaced ${targetStarter.nameEn}`
    );
  };

  const handlePitchTapMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!moveSelectId || !lineupEditUnlocked) return;
    const moving = starters.find((p) => p.id === moveSelectId);
    if (!moving) {
      setMoveSelectId(null);
      return;
    }
    const pt = getPitchNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    const updatedSquad = career.squad.map((p): ManagerPlayer =>
      p.id === moving.id
        ? { ...p, pitchX: Math.round(pt.px), pitchY: Math.round(pt.py) }
        : p
    );
    soundEngine.playClick();
    onUpdateCareer({ ...career, squad: updatedSquad });
    setMoveSelectId(null);
  };

  const handleGlobalPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta) return;
    meta.lastX = e.clientX;
    meta.lastY = e.clientY;
    if (!meta.moved) {
      const dist = Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY);
      if (dist <= 6) return;
      meta.moved = true;
      if (!meta.fromStarter) {
        setActiveDragGhost({
          playerId: meta.playerId,
          name: meta.name,
          pos: meta.pos,
          x: e.clientX,
          y: e.clientY,
        });
      }
    }

    if (dragRafRef.current !== null) return;
    dragRafRef.current = window.requestAnimationFrame(() => {
      dragRafRef.current = null;
      const m = dragMetaRef.current;
      if (!m || !m.moved) return;
      if (m.fromStarter) {
        const card = starterCardRefs.current[m.playerId];
        if (card) {
          const dx = m.lastX - m.startX;
          const dy = m.lastY - m.startY;
          card.style.zIndex = '45';
          card.style.willChange = 'transform';
          card.style.transition = 'none';
          card.style.transform = `translate3d(calc(-50% + ${dx}px), calc(-50% + ${dy}px), 0) scale(1.08)`;
        }
      } else if (dragGhostRef.current) {
        dragGhostRef.current.style.transform = `translate3d(${m.lastX}px, ${m.lastY}px, 0) translate(-50%, -50%)`;
      }
    });
  };

  const handleGlobalPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta) return;
    dragMetaRef.current = null;
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    setActiveDragGhost(null);

    if (meta.fromStarter) {
      const card = starterCardRefs.current[meta.playerId];
      if (card) {
        card.style.zIndex = '';
        card.style.willChange = '';
        card.style.transition = '';
        card.style.transform = '';
      }
    }

    const moving = career.squad.find((p) => p.id === meta.playerId);
    if (!moving) return;

    // Tap (No Drag): Select player to tap-move anywhere or tap-swap with another starter!
    if (!meta.moved) {
      soundEngine.playClick();
      if (!moving.starter) {
        handleSwapBenchWithSelected(moving);
        return;
      }
      if (!moveSelectId) {
        setMoveSelectId(moving.id);
        setSelectedPlayerId(moving.id);
      } else if (moveSelectId === moving.id) {
        setMoveSelectId(null);
      } else {
        const first = starters.find((s) => s.id === moveSelectId);
        if (first) {
          const updatedSquad = career.squad.map((p): ManagerPlayer => {
            if (p.id === first.id) {
              return { ...p, pitchX: moving.pitchX, pitchY: moving.pitchY };
            }
            if (p.id === moving.id) {
              return { ...p, pitchX: first.pitchX, pitchY: first.pitchY };
            }
            return p;
          });
          onUpdateCareer({ ...career, squad: updatedSquad });
          showToast(
            isRtl
              ? `تم تبديل مكان ${first.nameAr} و ${moving.nameAr}`
              : `Swapped ${first.nameEn} & ${moving.nameEn}`
          );
        }
        setMoveSelectId(null);
      }
      return;
    }

    setMoveSelectId(null);
    const pitchPt = getPitchNormalizedPoint(e.clientX, e.clientY, meta.pitchRect);
    const benchTargetId = findBenchDropTarget(e.clientX, e.clientY);

    // Case 1: Dropped inside the Pitch
    if (pitchPt) {
      if (moving.starter) {
        let overlapStarter: ManagerPlayer | null = null;
        let bestDist = 5.8;
        for (const st of starters) {
          if (st.id === moving.id) continue;
          const d = Math.hypot(st.pitchX - pitchPt.px, st.pitchY - pitchPt.py);
          if (d < bestDist) {
            bestDist = d;
            overlapStarter = st;
          }
        }
        const updatedSquad = career.squad.map((p): ManagerPlayer => {
          if (overlapStarter) {
            if (p.id === moving.id) {
              return { ...p, pitchX: overlapStarter.pitchX, pitchY: overlapStarter.pitchY };
            }
            if (p.id === overlapStarter.id) {
              return { ...p, pitchX: moving.pitchX, pitchY: moving.pitchY };
            }
            return p;
          }
          return p.id === moving.id
            ? { ...p, pitchX: Math.round(pitchPt.px), pitchY: Math.round(pitchPt.py) }
            : p;
        });
        soundEngine.playClick();
        onUpdateCareer({ ...career, squad: updatedSquad });
        setSelectedPlayerId(moving.id);
        return;
      } else {
        let nearestStarter = starters[0];
        let bestDist = Infinity;
        for (const st of starters) {
          const d = Math.hypot(st.pitchX - pitchPt.px, st.pitchY - pitchPt.py);
          if (d < bestDist) {
            bestDist = d;
            nearestStarter = st;
          }
        }
        if (nearestStarter) {
          const updatedSquad = career.squad.map((p): ManagerPlayer => {
            if (p.id === moving.id) {
              return {
                ...p,
                starter: true,
                slotIndex: nearestStarter.slotIndex,
                pitchX: Math.round(pitchPt.px),
                pitchY: Math.round(pitchPt.py),
              };
            }
            if (p.id === nearestStarter.id) {
              return { ...p, starter: false, slotIndex: -1 };
            }
            return p;
          });
          soundEngine.playClick();
          onUpdateCareer({ ...career, squad: updatedSquad });
          setSelectedPlayerId(moving.id);
          showToast(
            isRtl
              ? `دخل ${moving.nameAr} وخرج ${nearestStarter.nameAr}`
              : `${moving.nameEn} replaced ${nearestStarter.nameEn}`
          );
          return;
        }
      }
    }

    // Case 2: Starter dragged onto a Bench Card -> swap positions cleanly
    if (benchTargetId && moving.starter) {
      const benchPlayer = career.squad.find((p) => p.id === benchTargetId);
      if (benchPlayer) {
        const updatedSquad = career.squad.map((p): ManagerPlayer => {
          if (p.id === moving.id) {
            return { ...p, starter: false, slotIndex: -1 };
          }
          if (p.id === benchPlayer.id) {
            return {
              ...p,
              starter: true,
              slotIndex: moving.slotIndex,
              pitchX: moving.pitchX,
              pitchY: moving.pitchY,
            };
          }
          return p;
        });
        soundEngine.playClick();
        onUpdateCareer({ ...career, squad: updatedSquad });
        setSelectedPlayerId(benchPlayer.id);
        showToast(
          isRtl
            ? `تم تبديل ${moving.nameAr} بـ ${benchPlayer.nameAr}`
            : `Swapped ${moving.nameEn} with ${benchPlayer.nameEn}`
        );
        return;
      }
    }
  };

  const handleCycleFormationPreset = () => {
    const nextIdx = (presetIdx + 1) % FORMATION_PRESETS.length;
    setPresetIdx(nextIdx);
    const preset = FORMATION_PRESETS[nextIdx];
    const starterMap = new Map(
      starters.map((s, idx) => [s.id, preset.coords[idx] || [50, 50]])
    );
    const updatedSquad = career.squad.map((p): ManagerPlayer => {
      const coord = starterMap.get(p.id);
      if (!coord) return p;
      return { ...p, pitchX: coord[0], pitchY: coord[1] };
    });
    soundEngine.playClick();
    onUpdateCareer({ ...career, squad: updatedSquad });
    showToast(
      isRtl ? `نمط الخطة: ${preset.nameAr}` : `Formation: ${preset.nameEn}`
    );
  };

  // Rest Days Simulation (2–4 Days)
  const handleSimulateRestDays = (days: 2 | 3 | 4) => {
    soundEngine.playClick();
    const updatedSquad: ManagerPlayer[] = career.squad.map((p): ManagerPlayer => {
      const rem = Math.max(0, p.injuryDaysLeft - days);
      return {
        ...p,
        stamina: Math.min(100, p.stamina + days * 7),
        morale: Math.min(100, p.morale + 2),
        injuryDaysLeft: rem,
        injury: rem === 0 ? ('healthy' as const) : p.injury,
      };
    });
    onUpdateCareer({
      ...career,
      restDaysRemaining: days,
      teamSpirit: Math.min(100, career.teamSpirit + 3),
      squad: updatedSquad,
    });
    showToast(
      isRtl
        ? `تم جدولة ${days} أيام راحة واستشفاء — ارتفعت اللياقة!`
        : `Scheduled ${days} rest days — squad stamina recovered!`
    );
  };

  // Start Training Scrimmage
  const handleStartTrainingSession = (customText?: string) => {
    const directive = (customText ?? trainingPrompt).trim() || 'تقسيمة ضغط عالي';
    const parsed = analyzeTrainingDirective(directive);
    soundEngine.playWhistle();

    const nowTs = Date.now();
    onUpdateCareer({
      ...career,
      scrimmageFocusType: parsed.focusType,
      trainingNoteAr: parsed.focusLabelAr,
      trainingNoteEn: parsed.focusLabelEn,
      teamSpirit: Math.min(100, career.teamSpirit + parsed.spiritDelta),
      chatLog: [
        ...career.chatLog.slice(-14),
        {
          id: `tr-mgr-${nowTs}`,
          sender: 'manager',
          authorNameAr: 'المدير الفني',
          authorNameEn: 'Manager',
          textAr: directive,
          textEn: directive,
          timestamp: nowTs,
        },
        {
          id: `tr-ast-${nowTs + 1}`,
          sender: 'assistant',
          authorNameAr: 'المدرب المساعد',
          authorNameEn: 'Assistant',
          textAr: parsed.assistantReplyAr,
          textEn: parsed.assistantReplyEn,
          timestamp: nowTs + 1,
        },
      ],
    });
    setTrainingFade('out');
    window.setTimeout(() => {
      setDrillsDone(0);
      setScreen('training');
      setTrainingFade('in');
      window.setTimeout(() => setTrainingFade('idle'), 300);
    }, 260);
  };

  const handleFinishTrainingSession = (completedCount: number) => {
    soundEngine.playVictory();
    const gain = Math.min(12, Math.max(4, completedCount * 4));
    const nextSpirit = Math.min(100, career.teamSpirit + 4);
    const updatedSquad: ManagerPlayer[] = career.squad.map((p): ManagerPlayer => ({
      ...p,
      sharpness: Math.min(100, p.sharpness + gain),
      stamina: Math.max(48, p.stamina - 4),
    }));
    const trainingEntry: ManagerPerformanceEntry = {
      id: `perf-tr-${Date.now()}`,
      kind: 'training',
      seasonNumber: career.seasonNumber,
      matchday: career.matchday,
      playStyle: career.playStyle,
      mvpName: '',
      teamSpiritAfter: nextSpirit,
      boardConfidenceAfter: career.boardConfidence,
      ratingScore: Math.min(10, Number((7.1 + completedCount * 0.45).toFixed(1))),
      summaryAr: `حصة تدريبية (${career.trainingNoteAr}) · +${gain}% جاهزية وتناغم`,
      summaryEn: `Training drill (${career.trainingNoteEn}) · +${gain}% sharpness`,
      timestamp: Date.now(),
    };
    onUpdateCareer({
      ...career,
      restDaysRemaining: Math.max(0, career.restDaysRemaining - 1),
      teamSpirit: nextSpirit,
      squad: updatedSquad,
      performanceLog: [trainingEntry, ...(career.performanceLog || [])].slice(0, 40),
    });
    setScreen('hub');
    showToast(
      isRtl
        ? `انتهت التقسيمة (+${gain}% جاهزية وتناغم)!`
        : `Scrimmage finished (+${gain}% tactical sharpness)!`
    );
  };

  // Start Live Match
  const handleStartMatch = (comp: ManagerCompetitionKey) => {
    if (career.restDaysRemaining > 0) {
      showToast(
        isRtl
          ? 'توجد أيام راحة مجدولة حالياً — تدرب اليوم أو أكمل الاستشفاء'
          : 'Rest days active — run training or rest first'
      );
      return;
    }
    soundEngine.playWhistle();
    const weathers: WeatherType[] = ['clear', 'cold', 'windy', 'rain', 'snow'];
    setMatchWeather(weathers[Math.floor(Math.random() * weathers.length)]);
    setMatchMinute(0);
    setStoppageExtra(0);
    setMatchHomeScore(0);
    setMatchAwayScore(0);
    setMatchEvents([]);
    setCrucialPrompt(null);
    setHalftimeOpen(false);
    setBreakOpen(false);
    setMatchPaused(false);
    setMatchSpeed(1);
    setLiveSideTab('tactics');
    setBreakSubOutId(starters[2]?.id || starters[0]?.id || '');
    setBreakSubInId(bench[0]?.id || '');
    onUpdateCareer({ ...career, activeCompetition: comp });
    setScreen('match');
  };

  // Instant Touchline Command Execution (Match & Training)
  const handleQuickLiveOrder = (rawCmd: string) => {
    const cmdText = rawCmd.trim();
    if (!cmdText) return;
    soundEngine.playWhistle();
    const res = analyzeLiveTouchlineCommand(cmdText);
    const updatedSquad: ManagerPlayer[] = res.squadInstructionOverride
      ? career.squad.map((p): ManagerPlayer =>
          p.starter && p.position !== 'GK'
            ? { ...p, instruction: res.squadInstructionOverride! }
            : p
        )
      : career.squad;

    onUpdateCareer({
      ...career,
      playStyle: res.playStyle ?? career.playStyle,
      teamMentality: res.teamMentality ?? career.teamMentality,
      defensiveLine: res.defensiveLine ?? career.defensiveLine,
      pressingIntensity: res.pressingIntensity ?? career.pressingIntensity,
      passingStyle: res.passingStyle ?? career.passingStyle,
      pitchWidth: res.pitchWidth ?? career.pitchWidth,
      tempo: res.tempo ?? career.tempo,
      squad: updatedSquad,
    });

    const msg = isRtl ? res.ackAr : res.ackEn;
    setLiveOrderBanner({ text: msg, nonce: Date.now() });
    setLiveOrderInput('');
    if (screen === 'match') {
      setMatchEvents((prev) =>
        [
          {
            minute: matchMinute,
            type: 'crucial' as const,
            team: 'home' as const,
            textAr: `أمر من المدير الفني: ${res.ackAr}`,
            textEn: `Manager Order: ${res.ackEn}`,
          },
          ...prev,
        ].slice(0, 16)
      );
    }
    showToast(msg);
  };

  // Skip Match Before Playing (Instant Tactical Sim -> +100 Points)
  const handleSkipMatch = (comp: ManagerCompetitionKey) => {
    if (career.restDaysRemaining > 0) {
      showToast(
        isRtl
          ? 'توجد أيام راحة مجدولة حالياً — تدرب اليوم أو أكمل الاستشفاء'
          : 'Rest days active — run training or rest first'
      );
      return;
    }
    soundEngine.playWhistle();
    const avgStarterOvr =
      starters.reduce((acc, p) => acc + p.rating, 0) / Math.max(1, starters.length);
    const spiritBoost = (career.teamSpirit - 70) * 0.14;
    const tacticalBonus =
      (career.secretTacticsCampActive ? 3 : 0) +
      (career.secretTrainingCampActive ? 2 : 0) +
      (career.opponentAnalysisActive ? 2 : 0) +
      (career.pitchWidth === 'wider' ? 1 : 0);
    const edge = avgStarterOvr + spiritBoost + tacticalBonus - opponent.rating;

    let hScore = Math.max(
      0,
      Math.min(4, Math.round(1.1 + edge * 0.08 + (Math.random() - 0.35) * 1.8))
    );
    let aScore = Math.max(
      0,
      Math.min(4, Math.round(1.1 - edge * 0.07 + (Math.random() - 0.35) * 1.8))
    );
    if (career.teamMentality === 'attacking' && Math.random() < 0.45) hScore += 1;
    if (career.playStyle === 'defensive' && aScore > 0 && Math.random() < 0.5) aScore -= 1;

    const mvpCandidate =
      starters.find((p) => p.position === 'FWD') ||
      starters.find((p) => p.position === 'MID') ||
      starters[0];

    handleFinishMatch(hScore, aScore, mvpCandidate?.id || '', comp);
  };

  // Player Chat / NLU Response
  const handlePlayerChatSend = (overrideText?: string) => {
    if (!selectedPlayer) return;
    const msg = (overrideText ?? dialogueInput).trim();
    if (!msg) return;
    soundEngine.playClick();
    if (!overrideText) setDialogueInput('');

    const nlu = analyzePlayerDialogue(msg, selectedPlayer);
    const nowTs = Date.now();
    const updatedSquad: ManagerPlayer[] = career.squad.map((p): ManagerPlayer =>
      p.id === selectedPlayer.id
        ? {
            ...p,
            morale: Math.max(25, Math.min(100, p.morale + nlu.moraleDelta)),
            sharpness: Math.min(100, p.sharpness + nlu.sharpnessDelta),
            instruction: nlu.instruction ?? p.instruction,
            pendingQuestion: nlu.resolveQuestion ? null : p.pendingQuestion,
            lastReplyAr: nlu.replyAr,
            lastReplyEn: nlu.replyEn,
          }
        : p
    );
    onUpdateCareer({
      ...career,
      teamSpirit: Math.max(
        25,
        Math.min(100, career.teamSpirit + (nlu.moraleDelta > 0 ? 2 : -1))
      ),
      squad: updatedSquad,
      chatLog: [
        ...career.chatLog.slice(-14),
        {
          id: `dlg-m-${nowTs}`,
          sender: 'manager',
          authorNameAr: 'المدير الفني',
          authorNameEn: 'Manager',
          textAr: `إلى ${selectedPlayer.nameAr}: ${msg}`,
          textEn: `To ${selectedPlayer.nameEn}: ${msg}`,
          timestamp: nowTs,
        },
        {
          id: `dlg-p-${nowTs + 1}`,
          sender: 'player',
          authorNameAr: selectedPlayer.nameAr,
          authorNameEn: selectedPlayer.nameEn,
          textAr: nlu.replyAr,
          textEn: nlu.replyEn,
          timestamp: nowTs + 1,
        },
      ],
    });
  };

  const handleAnswerQuickQuestion = (
    player: ManagerPlayer,
    opt: NonNullable<ManagerPlayer['pendingQuestion']>['options'][number]
  ) => {
    soundEngine.playClick();
    const updatedSquad: ManagerPlayer[] = career.squad.map((p): ManagerPlayer =>
      p.id === player.id
        ? {
            ...p,
            morale: Math.max(25, Math.min(100, p.morale + opt.moraleDelta)),
            sharpness: Math.min(100, p.sharpness + opt.sharpnessDelta),
            instruction: opt.instruction ?? p.instruction,
            pendingQuestion: null,
            lastReplyAr: opt.replyAr,
            lastReplyEn: opt.replyEn,
          }
        : p
    );
    onUpdateCareer({
      ...career,
      teamSpirit: Math.min(100, career.teamSpirit + 2),
      squad: updatedSquad,
    });
    showToast(isRtl ? opt.replyAr : opt.replyEn);
  };

  // Mid-Match Substitution in Break Modal
  const handleMidMatchSubstitution = () => {
    if (!breakSubOutId || !breakSubInId || breakSubOutId === breakSubInId) return;
    const outP = career.squad.find((p) => p.id === breakSubOutId);
    const inP = career.squad.find((p) => p.id === breakSubInId);
    if (!outP || !inP || !outP.starter || inP.starter) return;

    const updatedSquad: ManagerPlayer[] = career.squad.map((p): ManagerPlayer => {
      if (p.id === outP.id) return { ...p, starter: false, slotIndex: -1 };
      if (p.id === inP.id)
        return {
          ...p,
          starter: true,
          slotIndex: outP.slotIndex,
          pitchX: outP.pitchX,
          pitchY: outP.pitchY,
        };
      return p;
    });
    soundEngine.playClick();
    onUpdateCareer({ ...career, squad: updatedSquad });
    showToast(
      isRtl
        ? `تبديل جاهز: نزول ${inP.nameAr} مكان ${outP.nameAr}`
        : `Sub ready: ${inP.nameEn} on for ${outP.nameEn}`
    );
  };

  const handleHalftimeSpeechSubmit = () => {
    const speech =
      halftimeSpeechInput.trim() ||
      (matchHomeScore < matchAwayScore
        ? 'اضغطوا للأمام ولازم نقلب النتيجة'
        : 'حافظوا على التركيز والانضباط الدفاعي');
    const res = analyzeHalftimeSpeech(speech, matchHomeScore, matchAwayScore);
    soundEngine.playWhistle();
    onUpdateCareer({
      ...career,
      teamSpirit: Math.max(25, Math.min(100, career.teamSpirit + res.spiritDelta)),
      teamMentality: res.mentalityHint ?? career.teamMentality,
    });
    setMatchEvents((prev) => [
      {
        minute: 45,
        type: 'halftime',
        team: 'home',
        textAr: res.squadReactionAr,
        textEn: res.squadReactionEn,
      },
      ...prev,
    ]);
    setHalftimeSpeechInput('');
    setHalftimeOpen(false);
    setMatchPaused(false);
    setHalftimeResumedNonce((n) => n + 1);
  };

  // Budget Services
  const handleBudgetService = (
    service: 'secret_tactics' | 'secret_training' | 'analysis' | 'unlock_window'
  ) => {
    const costs: Record<typeof service, number> = {
      secret_tactics: 150,
      secret_training: 120,
      analysis: 100,
      unlock_window: 200,
    };
    const cost = costs[service];
    if (career.budget < cost) {
      showToast(t.managerInsufficientBudget);
      return;
    }
    soundEngine.playCoin();
    if (service === 'secret_tactics') {
      onUpdateCareer({
        ...career,
        budget: career.budget - cost,
        secretTacticsCampActive: true,
      });
    } else if (service === 'secret_training') {
      onUpdateCareer({
        ...career,
        budget: career.budget - cost,
        secretTrainingCampActive: true,
        squad: career.squad.map((p): ManagerPlayer => ({
          ...p,
          sharpness: Math.min(100, p.sharpness + 8),
        })),
      });
    } else if (service === 'analysis') {
      onUpdateCareer({
        ...career,
        budget: career.budget - cost,
        opponentAnalysisActive: true,
      });
    } else {
      onUpdateCareer({
        ...career,
        budget: career.budget - cost,
        transferWindow: currentWindow === 'closed' ? 'winter' : currentWindow,
        transfersSignedThisWindow: 0,
      });
    }
    showToast(isRtl ? 'تم تفعيل الخدمة بميزانية النادي!' : 'Service activated!');
  };

  const handleFinishMatch = (
    hScore: number,
    aScore: number,
    mvpId: string,
    overrideComp?: ManagerCompetitionKey
  ) => {
    const activeComp = overrideComp ?? career.activeCompetition;
    const won = hScore > aScore;
    const draw = hScore === aScore;
    // Dynamic rewards: Win +100, Draw +50, Loss +10
    const winBonus = won ? 100 : draw ? 50 : 10;
    const mvp =
      career.squad.find((p) => p.id === mvpId) || starters[9] || starters[10] || starters[0];

    const comp = { ...career.competitions };
    const newTrophies = [...career.trophies];
    if (activeComp === 'league') {
      comp.leaguePlayed += 1;
      if (won) {
        comp.leagueWon += 1;
        comp.leaguePoints += 3;
        comp.leagueRank = Math.max(1, comp.leagueRank - 1);
      } else if (draw) {
        comp.leagueDraw += 1;
        comp.leaguePoints += 1;
      } else {
        comp.leagueLost += 1;
        comp.leagueRank = Math.min(18, comp.leagueRank + 1);
      }
    } else if (activeComp === 'cup') {
      if (won) {
        if (comp.cupStage === 'qf') comp.cupStage = 'sf';
        else if (comp.cupStage === 'sf') comp.cupStage = 'final';
        else if (comp.cupStage === 'final') {
          comp.cupStage = 'won';
          newTrophies.push(`كأس مصر (الموسم ${career.seasonNumber})`);
        }
      } else {
        comp.cupStage = 'eliminated';
      }
    } else if (activeComp === 'super_cup') {
      comp.superCupStage = won ? 'won' : 'lost';
      if (won) newTrophies.push(`كأس السوبر (الموسم ${career.seasonNumber})`);
    } else if (activeComp === 'league_cup') {
      if (won) {
        if (comp.leagueCupStage === 'qf') comp.leagueCupStage = 'sf';
        else if (comp.leagueCupStage === 'sf') comp.leagueCupStage = 'final';
        else if (comp.leagueCupStage === 'final') {
          comp.leagueCupStage = 'won';
          newTrophies.push(`كأس الرابطة (الموسم ${career.seasonNumber})`);
        }
      } else {
        comp.leagueCupStage = 'eliminated';
      }
    }

    const rawNextMatchday = career.matchday + 1;
    const seasonFinished = rawNextMatchday > 34;
    const nextMatchday = seasonFinished ? 1 : rawNextMatchday;
    const nextSeasonNumber = seasonFinished ? career.seasonNumber + 1 : career.seasonNumber;
    const nextWindow = computeTransferWindowForMatchday(nextMatchday);
    const finalComp = seasonFinished
      ? {
          leaguePlayed: 0,
          leaguePoints: 0,
          leagueWon: 0,
          leagueDraw: 0,
          leagueLost: 0,
          leagueRank: Math.max(1, Math.min(18, comp.leagueRank)),
          cupStage: 'qf' as const,
          superCupStage: 'available' as const,
          leagueCupStage: 'qf' as const,
        }
      : {
          ...comp,
          leaguePlayed: Math.min(34, comp.leaguePlayed),
        };
    const nextConf = Math.max(
      20,
      Math.min(100, career.boardConfidence + (won ? 7 : draw ? 1 : -6))
    );
    const nextSpirit = Math.max(
      20,
      Math.min(100, career.teamSpirit + (won ? 6 : draw ? 1 : -5))
    );

    const updatedSquad: ManagerPlayer[] = career.squad.map((p): ManagerPlayer => {
      const scoredBy = won && p.id === mvp?.id ? 1 : 0;
      const newVal = Math.max(
        90,
        Math.round(p.marketValue + (won ? 6 : -3) + scoredBy * 10)
      );
      return {
        ...p,
        stamina: seasonFinished ? 96 : Math.max(55, p.stamina - (p.starter ? 14 : 0)),
        goals: seasonFinished ? 0 : p.goals + scoredBy,
        yellowCard: false,
        redCard: false,
        marketValue: newVal,
        formScore: Math.max(4, Math.min(10, p.formScore + (won ? 1 : -1))),
      };
    });

    const offer = pickHarderClubOffer(career.clubId, nextConf, nextSpirit);
    const matchEntry: ManagerPerformanceEntry = {
      id: `perf-match-${Date.now()}`,
      kind: 'match',
      seasonNumber: career.seasonNumber,
      matchday: career.matchday,
      competition: activeComp,
      opponentNameAr: opponent.nameAr,
      opponentNameEn: opponent.nameEn,
      homeScore: hScore,
      awayScore: aScore,
      result: won ? 'W' : draw ? 'D' : 'L',
      weather: matchWeather,
      playStyle: career.playStyle,
      mvpName: isRtl ? mvp?.nameAr || '' : mvp?.nameEn || '',
      teamSpiritAfter: nextSpirit,
      boardConfidenceAfter: nextConf,
      ratingScore: Number(
        Math.min(10, Math.max(4.5, (won ? 8.3 : draw ? 6.9 : 5.6) + (hScore - aScore) * 0.35)).toFixed(1)
      ),
      summaryAr: `${won ? 'فوز' : draw ? 'تعادل' : 'هزيمة'} أمام ${opponent.nameAr} (${hScore} - ${aScore})`,
      summaryEn: `${won ? 'Win' : draw ? 'Draw' : 'Loss'} vs ${opponent.nameEn} (${hScore} - ${aScore})`,
      timestamp: Date.now(),
    };

    soundEngine.playCoin();
    onUpdateCareer({
      ...career,
      activeCompetition: activeComp,
      seasonNumber: nextSeasonNumber,
      matchday: nextMatchday,
      budget: career.budget + winBonus,
      teamSpirit: nextSpirit,
      boardConfidence: nextConf,
      secretTacticsCampActive: false,
      secretTrainingCampActive: false,
      opponentAnalysisActive: false,
      transferWindow: nextWindow,
      transfersSignedThisWindow:
        nextWindow !== career.transferWindow || seasonFinished
          ? 0
          : career.transfersSignedThisWindow,
      competitions: finalComp,
      trophies: newTrophies,
      squad: updatedSquad,
      performanceLog: [matchEntry, ...(career.performanceLog || [])].slice(0, 40),
      pendingClubOffer: offer,
    });

    setMatchPaused(false);
    setBreakOpen(false);
    setHalftimeOpen(false);
    setCrucialPrompt(null);
    setLastReport({
      homeScore: hScore,
      awayScore: aScore,
      mvpName: isRtl ? mvp?.nameAr || '' : mvp?.nameEn || '',
      budgetEarned: winBonus,
      pressAnswered: false,
    });
    setPressFreeInput('');
    setScreen('report');
    showToast(
      isRtl
        ? `انتهت المباراة! حصلت على +${winBonus} عملة مكافأة!`
        : `Match finished! Earned +${winBonus} coins!`
    );
  };

  // STEP 1 & 2: MANAGER ONBOARDING (Name Input -> Club Contract Offers)
  if (!career.onboardingCompleted) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-gradient-to-b from-[#070f23] via-[#09142b] to-[#060c1a] text-white"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-[#d4af37]/35 bg-[#0a1328]/95 px-4 py-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onExit();
            }}
            className="flex min-h-[36px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-black text-slate-200 hover:bg-white/15"
          >
            <ChevronRight className={`h-4 w-4 ${!isRtl ? 'rotate-180' : ''}`} />
            <span>{t.back}</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-black">
            <span
              className={`rounded-lg px-2.5 py-1 ${
                onboardingStep === 'name'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              1. {isRtl ? 'اسم المدير الفني' : 'Manager Name'}
            </span>
            <span className="text-slate-500">→</span>
            <span
              className={`rounded-lg px-2.5 py-1 ${
                onboardingStep === 'offers'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'bg-white/5 text-slate-400'
              }`}
            >
              2. {isRtl ? 'عروض الأندية' : 'Club Offers'}
            </span>
          </div>

          <div className="text-xs font-black text-[#f3d26b]">
            {isRtl ? 'بداية المسيرة التدريبية' : 'Manager Career Setup'}
          </div>
        </header>

        <div className="flex flex-1 items-center justify-center overflow-y-auto p-4">
          {onboardingStep === 'name' ? (
            <div className="w-full max-w-lg rounded-2xl border-2 border-[#d4af37]/60 bg-[#0b1328] p-6 space-y-5 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d4af37]/20 text-[#facc15]">
                  <UserCheck className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#f3d26b]">
                    {isRtl ? 'مرحباً بك في نمط المدير الفني' : 'Welcome to Manager Mode'}
                  </h2>
                  <p className="text-xs font-bold text-slate-300">
                    {isRtl
                      ? 'اكتب اسمك التدريبي لتصلك عروض الأندية المصرية الرسمية.'
                      : 'Enter your manager name to receive official Egyptian club offers.'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-black text-cyan-300">
                  {isRtl ? 'اسم المدير الفني:' : 'Manager Name:'}
                </label>
                <input
                  type="text"
                  value={managerNameInput}
                  onChange={(e) => setManagerNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && managerNameInput.trim().length >= 2) {
                      soundEngine.playClick();
                      setOnboardingStep('offers');
                    }
                  }}
                  placeholder={
                    isRtl ? 'مثال: كابتن حسام حسن...' : 'e.g. Coach Hossam...'
                  }
                  className="h-12 w-full rounded-xl border border-white/20 bg-black/55 px-4 text-sm font-black text-white outline-none focus:border-[#d4af37]"
                />
              </div>

              <button
                type="button"
                disabled={managerNameInput.trim().length < 2}
                onClick={() => {
                  soundEngine.playClick();
                  setOnboardingStep('offers');
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#d4af37] text-sm font-black text-[#07080b] shadow-lg transition hover:bg-[#f0cd5e] disabled:opacity-45"
              >
                <Briefcase className="h-4 w-4" />
                <span>
                  {isRtl ? 'عرض عروض الأندية المتاحة' : 'View Club Job Offers'}
                </span>
              </button>
            </div>
          ) : (
            <div className="w-full max-w-5xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d4af37]/45 bg-[#0b1328] px-4 py-3">
                <div>
                  <div className="text-sm font-black text-[#f3d26b]">
                    {isRtl
                      ? `عروض الأندية الصاعدة لـ كابتن ${managerNameInput.trim()}`
                      : `Starter Small-Club Offers for Coach ${managerNameInput.trim()}`}
                  </div>
                  <div className="text-xs font-bold text-slate-300">
                    {isRtl
                      ? 'ابدأ مسيرتك من الأندية الصغيرة والضعيفة وأثبت كفاءتك لتتلقى عروض الكبار لاحقاً'
                      : 'Start your career at an underdog club and earn big-club offers through results'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep('name')}
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-black text-slate-200 hover:bg-white/10"
                  >
                    {isRtl ? 'تعديل الاسم' : 'Edit Name'}
                  </button>
                  <span className="rounded-xl border border-amber-400/40 bg-amber-950/40 px-3 py-2 text-[11px] font-black text-amber-200">
                    🔒 {isRtl ? 'الكبار مقفلون بالبداية' : 'Big Clubs Locked Initially'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {MANAGER_INITIAL_OFFERS.map((offer) => {
                  const offerClub =
                    EGYPTIAN_CLUBS.find((c) => c.id === offer.clubId) ||
                    EGYPTIAN_CLUBS[EGYPTIAN_CLUBS.length - 1];
                  return (
                    <div
                      key={offer.clubId}
                      className="flex flex-col justify-between rounded-2xl border border-[#d4af37]/45 bg-[#0b142b] p-3.5 shadow-xl"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/70 shadow"
                              style={{
                                background: `linear-gradient(135deg, ${offerClub.primary}, ${offerClub.secondary})`,
                              }}
                            >
                              <Shield className="h-5 w-5 text-white" />
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-black text-white">
                                {isRtl ? offerClub.nameAr : offerClub.nameEn}
                              </div>
                              <div className="text-[11px] font-black text-[#f3d26b]">
                                OVR {offerClub.rating} ·{' '}
                                {isRtl
                                  ? `${offer.contractYears} مواسم`
                                  : `${offer.contractYears} yrs`}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] font-black text-emerald-300">
                            💰 {offer.offeredBudget}
                          </span>
                        </div>

                        <p className="text-[11px] font-bold text-slate-300 leading-relaxed">
                          {isRtl ? offer.pitchAr : offer.pitchEn}
                        </p>

                        <div className="rounded-xl border border-white/10 bg-black/40 px-2.5 py-2 text-[10px] font-bold text-cyan-200">
                          🎯 {isRtl ? offer.objectiveAr : offer.objectiveEn}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playVictory();
                          onResetCareer(offer.clubId, managerNameInput.trim());
                          showToast(
                            isRtl
                              ? `تم توقيع العقد مع ${offerClub.nameAr}! أهلاً بك يا كابتن ${managerNameInput.trim()}`
                              : `Signed with ${offerClub.nameEn}! Welcome Coach ${managerNameInput.trim()}`
                          );
                        }}
                        className="mt-3 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] active:scale-95"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {isRtl ? 'توقيع العقد وبدء القيادة' : 'Sign Contract & Start'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      onPointerMove={handleGlobalPointerMove}
      onPointerUp={handleGlobalPointerUp}
      onPointerCancel={handleGlobalPointerUp}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-gradient-to-b from-[#040924] via-[#06113a] to-[#04081d] text-white"
    >
      {/* SCREEN 1: MANAGER HUB (Manager Home mirroring Main Menu OR Fullscreen Sub-Section) */}
      {screen === 'hub' && (() => {
        const teamOvr = Math.round(
          starters.reduce((acc, p) => acc + p.rating, 0) / Math.max(1, starters.length)
        );
        const harmony = Math.round(
          career.teamSpirit * 0.65 +
            (starters.reduce((a, p) => a + p.sharpness, 0) / Math.max(1, starters.length)) * 0.35
        );
        const playedCount = career.competitions.leaguePlayed;
        const winRate =
          playedCount > 0 ? Math.round((career.competitions.leagueWon / playedCount) * 100) : 0;
        const activePreset = FORMATION_PRESETS[presetIdx] || FORMATION_PRESETS[0];

        if (section === 'home') {
          const currentLegend = LEGENDS[legendIdx];
          const prevLegend = LEGENDS[(legendIdx - 1 + LEGENDS.length) % LEGENDS.length];
          const nextLegend = LEGENDS[(legendIdx + 1) % LEGENDS.length];
          const selectedLegend =
            selectedLegendIdx !== null ? LEGENDS[selectedLegendIdx] : null;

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
              {/* Floodlit Pitch Turf Backdrop (Identical to Main Menu) */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 42%, rgba(16, 185, 129, 0.2), transparent 58%), radial-gradient(circle at 18% 76%, rgba(56, 189, 248, 0.14), transparent 45%), radial-gradient(circle at 86% 76%, rgba(234, 179, 8, 0.12), transparent 45%)',
                }}
              />
              <div
                className="pointer-events-none absolute inset-x-4 top-[14%] bottom-[22%] rounded-2xl border border-emerald-400/20 opacity-45"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, rgba(16, 185, 129, 0.08) 0 48px, rgba(6, 78, 59, 0.06) 48px 96px)',
                }}
              >
                <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/20" />
                <div className="absolute top-1/2 left-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
              </div>

              {/* TOP BAR MATCHING MAIN MENU */}
              <header className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1">
                    <Coins className="h-3.5 w-3.5 text-[#facc15]" />
                    <span className="font-display text-xs font-black text-[#f3d26b] tabular-nums sm:text-sm">
                      {career.budget.toLocaleString()}
                    </span>
                  </div>

                  <div className="hidden items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-950/55 px-2.5 py-1 sm:flex">
                    <Activity className="h-3.5 w-3.5 text-cyan-300" />
                    <span className="font-display text-xs font-black text-cyan-200 tabular-nums">
                      OVR {teamOvr}
                    </span>
                  </div>

                  <h1 className="truncate text-xs font-black tracking-tight text-white sm:text-sm">
                    {isRtl ? `المدير الفني · ${club.shortAr}` : `Manager · ${club.shortEn}`}
                  </h1>
                </div>

                {/* Center Segmented Nav Strip */}
                <nav
                  aria-label="Manager Navigation"
                  className="flex items-center gap-1 overflow-x-auto rounded-full border border-white/15 bg-white/10 p-1"
                >
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-black text-[#040924] shadow whitespace-nowrap">
                    {isRtl ? 'المدير الفني' : 'Manager Home'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setShowClubSwitcher(true);
                    }}
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/10 transition whitespace-nowrap"
                  >
                    <Building2 className="h-3.5 w-3.5 text-cyan-300" />
                    <span>{isRtl ? 'الأندية' : 'Clubs'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onExit();
                    }}
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-white/10 transition whitespace-nowrap"
                  >
                    <ChevronRight className={`h-3.5 w-3.5 text-[#facc15] ${!isRtl ? 'rotate-180' : ''}`} />
                    <span>{isRtl ? 'الرجوع لضربات الجزاء' : 'Back to Penalties'}</span>
                  </button>
                </nav>

                {/* Right Club & Spirit Pill */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="hidden items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-950/60 px-2.5 py-1 text-[11px] font-black text-emerald-200 tabular-nums md:flex">
                    <Flame className="h-3.5 w-3.5 text-emerald-300" />
                    <span>{harmony}%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setShowClubSwitcher(true);
                    }}
                    className="flex h-9 items-center gap-1.5 rounded-full border border-[#d4af37]/50 bg-black/50 px-3 text-xs font-extrabold text-[#f3d26b] hover:bg-[#d4af37]/20 transition whitespace-nowrap"
                  >
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-full border border-white/70"
                      style={{
                        background: `linear-gradient(135deg, ${club.primary}, ${club.secondary})`,
                      }}
                    >
                      <Shield className="h-3 w-3 text-white" />
                    </span>
                    <span className="hidden sm:inline">{isRtl ? club.shortAr : club.shortEn}</span>
                  </button>
                </div>
              </header>

              {/* CENTER SHOWCASE CAROUSEL ("الإعلانات" مثل كريستيانو ومارادونا ونجوم الكرة) */}
              <section
                onMouseEnter={() => setPausedLegendSlide(true)}
                onMouseLeave={() => setPausedLegendSlide(false)}
                className="relative z-10 my-auto flex w-full items-center justify-center gap-2.5 py-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedLegendIdx((legendIdx - 1 + LEGENDS.length) % LEGENDS.length);
                  }}
                  aria-label={isRtl ? prevLegend.nameAr : prevLegend.nameEn}
                  className="relative hidden h-[176px] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#08153f]/80 opacity-75 transition duration-500 hover:opacity-100 hover:border-cyan-400/50 lg:block xl:h-[196px] xl:w-36"
                >
                  <img
                    src={prevLegend.image}
                    alt={isRtl ? prevLegend.nameAr : prevLegend.nameEn}
                    decoding="async"
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#040924] via-[#040924]/35 to-transparent" />
                  <div className="absolute inset-x-2 bottom-2 text-start">
                    <div className="truncate text-[11px] font-black text-white">
                      {isRtl ? prevLegend.nameAr : prevLegend.nameEn}
                    </div>
                    <div className="text-[10px] font-bold text-cyan-300">OVR {prevLegend.ovr}</div>
                  </div>
                </button>

                <div
                  key={currentLegend.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedLegendIdx(legendIdx);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundEngine.playClick();
                      setSelectedLegendIdx(legendIdx);
                    }
                  }}
                  className="animate-fade-in relative flex h-[156px] w-full max-w-4xl cursor-pointer items-center justify-between overflow-hidden rounded-2xl border border-cyan-400/45 bg-gradient-to-r from-[#09184d]/95 via-[#10296e]/90 to-[#061136]/95 p-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.55)] transition hover:border-[#facc15]/80 sm:h-[182px] sm:p-3.5"
                >
                  <div
                    className="pointer-events-none absolute -top-12 end-24 h-48 w-64 rotate-12 rounded-full opacity-18"
                    style={{
                      background: `linear-gradient(135deg, ${currentLegend.accentFrom}, ${currentLegend.accentTo})`,
                    }}
                  />

                  <div className="relative h-full w-28 shrink-0 overflow-hidden rounded-xl border-2 border-[#facc15]/80 bg-[#050b21] shadow-2xl sm:w-36">
                    <img
                      src={currentLegend.image}
                      alt={isRtl ? currentLegend.nameAr : currentLegend.nameEn}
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

                  <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col justify-between px-3 sm:px-5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                          <span className="text-[11px] font-black tracking-wide text-cyan-300">
                            {isRtl ? currentLegend.titleAr : currentLegend.titleEn}
                          </span>
                        </div>
                        <span className="rounded-md border border-[#facc15]/35 bg-black/40 px-2 py-0.5 text-[10px] font-bold text-[#f3d26b]">
                          {isRtl ? currentLegend.originAr : currentLegend.originEn}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <h2 className="truncate text-lg font-black text-white sm:text-2xl">
                          {isRtl ? currentLegend.nameAr : currentLegend.nameEn}
                        </h2>
                        <span className="hidden shrink-0 rounded-full border border-cyan-300/35 bg-cyan-400/15 px-2.5 py-0.5 text-[10px] font-extrabold text-cyan-200 sm:inline-block">
                          {t.legendProfileHint}
                        </span>
                      </div>

                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed font-medium text-slate-200 sm:line-clamp-3 sm:text-xs">
                        {isRtl ? currentLegend.infoAr : currentLegend.infoEn}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-bold text-slate-200 sm:text-[11px]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: club.primary }}
                        />
                        <span className="truncate font-black text-white">
                          {isRtl ? club.shortAr : club.shortEn}
                        </span>
                        <span className="text-[#facc15]">VS</span>
                        <span className="truncate">
                          {isRtl ? opponent.shortAr : opponent.shortEn}
                        </span>
                      </div>

                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex shrink-0 items-center gap-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setLegendIdx((prev) => (prev - 1 + LEGENDS.length) % LEGENDS.length);
                          }}
                          aria-label="Prev"
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white hover:bg-white/15"
                        >
                          {isRtl ? (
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
                                setLegendIdx(idx);
                              }}
                              aria-label={leg.nameEn}
                              className={`h-1.5 rounded-full transition-all duration-300 ${
                                idx === legendIdx
                                  ? 'w-5 bg-cyan-300'
                                  : 'w-1.5 bg-white/30 hover:bg-white/60'
                              }`}
                            />
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setLegendIdx((prev) => (prev + 1) % LEGENDS.length);
                          }}
                          aria-label="Next"
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white hover:bg-white/15"
                        >
                          {isRtl ? (
                            <ChevronLeft className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedLegendIdx((legendIdx + 1) % LEGENDS.length);
                  }}
                  aria-label={isRtl ? nextLegend.nameAr : nextLegend.nameEn}
                  className="relative hidden h-[176px] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#08153f]/80 opacity-75 transition duration-500 hover:opacity-100 hover:border-cyan-400/50 lg:block xl:h-[196px] xl:w-36"
                >
                  <img
                    src={nextLegend.image}
                    alt={isRtl ? nextLegend.nameAr : nextLegend.nameEn}
                    decoding="async"
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#040924] via-[#040924]/35 to-transparent" />
                  <div className="absolute inset-x-2 bottom-2 text-start">
                    <div className="truncate text-[11px] font-black text-white">
                      {isRtl ? nextLegend.nameAr : nextLegend.nameEn}
                    </div>
                    <div className="text-[10px] font-bold text-cyan-300">OVR {nextLegend.ovr}</div>
                  </div>
                </button>
              </section>

              {/* BOTTOM MANAGER CHOICES DOCK (IDENTICAL VISUAL SPIRIT TO MAIN MENU) */}
              <footer className="relative z-10 mx-auto w-full max-w-6xl">
                <div dir="ltr" className="grid grid-cols-6 items-end gap-1.5 sm:gap-2.5">
                  {/* 1. Market */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      navigateManagerSection('market', isRtl ? 'الميركاتو' : 'Market');
                    }}
                    className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
                  >
                    <span className="mb-1 max-w-full truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-amber-200 sm:px-2 sm:text-[10px]">
                      {currentWindow === 'closed'
                        ? isRtl
                          ? 'مغلق'
                          : 'Closed'
                        : isRtl
                        ? 'مفتوح'
                        : 'Open'}
                    </span>
                    <div className="flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#334155] to-[#0f172a] border border-[#d4af37]/40 shadow-[0_8px_22px_rgba(15,23,42,0.5)] transition group-hover:brightness-110 sm:h-13">
                      <Coins className="h-5 w-5 text-[#f3d26b] sm:h-6 sm:w-6" />
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                      {isRtl ? 'الميركاتو' : 'Market'}
                    </span>
                    <span className="hidden truncate text-[10px] font-semibold text-amber-200/80 sm:block">
                      {isRtl ? 'تفاوض وصفقات' : 'Transfers'}
                    </span>
                  </button>

                  {/* 2. Harmony & Performance (Separated from Lineup!) */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      navigateManagerSection(
                        'performance',
                        isRtl ? 'التناغم وأداء الفريق' : 'Harmony & Performance'
                      );
                    }}
                    className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
                  >
                    <span className="mb-1 max-w-full truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-lime-200 tabular-nums sm:px-2 sm:text-[10px]">
                      {harmony}% · {winRate}%
                    </span>
                    <div className="flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#a3e635] to-[#16a34a] shadow-[0_8px_22px_rgba(132,204,22,0.3)] transition group-hover:brightness-110 sm:h-13">
                      <TrendingUp className="h-5 w-5 text-white sm:h-6 sm:w-6" />
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                      {isRtl ? 'التناغم والأداء' : 'Harmony'}
                    </span>
                    <span className="hidden truncate text-[10px] font-semibold text-slate-300 sm:block">
                      {isRtl ? `سجل ${career.performanceLog?.length ?? 0}` : 'Stats & Log'}
                    </span>
                  </button>

                  {/* 3. Training */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      navigateManagerSection('training', isRtl ? 'التدريب' : 'Training');
                    }}
                    className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
                  >
                    <span className="mb-1 max-w-full truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 tabular-nums sm:px-2 sm:text-[10px]">
                      {career.restDaysRemaining > 0
                        ? `${career.restDaysRemaining}d`
                        : isRtl
                        ? 'تقسيمة'
                        : 'Scrimmage'}
                    </span>
                    <div className="flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#fbbf24] to-[#d97706] shadow-[0_8px_22px_rgba(245,158,11,0.32)] transition group-hover:brightness-110 sm:h-13">
                      <Dumbbell className="h-5 w-5 text-white sm:h-6 sm:w-6" />
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                      {isRtl ? 'التدريب' : 'Training'}
                    </span>
                    <span className="hidden truncate text-[10px] font-semibold text-amber-200/80 sm:block">
                      {isRtl ? 'ملعب التدريب' : 'Drills'}
                    </span>
                  </button>

                  {/* 4. Tactics (Separated on its own!) */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      navigateManagerSection('tactics', isRtl ? 'التكتيكات' : 'Tactics');
                    }}
                    className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
                  >
                    <span className="mb-1 max-w-full truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-sky-200 sm:px-2 sm:text-[10px]">
                      {career.passingStyle === 'one_touch'
                        ? isRtl
                          ? 'لمسة واحدة'
                          : '1-Touch'
                        : career.playStyle}
                    </span>
                    <div className="flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#38bdf8] to-[#2563eb] shadow-[0_8px_22px_rgba(37,99,235,0.35)] transition group-hover:brightness-110 sm:h-13">
                      <Cpu className="h-5 w-5 text-white sm:h-6 sm:w-6" />
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                      {isRtl ? 'التكتيكات' : 'Tactics'}
                    </span>
                    <span className="hidden truncate text-[10px] font-semibold text-sky-200/80 sm:block">
                      {isRtl ? 'خطة وأوامر' : 'Instructions'}
                    </span>
                  </button>

                  {/* 5. Lineup (Opens Landscape PES Squad Screen) */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      navigateManagerSection('lineup', isRtl ? 'التشكيلة' : 'Lineup');
                    }}
                    className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
                  >
                    <span className="mb-1 max-w-full truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-purple-200 tabular-nums sm:px-2 sm:text-[10px]">
                      {activePreset.id} · OVR {teamOvr}
                    </span>
                    <div className="flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#c026d3] to-[#be123c] shadow-[0_8px_22px_rgba(190,18,60,0.32)] transition group-hover:brightness-110 sm:h-13">
                      <Users className="h-5 w-5 text-white sm:h-6 sm:w-6" />
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                      {isRtl ? 'التشكيلة' : 'Lineup'}
                    </span>
                    <span className="hidden truncate text-[10px] font-semibold text-slate-300 sm:block">
                      {isRtl ? 'اللاعبون والبدلاء' : 'Squad & Bench'}
                    </span>
                  </button>

                  {/* 6. Physical Bottom-Right: Fixture Card + Skip + Start Match */}
                  <div className="relative flex flex-col items-stretch">
                    <div
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className="mb-1 flex items-center justify-between gap-1 rounded-xl border border-cyan-300/45 bg-[#071538]/95 px-2 py-1 shadow-md"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[8.5px] font-black text-[#facc15]">
                          {isRtl ? `جولة ${career.matchday}/34` : `MD ${career.matchday}/34`}
                        </div>
                        <div className="truncate text-[9.5px] font-black text-white">
                          {isRtl
                            ? `${club.shortAr} VS ${opponent.shortAr}`
                            : `${club.shortEn} VS ${opponent.shortEn}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSkipMatch(activeSequentialComp)}
                        title={isRtl ? 'تخطي المباراة' : 'Skip Match'}
                        className="flex shrink-0 items-center gap-0.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black text-[#facc15] hover:bg-amber-500/35"
                      >
                        <FastForward className="h-2.5 w-2.5" />
                        <span>{isRtl ? 'تخطي' : 'Skip'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartMatch(activeSequentialComp)}
                      className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
                    >
                      <div className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-[#22d3ee] to-[#0284c7] shadow-[0_8px_22px_rgba(34,211,238,0.38)] transition group-hover:brightness-110 sm:h-13">
                        <Play className="h-5 w-5 fill-white text-white sm:h-6 sm:w-6" />
                      </div>
                      <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                        {t.startMatchBtn}
                      </span>
                      <span className="hidden truncate text-[10px] font-semibold text-cyan-200/85 sm:block">
                        {isRtl
                          ? `${club.shortAr} VS ${opponent.shortAr}`
                          : `${club.shortEn} VS ${opponent.shortEn}`}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Quiet Manager Attribution Line */}
                <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-400">
                  <span>
                    <strong className="text-[#f3d26b]">النبراوي · Nabraawy</strong> ·{' '}
                    {isRtl ? 'المدير الفني' : 'Manager Career'}
                  </span>
                  <span className="tabular-nums">
                    {isRtl
                      ? `الموسم ${career.seasonNumber} · المركز #${career.competitions.leagueRank}`
                      : `Season ${career.seasonNumber} · Rank #${career.competitions.leagueRank}`}
                  </span>
                </div>
              </footer>

              {/* FULL-SCREEN LEGEND DETAIL PAGE ON CLICKING ANY SHOWCASE CARD */}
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
                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedLegendIdx(null);
                      }}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-600 px-4 text-xs font-black text-white shadow-lg"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>{t.back}</span>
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

                  <div className="relative z-10 mx-auto my-auto grid h-full max-h-[calc(100dvh-5rem)] w-full max-w-6xl grid-cols-12 gap-4 py-2">
                    <div className="col-span-5 flex h-full items-center justify-center sm:col-span-4">
                      <div className="relative h-full max-h-[380px] w-full overflow-hidden rounded-2xl border-2 border-[#facc15] bg-[#060c20] shadow-2xl">
                        <img
                          src={selectedLegend.image}
                          alt={isRtl ? selectedLegend.nameAr : selectedLegend.nameEn}
                          decoding="async"
                          className="h-full w-full object-cover object-top"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/25" />
                        <div className="absolute top-3 start-3 flex items-center gap-1.5 rounded-xl bg-[#facc15] px-3 py-1 text-sm font-black text-[#040924] tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          <span>OVR {selectedLegend.ovr}</span>
                        </div>
                      </div>
                    </div>

                    <div className="col-span-7 flex flex-col justify-between overflow-y-auto rounded-2xl border border-white/15 bg-black/45 p-4 sm:col-span-8 sm:p-5">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-950/60 px-2.5 py-1 text-xs font-black text-cyan-200">
                          <Sparkles className="h-3.5 w-3.5" />
                          {isRtl ? selectedLegend.titleAr : selectedLegend.titleEn}
                        </span>
                        <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
                          {isRtl ? selectedLegend.nameAr : selectedLegend.nameEn}
                        </h2>
                        <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
                          {isRtl ? selectedLegend.infoAr : selectedLegend.infoEn}
                        </p>
                        <ul className="mt-3 space-y-1.5">
                          {(isRtl ? selectedLegend.highlightsAr : selectedLegend.highlightsEn).map(
                            (item, idx) => (
                              <li
                                key={idx}
                                className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-100"
                              >
                                <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                                <span>{item}</span>
                              </li>
                            )
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        }

        // FULLSCREEN PURE PES LANDSCAPE LINEUP (Ref Image 2: Pure Black + Blue Side Wings + Center Emerald Pitch ONLY!)
        if (section === 'lineup') {
          return (
            <div
              dir="ltr"
              className="relative flex h-full w-full items-stretch justify-center overflow-hidden bg-[#020409] px-2 py-1.5 sm:px-4"
            >
              {/* Royal-Blue Geometric Side Chevrons (Left & Right) */}
              <div
                className="pointer-events-none absolute -left-8 top-[16%] h-[58%] w-[24%] -skew-x-12 opacity-90"
                style={{
                  background:
                    'linear-gradient(135deg, #06143d 0%, #0e3088 58%, rgba(6,20,61,0.08) 100%)',
                }}
              />
              <div
                className="pointer-events-none absolute -right-6 top-[22%] h-[54%] w-[24%] -skew-x-12 opacity-90"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(6,20,61,0.12) 0%, #0d2b7a 58%, #1644b8 100%)',
                }}
              />

              {/* LEFT FLANK: Circular Club Crest, White Shirt Button, Formation Pill + Green Bottom-Left Back Button */}
              <div className="relative z-30 flex w-[92px] shrink-0 flex-col items-start justify-between py-2 sm:w-[120px]">
                <div className="flex flex-col items-start gap-2.5">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/90 shadow-xl"
                    style={{
                      background: `linear-gradient(135deg, ${club.primary}, ${club.secondary})`,
                    }}
                  >
                    <Shield className="h-5 w-5 text-white" />
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setBenchDrawerOpen((v) => !v);
                    }}
                    title={isRtl ? 'قائمة البدلاء (5)' : 'Bench Subs (5)'}
                    className={`relative flex h-11 w-11 items-center justify-center rounded-xl border-2 shadow-xl transition active:scale-95 ${
                      benchDrawerOpen
                        ? 'border-[#facc15] bg-[#d4af37] text-[#07080b]'
                        : 'border-white/85 bg-white text-[#1d4ed8] hover:border-[#facc15]'
                    }`}
                  >
                    <Shirt className="h-5 w-5" />
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-black text-white shadow">
                      {bench.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCycleFormationPreset}
                    className="rounded-lg border border-white/25 bg-black/75 px-2.5 py-1 text-[10px] font-black text-[#facc15] shadow hover:border-[#facc15]"
                  >
                    {activePreset.id}
                  </button>
                </div>

                {/* Green Bottom-Left Back Button */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    navigateManagerSection('home', isRtl ? 'المدير الفني' : 'Manager Home');
                  }}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-600 px-3.5 py-1.5 text-xs font-black text-white shadow-[0_6px_22px_rgba(16,185,129,0.5)] hover:brightness-110 active:scale-95"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{isRtl ? 'العودة' : 'Back'}</span>
                </button>
              </div>

              {/* CENTER: WIDE LANDSCAPE-FITTED DARK-EMERALD PITCH (ZERO ADS, ZERO CLUTTER) */}
              <div className="relative z-10 flex h-full flex-1 max-w-[760px] flex-col">
                <div
                  ref={pitchBoardRef}
                  onClick={handlePitchTapMove}
                  className="relative h-full w-full overflow-hidden rounded-xl border border-emerald-400/30 bg-gradient-to-b from-[#04180c] via-[#072614] to-[#04140a] shadow-[0_18px_50px_rgba(0,0,0,0.88)]"
                >
                  {/* Crisp Dark-Emerald Pitch Markings */}
                  <div
                    className="pointer-events-none absolute inset-3 rounded border border-white/25"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0 36px, transparent 36px 72px)',
                    }}
                  >
                    <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/25" />
                    <div className="absolute top-1/2 left-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
                    <div className="absolute top-0 left-1/2 h-14 w-44 -translate-x-1/2 border border-t-0 border-white/30" />
                    <div className="absolute bottom-0 left-1/2 h-14 w-44 -translate-x-1/2 border border-b-0 border-white/30" />
                  </div>

                  {/* Subtle Tap-to-Move Guidance Pill when a starter is tapped */}
                  {moveSelectId && (
                    <div className="pointer-events-none absolute top-2.5 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#facc15]/60 bg-black/80 px-3 py-1 text-[10px] font-black text-[#facc15] shadow-lg whitespace-nowrap">
                      {isRtl
                        ? 'اضغط في أي مكان بالملعب أو على لاعب آخر للنقل والتبديل'
                        : 'Tap anywhere on pitch or another player to move/swap'}
                    </div>
                  )}

                  {/* Bottom-Left Pitch (+) Free Move Toggle Circle */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playClick();
                      setLineupEditUnlocked((u) => !u);
                      showToast(
                        !lineupEditUnlocked
                          ? isRtl
                            ? 'تم فتح تحريك اللاعبين'
                            : 'Free move unlocked'
                          : isRtl
                          ? 'تم تثبيت التشكيلة'
                          : 'Lineup locked'
                      );
                    }}
                    title={
                      lineupEditUnlocked
                        ? isRtl
                          ? 'تحريك حر مفعّل'
                          : 'Free move active'
                        : isRtl
                        ? 'فتح التحريك'
                        : 'Unlock move'
                    }
                    className={`absolute bottom-3 left-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border-2 shadow-xl transition active:scale-95 ${
                      lineupEditUnlocked
                        ? 'border-emerald-300 bg-emerald-400 text-[#052312]'
                        : 'border-white/75 bg-[#0a1324]/90 text-white hover:border-[#facc15]'
                    }`}
                  >
                    {lineupEditUnlocked ? (
                      <Move className="h-4 w-4" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {/* Slide-in 5-Player Bench Drawer */}
                  {benchDrawerOpen && (
                    <div
                      dir={isRtl ? 'rtl' : 'ltr'}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-y-4 left-3 z-40 flex w-[235px] flex-col gap-1.5 overflow-y-auto rounded-2xl border border-[#d4af37]/60 bg-[#081022]/96 p-2.5 shadow-2xl backdrop-blur-md sm:w-[255px]"
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                        <span className="flex items-center gap-1.5 text-[11px] font-black text-[#f3d26b]">
                          <Users className="h-3.5 w-3.5 text-cyan-300" />
                          {isRtl ? `دكة البدلاء (${bench.length})` : `Substitutes (${bench.length})`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setBenchDrawerOpen(false)}
                          className="rounded p-0.5 text-slate-300 hover:bg-white/10"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-1 flex-col gap-1.5">
                        {bench.map((p) => (
                          <div
                            key={p.id}
                            ref={(el) => {
                              benchRefs.current[p.id] = el;
                            }}
                            onPointerDown={(e) => startDragPlayer(e, p)}
                            className="cursor-grab select-none rounded-xl border border-white/15 bg-[#101c38] p-2 touch-none hover:border-[#facc15] active:cursor-grabbing"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black ${getPosBadgeClass(
                                    p.position
                                  )}`}
                                >
                                  {p.position}
                                </span>
                                <span className="truncate text-[11px] font-black text-white">
                                  {isRtl ? p.nameAr : p.nameEn}
                                </span>
                              </div>
                              <span className="text-[10px] font-black text-[#facc15] tabular-nums">
                                {p.rating}
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <div className="flex flex-1 items-center gap-1.5">
                                <span className="text-[9px] font-black text-emerald-300 tabular-nums">
                                  {p.stamina}%
                                </span>
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/55">
                                  <div
                                    className="h-full rounded-full bg-emerald-400"
                                    style={{ width: `${p.stamina}%` }}
                                  />
                                </div>
                              </div>
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={() => handleSwapBenchWithSelected(p)}
                                className="rounded-lg bg-emerald-500/25 px-2 py-0.5 text-[9px] font-black text-emerald-200 hover:bg-emerald-500/40"
                              >
                                {isRtl ? 'إشراك' : 'Sub In'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 11 Club Starter Cards on the Pitch (Zero-Lag GPU translate3d Drag + Tap-to-Move) */}
                  {starters.map((player) => {
                    const isSelected = moveSelectId === player.id;
                    return (
                      <div
                        key={player.id}
                        ref={(el) => {
                          starterCardRefs.current[player.id] = el;
                        }}
                        style={{
                          left: `${player.pitchX}%`,
                          top: `${player.pitchY}%`,
                        }}
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => startDragPlayer(e, player)}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 select-none touch-none transition-[left,top] duration-150 ease-out ${
                          lineupEditUnlocked
                            ? 'cursor-grab active:cursor-grabbing'
                            : 'cursor-pointer'
                        } ${isSelected ? 'z-30 scale-110' : 'z-10'}`}
                      >
                        <div
                          className={`relative flex w-[52px] flex-col overflow-hidden rounded-lg border-2 shadow-[0_6px_14px_rgba(0,0,0,0.72)] sm:w-[62px] ${
                            isSelected
                              ? 'border-[#facc15] bg-gradient-to-b from-[#1d2e56] to-[#0a1326] ring-2 ring-[#facc15]/60'
                              : 'border-[#d4af37]/75 bg-gradient-to-b from-[#13203d] to-[#091122]'
                          }`}
                        >
                          <div className="flex items-center justify-between px-1 pt-0.5 text-[8px] font-black leading-none">
                            <span className="text-cyan-200">{player.position}</span>
                            <span className="text-[#facc15] tabular-nums">{player.rating}</span>
                          </div>

                          <div className="flex items-center justify-center py-0.5">
                            <div
                              className="flex h-5 w-5 items-center justify-center rounded-full border border-white/75 text-[9.5px] font-black text-white shadow sm:h-6 sm:w-6"
                              style={{
                                backgroundColor:
                                  player.position === 'GK' ? '#a855f7' : club.primary,
                              }}
                            >
                              {player.number}
                            </div>
                          </div>

                          <div className="w-full truncate bg-black/85 px-1 py-0.5 text-center text-[8px] font-black text-white sm:text-[8.5px]">
                            {isRtl
                              ? player.nameAr.split(' ').slice(-1)[0]
                              : player.nameEn.split(' ').slice(-1)[0]}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT FLANK: CLEAN BLACK + ROYAL BLUE CHEVRON GRAPHIC ONLY (MATCHING REF IMAGE 2) */}
              <div className="relative z-10 hidden w-[92px] shrink-0 sm:block sm:w-[120px]" />
            </div>
          );
        }

        // FULLSCREEN SUB-PAGES (Tactics, Training, Harmony/Performance, Market)
        return (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#060c1a]">
            <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-16 sm:p-4 sm:pb-16">
              {/* Compact Fullscreen Section Title Bar (NO WE/Banque Misr Ads) */}
              <div className="mx-auto mb-3 flex max-w-6xl items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <h2 className="text-sm font-black text-[#f3d26b] sm:text-base">
                  {section === 'tactics'
                    ? isRtl
                      ? 'التكتيكات وتعليمات اللاعبين'
                      : 'Tactics & Player Instructions'
                    : section === 'training'
                    ? isRtl
                      ? 'مركز التدريب والاستشفاء'
                      : 'Training & Recovery'
                    : section === 'performance'
                    ? isRtl
                      ? 'التناغم وأداء الفريق'
                      : 'Team Harmony & Performance'
                    : isRtl
                    ? 'سوق الانتقالات (الميركاتو)'
                    : 'Transfer Market'}
                </h2>
                <div className="flex items-center gap-2 text-[11px] font-black text-slate-300">
                  <span className="rounded-lg bg-black/45 px-2.5 py-1 text-[#f3d26b] tabular-nums">
                    💰 {career.budget}
                  </span>
                </div>
              </div>

          {/* SECTION 2: TEAM TACTICS, INDIVIDUAL INSTRUCTIONS & PLAYER DIALOGUE */}
          {section === 'tactics' && (
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="space-y-3 rounded-2xl border border-white/15 bg-[#0c1428] p-3.5 lg:col-span-5">
                {/* Dedicated Manager Role Card */}
                <div className="rounded-xl border border-[#d4af37]/45 bg-[#101c38] p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-black text-[#f3d26b]">
                      <ShieldCheck className="h-4 w-4" />
                      {isRtl
                        ? `دورك كمدير فني: ${career.managerName || 'المدير الفني'}`
                        : `Manager Role: ${career.managerName || 'Head Coach'}`}
                    </span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                      {isRtl ? club.shortAr : club.shortEn}
                    </span>
                  </div>
                  <p className="text-[10px] font-bold text-slate-300">
                    {isRtl
                      ? 'قيادة التكتيك، تحديد أسلوب التمرير، وتوجيه كل لاعب بمهمة فردية تنفذ في الماتش والتدريب.'
                      : 'Direct team shape, passing tempo, and assign individual player roles executed in matches & training.'}
                  </p>
                </div>

                <div className="text-xs font-black text-[#f3d26b]">
                  {isRtl ? 'التعليمات التكتيكية للفريق' : 'Team Tactical Setup'}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['balanced', isRtl ? 'توازن ذكي' : 'Balanced'],
                      ['pressing', isRtl ? 'ضغط عالي' : 'High Press'],
                      ['counter', isRtl ? 'مرتدات سريعة' : 'Counter Attack'],
                      ['defensive', isRtl ? 'دفاع متماسك' : 'Compact Defense'],
                    ] as [ManagerPlayStyle, string][]
                  ).map(([st, lbl]) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateCareer({ ...career, playStyle: st });
                      }}
                      className={`min-h-[36px] rounded-xl border px-2 text-xs font-black transition ${
                        career.playStyle === st
                          ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                          : 'border-white/15 bg-black/35 text-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {/* Attacking Width & Tempo Controls (Moved from Lineup into Tactics Tab) */}
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-black">
                  {(
                    [
                      ['narrow', isRtl ? 'انتشار ضيق' : 'Narrow'],
                      ['balanced', isRtl ? 'انتشار متوازن' : 'Balanced Width'],
                      ['wider', isRtl ? 'فتح الملعب' : 'Much Wider'],
                    ] as const
                  ).map(([wk, wl]) => (
                    <button
                      key={wk}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateCareer({ ...career, pitchWidth: wk });
                      }}
                      className={`rounded-lg border py-1.5 ${
                        (career.pitchWidth || 'balanced') === wk
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                          : 'border-white/10 bg-black/35 text-slate-300'
                      }`}
                    >
                      {wl}
                    </button>
                  ))}
                </div>

                {/* Passing Style & Tempo Control */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-black">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateCareer({ ...career, passingStyle: 'mixed' });
                    }}
                    className={`rounded-lg border py-1.5 ${
                      (career.passingStyle || 'mixed') === 'mixed'
                        ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                        : 'border-white/10 bg-black/30 text-slate-400'
                    }`}
                  >
                    {isRtl ? 'تمرير متنوع' : 'Mixed Passing'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateCareer({ ...career, passingStyle: 'one_touch' });
                    }}
                    className={`rounded-lg border py-1.5 ${
                      career.passingStyle === 'one_touch'
                        ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200'
                        : 'border-white/10 bg-black/30 text-slate-400'
                    }`}
                  >
                    {isRtl ? 'لمسة واحدة في منطقتهم' : '1-Touch Zone Pass'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-black">
                  {(
                    [
                      ['calm', isRtl ? 'ريتم هادئ' : 'Calm Tempo'],
                      ['balanced', isRtl ? 'ريتم متزن' : 'Normal Tempo'],
                      ['fast', isRtl ? 'ريتم سريع' : 'Fast Tempo'],
                    ] as const
                  ).map(([tKey, tLabel]) => (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateCareer({ ...career, tempo: tKey });
                      }}
                      className={`rounded-lg border py-1 ${
                        (career.tempo || 'calm') === tKey
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/10 bg-black/30 text-slate-400'
                      }`}
                    >
                      {tLabel}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[11px] font-black">
                  {(
                    [
                      ['cautious', isRtl ? 'حذر' : 'Cautious'],
                      ['balanced', isRtl ? 'متزن' : 'Balanced'],
                      ['attacking', isRtl ? 'هجومي' : 'Attacking'],
                    ] as [ManagerCareerState['teamMentality'], string][]
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateCareer({ ...career, teamMentality: m })}
                      className={`rounded-lg border py-1.5 ${
                        career.teamMentality === m
                          ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                          : 'border-white/10 bg-black/30 text-slate-400'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px] font-black">
                  <div className="space-y-1">
                    <div className="text-slate-300">
                      {isRtl ? 'خط الدفاع:' : 'Defensive Line:'}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['deep', isRtl ? 'متراجع' : 'Deep'],
                          ['normal', isRtl ? 'متوازن' : 'Normal'],
                          ['high', isRtl ? 'متقدم' : 'High'],
                        ] as [ManagerCareerState['defensiveLine'], string][]
                      ).map(([dl, lbl]) => (
                        <button
                          key={dl}
                          type="button"
                          onClick={() => onUpdateCareer({ ...career, defensiveLine: dl })}
                          className={`rounded-lg border py-1 ${
                            career.defensiveLine === dl
                              ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                              : 'border-white/10 bg-black/30 text-slate-400'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-slate-300">
                      {isRtl ? 'كثافة الضغط:' : 'Pressing:'}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['low', isRtl ? 'منخفض' : 'Low'],
                          ['medium', isRtl ? 'متوسط' : 'Mid'],
                          ['gegenpress', isRtl ? 'شامل' : 'High'],
                        ] as [ManagerCareerState['pressingIntensity'], string][]
                      ).map(([pr, lbl]) => (
                        <button
                          key={pr}
                          type="button"
                          onClick={() => onUpdateCareer({ ...career, pressingIntensity: pr })}
                          className={`rounded-lg border py-1 ${
                            career.pressingIntensity === pr
                              ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200'
                              : 'border-white/10 bg-black/30 text-slate-400'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-2.5">
                  <div className="mb-1.5 text-xs font-black text-cyan-300">
                    {isRtl ? 'اختر لاعباً لتوجيهه ومحادثته:' : 'Select Player:'}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-[115px] overflow-y-auto">
                    {career.squad.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlayerId(p.id)}
                        className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          selectedPlayer?.id === p.id
                            ? 'border-[#d4af37] bg-[#d4af37]/20 text-[#f3d26b]'
                            : 'border-white/10 bg-black/35 text-slate-200'
                        }`}
                      >
                        <span>{isRtl ? p.nameAr : p.nameEn}</span>
                        {p.pendingQuestion && (
                          <span className="h-2 w-2 rounded-full bg-amber-400" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedPlayer && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1 sm:grid-cols-3">
                    {(
                      [
                        ['join_attack', isRtl ? 'تقدم للهجوم' : 'Join Attack'],
                        ['stay_back', isRtl ? 'اثبت بالخلف' : 'Stay Back'],
                        ['press_high', isRtl ? 'ضغط متواصل' : 'Press High'],
                        ['tight_mark', isRtl ? 'رقابة لصيقة' : 'Tight Mark'],
                        ['ease_tackles', isRtl ? 'تجنب الإنذارات' : 'Ease Tackles'],
                      ] as [ManagerPlayerInstruction, string][]
                    ).map(([ins, lbl]) => (
                      <button
                        key={ins}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onUpdateCareer({
                            ...career,
                            squad: career.squad.map((p): ManagerPlayer =>
                              p.id === selectedPlayer.id
                                ? { ...p, instruction: ins }
                                : p
                            ),
                          });
                        }}
                        className={`rounded-lg border px-2 py-1.5 text-[10px] font-black ${
                          selectedPlayer.instruction === ins
                            ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200'
                            : 'border-white/10 bg-black/30 text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#0c1428] p-3.5 lg:col-span-7">
                {selectedPlayer && (
                  <div className="space-y-1.5 border-b border-white/10 pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-black text-white">
                          💬 {isRtl ? selectedPlayer.nameAr : selectedPlayer.nameEn} (#
                          {selectedPlayer.number})
                        </div>
                        <div className="text-[11px] font-bold text-slate-300">
                          {selectedPlayer.position} ·{' '}
                          {isRtl
                            ? `الروح: ${selectedPlayer.morale}%`
                            : `Morale: ${selectedPlayer.morale}%`}{' '}
                          ·{' '}
                          {isRtl
                            ? `الجاهزية: ${selectedPlayer.sharpness}%`
                            : `Sharpness: ${selectedPlayer.sharpness}%`}
                        </div>
                      </div>
                      {!selectedPlayer.pendingQuestion && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateCareer({
                              ...career,
                              squad: career.squad.map((p): ManagerPlayer =>
                                p.id === selectedPlayer.id
                                  ? {
                                      ...p,
                                      pendingQuestion: buildQuestionForPlayer(p),
                                    }
                                  : p
                              ),
                            });
                          }}
                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-black text-amber-300"
                        >
                          {isRtl ? 'طلب رأي اللاعب' : 'Ask Player'}
                        </button>
                      )}
                    </div>
                    {(selectedPlayer.lastReplyAr || selectedPlayer.lastReplyEn) && (
                      <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/35 px-2.5 py-1.5 text-[11px] font-bold text-emerald-100">
                        🗣️ {isRtl ? selectedPlayer.lastReplyAr : selectedPlayer.lastReplyEn}
                      </div>
                    )}
                  </div>
                )}

                {selectedPlayer?.pendingQuestion && (
                  <div className="rounded-xl border border-amber-400/55 bg-amber-950/35 p-3 space-y-2">
                    <div className="text-xs font-black text-[#f3d26b]">
                      🗣️{' '}
                      {isRtl
                        ? selectedPlayer.pendingQuestion.promptAr
                        : selectedPlayer.pendingQuestion.promptEn}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {selectedPlayer.pendingQuestion.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            handleAnswerQuickQuestion(selectedPlayer, opt)
                          }
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-start text-[11px] font-bold text-white hover:border-[#d4af37]"
                        >
                          {isRtl ? opt.labelAr : opt.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex-1 space-y-1.5 overflow-y-auto rounded-xl border border-white/10 bg-black/45 p-2.5 max-h-[180px] min-h-[120px]">
                  {career.chatLog.slice(-6).map((c) => (
                    <div
                      key={c.id}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        c.sender === 'manager'
                          ? 'ms-5 border border-sky-400/35 bg-sky-950/50 text-sky-100'
                          : 'me-5 border border-[#d4af37]/35 bg-[#d4af37]/12 text-amber-100'
                      }`}
                    >
                      <span className="text-[10px] text-slate-400 block">
                        {isRtl ? c.authorNameAr : c.authorNameEn}
                      </span>
                      {isRtl ? c.textAr : c.textEn}
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#f3d26b] shrink-0" />
                  <input
                    type="text"
                    value={dialogueInput}
                    onChange={(e) => setDialogueInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handlePlayerChatSend();
                    }}
                    placeholder={
                      isRtl
                        ? 'اكتب رسالتك الحرة لتحفيز أو توجيه اللاعب مباشرة...'
                        : 'Type custom motivation or orders directly to player...'
                    }
                    className="h-10 flex-1 rounded-xl border border-white/15 bg-black/55 px-3 text-xs font-bold text-white outline-none focus:border-[#d4af37]"
                  />
                  <button
                    type="button"
                    onClick={() => handlePlayerChatSend()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d4af37] text-[#07080b] hover:bg-[#f0cd5e]"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: TRAINING, REST DAYS & 2-TEAM SCRIMMAGE */}
          {section === 'training' && (
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-3 rounded-2xl border border-amber-400/45 bg-[#0c1428] p-4">
                <div className="flex items-center gap-2 text-sm font-black text-[#f3d26b]">
                  <Dumbbell className="h-5 w-5" />
                  <span>
                    {isRtl
                      ? 'تدريب النهاردة عن إيه يا كابتن؟'
                      : 'What is today’s training focus, Coach?'}
                  </span>
                </div>

                <p className="text-xs font-semibold text-slate-300">
                  {isRtl
                    ? 'اكتب هدف الحصة التدريبية (تسديد، ضغط عالي، دفاع، تمرير، لياقة) وسينفذ اللاعبون تقسيمة حقيقية فريق ضد فريق 2.5D.'
                    : 'Type today’s drill focus to launch a live 2-team 2.5D scrimmage.'}
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={trainingPrompt}
                    onChange={(e) => setTrainingPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleStartTrainingSession();
                    }}
                    placeholder={
                      isRtl
                        ? 'مثال: تسديد على المرمى وضغط عالي...'
                        : 'e.g. Finishing & high pressing...'
                    }
                    className="h-10 flex-1 rounded-xl border border-white/15 bg-black/50 px-3 text-xs font-bold text-white outline-none focus:border-[#d4af37]"
                  />
                  <button
                    type="button"
                    onClick={() => handleStartTrainingSession()}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#d4af37] px-4 text-xs font-black text-[#07080b] hover:bg-[#f0cd5e]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{isRtl ? 'بدء التقسيمة' : 'Launch'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    isRtl ? 'التمرير من لمسة واحدة في منطقتهم' : 'One-Touch Zone Passing',
                    isRtl ? 'تسديد وهجوم' : 'Shooting & Attack',
                    isRtl ? 'ضغط عالي واستحواذ' : 'High Press',
                    isRtl ? 'تنظيم دفاعي' : 'Defensive Shape',
                    isRtl ? 'لياقة وسرعات' : 'Fitness & Sprints',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleStartTrainingSession(chip)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:border-[#d4af37]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-emerald-400/40 bg-[#0c1428] p-4">
                <div className="flex items-center justify-between text-sm font-black text-emerald-300">
                  <span className="flex items-center gap-2">
                    <CalendarClock className="h-5 w-5" />
                    {t.managerRestDaysTitle}
                  </span>
                  <span className="rounded bg-black/50 px-2 py-0.5 text-xs text-white tabular-nums">
                    {career.restDaysRemaining} {isRtl ? 'أيام' : 'days'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {([2, 3, 4] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleSimulateRestDays(days)}
                      className="min-h-[42px] rounded-xl border border-emerald-400/40 bg-emerald-950/40 text-xs font-black text-emerald-200 hover:bg-emerald-900/60"
                    >
                      {days} {isRtl ? 'أيام راحة' : 'Rest Days'}
                    </button>
                  ))}
                </div>

                {career.restDaysRemaining > 0 && (
                  <button
                    type="button"
                    onClick={() => handleStartTrainingSession()}
                    className="min-h-[40px] w-full rounded-xl bg-emerald-400 text-xs font-black text-[#042412] hover:bg-emerald-300"
                  >
                    {t.managerTrainTodayBtn}
                  </button>
                )}

                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5 text-[11px] font-bold text-slate-300">
                  {isRtl ? 'آخر خطة تدريبية:' : 'Current Drill:'}{' '}
                  <span className="text-[#f3d26b]">
                    {isRtl ? career.trainingNoteAr : career.trainingNoteEn}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: TEAM PERFORMANCE & PERFORMANCE LOG */}
          {section === 'performance' && (() => {
            const avgOvr = Math.round(
              career.squad.reduce((acc, p) => acc + p.rating, 0) /
                Math.max(1, career.squad.length)
            );
            const avgStamina = Math.round(
              career.squad.reduce((acc, p) => acc + p.stamina, 0) /
                Math.max(1, career.squad.length)
            );
            const avgSharpness = Math.round(
              career.squad.reduce((acc, p) => acc + p.sharpness, 0) /
                Math.max(1, career.squad.length)
            );
            const avgMorale = Math.round(
              career.squad.reduce((acc, p) => acc + p.morale, 0) /
                Math.max(1, career.squad.length)
            );
            const played = career.competitions.leaguePlayed;
            const winRate =
              played > 0
                ? Math.round((career.competitions.leagueWon / played) * 100)
                : 0;
            const topPerformers = [...career.squad]
              .sort((a, b) => b.formScore * 3 + b.goals * 4 + b.rating - (a.formScore * 3 + a.goals * 4 + a.rating))
              .slice(0, 5);
            const logs = career.performanceLog || [];

            return (
              <div className="mx-auto max-w-6xl space-y-3">
                {career.pendingClubOffer && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#facc15]/70 bg-amber-950/40 p-3">
                    <div>
                      <div className="text-xs font-black text-[#facc15]">
                        {t.managerHarderOfferTitle}
                      </div>
                      <div className="text-[11px] font-bold text-white">
                        {isRtl
                          ? career.pendingClubOffer.difficultyLabelAr
                          : career.pendingClubOffer.difficultyLabelEn}{' '}
                        · +{career.pendingClubOffer.budgetBonus} 💰
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onResetCareer(career.pendingClubOffer!.clubId, career.managerName);
                        showToast(
                          isRtl
                            ? 'تم تولي القيادة الفنية للتحدي الأصعب!'
                            : 'Signed contract for the harder club challenge!'
                        );
                      }}
                      className="rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-black text-[#07080b]"
                    >
                      {isRtl ? 'قبول التحدي' : 'Accept Offer'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-5">
                  {/* Team KPIs */}
                  <div className="rounded-2xl border border-[#d4af37]/45 bg-[#0c1428] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-black text-[#f3d26b]">
                        <BarChart3 className="h-4 w-4" />
                        {isRtl ? 'مؤشرات أداء الفريق' : 'Team Performance Metrics'}
                      </span>
                      <span className="rounded-lg bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-black text-emerald-300">
                        OVR {avgOvr}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/35 p-2">
                        <div className="text-[10px] font-bold text-emerald-300">
                          {isRtl ? 'التناغم' : 'Harmony'}
                        </div>
                        <div className="font-display text-lg font-black text-emerald-300 tabular-nums">
                          {harmony}%
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-black/40 p-2">
                        <div className="text-[10px] font-bold text-slate-400">
                          {isRtl ? 'المباريات' : 'Played'}
                        </div>
                        <div className="font-display text-lg font-black text-white tabular-nums">
                          {played}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-black/40 p-2">
                        <div className="text-[10px] font-bold text-slate-400">
                          {isRtl ? 'ف / ت / خ' : 'W / D / L'}
                        </div>
                        <div className="font-display text-sm font-black text-cyan-300 tabular-nums mt-0.5">
                          {career.competitions.leagueWon}/{career.competitions.leagueDraw}/{career.competitions.leagueLost}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-black/40 p-2">
                        <div className="text-[10px] font-bold text-slate-400">
                          {isRtl ? 'نسبة الفوز' : 'Win Rate'}
                        </div>
                        <div className="font-display text-lg font-black text-emerald-300 tabular-nums">
                          {winRate}%
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 text-[11px] font-bold">
                      {[
                        [isRtl ? 'الجاهزية التكتيكية' : 'Tactical Sharpness', avgSharpness, 'bg-cyan-400'],
                        [isRtl ? 'اللياقة البدنية' : 'Squad Stamina', avgStamina, 'bg-emerald-400'],
                        [isRtl ? 'الروح المعنوية' : 'Squad Morale', avgMorale, 'bg-amber-400'],
                      ].map(([lbl, val, bar]) => (
                        <div key={String(lbl)} className="space-y-1">
                          <div className="flex justify-between text-slate-200">
                            <span>{lbl}</span>
                            <span className="tabular-nums">{val}%</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-black/55">
                            <div
                              className={`h-full rounded-full ${bar}`}
                              style={{ width: `${val}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Top Performers */}
                  <div className="rounded-2xl border border-white/15 bg-[#0c1428] p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-black text-cyan-300">
                      <TrendingUp className="h-4 w-4" />
                      <span>{isRtl ? 'أبرز لاعبي الفريق تقييماً' : 'Top Squad Performers'}</span>
                    </div>
                    <div className="space-y-1.5">
                      {topPerformers.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-2.5 py-1.5 text-xs font-bold"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-black ${getPosBadgeClass(
                                p.position
                              )}`}
                            >
                              {p.position}
                            </span>
                            <span className="truncate text-white">
                              {isRtl ? p.nameAr : p.nameEn}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[10px]">
                            <span className="text-emerald-300">⚽ {p.goals}</span>
                            <span className="rounded bg-[#d4af37]/20 px-1.5 py-0.5 font-black text-[#f3d26b]">
                              {p.formScore}/10
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Chronological Performance Log */}
                <div className="flex flex-col rounded-2xl border border-white/15 bg-[#0c1428] p-3.5 lg:col-span-7">
                  <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="flex items-center gap-2 text-sm font-black text-[#f3d26b]">
                      <Activity className="h-4 w-4" />
                      {isRtl ? 'سجل الأداء (المباريات والتدريبات)' : 'Performance Log (Matches & Drills)'}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">
                      {logs.length} {isRtl ? 'سجل' : 'entries'}
                    </span>
                  </div>

                  {logs.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/30 p-8 text-center text-xs font-bold text-slate-400">
                      {isRtl
                        ? 'لم تُلعب مباريات أو تدريبات بعد — ابدأ أول تقسيمة أو مباراة ليظهر سجل الأداء الكامل هنا.'
                        : 'No matches or training drills logged yet. Finish a drill or match to populate the log.'}
                    </div>
                  ) : (
                    <div className="space-y-2 overflow-y-auto max-h-[380px]">
                      {logs.map((entry) => (
                        <div
                          key={entry.id}
                          className={`rounded-xl border p-2.5 space-y-1 ${
                            entry.kind === 'match'
                              ? entry.result === 'W'
                                ? 'border-emerald-400/45 bg-emerald-950/35'
                                : entry.result === 'D'
                                ? 'border-amber-400/45 bg-amber-950/30'
                                : 'border-red-400/45 bg-red-950/35'
                              : 'border-sky-400/40 bg-sky-950/30'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-black">
                            <span className="text-white">
                              {entry.kind === 'match' ? '⚽ ' : '🏋️ '}
                              {isRtl ? entry.summaryAr : entry.summaryEn}
                            </span>
                            <span className="shrink-0 rounded-lg bg-black/50 px-2 py-0.5 text-[10px] text-[#f3d26b] tabular-nums">
                              ⭐ {entry.ratingScore}/10
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-300">
                            <span>
                              {isRtl
                                ? `الموسم ${entry.seasonNumber} · الجولة ${entry.matchday}`
                                : `S${entry.seasonNumber} · MD ${entry.matchday}`}
                            </span>
                            {entry.mvpName && (
                              <span className="text-cyan-300">
                                · MVP: {entry.mvpName}
                              </span>
                            )}
                            <span className="text-emerald-300">
                              · {isRtl ? `روح ${entry.teamSpiritAfter}%` : `Spirit ${entry.teamSpiritAfter}%`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </div>
              </div>
            );
          })()}

          {/* SECTION 5: TRANSFER MARKET (18 CLUBS SEARCH + HOUSE NEGOTIATION) */}
          {section === 'market' && (
            <div className="mx-auto max-w-6xl space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  disabled={career.secretTacticsCampActive}
                  onClick={() => handleBudgetService('secret_tactics')}
                  className="flex items-center justify-between rounded-xl border border-cyan-400/35 bg-cyan-950/35 px-3 py-2 text-start text-[11px] font-black text-cyan-200 disabled:opacity-50"
                >
                  <span className="flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5" />
                    {isRtl ? 'معسكر تكتيك سري' : 'Secret Tactics'}
                  </span>
                  <span className="text-[#f3d26b]">150</span>
                </button>
                <button
                  type="button"
                  disabled={career.secretTrainingCampActive}
                  onClick={() => handleBudgetService('secret_training')}
                  className="flex items-center justify-between rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-3 py-2 text-start text-[11px] font-black text-emerald-200 disabled:opacity-50"
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    {isRtl ? 'تدريب سري' : 'Secret Camp'}
                  </span>
                  <span className="text-[#f3d26b]">120</span>
                </button>
                <button
                  type="button"
                  disabled={career.opponentAnalysisActive}
                  onClick={() => handleBudgetService('analysis')}
                  className="flex items-center justify-between rounded-xl border border-purple-400/35 bg-purple-950/35 px-3 py-2 text-start text-[11px] font-black text-purple-200 disabled:opacity-50"
                >
                  <span className="flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" />
                    {isRtl ? 'تحليل الخصم' : 'Scout Rival'}
                  </span>
                  <span className="text-[#f3d26b]">100</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBudgetService('unlock_window')}
                  className="flex items-center justify-between rounded-xl border border-[#d4af37]/45 bg-[#d4af37]/15 px-3 py-2 text-start text-[11px] font-black text-[#f3d26b]"
                >
                  <span className="flex items-center gap-1.5">
                    <Unlock className="h-3.5 w-3.5" />
                    {isRtl ? 'فتح الميركاتو فوراً' : 'Open Market'}
                  </span>
                  <span>200</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-[#0c1428] p-3">
                <div className="flex items-center gap-1.5 rounded-xl bg-black/45 px-3 py-2 flex-1 min-w-[180px]">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={marketSearch}
                    onChange={(e) => setMarketSearch(e.target.value)}
                    placeholder={
                      isRtl
                        ? 'ابحث عن أي لاعب في الدوري المصري...'
                        : 'Search any Egyptian League player...'
                    }
                    className="w-full bg-transparent text-xs font-bold text-white outline-none"
                  />
                </div>

                <select
                  value={marketClubFilter}
                  onChange={(e) => setMarketClubFilter(e.target.value)}
                  className="h-9 rounded-xl border border-white/15 bg-black/55 px-3 text-xs font-bold text-white outline-none"
                >
                  <option value="all">
                    {isRtl ? 'جميع الأندية (18 نادي)' : 'All 18 Clubs'}
                  </option>
                  {EGYPTIAN_CLUBS.filter((c) => c.id !== career.clubId).map((c) => (
                    <option key={c.id} value={c.id}>
                      {isRtl ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>

                <span
                  className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-black ${
                    currentWindow !== 'closed'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-red-500/20 text-red-300'
                  }`}
                >
                  {currentWindow === 'closed' ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                  {currentWindow === 'closed'
                    ? isRtl
                      ? 'النافذة مغلقة'
                      : 'Window Closed'
                    : isRtl
                    ? 'الميركاتو مفتوح (صفقات بلا حد)'
                    : 'Window Open (Unlimited)'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMarketPlayers.slice(0, 30).map((tgt) => {
                  const locked = currentWindow === 'closed';
                  return (
                    <div
                      key={tgt.id}
                      className="flex items-center justify-between rounded-2xl border border-white/15 bg-[#0c1428] p-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-white">
                          {isRtl ? tgt.nameAr : tgt.nameEn}
                        </div>
                        <div className="text-[10px] font-bold text-slate-300">
                          {isRtl ? tgt.clubNameAr : tgt.clubNameEn} · {tgt.position} ·
                          OVR {tgt.rating}
                        </div>
                        <div className="mt-1 text-[11px] font-black text-[#f3d26b]">
                          💰 {tgt.askingPrice}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          soundEngine.playClick();
                          setNegotiateTarget(tgt);
                        }}
                        className="shrink-0 rounded-xl bg-[#d4af37] px-3 py-2 text-[11px] font-black text-[#07080b] hover:bg-[#f0cd5e] disabled:opacity-40"
                      >
                        {isRtl ? 'تفاوض بالمنزل' : 'Visit House'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </div>

            {/* Prominent Green Back Button at Bottom-Left */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                navigateManagerSection('home', isRtl ? 'المدير الفني' : 'Manager Home');
              }}
              className="fixed bottom-3 left-3 z-40 flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-1.5 text-xs font-black text-white shadow-[0_6px_22px_rgba(16,185,129,0.5)] hover:brightness-110 active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{isRtl ? 'العودة' : 'Back'}</span>
            </button>
          </div>
        );
      })()}

      {/* SCREEN 2: LIVE DRONE MATCH SIMULATION + SIDE-BY-SIDE TACTICS, FORMATION & SUBS */}
      {screen === 'match' && (
        <div className="flex flex-1 flex-col gap-2 overflow-hidden p-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d4af37]/50 bg-[#0c152c] px-3 py-1.5">
            <div className="flex items-center gap-3">
              <span className="text-xs font-black text-emerald-300 sm:text-sm">
                🛡️ {isRtl ? club.shortAr : club.shortEn}
              </span>
              <span className="font-display text-xl font-black text-white tabular-nums">
                {matchHomeScore} - {matchAwayScore}
              </span>
              <span className="text-xs font-black text-rose-300 sm:text-sm">
                {isRtl ? opponent.shortAr : opponent.shortEn} 🎯
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMatchSpeed((s) => (s === 1 ? 2 : 1));
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-black ${
                  matchSpeed === 2
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                    : 'border-white/15 bg-white/5 text-slate-200'
                }`}
              >
                {matchSpeed}x
              </button>

              <span className="rounded-lg border border-sky-400/35 bg-sky-950/60 px-2 py-1 text-[10px] font-black text-sky-200">
                {matchWeather === 'clear'
                  ? isRtl
                    ? '☀️ مشمس'
                    : '☀️ Clear'
                  : matchWeather === 'cold'
                  ? isRtl
                    ? '❄️ بارد'
                    : '❄️ Cold'
                  : matchWeather === 'windy'
                  ? isRtl
                    ? '💨 رياح'
                    : '💨 Windy'
                  : matchWeather === 'rain'
                  ? isRtl
                    ? '🌧️ مطر'
                    : '🌧️ Rain'
                  : isRtl
                  ? '🌨️ ثلج'
                  : '🌨️ Snow'}
              </span>
              <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-display text-sm font-black text-emerald-300 tabular-nums">
                {matchMinute}'
                {stoppageExtra > 0 ? `+${stoppageExtra}'` : ''}
              </span>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMatchPaused(true);
                  setBreakOpen(true);
                }}
                className="flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/20 px-2.5 text-xs font-black text-[#facc15] hover:bg-amber-500/30"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>{isRtl ? 'انتظار / بريك' : 'Break'}</span>
              </button>
            </div>
          </div>

          <div dir="ltr" className="grid flex-1 grid-cols-1 gap-2 overflow-hidden lg:grid-cols-12">
            {/* LEFT SIDEBAR (~1/4-1/3 SCREEN, REF IMAGE 3): TACTICS, SUBS & LIVE ORDERS */}
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="order-2 flex flex-col gap-2 overflow-hidden rounded-2xl border border-white/15 bg-[#0b1326] p-2.5 lg:order-1 lg:col-span-4 xl:col-span-3"
            >
              {/* 3 Compact Tabs */}
              <div className="grid shrink-0 grid-cols-3 gap-1 rounded-xl bg-black/45 p-1 text-[10px] font-black">
                {(
                  [
                    ['tactics', isRtl ? 'التكتيك والأوامر' : 'Tactics'],
                    ['formation', isRtl ? 'التشكيل والتبديل' : 'Subs'],
                    ['feed', isRtl ? `المجريات (${matchEvents.length})` : 'Feed'],
                  ] as const
                ).map(([tabKey, tabLbl]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setLiveSideTab(tabKey);
                    }}
                    className={`rounded-lg py-1.5 transition ${
                      liveSideTab === tabKey
                        ? 'bg-[#d4af37] text-[#07080b]'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {tabLbl}
                  </button>
                ))}
              </div>

              {/* TAB 1: LIVE TACTICS, WIDTH ("هنفتح الملعب") & INSTANT TOUCHLINE ORDERS */}
              {liveSideTab === 'tactics' && (
                <div className="flex flex-1 flex-col gap-2 overflow-y-auto pr-0.5 text-[10px]">
                  <div className="space-y-1">
                    <div className="font-black text-[#f3d26b]">
                      {isRtl ? 'انتشار الملعب:' : 'Attacking Width:'}
                    </div>
                    <div className="grid grid-cols-3 gap-1 font-black">
                      {(
                        [
                          ['narrow', isRtl ? 'ضيق' : 'Narrow'],
                          ['balanced', isRtl ? 'متوازن' : 'Balanced'],
                          ['wider', isRtl ? 'هنفتح الملعب' : 'Much Wider'],
                        ] as const
                      ).map(([wk, wl]) => (
                        <button
                          key={wk}
                          type="button"
                          onClick={() =>
                            handleQuickLiveOrder(
                              wk === 'wider' ? 'هنفتح الملعب' : wk === 'narrow' ? 'ضيق' : 'توازن'
                            )
                          }
                          className={`rounded-lg border py-1.5 ${
                            (career.pitchWidth || 'balanced') === wk
                              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                              : 'border-white/10 bg-black/35 text-slate-300'
                          }`}
                        >
                          {wl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="font-black text-slate-300">
                      {isRtl ? 'أسلوب اللعب والضغط:' : 'Style & Passing:'}
                    </div>
                    <div className="grid grid-cols-2 gap-1 font-black">
                      {(
                        [
                          ['balanced', isRtl ? 'توازن' : 'Balanced'],
                          ['pressing', isRtl ? 'ضغط عالي' : 'High Press'],
                          ['counter', isRtl ? 'مرتدات' : 'Counter'],
                          ['defensive', isRtl ? 'دفاع محكم' : 'Defend'],
                        ] as [ManagerPlayStyle, string][]
                      ).map(([st, lbl]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onUpdateCareer({ ...career, playStyle: st });
                            setLiveOrderBanner({
                              text: isRtl ? `تكتيك الفريق: ${lbl}` : `Style: ${lbl}`,
                              nonce: Date.now(),
                            });
                          }}
                          className={`rounded-lg border py-1.5 ${
                            career.playStyle === st
                              ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                              : 'border-white/10 bg-black/35 text-slate-200'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1 font-black">
                      <button
                        type="button"
                        onClick={() => handleQuickLiveOrder('لمسة واحدة')}
                        className={`rounded-lg border py-1.5 ${
                          career.passingStyle === 'one_touch'
                            ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                            : 'border-white/10 bg-black/35 text-slate-300'
                        }`}
                      >
                        {isRtl ? 'لمسة واحدة' : '1-Touch'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onUpdateCareer({ ...career, passingStyle: 'mixed' });
                        }}
                        className={`rounded-lg border py-1.5 ${
                          (career.passingStyle || 'mixed') === 'mixed'
                            ? 'border-[#d4af37] bg-[#d4af37]/20 text-[#f3d26b]'
                            : 'border-white/10 bg-black/35 text-slate-300'
                        }`}
                      >
                        {isRtl ? 'تمرير متنوع' : 'Mixed'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="font-black text-cyan-300">
                      {isRtl ? 'الريتم وأوامر فورية للاعبين:' : 'Tempo & Instant Orders:'}
                    </div>
                    <div className="grid grid-cols-3 gap-1 font-black">
                      {(
                        [
                          ['calm', isRtl ? 'هادئ' : 'Calm'],
                          ['balanced', isRtl ? 'متوازن' : 'Normal'],
                          ['fast', isRtl ? 'سريع' : 'Fast'],
                        ] as const
                      ).map(([tk, tl]) => (
                        <button
                          key={tk}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onUpdateCareer({ ...career, tempo: tk });
                          }}
                          className={`rounded-lg border py-1 ${
                            (career.tempo || 'calm') === tk
                              ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                              : 'border-white/10 bg-black/35 text-slate-300'
                          }`}
                        >
                          {tl}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5 font-black">
                      {[
                        isRtl ? 'اثبتوا في مكانكم' : 'Hold Shape',
                        isRtl ? 'اضغطوا' : 'Press High',
                        isRtl ? 'هاجموا' : 'Attack',
                        isRtl ? 'هدوا الريتم' : 'Calm Down',
                      ].map((cmd) => (
                        <button
                          key={cmd}
                          type="button"
                          onClick={() => handleQuickLiveOrder(cmd)}
                          className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-slate-100 hover:border-[#facc15]"
                        >
                          {cmd}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-auto flex gap-1 pt-1">
                    <input
                      type="text"
                      value={liveOrderInput}
                      onChange={(e) => setLiveOrderInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleQuickLiveOrder(liveOrderInput);
                      }}
                      placeholder={
                        isRtl
                          ? 'أمر فوري (هنفتح الملعب / اثبتوا)...'
                          : 'Live order (much wider / hold)...'
                      }
                      className="h-8 flex-1 rounded-lg border border-white/15 bg-black/55 px-2 text-[10px] font-bold text-white outline-none focus:border-[#d4af37]"
                    />
                    <button
                      type="button"
                      onClick={() => handleQuickLiveOrder(liveOrderInput)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#d4af37] text-[#07080b]"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: LIVE FORMATION PRESETS, PLAYER INSTRUCTIONS & 1-CLICK SUBS */}
              {liveSideTab === 'formation' && (
                <div className="flex flex-1 flex-col gap-2 overflow-y-auto pr-0.5 text-[10px]">
                  <div className="space-y-1">
                    <div className="font-black text-[#f3d26b]">
                      {isRtl ? 'تغيير التشكيل مباشرة:' : 'Live Formation:'}
                    </div>
                    <div className="grid grid-cols-3 gap-1 font-black">
                      {FORMATION_PRESETS.map((pr, idx) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setPresetIdx(idx);
                            const updatedSquad = career.squad.map((p): ManagerPlayer => {
                              if (!p.starter || p.slotIndex < 0) return p;
                              const pair = pr.coords[p.slotIndex] || [p.pitchX, p.pitchY];
                              return { ...p, pitchX: pair[0], pitchY: pair[1] };
                            });
                            onUpdateCareer({ ...career, squad: updatedSquad });
                            setLiveOrderBanner({
                              text: isRtl ? `خطة: ${pr.nameAr}` : `Shape: ${pr.nameEn}`,
                              nonce: Date.now(),
                            });
                          }}
                          className={`rounded-lg border py-1.5 ${
                            presetIdx === idx
                              ? 'border-[#d4af37] bg-[#d4af37]/20 text-[#f3d26b]'
                              : 'border-white/10 bg-black/35 text-slate-300'
                          }`}
                        >
                          {pr.id}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Direct Instant Substitution */}
                  <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/25 p-2 space-y-1.5">
                    <div className="font-black text-emerald-300">
                      🔄 {isRtl ? 'تبديل فوري في الملعب:' : 'Instant Pitch Sub:'}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <select
                        value={breakSubOutId}
                        onChange={(e) => setBreakSubOutId(e.target.value)}
                        className="h-8 rounded-lg border border-white/15 bg-black/55 px-1.5 text-[10px] font-bold text-red-200"
                      >
                        {starters.map((s) => (
                          <option key={s.id} value={s.id}>
                            ↓ #{s.number} {isRtl ? s.nameAr : s.nameEn}
                          </option>
                        ))}
                      </select>
                      <select
                        value={breakSubInId}
                        onChange={(e) => setBreakSubInId(e.target.value)}
                        className="h-8 rounded-lg border border-white/15 bg-black/55 px-1.5 text-[10px] font-bold text-emerald-200"
                      >
                        {bench.map((b) => (
                          <option key={b.id} value={b.id}>
                            ↑ #{b.number} {isRtl ? b.nameAr : b.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleMidMatchSubstitution}
                      className="min-h-[30px] w-full rounded-lg bg-emerald-400 text-[10px] font-black text-[#042412] hover:bg-emerald-300"
                    >
                      {isRtl ? 'تنفيذ التبديل الآن' : 'Execute Sub Now'}
                    </button>
                  </div>

                  {/* Per-Player Quick Role Toggle */}
                  <div className="space-y-1">
                    <div className="font-black text-slate-300">
                      {isRtl ? 'توجيه اللاعبين الأساسيين:' : 'Starter Roles:'}
                    </div>
                    {starters
                      .filter((s) => s.position !== 'GK')
                      .map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-1 rounded-lg border border-white/10 bg-black/35 px-2 py-1"
                        >
                          <span className="truncate font-black text-white">
                            #{s.number} {isRtl ? s.nameAr : s.nameEn}
                          </span>
                          <select
                            value={s.instruction}
                            onChange={(e) => {
                              const nextInstr = e.target.value as ManagerPlayerInstruction;
                              onUpdateCareer({
                                ...career,
                                squad: career.squad.map((p) =>
                                  p.id === s.id ? { ...p, instruction: nextInstr } : p
                                ),
                              });
                            }}
                            className="rounded border border-white/15 bg-[#0a1328] px-1.5 py-0.5 text-[9px] font-black text-cyan-200"
                          >
                            <option value="default">{isRtl ? 'عادي' : 'Default'}</option>
                            <option value="stay_back">{isRtl ? 'اثبت ورا' : 'Stay Back'}</option>
                            <option value="join_attack">{isRtl ? 'تقدم للهجوم' : 'Join Attack'}</option>
                            <option value="press_high">{isRtl ? 'اضغط عالي' : 'Press High'}</option>
                            <option value="tight_mark">{isRtl ? 'راقب' : 'Tight Mark'}</option>
                            <option value="ease_tackles">{isRtl ? 'هدي اللعب' : 'Ease Tackles'}</option>
                          </select>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* TAB 3: LIVE MATCH & REFEREE FEED */}
              {liveSideTab === 'feed' && (
                <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
                  {matchEvents.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center text-center text-[11px] font-bold text-slate-400">
                      {isRtl ? 'المباراة جارية... شاهد التحركات والتمريرات!' : 'Match underway...'}
                    </div>
                  ) : (
                    matchEvents.map((ev, i) => (
                      <div
                        key={i}
                        className={`rounded-xl border px-2.5 py-2 text-[10.5px] font-bold ${
                          ev.type === 'goal'
                            ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-100'
                            : ev.type === 'penalty' || ev.type === 'red'
                            ? 'border-red-400/60 bg-red-950/50 text-red-100'
                            : ev.type === 'yellow' || ev.type === 'injury'
                            ? 'border-amber-400/55 bg-amber-950/45 text-amber-100'
                            : 'border-white/10 bg-black/40 text-slate-200'
                        }`}
                      >
                        <span className="me-1.5 font-mono text-[#f3d26b]">
                          {ev.minute}'
                        </span>
                        {isRtl ? ev.textAr : ev.textEn}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* HUGE CENTER-RIGHT VERTICAL DRONE PITCH (REF IMAGE 3) */}
            <div className="order-1 relative min-h-[280px] lg:order-2 lg:col-span-8 xl:col-span-9">
              <ManagerPitchCanvas
                mode="match"
                paused={matchPaused}
                playStyle={career.playStyle}
                teamMentality={career.teamMentality}
                defensiveLine={career.defensiveLine}
                pressingIntensity={career.pressingIntensity}
                passingStyle={career.passingStyle || 'mixed'}
                pitchWidth={career.pitchWidth || 'balanced'}
                tempo={career.tempo || 'calm'}
                matchSpeed={matchSpeed}
                liveOrderBanner={liveOrderBanner}
                weather={matchWeather}
                squad={career.squad}
                homeColor="#dc2626"
                awayColor={opponent.primary}
                homeName={isRtl ? club.shortAr : club.shortEn}
                awayName={isRtl ? opponent.shortAr : opponent.shortEn}
                lang={lang}
                secretTacticsActive={career.secretTacticsCampActive}
                secretTrainingActive={career.secretTrainingCampActive}
                opponentAnalysisActive={career.opponentAnalysisActive}
                opponentRating={opponent.rating}
                refMoveInput={{ x: 0, y: 0 }}
                whistleTrigger={0}
                halftimeResumedNonce={halftimeResumedNonce}
                onClockUpdate={(m, hs, as, extra = 0) => {
                  setMatchMinute(m);
                  setMatchHomeScore(hs);
                  setMatchAwayScore(as);
                  if (extra > 0) setStoppageExtra(extra);
                }}
                onMatchEvent={(ev) =>
                  setMatchEvents((prev) => [ev, ...prev].slice(0, 16))
                }
                onCrucialPrompt={(pr) => {
                  setMatchPaused(true);
                  setCrucialPrompt(pr);
                }}
                onHalftime={() => {
                  setMatchPaused(true);
                  setHalftimeOpen(true);
                }}
                onYellowCard={(playerId) => {
                  onUpdateCareer({
                    ...career,
                    squad: career.squad.map((p): ManagerPlayer =>
                      p.id === playerId
                        ? {
                            ...p,
                            yellowCard: true,
                            pendingQuestion: buildQuestionForPlayer({
                              ...p,
                              yellowCard: true,
                            }),
                          }
                        : p
                    ),
                  });
                }}
                onRedCard={(playerId) => {
                  onUpdateCareer({
                    ...career,
                    squad: career.squad.map((p): ManagerPlayer =>
                      p.id === playerId ? { ...p, redCard: true } : p
                    ),
                  });
                }}
                onPlayerInjury={(playerId, lvl) => {
                  onUpdateCareer({
                    ...career,
                    squad: career.squad.map((p): ManagerPlayer =>
                      p.id === playerId
                        ? {
                            ...p,
                            injury: lvl,
                            injuryDaysLeft: lvl === 'injured' ? 3 : 1,
                          }
                        : p
                    ),
                  });
                }}
                onMatchFinish={handleFinishMatch}
              />
            </div>
          </div>

          {halftimeOpen && (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/82 p-4">
              <div className="w-full max-w-lg rounded-2xl border-2 border-[#d4af37] bg-[#0a1328] p-5 space-y-3 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-[#f3d26b]">
                    ⏱️ 45'{' '}
                    {isRtl
                      ? 'استراحة بين الشوطين — غرفة الملابس'
                      : 'Halftime Dressing Room'}
                  </h3>
                  <span className="font-display text-lg font-black text-white">
                    {matchHomeScore} - {matchAwayScore}
                  </span>
                </div>
                <input
                  type="text"
                  value={halftimeSpeechInput}
                  onChange={(e) => setHalftimeSpeechInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleHalftimeSpeechSubmit();
                  }}
                  placeholder={
                    isRtl
                      ? 'اكتب كلمتك التكتيكية أو التحفيزية للاعبين...'
                      : 'Type your halftime tactical or motivational talk...'
                  }
                  className="h-10 w-full rounded-xl border border-white/20 bg-black/55 px-3 text-xs font-bold text-white outline-none focus:border-[#d4af37]"
                />
                <button
                  type="button"
                  onClick={handleHalftimeSpeechSubmit}
                  className="min-h-[42px] w-full rounded-xl bg-[#d4af37] text-xs font-black text-[#07080b]"
                >
                  {isRtl
                    ? 'إرسال الكلمة وبدء الشوط الثاني'
                    : 'Deliver Talk & Start 2nd Half'}
                </button>
              </div>
            </div>
          )}

          {breakOpen && (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/82 p-4">
              <div className="w-full max-w-lg rounded-2xl border-2 border-[#d4af37] bg-[#0a1328] p-5 space-y-3 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h3 className="text-sm font-black text-[#f3d26b]">
                    ⏸️ {isRtl ? 'توقف تكتيكي وتبديلات الملعب' : 'Tactical Break & Live Subs'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setBreakOpen(false);
                      setMatchPaused(false);
                    }}
                    className="rounded-lg p-1 text-slate-300 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-red-300 block mb-1">
                      {isRtl ? 'اللاعب الخارج:' : 'Sub Out:'}
                    </label>
                    <select
                      value={breakSubOutId}
                      onChange={(e) => setBreakSubOutId(e.target.value)}
                      className="h-9 w-full rounded-xl border border-white/15 bg-black/50 px-2 text-xs font-bold text-white"
                    >
                      {starters.map((s) => (
                        <option key={s.id} value={s.id}>
                          #{s.number} {isRtl ? s.nameAr : s.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-emerald-300 block mb-1">
                      {isRtl ? 'البديل الداخل:' : 'Sub In:'}
                    </label>
                    <select
                      value={breakSubInId}
                      onChange={(e) => setBreakSubInId(e.target.value)}
                      className="h-9 w-full rounded-xl border border-white/15 bg-black/50 px-2 text-xs font-bold text-white"
                    >
                      {bench.map((b) => (
                        <option key={b.id} value={b.id}>
                          #{b.number} {isRtl ? b.nameAr : b.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleMidMatchSubstitution}
                  className="min-h-[38px] w-full rounded-xl border border-emerald-400/60 bg-emerald-950/50 text-xs font-black text-emerald-200 hover:bg-emerald-900/60"
                >
                  🔄{' '}
                  {isRtl
                    ? 'إجراء التبديل (يرفع الحكم الرابع اللوحة)'
                    : 'Make Sub (4th Official Board)'}
                </button>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={breakChatInput}
                    onChange={(e) => setBreakChatInput(e.target.value)}
                    placeholder={
                      isRtl
                        ? 'توجيه سريع للاعبين (اضغطوا / دافعوا)...'
                        : 'Quick touchline instruction...'
                    }
                    className="h-9 flex-1 rounded-xl border border-white/15 bg-black/50 px-3 text-xs font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!breakChatInput.trim()) return;
                      const res = analyzeHalftimeSpeech(
                        breakChatInput,
                        matchHomeScore,
                        matchAwayScore
                      );
                      onUpdateCareer({
                        ...career,
                        teamMentality: res.mentalityHint ?? career.teamMentality,
                      });
                      setBreakChatInput('');
                      showToast(
                        isRtl ? 'تم إبلاغ اللاعبين على الخط!' : 'Touchline order relayed!'
                      );
                    }}
                    className="rounded-xl bg-sky-500 px-3 text-xs font-black text-[#041426]"
                  >
                    {isRtl ? 'تطبيق' : 'Apply'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setBreakOpen(false);
                    setMatchPaused(false);
                  }}
                  className="min-h-[40px] w-full rounded-xl bg-[#d4af37] text-xs font-black text-[#07080b]"
                >
                  ▶ {isRtl ? 'استئناف المباراة' : 'Resume Match'}
                </button>
              </div>
            </div>
          )}

          {crucialPrompt && (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/82 p-4">
              <div className="w-full max-w-md rounded-2xl border-2 border-[#facc15] bg-[#0c1428] p-5 space-y-3 shadow-2xl">
                <div className="text-sm font-black text-[#facc15]">
                  ⚡ {crucialPrompt.minute}'{' '}
                  {isRtl ? crucialPrompt.titleAr : crucialPrompt.titleEn}
                </div>
                <p className="text-xs font-bold text-slate-200">
                  {isRtl ? crucialPrompt.descAr : crucialPrompt.descEn}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateCareer({
                        ...career,
                        playStyle: 'pressing',
                        teamMentality: 'attacking',
                      });
                      setCrucialPrompt(null);
                      setMatchPaused(false);
                    }}
                    className="min-h-[40px] rounded-xl bg-[#d4af37] text-xs font-black text-[#07080b]"
                  >
                    {isRtl ? 'ضغط هجومي شامل' : 'All-Out Press'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateCareer({
                        ...career,
                        playStyle: 'defensive',
                        teamMentality: 'cautious',
                      });
                      setCrucialPrompt(null);
                      setMatchPaused(false);
                    }}
                    className="min-h-[40px] rounded-xl border border-sky-400/50 bg-sky-950/60 text-xs font-black text-sky-200"
                  >
                    {isRtl ? 'إغلاق المساحات' : 'Lock Defense'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SCREEN 3: LIVE DRONE SCRIMMAGE TRAINING PITCH */}
      {screen === 'training' && (
        <div className="flex flex-1 flex-col gap-2 overflow-hidden p-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-950/25 px-3 py-1.5">
            <div>
              <div className="text-xs font-black text-[#f3d26b] sm:text-sm">
                {t.managerTrainingPitchTitle} ·{' '}
                {isRtl ? career.trainingNoteAr : career.trainingNoteEn}
              </div>
              <div className="text-[11px] font-semibold text-slate-200">
                {t.managerTrainingPitchHint} ({drillsDone})
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickLiveOrder('هنفتح الملعب')}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-black ${
                  career.pitchWidth === 'wider'
                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                    : 'border-white/15 bg-black/40 text-slate-200'
                }`}
              >
                {isRtl ? 'هنفتح الملعب' : 'Much Wider'}
              </button>
              <button
                type="button"
                onClick={() => handleQuickLiveOrder('لمسة واحدة')}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-black ${
                  career.passingStyle === 'one_touch'
                    ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                    : 'border-white/15 bg-black/40 text-slate-200'
                }`}
              >
                {isRtl ? 'لمسة واحدة' : '1-Touch'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setWhistleCount((c) => c + 1);
                  setDrillsDone((d) => d + 1);
                }}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#facc15] px-3 text-xs font-black text-[#07080b] shadow-lg active:scale-95"
              >
                <Megaphone className="h-4 w-4" />
                <span>{t.managerWhistleBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => handleFinishTrainingSession(Math.max(1, drillsDone))}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-400 px-3 text-xs font-black text-[#042412] active:scale-95"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isRtl ? 'إنهاء التدريب' : 'Finish Drill'}</span>
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-[240px]">
            <ManagerPitchCanvas
              mode="training"
              paused={false}
              playStyle={career.playStyle}
              teamMentality={career.teamMentality}
              defensiveLine={career.defensiveLine}
              pressingIntensity={career.pressingIntensity}
              passingStyle={career.passingStyle || 'mixed'}
              pitchWidth={career.pitchWidth || 'balanced'}
              tempo={career.tempo || 'calm'}
              liveOrderBanner={liveOrderBanner}
              scrimmageFocusType={career.scrimmageFocusType}
              weather="clear"
              squad={career.squad}
              homeColor="#0d9488"
              awayColor="#f59e0b"
              homeName={isRtl ? club.shortAr : club.shortEn}
              awayName={isRtl ? 'البدلاء' : 'Reserves'}
              lang={lang}
              secretTacticsActive={false}
              secretTrainingActive={false}
              opponentAnalysisActive={false}
              opponentRating={club.rating}
              refMoveInput={refInput}
              whistleTrigger={whistleCount}
              onTrainingComplete={handleFinishTrainingSession}
            />

            <div className="absolute bottom-3 start-3 grid grid-cols-3 gap-1 rounded-xl border border-white/15 bg-black/60 p-1.5">
              <div />
              <button
                type="button"
                onPointerDown={() => setRefInput({ x: 0, y: -1 })}
                onPointerUp={() => setRefInput({ x: 0, y: 0 })}
                className="flex h-8 w-8 items-center justify-center rounded bg-white/15 text-xs font-black"
              >
                ▲
              </button>
              <div />
              <button
                type="button"
                onPointerDown={() => setRefInput({ x: -1, y: 0 })}
                onPointerUp={() => setRefInput({ x: 0, y: 0 })}
                className="flex h-8 w-8 items-center justify-center rounded bg-white/15 text-xs font-black"
              >
                ◀
              </button>
              <button
                type="button"
                onPointerDown={() => setRefInput({ x: 0, y: 1 })}
                onPointerUp={() => setRefInput({ x: 0, y: 0 })}
                className="flex h-8 w-8 items-center justify-center rounded bg-white/15 text-xs font-black"
              >
                ▼
              </button>
              <button
                type="button"
                onPointerDown={() => setRefInput({ x: 1, y: 0 })}
                onPointerUp={() => setRefInput({ x: 0, y: 0 })}
                className="flex h-8 w-8 items-center justify-center rounded bg-white/15 text-xs font-black"
              >
                ▶
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 4: POST-MATCH REPORT & PRESS CONFERENCE */}
      {screen === 'report' && lastReport && (
        <div className="flex flex-1 items-center justify-center overflow-y-auto p-4">
          <div className="w-full max-w-2xl rounded-2xl border-2 border-[#d4af37]/70 bg-[#0a1226] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-black text-[#f3d26b]">
                <Award className="h-5 w-5" />
                <span>{t.managerReportTitle}</span>
              </div>
              <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                +{lastReport.budgetEarned} {isRtl ? 'بوينت مكافأة 💰' : 'Points 💰'}
              </span>
            </div>

            <div className="grid grid-cols-3 items-center rounded-xl border border-white/10 bg-black/40 p-4 text-center">
              <div className="font-black text-[#f3d26b]">
                {isRtl ? club.nameAr : club.nameEn}
              </div>
              <div className="font-display text-3xl font-black text-white tabular-nums">
                {lastReport.homeScore} - {lastReport.awayScore}
              </div>
              <div className="font-black text-slate-200">
                {isRtl ? opponent.nameAr : opponent.nameEn}
              </div>
            </div>

            <div className="text-xs font-bold text-cyan-300">
              ⭐ {isRtl ? 'نجم المباراة:' : 'Man of the Match:'}{' '}
              <span className="text-white">{lastReport.mvpName}</span>
            </div>

            {!lastReport.pressAnswered ? (
              <div className="space-y-2.5">
                <div className="text-xs font-black text-[#f3d26b]">
                  🎙️ {t.managerPressTitle}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={pressFreeInput}
                    onChange={(e) => setPressFreeInput(e.target.value)}
                    placeholder={
                      isRtl
                        ? 'اكتب تصريحك الحر للصحافة...'
                        : 'Type your custom press statement...'
                    }
                    className="h-9 flex-1 rounded-xl border border-white/15 bg-black/50 px-3 text-xs font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!pressFreeInput.trim()) return;
                      const res = analyzePressStatement(pressFreeInput);
                      soundEngine.playClick();
                      onUpdateCareer({
                        ...career,
                        teamSpirit: Math.max(
                          20,
                          Math.min(100, career.teamSpirit + res.spiritDelta)
                        ),
                        boardConfidence: Math.max(
                          20,
                          Math.min(100, career.boardConfidence + res.confidenceDelta)
                        ),
                        lastPressStatementAr: res.replyAr,
                        lastPressStatementEn: res.replyEn,
                      });
                      setLastReport({ ...lastReport, pressAnswered: true });
                      showToast(isRtl ? res.replyAr : res.replyEn);
                    }}
                    className="rounded-xl bg-sky-500 px-3 text-xs font-black text-[#041426]"
                  >
                    {isRtl ? 'نشر' : 'Publish'}
                  </button>
                </div>

                {MANAGER_PRESS_CHOICES.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateCareer({
                        ...career,
                        teamSpirit: Math.max(
                          20,
                          Math.min(100, career.teamSpirit + ch.spiritDelta)
                        ),
                        boardConfidence: Math.max(
                          20,
                          Math.min(100, career.boardConfidence + ch.confidenceDelta)
                        ),
                        lastPressStatementAr: ch.replyAr,
                        lastPressStatementEn: ch.replyEn,
                      });
                      setLastReport({ ...lastReport, pressAnswered: true });
                      showToast(isRtl ? ch.replyAr : ch.replyEn);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-start text-xs font-bold text-white hover:border-[#d4af37] hover:bg-[#d4af37]/15 transition"
                  >
                    <span>{isRtl ? ch.labelAr : ch.labelEn}</span>
                    <span className="text-[10px] text-emerald-300 shrink-0 ms-2">
                      {ch.spiritDelta >= 0 ? `+${ch.spiritDelta}` : ch.spiritDelta} 🔥
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setScreen('hub')}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#d4af37] text-sm font-black text-[#07080b] hover:bg-[#f0cd5e]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>
                  {isRtl ? 'العودة لغرفة المدير الفني' : 'Return to Manager Dugout'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* INDEPENDENT CLUB SWITCHER MODAL (18 Clubs) */}
      {showClubSwitcher && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/82 p-4">
          <div className="flex max-h-[84dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#d4af37]/60 bg-[#0a1226] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 text-sm font-black text-[#f3d26b]">
                <Building2 className="h-4 w-4" />
                <span>
                  {isRtl
                    ? 'اختر نادياً لبدء قيادة فنية مستقلة'
                    : 'Choose Any Club for Independent Manager Career'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowClubSwitcher(false)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {EGYPTIAN_CLUBS.map((c) => {
                const active = c.id === career.clubId;
                const unlockedByOffer = career.pendingClubOffer?.clubId === c.id;
                const isBigClubLocked =
                  c.rating > STARTER_MANAGER_MAX_RATING &&
                  !unlockedByOffer &&
                  career.trophies.length === 0 &&
                  c.id !== career.clubId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={isBigClubLocked}
                    onClick={() => {
                      soundEngine.playClick();
                      onResetCareer(c.id, career.managerName || managerNameInput.trim());
                      setShowClubSwitcher(false);
                      showToast(
                        isRtl
                          ? `بدأت مسيرتك التدريبية مع ${c.nameAr}!`
                          : `Started managing ${c.nameEn}!`
                      );
                    }}
                    className={`flex items-center gap-2 rounded-xl border p-2.5 text-start transition ${
                      active
                        ? 'border-[#d4af37] bg-[#d4af37]/20'
                        : isBigClubLocked
                        ? 'cursor-not-allowed border-white/5 bg-black/25 opacity-45'
                        : 'border-white/10 bg-black/40 hover:border-white/35'
                    }`}
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded-lg border border-white/60"
                      style={{
                        background: `linear-gradient(135deg, ${c.primary}, ${c.secondary})`,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-black text-white">
                        {isRtl ? c.nameAr : c.nameEn}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-[#f3d26b]">
                        <span>OVR {c.rating}</span>
                        {isBigClubLocked && (
                          <span className="text-slate-400">
                            🔒 {isRtl ? 'يُفتح بالبطولات' : 'Win Title'}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FULL-SCREEN 2.5D PLAYER HOUSE NEGOTIATION MODAL */}
      <PlayerHouseNegotiationModal
        open={Boolean(negotiateTarget)}
        lang={lang}
        clubName={isRtl ? club.nameAr : club.nameEn}
        clubColor={club.primary}
        budget={career.budget}
        target={negotiateTarget}
        onClose={() => setNegotiateTarget(null)}
        onSignPlayer={(tgt, finalFee) => {
          const startersSorted = [...starters].sort((a, b) => a.rating - b.rating);
          const demote = startersSorted[0];
          const newPlayer: ManagerPlayer = {
            id: `signed-${tgt.id}-${Date.now()}`,
            nameAr: tgt.nameAr,
            nameEn: tgt.nameEn,
            position: tgt.position,
            number: 99,
            slotIndex: demote ? demote.slotIndex : 5,
            pitchX: demote ? demote.pitchX : 50,
            pitchY: demote ? demote.pitchY : 25,
            rating: tgt.rating,
            baseValue: finalFee,
            marketValue: finalFee,
            stamina: 96,
            sharpness: 92,
            morale: 88,
            goals: 0,
            assists: 0,
            formScore: 8,
            injury: 'healthy' as const,
            injuryDaysLeft: 0,
            yellowCard: false,
            redCard: false,
            starter: true,
            kickTaker: tgt.position === 'FWD' || tgt.position === 'MID',
            instruction: 'default',
            pendingQuestion: null,
          };
          const updatedSquad: ManagerPlayer[] = [
            newPlayer,
            ...career.squad
              .map((p): ManagerPlayer =>
                demote && p.id === demote.id
                  ? { ...p, starter: false, slotIndex: -1 }
                  : p
              )
              .slice(0, 15),
          ];
          onUpdateCareer({
            ...career,
            budget: Math.max(0, career.budget - finalFee),
            transfersSignedThisWindow: career.transfersSignedThisWindow + 1,
            teamSpirit: Math.min(100, career.teamSpirit + 5),
            signedMarketPlayerIds: [...(career.signedMarketPlayerIds || []), tgt.id],
            squad: updatedSquad,
          });
          setNegotiateTarget(null);
          showToast(
            isRtl
              ? `تم التعاقد مع ${tgt.nameAr} بنجاح!`
              : `Signed ${tgt.nameEn} to the squad!`
          );
        }}
      />

      {/* Floating Drag Ghost Pill (Zero-Lag Ref Tracked for Bench Drags) */}
      {activeDragGhost && (
        <div
          ref={dragGhostRef}
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${activeDragGhost.x}px, ${activeDragGhost.y}px, 0) translate(-50%, -50%)`,
          }}
          className="pointer-events-none fixed z-[110] flex items-center gap-1.5 rounded-xl border-2 border-[#facc15] bg-[#0c1630]/95 px-3 py-1.5 text-xs font-black text-[#f3d26b] shadow-2xl"
        >
          <span
            className={`rounded px-1.5 py-0.5 text-[9px] font-black ${getPosBadgeClass(
              activeDragGhost.pos
            )}`}
          >
            {activeDragGhost.pos}
          </span>
          <span>{activeDragGhost.name}</span>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-4 left-1/2 z-[95] -translate-x-1/2 rounded-xl border border-[#d4af37] bg-[#081024]/95 px-4 py-2 text-xs font-black text-[#f3d26b] shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* Smooth Black-Gradient Transition Overlay for Training */}
      {trainingFade !== 'idle' && (
        <div
          className={`pointer-events-none fixed inset-0 z-[120] bg-gradient-to-b from-black via-[#02040a] to-black transition-opacity duration-300 ${
            trainingFade === 'out' ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Smooth Gradual Black-Gradient Transition Overlay for Bottom-Dock Pages (~1.0s) */}
      {(sectionFade !== 'idle' || sectionFadeLabel) && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className={`pointer-events-none fixed inset-0 z-[135] flex items-center justify-center bg-gradient-to-b from-black via-[#02050d] to-black transition-opacity duration-500 ${
            sectionFade === 'out' ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {sectionFadeLabel && (
            <div className="rounded-2xl border border-[#d4af37]/65 bg-[#091224]/95 px-6 py-3.5 text-sm font-black text-[#f3d26b] shadow-2xl">
              {isRtl
                ? `سيتم نقلك إلى ${sectionFadeLabel}...`
                : `Taking you to ${sectionFadeLabel}...`}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
