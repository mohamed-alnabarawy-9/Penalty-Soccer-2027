import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Cpu,
  Crown,
  Dumbbell,
  Eye,
  ListOrdered,
  Lock,
  Medal,
  MessageSquare,
  Move,
  Play,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Shirt,
  SkipForward,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { EGYPTIAN_CLUBS, TEXT } from '../data/customization';
import { LEGENDS } from '../data/legends';
import {
  advanceManagerLeagueRound,
  buildInitialManagerLeagueScorers,
  buildQuestionForPlayer,
  computeManagerSeasonAwards,
  computeTransferWindowForMatchday,
  createInitialManagerStandings,
  FORMATION_PRESETS,
  generateManagerDoubleRoundRobinSchedule,
  getScheduledManagerOpponentId,
  getSearchableLeaguePlayers,
  MANAGER_INITIAL_OFFERS,
  pickHarderClubOffer,
  sortManagerStandings,
} from '../data/managerData';
import { soundEngine } from '../game/sound';
import { Language } from '../types/game';
import {
  ManagerCareerState,
  ManagerCompetitionKey,
  ManagerPlayer,
  ManagerPlayerInstruction,
  ManagerPlayStyle,
  ManagerPosition,
  ManagerTransferTarget,
} from '../types/manager';
import { analyzePlayerDialogue } from '../utils/managerNlu';
import { MatchBroadcastView } from './MatchBroadcastView';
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
  | 'market'
  | 'standings';
type ManagerScreen = 'hub' | 'broadcast' | 'report';

const TRAINING_DURATION_MS = 60 * 60 * 1000;

function formatTrainingHMS(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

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
  const [playFade, setPlayFade] = useState<'idle' | 'out' | 'in'>('idle');
  const [matchChoiceOpen, setMatchChoiceOpen] = useState(false);
  const [lockedMatch, setLockedMatch] = useState<{
    matchday: number;
    opponentId: string;
  } | null>(null);
  const [seasonAwardsModalOpen, setSeasonAwardsModalOpen] = useState<boolean>(
    () => Boolean(career.pendingSeasonAwards)
  );
  const [trainingPosFilter, setTrainingPosFilter] = useState<'ALL' | ManagerPosition>('ALL');
  const [trainingNowMs, setTrainingNowMs] = useState<number>(() => Date.now());
  const [sectionFade, setSectionFade] = useState<'idle' | 'out' | 'in'>('idle');
  const [sectionFadeLabel, setSectionFadeLabel] = useState<string | null>(null);
  const sectionOutTimerRef = useRef<number | null>(null);
  const sectionInTimerRef = useRef<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showClubSwitcher, setShowClubSwitcher] = useState(false);

  const activeTrainingsMap = useMemo(() => {
    const map: Partial<
      Record<ManagerPosition, { playerId: string; startedAt: number; endsAt: number }>
    > = {
      ...(career.activeTrainings || {}),
    };
    if (career.activeTraining) {
      const legacyPlayer = career.squad.find(
        (p) => p.id === career.activeTraining?.playerId
      );
      if (legacyPlayer && !map[legacyPlayer.position]) {
        map[legacyPlayer.position] = career.activeTraining;
      }
    }
    return map;
  }, [career.activeTrainings, career.activeTraining, career.squad]);

  const activeTrainingSlots = useMemo(
    () =>
      (['FWD', 'MID', 'DEF', 'GK'] as const).map((pos) => {
        const slot = activeTrainingsMap[pos] || null;
        const player = slot
          ? career.squad.find((p) => p.id === slot.playerId) || null
          : null;
        return { pos, slot, player };
      }),
    [activeTrainingsMap, career.squad]
  );

  const activeTrainingCount = activeTrainingSlots.filter((s) => Boolean(s.slot)).length;

  useEffect(() => {
    if (activeTrainingCount === 0) return;
    setTrainingNowMs(Date.now());
    const id = window.setInterval(() => {
      setTrainingNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTrainingCount]);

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

  // Free-Text Player Dialogue State
  const [dialogueInput, setDialogueInput] = useState('');

  // Market Search & Club Filter
  const [marketSearch, setMarketSearch] = useState('');
  const [marketClubFilter, setMarketClubFilter] = useState<string>('all');
  const [negotiateTarget, setNegotiateTarget] =
    useState<ManagerTransferTarget | null>(null);

  const [lastReport, setLastReport] = useState<{
    homeScore: number;
    awayScore: number;
    mvpName: string;
    budgetEarned: number;
    opponentId: string;
    opponentNameAr: string;
    opponentNameEn: string;
    matchdayPlayed: number;
    seasonFinished: boolean;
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

  const scheduledOpponentId = useMemo(
    () =>
      getScheduledManagerOpponentId(
        career.leagueSchedule,
        career.matchday,
        club.id
      ),
    [career.leagueSchedule, career.matchday, club.id]
  );

  const opponent = useMemo(
    () =>
      EGYPTIAN_CLUBS.find((c) => c.id === scheduledOpponentId) ||
      EGYPTIAN_CLUBS.find((c) => c.id !== club.id) ||
      EGYPTIAN_CLUBS[1],
    [scheduledOpponentId, club.id]
  );

  const sortedStandings = useMemo(
    () =>
      sortManagerStandings(
        career.leagueStandings && career.leagueStandings.length === EGYPTIAN_CLUBS.length
          ? career.leagueStandings
          : createInitialManagerStandings()
      ),
    [career.leagueStandings]
  );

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

  // All 34 Matchdays play the Egyptian Premier League sequentially against every club twice
  const activeSequentialComp: ManagerCompetitionKey = 'league';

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

  // Personal 1-Hour Per-Player Training (Strictly 1 Player Per Position: FWD / MID / DEF / GK)
  const handleStartPlayerTraining = (playerId: string) => {
    const target = career.squad.find((p) => p.id === playerId);
    if (!target || target.rating >= 99) return;
    const pos = target.position;
    if (activeTrainingsMap[pos]) {
      const posNameAr =
        pos === 'FWD'
          ? 'الهجوم'
          : pos === 'MID'
          ? 'الوسط'
          : pos === 'DEF'
          ? 'الدفاع'
          : 'الحراس';
      showToast(
        isRtl
          ? `مركز ${posNameAr} مشغول حالياً — لاعب واحد فقط في كل مركز`
          : `${pos} training slot is busy — only 1 player per position`
      );
      return;
    }
    soundEngine.playWhistle();
    const startedAt = Date.now();
    const endsAt = startedAt + TRAINING_DURATION_MS;
    onUpdateCareer({
      ...career,
      activeTraining: null,
      activeTrainings: {
        ...activeTrainingsMap,
        [pos]: { playerId, startedAt, endsAt },
      },
    });
    showToast(
      isRtl
        ? `بدأ تدريب ${target.nameAr} (${pos}) لمدة ساعة`
        : `Started 1-hour training for ${target.nameEn} (${pos})`
    );
  };

  const handleClaimPlayerTraining = (pos: ManagerPosition) => {
    const active = activeTrainingsMap[pos];
    if (!active) return;
    if (Date.now() < active.endsAt) {
      showToast(
        isRtl
          ? 'لم تنتهِ ساعة التدريب بعد'
          : 'Training hour has not completed yet'
      );
      return;
    }
    const nextTrainings = { ...activeTrainingsMap };
    delete nextTrainings[pos];
    const target = career.squad.find((p) => p.id === active.playerId);
    if (!target) {
      onUpdateCareer({
        ...career,
        activeTraining: null,
        activeTrainings: nextTrainings,
      });
      return;
    }
    const apt = target.aptitude ?? 0.72;
    const ovrGain = apt >= 0.75 || Math.random() < apt ? 2 : 1;
    const updatedSquad = career.squad.map((p): ManagerPlayer =>
      p.id === target.id
        ? {
            ...p,
            rating: Math.min(99, p.rating + ovrGain),
            sharpness: Math.min(100, p.sharpness + 10),
            marketValue: Math.round(p.marketValue + ovrGain * 15_000),
          }
        : p
    );
    soundEngine.playVictory();
    onUpdateCareer({
      ...career,
      activeTraining: null,
      activeTrainings: nextTrainings,
      squad: updatedSquad,
    });
    showToast(
      isRtl
        ? `اكتمل تدريب ${target.nameAr}! تطور +${ovrGain} OVR`
        : `${target.nameEn} finished training! +${ovrGain} OVR`
    );
  };

  // Start Live Broadcast Match with Smooth Black Fade (using exact locked opponent!)
  const handleLaunchBroadcast = (comp: ManagerCompetitionKey) => {
    const frozen = lockedMatch ?? {
      matchday: career.matchday,
      opponentId: opponent.id,
    };
    setLockedMatch(frozen);
    soundEngine.playWhistle();
    setMatchChoiceOpen(false);
    setPlayFade('out');
    onUpdateCareer({ ...career, activeCompetition: comp });
    window.setTimeout(() => {
      setScreen('broadcast');
      setPlayFade('in');
      window.setTimeout(() => setPlayFade('idle'), 350);
    }, 360);
  };

  // Skip Match (Smooth Black Fade -> Instant Tactical Sim -> Result & Dues for exact locked opponent!)
  const handleSkipMatch = (comp: ManagerCompetitionKey) => {
    const frozen = lockedMatch ?? {
      matchday: career.matchday,
      opponentId: opponent.id,
    };
    const matchOpp =
      EGYPTIAN_CLUBS.find((c) => c.id === frozen.opponentId) || opponent;

    soundEngine.playWhistle();
    setMatchChoiceOpen(false);
    const avgStarterOvr =
      starters.reduce((acc, p) => acc + p.rating, 0) / Math.max(1, starters.length);
    const spiritBoost = (career.teamSpirit - 70) * 0.14;
    const tacticalBonus =
      (career.secretTacticsCampActive ? 3 : 0) +
      (career.secretTrainingCampActive ? 2 : 0) +
      (career.opponentAnalysisActive ? 2 : 0) +
      (career.pitchWidth === 'wider' ? 1 : 0);
    const edge = avgStarterOvr + spiritBoost + tacticalBonus - matchOpp.rating;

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

    const scorersPool = starters.filter(
      (p) => p.position === 'FWD' || p.position === 'MID'
    );
    const goalPool = scorersPool.length > 0 ? scorersPool : starters;
    const goalScorerIds: string[] = [];
    for (let g = 0; g < hScore; g++) {
      const pick = goalPool[Math.floor(Math.random() * goalPool.length)];
      if (pick) goalScorerIds.push(pick.id);
    }

    const mvpCandidate =
      (goalScorerIds[0]
        ? starters.find((p) => p.id === goalScorerIds[0])
        : null) ||
      starters.find((p) => p.position === 'FWD') ||
      starters.find((p) => p.position === 'MID') ||
      starters[0];

    setPlayFade('out');
    window.setTimeout(() => {
      handleFinishMatch(
        hScore,
        aScore,
        mvpCandidate?.id || '',
        comp,
        frozen,
        goalScorerIds
      );
      setPlayFade('in');
      window.setTimeout(() => setPlayFade('idle'), 350);
    }, 360);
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

  // Budget Services (Tactics Integration, In Thousands)
  const handleBudgetService = (
    service: 'secret_tactics' | 'secret_training' | 'analysis'
  ) => {
    const costs: Record<typeof service, number> = {
      secret_tactics: 150_000,
      secret_training: 120_000,
      analysis: 100_000,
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
    } else {
      onUpdateCareer({
        ...career,
        budget: career.budget - cost,
        opponentAnalysisActive: true,
      });
    }
    showToast(isRtl ? 'تم تفعيل الخدمة بنجاح!' : 'Service activated!');
  };

  const handleFinishMatch = (
    hScore: number,
    aScore: number,
    mvpId: string,
    overrideComp?: ManagerCompetitionKey,
    frozenCtx?: { matchday: number; opponentId: string } | null,
    homeGoalScorerIds: string[] = []
  ) => {
    const activeComp = overrideComp ?? 'league';
    const matchInfo = frozenCtx ?? lockedMatch ?? {
      matchday: career.matchday,
      opponentId: opponent.id,
    };
    const playedMatchday = matchInfo.matchday;
    const playedOpp =
      EGYPTIAN_CLUBS.find((c) => c.id === matchInfo.opponentId) || opponent;

    const won = hScore > aScore;
    const draw = hScore === aScore;
    // Dynamic rewards in thousands: Win +100,000, Draw +50,000, Loss +10,000
    const winBonus = won ? 100_000 : draw ? 50_000 : 10_000;
    const mvp =
      career.squad.find((p) => p.id === mvpId) || starters[9] || starters[10] || starters[0];

    const schedule =
      career.leagueSchedule && career.leagueSchedule.length === 34
        ? career.leagueSchedule
        : generateManagerDoubleRoundRobinSchedule();
    const baseStandings =
      career.leagueStandings && career.leagueStandings.length === EGYPTIAN_CLUBS.length
        ? career.leagueStandings
        : createInitialManagerStandings();
    const baseScorers =
      career.leagueScorers && career.leagueScorers.length >= EGYPTIAN_CLUBS.length * 10
        ? career.leagueScorers
        : buildInitialManagerLeagueScorers(club.id, career.squad);

    const effectiveGoalIds =
      homeGoalScorerIds.length > 0
        ? homeGoalScorerIds
        : Array.from({ length: hScore }, (_, idx) =>
            idx === 0 && mvp?.id ? mvp.id : starters[Math.min(10, 8 + (idx % 3))]?.id || ''
          ).filter(Boolean);

    const goalCountMap = new Map<string, number>();
    for (const gid of effectiveGoalIds) {
      goalCountMap.set(gid, (goalCountMap.get(gid) || 0) + 1);
    }

    const { nextStandings, nextScorers, userRank } = advanceManagerLeagueRound({
      standings: baseStandings,
      schedule,
      scorers: baseScorers,
      matchday: playedMatchday,
      userClubId: club.id,
      opponentClubId: playedOpp.id,
      userScore: hScore,
      oppScore: aScore,
      userGoalScorerIds: effectiveGoalIds,
      userMvpId: mvp?.id,
    });

    const userRow = nextStandings.find((r) => r.clubId === club.id);
    const comp = {
      ...career.competitions,
      leaguePlayed: userRow?.played ?? career.competitions.leaguePlayed + 1,
      leagueWon: userRow?.won ?? career.competitions.leagueWon,
      leagueDraw: userRow?.draw ?? career.competitions.leagueDraw,
      leagueLost: userRow?.lost ?? career.competitions.leagueLost,
      leaguePoints: userRow?.points ?? career.competitions.leaguePoints,
      leagueRank: userRank,
    };

    const rawNextMatchday = playedMatchday + 1;
    const seasonFinished = rawNextMatchday > 34;
    const nextMatchday = seasonFinished ? 34 : rawNextMatchday;
    const nextWindow = computeTransferWindowForMatchday(nextMatchday);

    const nextConf = Math.max(
      20,
      Math.min(100, career.boardConfidence + (won ? 7 : draw ? 1 : -6))
    );
    const nextSpirit = Math.max(
      20,
      Math.min(100, career.teamSpirit + (won ? 6 : draw ? 1 : -5))
    );

    const updatedSquad: ManagerPlayer[] = career.squad.map((p): ManagerPlayer => {
      const scoredBy = goalCountMap.get(p.id) || 0;
      const newVal = Math.max(
        90_000,
        Math.round(p.marketValue + (won ? 6_000 : -3_000) + scoredBy * 10_000)
      );
      return {
        ...p,
        stamina: Math.max(55, p.stamina - (p.starter ? 14 : 0)),
        goals: p.goals + scoredBy,
        yellowCard: false,
        redCard: false,
        marketValue: newVal,
        formScore: Math.max(4, Math.min(10, p.formScore + (won ? 1 : -1))),
      };
    });

    const newTrophies = [...career.trophies];
    let pendingSeasonAwards = career.pendingSeasonAwards ?? null;
    let seasonBonusTotal = winBonus;

    if (seasonFinished) {
      pendingSeasonAwards = computeManagerSeasonAwards({
        seasonNumber: career.seasonNumber,
        standings: nextStandings,
        scorers: nextScorers,
        userClubId: club.id,
        managerName: career.managerName || 'النبراوي',
      });
      seasonBonusTotal += pendingSeasonAwards.prizeCoins;
      if (pendingSeasonAwards.userWonLeague) {
        newTrophies.push(`الدوري المصري الممتاز (الموسم ${career.seasonNumber})`);
      }
    }

    const offer = pickHarderClubOffer(career.clubId, nextConf, nextSpirit);
    const unlockedTransfers = Boolean(career.seasonEndedOfferUnlocked) || seasonFinished;

    soundEngine.playCoin();
    onUpdateCareer({
      ...career,
      activeCompetition: activeComp,
      matchday: nextMatchday,
      restDaysRemaining: 0,
      budget: career.budget + seasonBonusTotal,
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
      competitions: comp,
      trophies: newTrophies,
      squad: updatedSquad,
      pendingClubOffer: offer,
      seasonEndedOfferUnlocked: unlockedTransfers,
      leagueSchedule: schedule,
      leagueStandings: nextStandings,
      leagueScorers: nextScorers,
      pendingSeasonAwards,
    });

    setLockedMatch(null);
    setLastReport({
      homeScore: hScore,
      awayScore: aScore,
      mvpName: isRtl ? mvp?.nameAr || '' : mvp?.nameEn || '',
      budgetEarned: winBonus,
      opponentId: playedOpp.id,
      opponentNameAr: playedOpp.nameAr,
      opponentNameEn: playedOpp.nameEn,
      matchdayPlayed: playedMatchday,
      seasonFinished,
    });
    setScreen('report');
    showToast(
      isRtl
        ? `انتهت المباراة ضد ${playedOpp.nameAr}! +${winBonus.toLocaleString()} مكافأة`
        : `Match finished vs ${playedOpp.nameEn}! +${winBonus.toLocaleString()} bonus`
    );
  };

  const handleStartNextManagerSeason = () => {
    soundEngine.playVictory();
    const freshSchedule = generateManagerDoubleRoundRobinSchedule();
    const freshStandings = createInitialManagerStandings();
    const resetSquad: ManagerPlayer[] = career.squad.map((p) => ({
      ...p,
      goals: 0,
      assists: 0,
      stamina: 96,
      yellowCard: false,
      redCard: false,
    }));
    const freshScorers = buildInitialManagerLeagueScorers(club.id, resetSquad);
    const nextSeasonNum = career.seasonNumber + 1;
    onUpdateCareer({
      ...career,
      seasonNumber: nextSeasonNum,
      matchday: 1,
      transferWindow: computeTransferWindowForMatchday(1),
      transfersSignedThisWindow: 0,
      competitions: {
        ...career.competitions,
        leaguePlayed: 0,
        leagueWon: 0,
        leagueDraw: 0,
        leagueLost: 0,
        leaguePoints: 0,
        leagueRank: 1,
      },
      squad: resetSquad,
      leagueSchedule: freshSchedule,
      leagueStandings: freshStandings,
      leagueScorers: freshScorers,
      pendingSeasonAwards: null,
    });
    setSeasonAwardsModalOpen(false);
    setLastReport(null);
    setScreen('hub');
    setSection('home');
    showToast(
      isRtl
        ? `بدأ الموسم ${nextSeasonNum} من الدوري المصري الممتاز!`
        : `Season ${nextSeasonNum} of Egyptian Premier League kicked off!`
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
                          <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] font-black text-emerald-300 tabular-nums">
                            💰 {offer.offeredBudget.toLocaleString()}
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
        const activePreset = FORMATION_PRESETS[presetIdx] || FORMATION_PRESETS[0];
        const canSwitchClub = Boolean(
          career.seasonEndedOfferUnlocked && career.pendingClubOffer
        );

        const handleOpenClubOfferModal = () => {
          soundEngine.playClick();
          if (!canSwitchClub) {
            showToast(
              isRtl
                ? 'الانتقال لنادٍ آخر يُفتح فقط بعد انتهاء الموسم ووصول عرض رسمي'
                : 'Club transfers open only after season end with an official offer'
            );
            return;
          }
          setShowClubSwitcher(true);
        };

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
              {/* Crisp Floodlit Pitch Backdrop (Zero Bottom Banding) */}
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

                  <div className="flex min-w-0 items-center gap-2">
                    <img
                      src="/ela-192x192.png"
                      alt="Egyptian League Arena"
                      className="h-7 w-7 shrink-0 rounded-lg border border-[#d4af37]/75 object-cover shadow"
                    />
                    <h1 className="truncate text-xs font-black tracking-tight text-white sm:text-sm">
                      {isRtl ? `Egyptian League Arena · ${club.shortAr}` : `Egyptian League Arena · ${club.shortEn}`}
                    </h1>
                  </div>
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
                      navigateManagerSection(
                        'standings',
                        isRtl ? 'جدول الدوري' : 'League Table'
                      );
                    }}
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-white/10 transition whitespace-nowrap"
                  >
                    <ListOrdered className="h-3.5 w-3.5 text-cyan-300" />
                    <span>
                      {isRtl ? 'الترتيب' : 'Standings'} (#{career.competitions.leagueRank})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenClubOfferModal}
                    className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                      canSwitchClub
                        ? 'text-emerald-200 hover:bg-white/10'
                        : 'text-slate-300/75 hover:bg-white/10'
                    }`}
                  >
                    {canSwitchClub ? (
                      <Building2 className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-amber-300/80" />
                    )}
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
                    <span>{t.back}</span>
                  </button>
                </nav>

                {/* Right Club Pill */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleOpenClubOfferModal}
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

              {/* BOTTOM MANAGER CHOICES DOCK (5 CLEAN SLOTS MATCHING MAIN MENU) */}
              <footer className="relative z-10 mx-auto w-full max-w-6xl">
                <div dir="ltr" className="grid grid-cols-5 items-end gap-1.5 sm:gap-2.5">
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

                  {/* 2. Personal 1-Hour Training */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      navigateManagerSection('training', isRtl ? 'التدريب' : 'Training');
                    }}
                    className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
                  >
                    <span className="mb-1 max-w-full truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 tabular-nums sm:px-2 sm:text-[10px]">
                      {activeTrainingCount > 0
                        ? `${activeTrainingCount}/4 · ${formatTrainingHMS(
                            Math.min(
                              ...activeTrainingSlots
                                .filter((s) => s.slot)
                                .map((s) => Math.max(0, (s.slot?.endsAt ?? 0) - trainingNowMs))
                            )
                          )}`
                        : isRtl
                        ? '4 مراكز متاحة'
                        : '4 Slots Ready'}
                    </span>
                    <div className="flex h-11 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#fbbf24] to-[#d97706] shadow-[0_8px_22px_rgba(245,158,11,0.32)] transition group-hover:brightness-110 sm:h-13">
                      <Dumbbell className="h-5 w-5 text-white sm:h-6 sm:w-6" />
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                      {isRtl ? 'التدريب' : 'Training'}
                    </span>
                    <span className="hidden truncate text-[10px] font-semibold text-amber-200/80 sm:block">
                      {isRtl ? 'تطوير اللاعبين' : 'Player Growth'}
                    </span>
                  </button>

                  {/* 3. Tactics + Camps */}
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
                      {isRtl ? 'خطة ومعسكرات' : 'Tactics & Camp'}
                    </span>
                  </button>

                  {/* 4. Lineup (Standalone Ref Image 2 Screen) */}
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

                  {/* 5. Fixture Card + Start Match Choice Modal Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      if (career.pendingSeasonAwards) {
                        setSeasonAwardsModalOpen(true);
                        return;
                      }
                      setLockedMatch({
                        matchday: career.matchday,
                        opponentId: opponent.id,
                      });
                      setMatchChoiceOpen(true);
                    }}
                    className="group relative flex flex-col items-stretch focus:outline-none active:scale-95 transition"
                  >
                    <div
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className="mb-1 flex items-center justify-between gap-1 rounded-xl border border-cyan-300/45 bg-[#071538]/95 px-2 py-1 shadow-md"
                    >
                      <span className="truncate text-[8.5px] font-black text-[#facc15]">
                        {career.pendingSeasonAwards
                          ? isRtl
                            ? 'نهاية الموسم'
                            : 'Season End'
                          : isRtl
                          ? `جولة ${career.matchday}/34`
                          : `MD ${career.matchday}/34`}
                      </span>
                      <span className="truncate text-[9.5px] font-black text-white">
                        {career.pendingSeasonAwards
                          ? isRtl
                            ? 'جوائز الموسم 🏆'
                            : 'Awards 🏆'
                          : isRtl
                          ? `${club.shortAr} VS ${opponent.shortAr}`
                          : `${club.shortEn} VS ${opponent.shortEn}`}
                      </span>
                    </div>

                    <div className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-[#22d3ee] to-[#0284c7] shadow-[0_8px_22px_rgba(34,211,238,0.38)] transition group-hover:brightness-110 sm:h-13">
                      {career.pendingSeasonAwards ? (
                        <Trophy className="h-5 w-5 text-[#fde047] sm:h-6 sm:w-6" />
                      ) : (
                        <Play className="h-5 w-5 fill-white text-white sm:h-6 sm:w-6" />
                      )}
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-black text-white sm:text-xs">
                      {career.pendingSeasonAwards
                        ? isRtl
                          ? 'تتويج الموسم'
                          : 'Season Awards'
                        : t.startMatchBtn}
                    </span>
                    <span className="hidden truncate text-[10px] font-semibold text-cyan-200/85 sm:block">
                      {career.pendingSeasonAwards
                        ? isRtl
                          ? `المركز #${career.pendingSeasonAwards.userRank}`
                          : `Rank #${career.pendingSeasonAwards.userRank}`
                        : isRtl
                        ? `${club.shortAr} VS ${opponent.shortAr}`
                        : `${club.shortEn} VS ${opponent.shortEn}`}
                    </span>
                  </button>
                </div>

                {/* Quiet Attribution Line */}
                <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-400">
                  <span>
                    <strong className="text-[#f3d26b]">Egyptian League Arena</strong> ·{' '}
                    {isRtl ? 'النبراوي · المدير الفني' : 'El-Nabraawy · Manager'}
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
              <div className="relative z-30 flex w-[76px] shrink-0 flex-col items-start justify-between py-2 sm:w-[110px]">
                <div className="flex flex-col items-start gap-2">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/90 shadow-xl sm:h-11 sm:w-11"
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
                    className={`relative flex h-10 w-10 items-center justify-center rounded-xl border-2 shadow-xl transition active:scale-95 sm:h-11 sm:w-11 ${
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
                  <span className="text-[9px] font-black text-cyan-200/90">
                    {isRtl ? 'البدلاء' : 'Subs'}
                  </span>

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
                  className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-gradient-to-r from-emerald-500 to-green-600 px-3 py-1.5 text-xs font-black text-white shadow-[0_6px_22px_rgba(16,185,129,0.5)] hover:brightness-110 active:scale-95"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{isRtl ? 'العودة' : 'Back'}</span>
                </button>
              </div>

              {/* CENTER: WIDE LANDSCAPE-FITTED DARK-EMERALD PITCH (ZERO ADS, ZERO OVERLAYS ON PLAYERS) */}
              <div className="relative z-10 flex h-full min-w-0 flex-1 max-w-[740px] flex-col">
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
                          className={`relative flex w-[48px] flex-col overflow-hidden rounded-lg border-2 shadow-[0_6px_14px_rgba(0,0,0,0.72)] sm:w-[60px] ${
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

              {/* RIGHT FLANK: DEDICATED SIDE BENCH PANEL (NEVER COVERS THE PITCH!) */}
              {benchDrawerOpen ? (
                <aside
                  dir={isRtl ? 'rtl' : 'ltr'}
                  className="animate-fade-in relative z-30 ml-2 flex h-full w-[148px] shrink-0 flex-col gap-1.5 overflow-y-auto rounded-xl border border-[#d4af37]/55 bg-[#081022]/96 p-2 shadow-2xl sm:ml-3 sm:w-[205px]"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="flex items-center gap-1 text-[10px] font-black text-[#f3d26b] sm:text-[11px]">
                      <Users className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                      {isRtl ? `البدلاء (${bench.length})` : `Subs (${bench.length})`}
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
                        className="cursor-grab select-none rounded-xl border border-white/15 bg-[#101c38] p-1.5 touch-none hover:border-[#facc15] active:cursor-grabbing sm:p-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex min-w-0 items-center gap-1">
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[8.5px] font-black ${getPosBadgeClass(
                                p.position
                              )}`}
                            >
                              {p.position}
                            </span>
                            <span className="truncate text-[10px] font-black text-white sm:text-[11px]">
                              {isRtl ? p.nameAr : p.nameEn}
                            </span>
                          </div>
                          <span className="text-[10px] font-black text-[#facc15] tabular-nums">
                            {p.rating}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-1.5">
                          <div className="flex flex-1 items-center gap-1">
                            <span className="text-[8.5px] font-black text-emerald-300 tabular-nums">
                              {p.stamina}%
                            </span>
                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/55">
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
                            className="rounded-md bg-emerald-500/25 px-1.5 py-0.5 text-[8.5px] font-black text-emerald-200 hover:bg-emerald-500/40 sm:px-2 sm:text-[9px]"
                          >
                            {isRtl ? 'إشراك' : 'Sub In'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </aside>
              ) : (
                <div className="relative z-10 hidden w-[76px] shrink-0 sm:block sm:w-[110px]" />
              )}
            </div>
          );
        }

        // FULLSCREEN SUB-PAGES (Tactics, Personal Training, Market)
        const trainingFilteredPlayers = career.squad.filter((p) =>
          trainingPosFilter === 'ALL' ? true : p.position === trainingPosFilter
        );

        return (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#060c1a]">
            <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-16 sm:p-4 sm:pb-16">
              {/* Compact Fullscreen Section Title Bar */}
              <div className="mx-auto mb-3 flex max-w-6xl items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <h2 className="text-sm font-black text-[#f3d26b] sm:text-base">
                  {section === 'tactics'
                    ? isRtl
                      ? 'التكتيكات والمعسكرات'
                      : 'Tactics & Match Prep'
                    : section === 'training'
                    ? isRtl
                      ? 'التدريب الشخصي (ساعة لكل لاعب)'
                      : 'Personal Player Training (1 Hour)'
                    : section === 'standings'
                    ? isRtl
                      ? `جدول الدوري المصري الممتاز · الموسم ${career.seasonNumber}`
                      : `Egyptian Premier League Table · Season ${career.seasonNumber}`
                    : isRtl
                    ? 'سوق الانتقالات (الميركاتو)'
                    : 'Transfer Market'}
                </h2>
                <div className="flex items-center gap-2 text-[11px] font-black text-slate-300">
                  {section === 'standings' && (
                    <span className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-cyan-200 tabular-nums">
                      {isRtl
                        ? `الجولة ${career.competitions.leaguePlayed}/34 · فوز = 3 نقاط`
                        : `Played ${career.competitions.leaguePlayed}/34 · Win = 3 Pts`}
                    </span>
                  )}
                  <span className="rounded-lg bg-black/45 px-2.5 py-1 text-[#f3d26b] tabular-nums">
                    💰 {career.budget.toLocaleString()}
                  </span>
                </div>
              </div>

          {/* SECTION: 18-CLUB LEAGUE STANDINGS, SEQUENTIAL SCHEDULE & SEASON AWARD LEADERS */}
          {section === 'standings' && (() => {
            const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
            const scorersList = career.leagueScorers || [];
            const topScorerNow = [...scorersList].sort((a, b) => b.goals - a.goals || b.rating - a.rating)[0];
            const bestGkNow = [...scorersList]
              .filter((s) => s.position === 'GK')
              .sort((a, b) => b.cleanSheets - a.cleanSheets || b.rating - a.rating)[0];
            const scheduleRounds = career.leagueSchedule || [];

            return (
              <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 lg:grid-cols-12">
                {/* 18-Club League Standings Table */}
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0c1428] lg:col-span-8">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 bg-black/40 text-[10px] font-black text-slate-400">
                          <th className="px-2.5 py-2 text-center">#</th>
                          <th className="px-2.5 py-2 text-start">
                            {isRtl ? 'النادي' : 'Club'}
                          </th>
                          <th className="px-2 py-2 text-center">
                            {isRtl ? 'لعب' : 'P'}
                          </th>
                          <th className="px-2 py-2 text-center text-emerald-300">
                            {isRtl ? 'فاز' : 'W'}
                          </th>
                          <th className="px-2 py-2 text-center text-amber-300">
                            {isRtl ? 'تعادل' : 'D'}
                          </th>
                          <th className="px-2 py-2 text-center text-red-300">
                            {isRtl ? 'خسر' : 'L'}
                          </th>
                          <th className="px-2 py-2 text-center">+/-</th>
                          <th className="px-2.5 py-2 text-center text-[#f3d26b]">
                            {isRtl ? 'نقاط' : 'PTS'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {sortedStandings.map((row, idx) => {
                          const c = clubMap.get(row.clubId);
                          if (!c) return null;
                          const isUser = c.id === club.id;
                          const gd = row.goalsFor - row.goalsAgainst;
                          const rank = idx + 1;
                          return (
                            <tr
                              key={c.id}
                              className={
                                isUser
                                  ? 'bg-[#d4af37]/18 font-black text-white'
                                  : 'hover:bg-white/[0.03] text-slate-200'
                              }
                            >
                              <td className="px-2.5 py-1.5 text-center tabular-nums">
                                <span
                                  className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-black ${
                                    rank === 1
                                      ? 'bg-[#d4af37] text-[#07080b]'
                                      : rank <= 4
                                      ? 'bg-emerald-500/25 text-emerald-300'
                                      : rank >= 16
                                      ? 'bg-red-500/25 text-red-300'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {rank}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/50"
                                    style={{
                                      background: `linear-gradient(135deg, ${c.primary}, ${c.secondary})`,
                                    }}
                                  />
                                  <span className="truncate font-extrabold">
                                    {isRtl ? c.nameAr : c.nameEn}
                                  </span>
                                  {isUser && (
                                    <span className="rounded bg-[#d4af37] px-1.5 py-0.5 text-[9px] font-black text-[#07080b]">
                                      {isRtl ? 'أنت' : 'YOU'}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-2 py-1.5 text-center tabular-nums">
                                {row.played}
                              </td>
                              <td className="px-2 py-1.5 text-center font-bold text-emerald-300 tabular-nums">
                                {row.won}
                              </td>
                              <td className="px-2 py-1.5 text-center font-bold text-amber-300 tabular-nums">
                                {row.draw}
                              </td>
                              <td className="px-2 py-1.5 text-center font-bold text-red-300 tabular-nums">
                                {row.lost}
                              </td>
                              <td className="px-2 py-1.5 text-center tabular-nums">
                                {gd > 0 ? `+${gd}` : gd}
                              </td>
                              <td className="px-2.5 py-1.5 text-center font-display text-xs font-black text-[#facc15] tabular-nums">
                                {row.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Right Column: Live Season Award Leaders + Ordered Sequential Fixtures */}
                <div className="flex flex-col gap-3 lg:col-span-4">
                  <div className="space-y-2 rounded-2xl border border-[#d4af37]/40 bg-[#0c1428] p-3">
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#f3d26b]">
                      <Trophy className="h-4 w-4" />
                      <span>
                        {isRtl ? 'سباق جوائز نهاية الموسم' : 'Season Award Leaders'}
                      </span>
                    </div>

                    {topScorerNow && (
                      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs">
                        <div>
                          <div className="text-[10px] font-bold text-cyan-300">
                            ⚽ {isRtl ? 'هداف الدوري الحالي' : 'Top Scorer'}
                          </div>
                          <div className="font-black text-white">
                            {isRtl ? topScorerNow.nameAr : topScorerNow.nameEn}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isRtl
                              ? clubMap.get(topScorerNow.clubId)?.shortAr
                              : clubMap.get(topScorerNow.clubId)?.shortEn}
                          </div>
                        </div>
                        <span className="rounded-lg bg-[#d4af37]/20 px-2.5 py-1 font-display text-sm font-black text-[#facc15] tabular-nums">
                          {topScorerNow.goals}
                        </span>
                      </div>
                    )}

                    {bestGkNow && (
                      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs">
                        <div>
                          <div className="text-[10px] font-bold text-emerald-300">
                            🧤 {isRtl ? 'أفضل حارس (شباك نظيفة)' : 'Clean Sheet Leader'}
                          </div>
                          <div className="font-black text-white">
                            {isRtl ? bestGkNow.nameAr : bestGkNow.nameEn}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isRtl
                              ? clubMap.get(bestGkNow.clubId)?.shortAr
                              : clubMap.get(bestGkNow.clubId)?.shortEn}
                          </div>
                        </div>
                        <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-display text-sm font-black text-emerald-300 tabular-nums">
                          {bestGkNow.cleanSheets}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Ordered 34-Matchday Club Schedule */}
                  <div className="flex max-h-[320px] flex-col rounded-2xl border border-white/15 bg-[#0c1428] p-3">
                    <div className="mb-2 text-xs font-black text-cyan-300">
                      {isRtl
                        ? 'جدول مبارياتك بالترتيب (1 → 34)'
                        : 'Sequential Fixtures (MD 1 → 34)'}
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
                      {Array.from({ length: 34 }, (_, rIdx) => {
                        const md = rIdx + 1;
                        const oppId = getScheduledManagerOpponentId(
                          scheduleRounds,
                          md,
                          club.id
                        );
                        const oppC = clubMap.get(oppId);
                        const playedCount = career.competitions.leaguePlayed;
                        const isDone = md <= playedCount;
                        const isCurrent =
                          !career.pendingSeasonAwards && md === career.matchday;
                        return (
                          <div
                            key={md}
                            className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                              isCurrent
                                ? 'border-cyan-400 bg-cyan-950/60 text-white'
                                : isDone
                                ? 'border-white/5 bg-black/25 text-slate-400'
                                : 'border-white/10 bg-black/40 text-slate-200'
                            }`}
                          >
                            <span className="font-mono text-[10px] text-[#f3d26b] tabular-nums">
                              #{md}
                            </span>
                            <span className="truncate px-2">
                              {oppC ? (isRtl ? oppC.nameAr : oppC.nameEn) : oppId}
                            </span>
                            <span className="text-[10px]">
                              {isCurrent
                                ? isRtl
                                  ? '◀ القادمة'
                                  : '◀ Next'
                                : isDone
                                ? '✓'
                                : `OVR ${oppC?.rating ?? ''}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* SECTION 2: TEAM TACTICS (HORIZONTAL STRIPS + INTEGRATED CAMPS) & PLAYER DIALOGUE */}
          {section === 'tactics' && (
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="space-y-2.5 rounded-2xl border border-white/15 bg-[#0c1428] p-3.5 lg:col-span-7">
                {/* Integrated Match Prep Camps (Secret Tactics / Secret Training / Opponent Analysis) */}
                <div className="space-y-1">
                  <div className="text-xs font-black text-[#f3d26b]">
                    {isRtl ? 'التجهيز والمعسكرات السرية' : 'Match Prep & Secret Camps'}
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1.5">
                    <button
                      type="button"
                      disabled={career.secretTacticsCampActive}
                      onClick={() => handleBudgetService('secret_tactics')}
                      className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition ${
                        career.secretTacticsCampActive
                          ? 'border-emerald-400 bg-emerald-950/55 text-emerald-200'
                          : 'border-cyan-400/40 bg-cyan-950/35 text-cyan-200 hover:border-cyan-300'
                      }`}
                    >
                      <Cpu className="h-4 w-4" />
                      <span>{isRtl ? 'التكتيك السري' : 'Secret Tactics'}</span>
                      <span className="rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-[#f3d26b] tabular-nums">
                        {career.secretTacticsCampActive
                          ? isRtl
                            ? 'مفعّل ✓'
                            : 'Active ✓'
                          : (150_000).toLocaleString()}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={career.secretTrainingCampActive}
                      onClick={() => handleBudgetService('secret_training')}
                      className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition ${
                        career.secretTrainingCampActive
                          ? 'border-emerald-400 bg-emerald-950/55 text-emerald-200'
                          : 'border-emerald-400/35 bg-emerald-950/35 text-emerald-200 hover:border-emerald-300'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>{isRtl ? 'المعسكر' : 'Training Camp'}</span>
                      <span className="rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-[#f3d26b] tabular-nums">
                        {career.secretTrainingCampActive
                          ? isRtl
                            ? 'مفعّل ✓'
                            : 'Active ✓'
                          : (120_000).toLocaleString()}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={career.opponentAnalysisActive}
                      onClick={() => handleBudgetService('analysis')}
                      className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition ${
                        career.opponentAnalysisActive
                          ? 'border-emerald-400 bg-emerald-950/55 text-emerald-200'
                          : 'border-purple-400/40 bg-purple-950/35 text-purple-200 hover:border-purple-300'
                      }`}
                    >
                      <Eye className="h-4 w-4" />
                      <span>{isRtl ? 'تحليل الخصم' : 'Opponent Analysis'}</span>
                      <span className="rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-[#f3d26b] tabular-nums">
                        {career.opponentAnalysisActive
                          ? isRtl
                            ? 'مفعّل ✓'
                            : 'Active ✓'
                          : (100_000).toLocaleString()}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Play Style Horizontal Strip */}
                <div className="space-y-1">
                  <div className="text-[11px] font-black text-slate-300">
                    {isRtl ? 'أسلوب اللعب:' : 'Play Style:'}
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1.5">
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
                        className={`min-h-[36px] shrink-0 rounded-xl border px-3.5 text-xs font-black transition ${
                          career.playStyle === st
                            ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                            : 'border-white/15 bg-black/35 text-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Width, Passing, Tempo Horizontal Strips */}
                <div className="space-y-1">
                  <div className="text-[11px] font-black text-slate-300">
                    {isRtl ? 'الانتشار والتمرير والريتم:' : 'Width, Passing & Tempo:'}
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1.5 text-[11px] font-black">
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
                        className={`shrink-0 rounded-lg border px-3 py-1.5 ${
                          (career.pitchWidth || 'balanced') === wk
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                            : 'border-white/10 bg-black/35 text-slate-300'
                        }`}
                      >
                        {wl}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onUpdateCareer({ ...career, passingStyle: 'mixed' });
                      }}
                      className={`shrink-0 rounded-lg border px-3 py-1.5 ${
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
                      className={`shrink-0 rounded-lg border px-3 py-1.5 ${
                        career.passingStyle === 'one_touch'
                          ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200'
                          : 'border-white/10 bg-black/30 text-slate-400'
                      }`}
                    >
                      {isRtl ? 'لمسة واحدة' : '1-Touch'}
                    </button>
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
                        className={`shrink-0 rounded-lg border px-3 py-1.5 ${
                          (career.tempo || 'calm') === tKey
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-white/10 bg-black/30 text-slate-400'
                        }`}
                      >
                        {tLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mentality, Defensive Line & Pressing Horizontal Strip */}
                <div className="space-y-1">
                  <div className="text-[11px] font-black text-slate-300">
                    {isRtl ? 'العقلية وخط الدفاع والضغط:' : 'Mentality, Line & Pressing:'}
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1.5 text-[11px] font-black">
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
                        className={`shrink-0 rounded-lg border px-3 py-1.5 ${
                          career.teamMentality === m
                            ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                            : 'border-white/10 bg-black/30 text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                    {(
                      [
                        ['deep', isRtl ? 'دفاع متراجع' : 'Deep Line'],
                        ['normal', isRtl ? 'دفاع متوازن' : 'Normal Line'],
                        ['high', isRtl ? 'دفاع متقدم' : 'High Line'],
                      ] as [ManagerCareerState['defensiveLine'], string][]
                    ).map(([dl, lbl]) => (
                      <button
                        key={dl}
                        type="button"
                        onClick={() => onUpdateCareer({ ...career, defensiveLine: dl })}
                        className={`shrink-0 rounded-lg border px-3 py-1.5 ${
                          career.defensiveLine === dl
                            ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                            : 'border-white/10 bg-black/30 text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                    {(
                      [
                        ['low', isRtl ? 'ضغط منخفض' : 'Low Press'],
                        ['medium', isRtl ? 'ضغط متوسط' : 'Mid Press'],
                        ['gegenpress', isRtl ? 'ضغط شامل' : 'Gegenpress'],
                      ] as [ManagerCareerState['pressingIntensity'], string][]
                    ).map(([pr, lbl]) => (
                      <button
                        key={pr}
                        type="button"
                        onClick={() => onUpdateCareer({ ...career, pressingIntensity: pr })}
                        className={`shrink-0 rounded-lg border px-3 py-1.5 ${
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

                {/* Horizontal Player Selection Strip */}
                <div className="border-t border-white/10 pt-2">
                  <div className="mb-1.5 text-xs font-black text-cyan-300">
                    {isRtl ? 'اختر لاعباً لتوجيهه ومحادثته:' : 'Select Player:'}
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1.5">
                    {career.squad.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlayerId(p.id)}
                        className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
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

                {/* Horizontal Player Instructions Strip */}
                {selectedPlayer && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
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
                        className={`shrink-0 rounded-lg border px-3 py-1.5 text-[10px] font-black ${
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

              <div className="flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#0c1428] p-3.5 lg:col-span-5">
                {selectedPlayer && (
                  <div className="space-y-1.5 border-b border-white/10 pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-black text-white">
                          💬 {isRtl ? selectedPlayer.nameAr : selectedPlayer.nameEn} (#
                          {selectedPlayer.number})
                        </div>
                        <div className="text-[11px] font-bold text-slate-300">
                          {selectedPlayer.position} · OVR {selectedPlayer.rating} ·{' '}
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
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {selectedPlayer.pendingQuestion.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            handleAnswerQuickQuestion(selectedPlayer, opt)
                          }
                          className="shrink-0 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-start text-[11px] font-bold text-white hover:border-[#d4af37]"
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

          {/* SECTION 3: PERSONAL 1-HOUR PER-POSITION TRAINING (STRICTLY 1 PLAYER PER POSITION) */}
          {section === 'training' && (
            <div className="mx-auto max-w-6xl space-y-3">
              {/* 4-Position Training Slots Board (FWD, MID, DEF, GK) */}
              <div className="rounded-2xl border border-amber-400/45 bg-[#0c1428] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-black text-[#f3d26b]">
                    <Clock className="h-5 w-5 text-amber-300" />
                    <span>
                      {isRtl
                        ? 'التدريب حسب المركز (لاعب واحد فقط في كل مركز)'
                        : 'Per-Position Training (1 Player Per Position)'}
                    </span>
                  </div>
                  <span className="rounded-lg border border-cyan-400/35 bg-cyan-950/55 px-2.5 py-1 text-[11px] font-bold text-cyan-200 tabular-nums">
                    {isRtl
                      ? `النشط حالياً: ${activeTrainingCount} / 4 مراكز`
                      : `Active: ${activeTrainingCount} / 4 Positions`}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {activeTrainingSlots.map(({ pos, slot, player }) => {
                    const remainingMs = slot ? Math.max(0, slot.endsAt - trainingNowMs) : 0;
                    const progressPct = slot
                      ? Math.min(
                          100,
                          Math.max(
                            0,
                            ((TRAINING_DURATION_MS - remainingMs) / TRAINING_DURATION_MS) * 100
                          )
                        )
                      : 0;
                    const posLabel =
                      pos === 'FWD'
                        ? isRtl
                          ? 'مهاجم واحد'
                          : '1 Forward'
                        : pos === 'MID'
                        ? isRtl
                          ? 'لاعب وسط واحد'
                          : '1 Midfielder'
                        : pos === 'DEF'
                        ? isRtl
                          ? 'مدافع واحد'
                          : '1 Defender'
                        : isRtl
                        ? 'حارس واحد'
                        : '1 Goalkeeper';

                    return (
                      <div
                        key={pos}
                        className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 ${
                          slot
                            ? 'border-emerald-400/45 bg-emerald-950/30'
                            : 'border-white/10 bg-black/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-black ${getPosBadgeClass(
                              pos
                            )}`}
                          >
                            {pos}
                          </span>
                          <span className="text-[11px] font-extrabold text-slate-200">
                            {posLabel}
                          </span>
                        </div>

                        {slot && player ? (
                          <>
                            <div className="flex items-center justify-between gap-1 text-xs font-black text-white">
                              <span className="truncate">
                                {isRtl ? player.nameAr : player.nameEn}
                              </span>
                              <span className="shrink-0 text-[#facc15] tabular-nums">
                                {player.rating}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-xs font-black text-[#facc15] tabular-nums">
                                {formatTrainingHMS(remainingMs)}
                              </span>
                              <button
                                type="button"
                                disabled={remainingMs > 0}
                                onClick={() => handleClaimPlayerTraining(pos)}
                                className="flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-400 px-2 text-[11px] font-black text-[#042412] hover:bg-emerald-300 disabled:opacity-40"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{isRtl ? 'استلام' : 'Claim'}</span>
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="rounded-lg border border-dashed border-white/15 bg-black/25 px-2 py-2.5 text-center text-[11px] font-bold text-slate-400">
                            {isRtl ? 'متاح لاختيار لاعب' : 'Slot Open'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Horizontal Position Filter Tabs */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {(
                  [
                    ['ALL', isRtl ? 'الكل' : 'All'],
                    ['FWD', isRtl ? 'هجوم' : 'FWD'],
                    ['MID', isRtl ? 'وسط' : 'MID'],
                    ['DEF', isRtl ? 'دفاع' : 'DEF'],
                    ['GK', isRtl ? 'حراس' : 'GK'],
                  ] as const
                ).map(([posKey, posLbl]) => (
                  <button
                    key={posKey}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setTrainingPosFilter(posKey);
                    }}
                    className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-black transition ${
                      trainingPosFilter === posKey
                        ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                        : 'border-white/15 bg-[#0c1428] text-slate-200 hover:border-white/35'
                    }`}
                  >
                    {posLbl}
                  </button>
                ))}
              </div>

              {/* Horizontal Scrollable Player Training Strip */}
              <div className="flex gap-3 overflow-x-auto pb-2">
                {trainingFilteredPlayers.map((p) => {
                  const slotForPos = activeTrainingsMap[p.position];
                  const isTrainingThis = slotForPos?.playerId === p.id;
                  const isPosBusy = Boolean(slotForPos) && !isTrainingThis;
                  const aptitudePct = Math.round((p.aptitude ?? 0.72) * 100);
                  return (
                    <div
                      key={p.id}
                      className={`flex w-[220px] shrink-0 flex-col justify-between gap-2.5 rounded-2xl border p-3.5 ${
                        isTrainingThis
                          ? 'border-amber-400 bg-amber-950/35'
                          : isPosBusy
                          ? 'border-white/10 bg-[#090f1f] opacity-80'
                          : 'border-white/15 bg-[#0c1428]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-black ${getPosBadgeClass(
                              p.position
                            )}`}
                          >
                            {p.position}
                          </span>
                          <span className="font-display text-sm font-black text-[#facc15] tabular-nums">
                            OVR {p.rating}
                          </span>
                        </div>
                        <div className="truncate text-sm font-black text-white">
                          {isRtl ? p.nameAr : p.nameEn}
                        </div>
                        <div className="flex items-center justify-between rounded-lg bg-black/45 px-2.5 py-1.5 text-[11px] font-bold">
                          <span className="text-slate-300">
                            {isRtl ? 'استجابة للتدريب:' : 'Aptitude:'}
                          </span>
                          <span className="text-emerald-300 tabular-nums">
                            {aptitudePct}%
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(slotForPos) || p.rating >= 99}
                        onClick={() => handleStartPlayerTraining(p.id)}
                        className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] disabled:opacity-45"
                      >
                        <Dumbbell className="h-3.5 w-3.5" />
                        <span>
                          {isTrainingThis
                            ? isRtl
                              ? 'قيد التدريب...'
                              : 'Training...'
                            : isPosBusy
                            ? isRtl
                              ? 'المركز مشغول'
                              : 'Position Busy'
                            : isRtl
                            ? 'بدء التدريب (ساعة)'
                            : 'Train (1 Hour)'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 4: TRANSFER MARKET (ALL 18 CLUBS IN HORIZONTAL STRIP + STRICT WINDOW LOCK) */}
          {section === 'market' && (
            <div className="mx-auto max-w-6xl space-y-3">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-[#0c1428] p-3">
                <div className="flex items-center gap-1.5 rounded-xl bg-black/45 px-3 py-2 flex-1 min-w-[200px]">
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

                <span
                  className={`flex items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-black ${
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
                      ? 'النافذة مغلقة (انتظر الميركاتو القادم)'
                      : 'Window Closed'
                    : isRtl
                    ? 'الميركاتو مفتوح'
                    : 'Window Open'}
                </span>
              </div>

              {/* Horizontal Club Filter Strip */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setMarketClubFilter('all');
                  }}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-black ${
                    marketClubFilter === 'all'
                      ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                      : 'border-white/15 bg-[#0c1428] text-slate-200'
                  }`}
                >
                  {isRtl ? 'كل الأندية' : 'All Clubs'}
                </button>
                {EGYPTIAN_CLUBS.filter((c) => c.id !== career.clubId).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setMarketClubFilter(c.id);
                    }}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-black ${
                      marketClubFilter === c.id
                        ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                        : 'border-white/15 bg-[#0c1428] text-slate-200'
                    }`}
                  >
                    {isRtl ? c.shortAr : c.shortEn}
                  </button>
                ))}
              </div>

              {/* ALL Matching Egyptian League Players in a Horizontal Scrollable Strip */}
              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {filteredMarketPlayers.map((tgt) => {
                  const locked = currentWindow === 'closed';
                  return (
                    <div
                      key={tgt.id}
                      className="flex w-[225px] shrink-0 flex-col justify-between gap-2.5 rounded-2xl border border-white/15 bg-[#0c1428] p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-black ${getPosBadgeClass(
                              tgt.position
                            )}`}
                          >
                            {tgt.position}
                          </span>
                          <span className="text-xs font-black text-cyan-300 tabular-nums">
                            OVR {tgt.rating}
                          </span>
                        </div>
                        <div className="truncate text-xs font-black text-white">
                          {isRtl ? tgt.nameAr : tgt.nameEn}
                        </div>
                        <div className="truncate text-[10px] font-bold text-slate-300">
                          {isRtl ? tgt.clubNameAr : tgt.clubNameEn}
                        </div>
                        <div className="text-[11px] font-black text-[#f3d26b] tabular-nums">
                          💰 {tgt.askingPrice.toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          soundEngine.playClick();
                          setNegotiateTarget(tgt);
                        }}
                        className="w-full rounded-xl bg-[#d4af37] px-3 py-2 text-[11px] font-black text-[#07080b] hover:bg-[#f0cd5e] disabled:opacity-40"
                      >
                        {locked
                          ? isRtl
                            ? 'الميركاتو مغلق'
                            : 'Closed'
                          : isRtl
                          ? 'تفاوض بالمنزل'
                          : 'Visit House'}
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
              <span>{t.back}</span>
            </button>
          </div>
        );
      })()}

      {/* SCREEN 2: OSM-STYLE MATCH BROADCAST (LOCKED OPPONENT MATCHING PREVIEW & CHOICE) */}
      {screen === 'broadcast' && (() => {
        const matchOpp =
          EGYPTIAN_CLUBS.find((c) => c.id === lockedMatch?.opponentId) || opponent;
        const matchMd = lockedMatch?.matchday || career.matchday;
        return (
          <MatchBroadcastView
            lang={lang}
            homeClub={club}
            awayClub={matchOpp}
            managerName={career.managerName || 'النبراوي'}
            squad={career.squad}
            opponentRating={matchOpp.rating}
            teamMentality={career.teamMentality}
            playStyle={career.playStyle}
            secretTacticsActive={career.secretTacticsCampActive}
            secretTrainingActive={career.secretTrainingCampActive}
            opponentAnalysisActive={career.opponentAnalysisActive}
            matchday={matchMd}
            onExitBack={() => {
              setLockedMatch(null);
              setScreen('hub');
            }}
            onCompleteMatch={(hs, as, mvpId, scorerIds) =>
              handleFinishMatch(
                hs,
                as,
                mvpId,
                'league',
                { matchday: matchMd, opponentId: matchOpp.id },
                scorerIds || []
              )
            }
          />
        );
      })()}

      {/* SCREEN 3: POST-MATCH RESULT & DUES (FROZEN OPPONENT FROM PLAYED MATCH!) */}
      {screen === 'report' && lastReport && (
        <div className="flex flex-1 items-center justify-center overflow-y-auto p-4">
          <div className="w-full max-w-xl rounded-2xl border-2 border-[#d4af37]/70 bg-[#0a1226] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-black text-[#f3d26b]">
                <Award className="h-5 w-5" />
                <span>
                  {t.managerReportTitle} ·{' '}
                  {isRtl
                    ? `الجولة ${lastReport.matchdayPlayed}/34`
                    : `MD ${lastReport.matchdayPlayed}/34`}
                </span>
              </div>
              <span className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300 tabular-nums">
                +{lastReport.budgetEarned.toLocaleString()}{' '}
                {isRtl ? 'مكافأة 💰' : 'Bonus 💰'}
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
                {isRtl ? lastReport.opponentNameAr : lastReport.opponentNameEn}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-cyan-300">
              <span>
                ⭐ {isRtl ? 'نجم المباراة:' : 'Man of the Match:'}{' '}
                <span className="text-white">{lastReport.mvpName}</span>
              </span>
              <span className="rounded-md bg-white/10 px-2.5 py-1 text-[#facc15] tabular-nums">
                {isRtl
                  ? `الترتيب: #${career.competitions.leagueRank} (${career.competitions.leaguePoints} نقطة)`
                  : `Rank #${career.competitions.leagueRank} (${career.competitions.leaguePoints} pts)`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setScreen('hub');
                setSection('home');
                if (lastReport.seasonFinished || career.pendingSeasonAwards) {
                  setSeasonAwardsModalOpen(true);
                }
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#d4af37] text-sm font-black text-[#07080b] hover:bg-[#f0cd5e]"
            >
              {lastReport.seasonFinished || career.pendingSeasonAwards ? (
                <>
                  <Trophy className="h-4 w-4" />
                  <span>
                    {isRtl
                      ? 'عرض جوائز ونهاية الموسم 🏆'
                      : 'View Season Awards 🏆'}
                  </span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  <span>{t.mainMenu}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* MATCH ENTRY CHOICE MODAL ("مشاهدة" vs "تخطي" + "العودة") */}
      {matchChoiceOpen && (() => {
        const modalOpp =
          EGYPTIAN_CLUBS.find((c) => c.id === lockedMatch?.opponentId) || opponent;
        const modalMd = lockedMatch?.matchday || career.matchday;
        return (
          <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/88 p-4">
            <div className="w-full max-w-md rounded-2xl border-2 border-[#d4af37]/75 bg-[#091227] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="text-sm font-black text-[#f3d26b]">
                  {isRtl
                    ? `مباراة الجولة ${modalMd}/34`
                    : `Matchday ${modalMd}/34`}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMatchChoiceOpen(false);
                    setLockedMatch(null);
                  }}
                  className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-black text-slate-200 hover:bg-white/10"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{t.back}</span>
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/45 px-4 py-3 text-center">
                <span className="text-sm font-black text-white">
                  {isRtl ? club.nameAr : club.nameEn}
                </span>
                <span className="text-sm font-black text-[#facc15]">VS</span>
                <span className="text-sm font-black text-cyan-200">
                  {isRtl ? modalOpp.nameAr : modalOpp.nameEn}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleLaunchBroadcast(activeSequentialComp)}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#22d3ee] to-[#0284c7] text-sm font-black text-white shadow-lg hover:brightness-110 active:scale-95"
                >
                  <Eye className="h-4 w-4" />
                  <span>{isRtl ? 'مشاهدة' : 'Watch'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSkipMatch(activeSequentialComp)}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#d4af37]/70 bg-[#d4af37] text-sm font-black text-[#07080b] shadow-lg hover:bg-[#f0cd5e] active:scale-95"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>{isRtl ? 'تخطي' : 'Skip'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* END-OF-SEASON MANAGER LEAGUE AWARDS CEREMONY MODAL */}
      {seasonAwardsModalOpen && career.pendingSeasonAwards && (() => {
        const awards = career.pendingSeasonAwards;
        const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
        const champClub = clubMap.get(awards.championClubId) || club;
        const gkClub = clubMap.get(awards.bestGoalkeeper.clubId);
        const mvpClub = clubMap.get(awards.bestPlayer.clubId);
        const scorerClub = clubMap.get(awards.topScorer.clubId);
        const mgrClub = clubMap.get(awards.bestManager.clubId);

        return (
          <div className="fixed inset-0 z-[92] flex items-center justify-center bg-black/90 p-3 sm:p-4">
            <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-y-auto rounded-2xl border-2 border-[#d4af37] bg-gradient-to-b from-[#0b1633] via-[#081024] to-[#050914] p-4 shadow-2xl sm:p-5">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d4af37] text-[#07080b] shadow-lg">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-[#fde047] sm:text-lg">
                      {isRtl
                        ? `حفل ختام وجوائز الدوري · الموسم ${awards.seasonNumber}`
                        : `League End Awards · Season ${awards.seasonNumber}`}
                    </h2>
                    <div className="text-xs font-bold text-slate-300">
                      {isRtl
                        ? `بطل الدوري: ${champClub.nameAr} · مركزك: #${awards.userRank} (${awards.userPoints} نقطة)`
                        : `Champion: ${champClub.nameEn} · Your Rank: #${awards.userRank} (${awards.userPoints} pts)`}
                    </div>
                  </div>
                </div>
                <span className="rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-black text-emerald-300 tabular-nums">
                  +{awards.prizeCoins.toLocaleString()} 💰
                </span>
              </div>

              {/* 4 Individual Season Awards Cards */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {/* 1. Best Goalkeeper */}
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-400/45 bg-emerald-950/25 p-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-2xl">
                    🧤
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-black text-emerald-300">
                      {isRtl ? 'أحسن حارس مرمى' : 'Best Goalkeeper'}
                    </div>
                    <div className="truncate text-sm font-black text-white">
                      {isRtl
                        ? awards.bestGoalkeeper.nameAr
                        : awards.bestGoalkeeper.nameEn}
                    </div>
                    <div className="text-[11px] font-bold text-slate-300">
                      {gkClub ? (isRtl ? gkClub.nameAr : gkClub.nameEn) : ''} ·{' '}
                      <span className="text-emerald-300 tabular-nums">
                        {awards.bestGoalkeeper.cleanSheets}{' '}
                        {isRtl ? 'كلين شيت' : 'Clean Sheets'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Best Player */}
                <div className="flex items-center gap-3 rounded-2xl border border-cyan-400/45 bg-cyan-950/25 p-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
                    <Star className="h-6 w-6 fill-current" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-black text-cyan-300">
                      {isRtl ? 'أحسن لاعب في الدوري' : 'Player of the Season'}
                    </div>
                    <div className="truncate text-sm font-black text-white">
                      {isRtl
                        ? awards.bestPlayer.nameAr
                        : awards.bestPlayer.nameEn}
                    </div>
                    <div className="text-[11px] font-bold text-slate-300">
                      {mvpClub ? (isRtl ? mvpClub.nameAr : mvpClub.nameEn) : ''} ·{' '}
                      <span className="text-cyan-300 tabular-nums">
                        OVR {awards.bestPlayer.rating} · {awards.bestPlayer.goals}{' '}
                        {isRtl ? 'هدف' : 'G'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Top Scorer */}
                <div className="flex items-center gap-3 rounded-2xl border border-[#facc15]/55 bg-amber-950/25 p-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#facc15]/20 text-2xl">
                    ⚽
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-black text-[#fde047]">
                      {isRtl ? 'هداف الدوري (الحذاء الذهبي)' : 'League Top Scorer'}
                    </div>
                    <div className="truncate text-sm font-black text-white">
                      {isRtl
                        ? awards.topScorer.nameAr
                        : awards.topScorer.nameEn}
                    </div>
                    <div className="text-[11px] font-bold text-slate-300">
                      {scorerClub ? (isRtl ? scorerClub.nameAr : scorerClub.nameEn) : ''} ·{' '}
                      <span className="text-[#fde047] tabular-nums">
                        {awards.topScorer.goals} {isRtl ? 'هدفاً' : 'Goals'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Best Manager */}
                <div className="flex items-center gap-3 rounded-2xl border border-purple-400/45 bg-purple-950/25 p-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300">
                    <Crown className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-black text-purple-300">
                      {isRtl ? 'أفضل مدرب في الموسم' : 'Manager of the Season'}
                    </div>
                    <div className="truncate text-sm font-black text-white">
                      {isRtl
                        ? awards.bestManager.managerNameAr
                        : awards.bestManager.managerNameEn}
                      {awards.bestManager.isUser && (
                        <span className="ms-1.5 rounded bg-[#d4af37] px-1.5 py-0.5 text-[9px] font-black text-[#07080b]">
                          {isRtl ? 'أنت 🏆' : 'YOU 🏆'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-slate-300">
                      {mgrClub ? (isRtl ? mgrClub.nameAr : mgrClub.nameEn) : ''} ·{' '}
                      <span className="text-purple-200 tabular-nums">
                        {awards.bestManager.points} {isRtl ? 'نقطة' : 'PTS'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions: Start New Season + Check Official Club Offer if Unlocked */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStartNextManagerSeason}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 text-sm font-black text-[#07080b] shadow-lg hover:bg-[#f0cd5e] active:scale-95"
                >
                  <Medal className="h-4 w-4" />
                  <span>
                    {isRtl
                      ? `بدء الموسم ${awards.seasonNumber + 1}`
                      : `Start Season ${awards.seasonNumber + 1}`}
                  </span>
                </button>

                {career.pendingClubOffer && career.seasonEndedOfferUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSeasonAwardsModalOpen(false);
                      setShowClubSwitcher(true);
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-400/70 bg-emerald-950/60 px-4 text-xs font-black text-emerald-200 hover:bg-emerald-900/70"
                  >
                    <Building2 className="h-4 w-4" />
                    <span>
                      {isRtl ? 'عرض انتقال رسمي' : 'Official Club Offer'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* END-OF-SEASON OFFICIAL CLUB OFFER SWITCHER MODAL */}
      {showClubSwitcher && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/82 p-4">
          <div className="flex max-h-[84dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#d4af37]/60 bg-[#0a1226] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 text-sm font-black text-[#f3d26b]">
                <Building2 className="h-4 w-4" />
                <span>
                  {isRtl
                    ? 'عرض رسمي للانتقال بعد انتهاء الموسم'
                    : 'End-of-Season Official Club Transfer'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowClubSwitcher(false)}
                className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-black text-slate-200 hover:bg-white/10"
              >
                <span>{t.back}</span>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-2">
              {EGYPTIAN_CLUBS.map((c) => {
                const active = c.id === career.clubId;
                const unlockedByOffer =
                  Boolean(career.seasonEndedOfferUnlocked) &&
                  career.pendingClubOffer?.clubId === c.id;
                const isLocked = !unlockedByOffer && !active;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={isLocked || active}
                    onClick={() => {
                      soundEngine.playClick();
                      onResetCareer(c.id, career.managerName || managerNameInput.trim());
                      setShowClubSwitcher(false);
                      showToast(
                        isRtl
                          ? `تم قبول العرض الرسمي مع ${c.nameAr}!`
                          : `Accepted official offer with ${c.nameEn}!`
                      );
                    }}
                    className={`flex w-[195px] shrink-0 items-center gap-2 rounded-xl border p-3 text-start transition ${
                      active
                        ? 'border-[#d4af37] bg-[#d4af37]/20'
                        : isLocked
                        ? 'cursor-not-allowed border-white/5 bg-black/25 opacity-45'
                        : 'border-emerald-400/70 bg-emerald-950/40 hover:border-[#facc15]'
                    }`}
                  >
                    <span
                      className="h-8 w-8 shrink-0 rounded-lg border border-white/60"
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
                        {isLocked && (
                          <span className="text-slate-400">
                            🔒 {isRtl ? 'نهاية الموسم' : 'Season End'}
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
            aptitude: Math.max(
              0.55,
              Math.min(0.95, Number((0.65 + (tgt.rating % 25) * 0.01).toFixed(2)))
            ),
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
              ? `تم التعاقد مع ${tgt.nameAr} مقابل ${finalFee.toLocaleString()}!`
              : `Signed ${tgt.nameEn} for ${finalFee.toLocaleString()}!`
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

      {/* Smooth Black-Gradient Transition Overlay for Match Broadcast / Skip */}
      {playFade !== 'idle' && (
        <div
          className={`pointer-events-none fixed inset-0 z-[120] bg-gradient-to-b from-black via-[#02040a] to-black transition-opacity duration-350 ${
            playFade === 'out' ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Smooth Gradual Black-Gradient Transition Overlay for Bottom-Dock Pages */}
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
