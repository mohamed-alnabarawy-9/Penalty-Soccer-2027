import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  FastForward,
  ListOrdered,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Target,
  Timer,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BALLS,
  computeTakerLineup,
  EGYPTIAN_CLUBS,
  getEffectiveOverall,
  TEXT,
} from '../data/customization';
import { PenaltyEngine } from '../game/engine';
import { soundEngine } from '../game/sound';
import { Stadium3DRenderer } from '../game/stadium3d';
import {
  BanRecord,
  ChallengeLaunchConfig,
  DiveDirection,
  GameMode,
  MatchHudState,
  SaveData,
  ShotOutcome,
  TurnRole,
} from '../types/game';
import { BotBehaviorMonitor } from '../utils/anticheat';
import { getScheduledOpponent } from '../utils/storage';
import { PlayStationDpad } from './PlayStationDpad';

export interface MatchSummaryPayload {
  mode: GameMode;
  opponentId: string;
  playerScore: number;
  aiScore: number;
  matchGoalsByPlayer: number;
  matchSavesByPlayer: number;
  matchBestSaveScore: number;
  crossbarHitsCount?: number;
  targetHitsCount?: number;
  freeKickLevel?: number;
}

interface GameViewProps {
  mode: GameMode;
  challengeConfig?: ChallengeLaunchConfig | null;
  saveData: SaveData;
  onExitToMenu: () => void;
  onExitToStandings: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onTriggerBan: (ban: BanRecord) => void;
  onRecordTurnResult: (
    outcome: ShotOutcome,
    role: TurnRole,
    matchEnded: boolean,
    winner: 'player' | 'ai' | null,
    streak: number,
    opponentRating: number,
    isPlayerKick: boolean,
    saveQuality: number,
    matchSummary?: MatchSummaryPayload
  ) => number;
}

export const GameView: React.FC<GameViewProps> = ({
  mode,
  challengeConfig = null,
  saveData,
  onExitToMenu,
  onExitToStandings,
  onOpenSettings,
  onToggleMute,
  onToggleFullscreen,
  onTriggerBan,
  onRecordTurnResult,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const renderer3dRef = useRef<Stadium3DRenderer | null>(null);
  const engineRef = useRef<PenaltyEngine | null>(null);
  const botMonitorRef = useRef<BotBehaviorMonitor>(new BotBehaviorMonitor());
  const strikerLabelRef = useRef<HTMLDivElement | null>(null);
  const keeperLabelRef = useRef<HTMLDivElement | null>(null);
  const shootPointerId = useRef<number | null>(null);
  const swipeStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const camDragMovedRef = useRef<{ lastX: number; lastY: number; moved: boolean } | null>(null);
  const arrowLongPressTimerRef = useRef<number | null>(null);
  const spinPickedThisOpenRef = useRef(false);

  const [paused, setPaused] = useState(false);
  const [matchNonce, setMatchNonce] = useState(0);
  const [redirectSec, setRedirectSec] = useState(3);
  const [spinMenu, setSpinMenu] = useState<{ open: boolean; x: number; y: number }>({
    open: false,
    x: 0,
    y: 0,
  });

  const lang = saveData.language;
  const t = TEXT[lang];

  const club =
    EGYPTIAN_CLUBS.find((c) => c.id === saveData.selectedClubId) ||
    EGYPTIAN_CLUBS[EGYPTIAN_CLUBS.length - 1];

  const opponentClub = useMemo(() => {
    if (mode === 'shootout') {
      const oppId = getScheduledOpponent(saveData.league, club.id);
      return (
        EGYPTIAN_CLUBS.find((c) => c.id === oppId) ||
        EGYPTIAN_CLUBS.find((c) => c.id !== club.id) ||
        EGYPTIAN_CLUBS[0]
      );
    }
    if (mode === 'cup' && saveData.league.cupOpponentId) {
      return (
        EGYPTIAN_CLUBS.find((c) => c.id === saveData.league.cupOpponentId) ||
        EGYPTIAN_CLUBS.find((c) => c.id !== club.id) ||
        EGYPTIAN_CLUBS[0]
      );
    }
    if (mode === 'super_cup' && saveData.league.superCupOpponentId) {
      return (
        EGYPTIAN_CLUBS.find((c) => c.id === saveData.league.superCupOpponentId) ||
        EGYPTIAN_CLUBS.find((c) => c.id !== club.id) ||
        EGYPTIAN_CLUBS[0]
      );
    }
    if (mode === 'league_cup' && saveData.league.leagueCupOpponentId) {
      return (
        EGYPTIAN_CLUBS.find((c) => c.id === saveData.league.leagueCupOpponentId) ||
        EGYPTIAN_CLUBS.find((c) => c.id !== club.id) ||
        EGYPTIAN_CLUBS[0]
      );
    }
    if (mode === 'champions_cup' && saveData.league.championsCupOpponentId) {
      return (
        EGYPTIAN_CLUBS.find((c) => c.id === saveData.league.championsCupOpponentId) ||
        EGYPTIAN_CLUBS.find((c) => c.id !== club.id) ||
        EGYPTIAN_CLUBS[0]
      );
    }
    const others = EGYPTIAN_CLUBS.filter((c) => c.id !== club.id);
    return others[Math.floor(Math.random() * others.length)] || EGYPTIAN_CLUBS[0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    club.id,
    mode,
    matchNonce,
    saveData.league.cupOpponentId,
    saveData.league.superCupOpponentId,
    saveData.league.leagueCupOpponentId,
    saveData.league.championsCupOpponentId,
  ]);

  const ballSkin =
    BALLS.find((b) => b.id === saveData.selectedBallId) || BALLS[0];

  const initialTotalRounds =
    mode === 'freekick'
      ? challengeConfig?.freeKick?.kicksTotal ?? 3
      : mode === 'clutch_match'
      ? 3
      : mode === 'daily'
      ? 1
      : mode === 'timed_targets'
      ? 99
      : 5;

  const isTwoSidedInit =
    mode === 'shootout' ||
    mode === 'cup' ||
    mode === 'super_cup' ||
    mode === 'league_cup' ||
    mode === 'champions_cup' ||
    mode === 'clutch_match';

  const [hud, setHud] = useState<MatchHudState>({
    mode,
    role: mode === 'keeper_duel' ? 'save' : 'shoot',
    round: 1,
    totalRounds: initialTotalRounds,
    playerScore: 0,
    aiScore: 0,
    playerHistory: Array(initialTotalRounds === 99 ? 5 : initialTotalRounds).fill('pending'),
    aiHistory: Array(initialTotalRounds === 99 ? 5 : initialTotalRounds).fill('pending'),
    streakCount: 0,
    banner: null,
    phase: 'prematch_vs',
    stadiumIntroStep: null,
    power: 0.25,
    isSuddenDeath: false,
    canControl: false,
    selectedDive: null,
    matchWinner: null,
    coinsEarnedThisMatch: 0,
    winBonusAwarded: 0,
    activeTakerName: '',
    activeTakerNumber: 10,
    activeTakerSlot: 1,
    playerKickSlot: 5,
    isPlayerKickTurn: !isTwoSidedInit && mode !== 'keeper_duel',
    playerRating: club.rating,
    playerOverall: getEffectiveOverall(saveData.playerProfile),
    fitness: Math.round(saveData.playerProfile.fitness),
    readinessState:
      saveData.playerProfile.fitness < 35
        ? 'exhausted'
        : saveData.playerProfile.fitness < 60
        ? 'tired'
        : 'peak',
    injuryStatus: saveData.playerProfile.injuryStatus ?? 'healthy',
    opponentRating: opponentClub.rating,
    keeperName: '',
    playerReaction: 'none',
    keeperReaction: 'none',
    strikerLabelPos: null,
    keeperLabelPos: null,
    challengeTimeLeft: mode === 'timed_targets' ? 45 : 0,
    freeKickLevel: challengeConfig?.freeKick?.level ?? 1,
    freeKickHasWall: false,
  });

  const clubRef = useRef(club);
  const oppRef = useRef(opponentClub);
  const ballRef = useRef(ballSkin);
  const profileRef = useRef(saveData.playerProfile);
  clubRef.current = club;
  oppRef.current = opponentClub;
  ballRef.current = ballSkin;
  profileRef.current = saveData.playerProfile;

  const registeredNameRef = useRef(saveData.registeredPlayerName);
  registeredNameRef.current = saveData.registeredPlayerName;

  const banCallbackRef = useRef(onTriggerBan);
  banCallbackRef.current = onTriggerBan;

  const recordRef = useRef(onRecordTurnResult);
  recordRef.current = onRecordTurnResult;
  const pressedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer3d = new Stadium3DRenderer(container);
    renderer3dRef.current = renderer3d;
    const engine = new PenaltyEngine();
    engine.setLocale(lang, t);
    let lastPhase = engine.phase;
    engine.setCallbacks(
      (nextHud) => {
        if (nextHud.phase === 'aiming' && lastPhase !== 'aiming') {
          botMonitorRef.current.markAimingStart();
        }
        lastPhase = nextHud.phase;
        setHud(nextHud);
      },
      (
        outcome,
        role,
        matchEnded,
        winner,
        streak,
        isPlayerKick,
        saveQuality
      ) =>
        recordRef.current(
          outcome,
          role,
          matchEnded,
          winner,
          streak,
          oppRef.current.rating,
          isPlayerKick,
          saveQuality,
          matchEnded
            ? {
                mode,
                opponentId: oppRef.current.id,
                playerScore: engine.playerScore,
                aiScore: engine.aiScore,
                matchGoalsByPlayer: engine.matchGoalsByPlayer,
                matchSavesByPlayer: engine.matchSavesByPlayer,
                matchBestSaveScore: engine.matchBestSaveScore,
                crossbarHitsCount: engine.crossbarHitsCount,
                targetHitsCount: engine.targetHitsCount,
                freeKickLevel: engine.freeKickLevel,
              }
            : undefined
        )
    );
    engine.startNewMatch(
      mode,
      clubRef.current,
      oppRef.current,
      profileRef.current,
      registeredNameRef.current,
      challengeConfig ?? null
    );
    engineRef.current = engine;

    const onResize = () => renderer3d.resize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    let rafId = 0;
    let unmounted = false;
    let lastTime = performance.now();
    let lastStrikerOp = '';
    let lastStrikerLeft = '';
    let lastStrikerTop = '';
    let lastKeeperOp = '';
    let lastKeeperLeft = '';
    let lastKeeperTop = '';

    const loop = () => {
      if (unmounted) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(0.033, Math.max(0.001, rawDt));
      lastTime = now;

      // Single-loop keyboard aiming / keeper positioning (frame-rate independent)
      const keys = pressedKeysRef.current;
      if (!engine.paused && keys.size > 0) {
        const keyScale = dt * 60;
        if (engine.role === 'shoot' && engine.isPlayerKickTurn) {
          let dx = 0;
          let dy = 0;
          if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 0.045 * keyScale;
          if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 0.045 * keyScale;
          if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 0.045 * keyScale;
          if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 0.045 * keyScale;
          if (dx !== 0 || dy !== 0) {
            engine.nudgeAim(dx * 2.2, -dy * 1.5);
          }
        } else if (engine.role === 'save' && engine.phase === 'aiming') {
          if (keys.has('ArrowLeft') || keys.has('KeyA')) {
            engine.moveKeeperLateral(-0.075 * keyScale);
          }
          if (keys.has('ArrowRight') || keys.has('KeyD')) {
            engine.moveKeeperLateral(0.075 * keyScale);
          }
        }
      }

      engine.update(dt);
      renderer3d.render(
        engine,
        clubRef.current,
        oppRef.current,
        ballRef.current
      );

      // Update floating 3D projected labels directly without React re-render or redundant style writes
      const hideLabels =
        engine.phase === 'match_over' ||
        engine.phase === 'prematch_vs' ||
        engine.phase === 'prematch_lineups';
      if (strikerLabelRef.current) {
        const p = engine.strikerLabelPos;
        if (p && !hideLabels) {
          const left = `${p.x.toFixed(2)}%`;
          const top = `${p.y.toFixed(2)}%`;
          if (lastStrikerOp !== '1') {
            strikerLabelRef.current.style.opacity = '1';
            lastStrikerOp = '1';
          }
          if (lastStrikerLeft !== left) {
            strikerLabelRef.current.style.left = left;
            lastStrikerLeft = left;
          }
          if (lastStrikerTop !== top) {
            strikerLabelRef.current.style.top = top;
            lastStrikerTop = top;
          }
        } else if (lastStrikerOp !== '0') {
          strikerLabelRef.current.style.opacity = '0';
          lastStrikerOp = '0';
        }
      }
      if (keeperLabelRef.current) {
        const p = engine.keeperLabelPos;
        if (p && !hideLabels) {
          const left = `${p.x.toFixed(2)}%`;
          const top = `${p.y.toFixed(2)}%`;
          if (lastKeeperOp !== '1') {
            keeperLabelRef.current.style.opacity = '1';
            lastKeeperOp = '1';
          }
          if (lastKeeperLeft !== left) {
            keeperLabelRef.current.style.left = left;
            lastKeeperLeft = left;
          }
          if (lastKeeperTop !== top) {
            keeperLabelRef.current.style.top = top;
            lastKeeperTop = top;
          }
        } else if (lastKeeperOp !== '0') {
          keeperLabelRef.current.style.opacity = '0';
          lastKeeperOp = '0';
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    soundEngine.setThemeDucking(true);

    return () => {
      unmounted = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      renderer3dRef.current = null;
      renderer3d.dispose();
      soundEngine.startStadiumAmbience('menu');
      soundEngine.setThemeDucking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, matchNonce, challengeConfig]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setLocale(lang, t);
    }
  }, [lang, t]);

  useEffect(() => {
    if (
      hud.role !== 'shoot' ||
      !hud.isPlayerKickTurn ||
      (hud.phase !== 'aiming' && hud.phase !== 'charging')
    ) {
      if (arrowLongPressTimerRef.current !== null) {
        window.clearTimeout(arrowLongPressTimerRef.current);
        arrowLongPressTimerRef.current = null;
      }
      setSpinMenu((prev) => (prev.open ? { ...prev, open: false } : prev));
    }
  }, [hud.role, hud.isPlayerKickTurn, hud.phase]);

  // Auto-redirect to League/Cup Standings after League Shootout or Egypt Cup ends
  useEffect(() => {
    if (hud.phase !== 'match_over' || (mode !== 'shootout' && mode !== 'cup')) {
      setRedirectSec(3);
      return;
    }
    setRedirectSec(3);
    const interval = window.setInterval(() => {
      setRedirectSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          onExitToStandings();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hud.phase, mode, onExitToStandings]);

  // Keyboard shortcuts
  useEffect(() => {
    const keys = pressedKeysRef.current;

    const onKeyDown = (e: KeyboardEvent) => {
      const trustBan = botMonitorRef.current.checkEventTrust(e.isTrusted);
      if (trustBan) {
        banCallbackRef.current(trustBan);
        return;
      }
      const eng = engineRef.current;
      if (!eng) return;
      keys.add(e.code);

      if (e.code === 'Escape') {
        togglePause();
        return;
      }

      if (
        (eng.phase === 'prematch_vs' || eng.phase === 'prematch_lineups') &&
        (e.code === 'Space' || e.code === 'Enter')
      ) {
        e.preventDefault();
        eng.advancePrematch();
        return;
      }

      if (eng.phase === 'stadium_intro' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        eng.skipStadiumIntro();
        return;
      }

      if (eng.role === 'shoot' && eng.isPlayerKickTurn) {
        if (e.code === 'Space' && !e.repeat) {
          e.preventDefault();
          const ban = botMonitorRef.current.recordShootChargeStart(e.isTrusted);
          if (ban) {
            banCallbackRef.current(ban);
            return;
          }
          eng.startCharge();
        }
      } else if (eng.role === 'save') {
        if (
          e.code === 'Enter' ||
          (e.code === 'Space' && eng.phase === 'aiming')
        ) {
          e.preventDefault();
          const ban = botMonitorRef.current.recordKeeperAction(e.isTrusted);
          if (ban) {
            banCallbackRef.current(ban);
            return;
          }
          eng.confirmKeeperReady();
        } else if (eng.phase !== 'aiming') {
          const ban = botMonitorRef.current.recordKeeperAction(e.isTrusted);
          if (ban) {
            banCallbackRef.current(ban);
            return;
          }
          if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
            eng.triggerKeeperDive(e.shiftKey ? 'left-high' : 'left-low');
          } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
            eng.triggerKeeperDive(e.shiftKey ? 'right-high' : 'right-low');
          } else if (
            e.code === 'ArrowUp' ||
            e.code === 'KeyW' ||
            e.code === 'Space'
          ) {
            eng.triggerKeeperDive('center');
          } else if (e.code === 'KeyQ') {
            eng.triggerKeeperDive('left-high');
          } else if (e.code === 'KeyE') {
            eng.triggerKeeperDive('right-high');
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      const eng = engineRef.current;
      if (
        eng &&
        eng.role === 'shoot' &&
        eng.isPlayerKickTurn &&
        e.code === 'Space'
      ) {
        const ban = botMonitorRef.current.recordShootChargeRelease(
          e.isTrusted,
          eng.aimX,
          eng.aimY
        );
        if (ban) {
          banCallbackRef.current(ban);
          return;
        }
        eng.releaseCharge();
      }
    };

    const onWindowBlur = () => {
      keys.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      keys.clear();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  const togglePause = () => {
    const eng = engineRef.current;
    if (!eng || eng.phase === 'match_over' || eng.phase === 'winning_celebration') {
      return;
    }
    soundEngine.playClick();
    const next = !eng.paused;
    eng.paused = next;
    setPaused(next);
  };

  const handleRestart = () => {
    soundEngine.playClick();
    setPaused(false);
    setMatchNonce((n) => n + 1);
  };

  const handleShootDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const ban = botMonitorRef.current.recordShootChargeStart(
      e.nativeEvent.isTrusted
    );
    if (ban) {
      banCallbackRef.current(ban);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    shootPointerId.current = e.pointerId;
    engineRef.current?.startCharge();
  };

  const handleShootUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    shootPointerId.current = null;
    const eng = engineRef.current;
    const ban = botMonitorRef.current.recordShootChargeRelease(
      e.nativeEvent.isTrusted,
      eng?.aimX ?? 0,
      eng?.aimY ?? 1.1
    );
    if (ban) {
      banCallbackRef.current(ban);
      return;
    }
    eng?.releaseCharge();
  };

  const clearArrowLongPress = () => {
    if (arrowLongPressTimerRef.current !== null) {
      window.clearTimeout(arrowLongPressTimerRef.current);
      arrowLongPressTimerRef.current = null;
    }
  };

  const openSpinMenuAt = (clientX: number, clientY: number) => {
    spinPickedThisOpenRef.current = false;
    soundEngine.playClick();
    const w = typeof window !== 'undefined' ? window.innerWidth : 900;
    const h = typeof window !== 'undefined' ? window.innerHeight : 500;
    setSpinMenu({
      open: true,
      x: Math.max(104, Math.min(w - 104, clientX)),
      y: Math.max(82, Math.min(h - 118, clientY)),
    });
  };

  const closeSpinMenu = (chosen?: 'right' | 'left') => {
    if (chosen) {
      spinPickedThisOpenRef.current = true;
      soundEngine.playClick();
      engineRef.current?.toggleSpinChoice(chosen);
    } else if (!spinPickedThisOpenRef.current) {
      engineRef.current?.toggleSpinChoice('none');
    }
    setSpinMenu((prev) => ({ ...prev, open: false }));
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    soundEngine.unlock();
    const trustBan = botMonitorRef.current.checkEventTrust(
      e.nativeEvent.isTrusted
    );
    if (trustBan) {
      banCallbackRef.current(trustBan);
      return;
    }

    if (spinMenu.open) {
      closeSpinMenu();
      return;
    }

    swipeStart.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    camDragMovedRef.current = {
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };

    // Aiming is STRICTLY via Joystick/Buttons — touching screen NEVER moves aim.
    // Long-pressing on the 3D white arrow opens explicit "لف يمين" / "لف شمال" curve options.
    if (hud.role === 'shoot') {
      clearArrowLongPress();
      if (hud.isPlayerKickTurn && hud.canControl) {
        const arrowHit = renderer3dRef.current?.isPointNearWhiteArrow(
          e.clientX,
          e.clientY
        );
        if (arrowHit?.hit) {
          const menuX = arrowHit.x;
          const menuY = arrowHit.y;
          arrowLongPressTimerRef.current = window.setTimeout(() => {
            arrowLongPressTimerRef.current = null;
            openSpinMenuAt(menuX, menuY);
          }, 320);
        }
      }
      return;
    }

    if (hud.role !== 'save' || !hud.canControl) return;
    // Allow tapping directly ANYWHERE inside the goalmouth to pre-select/dive to that exact spot!
    const goalPt = renderer3dRef.current?.screenToGoalPoint(e.clientX, e.clientY);
    if (goalPt && Math.abs(goalPt.x) <= 3.7 && goalPt.y >= 0.15 && goalPt.y <= 2.55) {
      const ban = botMonitorRef.current.recordKeeperAction(e.nativeEvent.isTrusted);
      if (ban) {
        banCallbackRef.current(ban);
        return;
      }
      engineRef.current?.triggerCustomKeeperDive(goalPt.x, goalPt.y);
      camDragMovedRef.current.moved = true;
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStart.current || swipeStart.current.id !== e.pointerId) {
      return;
    }
    const last = camDragMovedRef.current;
    if (hud.role === 'shoot') {
      if (last) {
        const moveDx = e.clientX - last.lastX;
        const moveDy = e.clientY - last.lastY;
        last.lastX = e.clientX;
        last.lastY = e.clientY;
        if (Math.hypot(e.clientX - swipeStart.current.x, e.clientY - swipeStart.current.y) > 8) {
          clearArrowLongPress();
          last.moved = true;
          engineRef.current?.setCameraFreeLookDelta(moveDx, moveDy);
        }
      }
      return;
    }
    if (hud.role !== 'save') return;
    const dx = e.clientX - swipeStart.current.x;
    const dy = e.clientY - swipeStart.current.y;
    if (Math.hypot(dx, dy) > 26 && hud.canControl && !last?.moved) {
      const ban = botMonitorRef.current.recordKeeperAction(e.nativeEvent.isTrusted);
      if (ban) {
        banCallbackRef.current(ban);
        return;
      }
      const goalPt = renderer3dRef.current?.screenToGoalPoint(e.clientX, e.clientY);
      if (goalPt && Math.abs(goalPt.x) <= 3.85 && goalPt.y >= 0.15 && goalPt.y <= 2.75) {
        engineRef.current?.triggerCustomKeeperDive(goalPt.x, goalPt.y);
      } else {
        let dir: DiveDirection = 'center';
        if (Math.abs(dx) < 22 && dy < -18) {
          dir = 'center';
        } else if (dx < 0) {
          dir = dy < -28 ? 'left-high' : dy > 18 ? 'left-low' : 'left-mid';
        } else {
          dir = dy < -28 ? 'right-high' : dy > 18 ? 'right-low' : 'right-mid';
        }
        engineRef.current?.triggerKeeperDive(dir);
      }
      swipeStart.current = null;
    } else if (last && hud.phase === 'aiming') {
      const moveDx = e.clientX - last.lastX;
      const moveDy = e.clientY - last.lastY;
      last.lastX = e.clientX;
      last.lastY = e.clientY;
      if (Math.hypot(dx, dy) > 10) {
        engineRef.current?.setCameraFreeLookDelta(moveDx, moveDy);
      }
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    clearArrowLongPress();
    if (swipeStart.current?.id === e.pointerId) {
      swipeStart.current = null;
      camDragMovedRef.current = null;
    }
  };

  const myLineup = useMemo(
    () =>
      computeTakerLineup(
        club,
        getEffectiveOverall(saveData.playerProfile),
        saveData.registeredPlayerName
      ),
    [club, saveData.playerProfile, saveData.registeredPlayerName]
  );

  const oppLineup = useMemo(
    () => [
      ...opponentClub.stars.slice(0, 4).map((s, idx) => ({
        slot: idx + 1,
        number: s.number,
        name: lang === 'ar' ? s.nameAr : s.nameEn,
      })),
      {
        slot: 5,
        number: 10,
        name:
          lang === 'ar'
            ? `قائد ${opponentClub.shortAr}`
            : `${opponentClub.shortEn} Captain`,
      },
    ],
    [opponentClub, lang]
  );

  const powerPct = Math.round(hud.power * 100);
  const powerColor =
    hud.power > 0.85
      ? 'bg-red-500'
      : hud.power >= 0.5
      ? 'bg-[#d4af37]'
      : 'bg-emerald-400';

  const myClubShort = lang === 'ar' ? club.shortAr : club.shortEn;
  const oppClubShort =
    lang === 'ar' ? opponentClub.shortAr : opponentClub.shortEn;
  const isMyTeamTurn = hud.role === 'shoot';
  const turnTeamTag = isMyTeamTurn
    ? lang === 'ar'
      ? '(فريقك)'
      : '(Your Team)'
    : lang === 'ar'
    ? '(الخصم)'
    : '(Opponent)';
  const shootingClubFull = isMyTeamTurn
    ? lang === 'ar'
      ? club.nameAr
      : club.nameEn
    : lang === 'ar'
    ? opponentClub.nameAr
    : opponentClub.nameEn;

  const introCaption =
    hud.stadiumIntroStep === 'drone'
      ? t.introDroneCaption
      : hud.stadiumIntroStep === 'midfield'
      ? t.introMidfieldCaption
      : t.introPickupCaption;

  const fitnessTone =
    hud.fitness < 35
      ? 'text-red-400'
      : hud.fitness < 60
      ? 'text-amber-300'
      : 'text-emerald-300';

  return (
    <div className="fixed inset-0 h-dvh w-screen overflow-hidden bg-[#07080b] select-none">
      {/* Full-Screen 3D WebGL Stadium Stage */}
      <div
        ref={mountRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="fixed inset-0 h-full w-full touch-none"
      />

      {/* Projected Floating 3D Player Name Tags (updated smoothly at 60fps via refs) */}
      <div
        ref={keeperLabelRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full flex flex-col items-center transition-opacity duration-150"
      >
        <span className="rounded bg-black/70 px-2 py-0.5 text-[10px] font-extrabold text-white shadow border border-white/15 whitespace-nowrap">
          {hud.keeperName}
        </span>
        <span className="mt-0.5 h-0 w-0 border-x-[4px] border-t-[5px] border-x-transparent border-t-emerald-400" />
      </div>

      <div
        ref={strikerLabelRef}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full flex flex-col items-center transition-opacity duration-150"
      >
        <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-extrabold text-[#38bdf8] shadow border border-sky-400/35 whitespace-nowrap">
          #{hud.activeTakerNumber} {hud.activeTakerName}
        </span>
        <span className="mt-0.5 h-0 w-0 border-x-[4px] border-t-[5px] border-x-transparent border-t-cyan-400" />
      </div>

      {/* Compact Top Broadcast Scoreboard HUD (no backdrop-blur over WebGL canvas) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-2.5 pt-1.5 sm:px-5 sm:pt-2">
        {/* Left: Back Button + Role + Fitness & Coins */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onExitToMenu();
            }}
            aria-label={t.back}
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-[#07080b]/80 px-2 text-[11px] font-extrabold text-white hover:bg-white/15"
          >
            {lang === 'ar' ? (
              <ArrowRight className="h-3.5 w-3.5 text-[#f3d26b]" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5 text-[#f3d26b]" />
            )}
            <span className="hidden sm:inline">{t.back}</span>
          </button>

          <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#07080b]/80 px-2.5 py-1">
            <span
              className={`h-2 w-2 rounded-full ${
                hud.role === 'shoot' ? 'bg-[#d4af37]' : 'bg-emerald-400'
              }`}
            />
            <span className="text-[11px] font-extrabold text-white whitespace-nowrap">
              {hud.role === 'shoot' ? t.shootTurn : t.saveTurn}
            </span>
            <span className="text-white/25">·</span>
            <span className="flex items-center gap-1 text-[11px] font-bold text-[#f3d26b] tabular-nums">
              <Coins className="h-3 w-3 text-[#d4af37]" />
              {saveData.coins.toLocaleString()}
            </span>
            <span className="hidden text-white/25 md:inline">·</span>
            <span
              className={`hidden items-center gap-1 text-[10px] font-extrabold tabular-nums md:flex ${fitnessTone}`}
            >
              <Activity className="h-3 w-3" />
              OVR {hud.playerOverall} · {hud.fitness}%
            </span>
            {hud.injuryStatus !== 'healthy' && (
              <span className="hidden items-center gap-0.5 rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-black text-white md:flex">
                <AlertTriangle className="h-2.5 w-2.5" />
                <span>
                  {hud.injuryStatus === 'injured'
                    ? lang === 'ar'
                      ? 'مصاب'
                      : 'Injured'
                    : lang === 'ar'
                    ? 'إجهاد'
                    : 'Strain'}
                </span>
              </span>
            )}
            {hud.weather && (
              <span className="hidden items-center rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-200 lg:inline-flex">
                {hud.weather === 'rain'
                  ? t.weatherRain
                  : hud.weather === 'windy'
                  ? t.weatherWindy
                  : hud.weather === 'snow'
                  ? t.weatherSnow
                  : hud.weather === 'cold'
                  ? t.weatherCold
                  : hud.weather === 'foggy'
                  ? t.weatherFoggy
                  : t.weatherClear}
              </span>
            )}
          </div>
        </div>

        {/* Center: Compact Scoreboard (Multi-Mode) */}
        {hud.mode === 'shootout' ||
        hud.mode === 'cup' ||
        hud.mode === 'super_cup' ||
        hud.mode === 'league_cup' ||
        hud.mode === 'champions_cup' ||
        hud.mode === 'clutch_match' ? (
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2.5 rounded-lg border border-[#d4af37]/45 bg-[#07080b]/82 px-3 py-1 shadow-md">
              {hud.mode === 'cup' && (
                <span className="hidden rounded bg-[#d4af37] px-1.5 py-0.5 text-[9px] font-black text-[#07080b] sm:inline">
                  {t.egyptCupBadge}
                </span>
              )}
              {hud.mode === 'super_cup' && (
                <span className="hidden rounded bg-sky-400 px-1.5 py-0.5 text-[9px] font-black text-[#07080b] sm:inline">
                  {t.superCupBadge}
                </span>
              )}
              {hud.mode === 'league_cup' && (
                <span className="hidden rounded bg-purple-400 px-1.5 py-0.5 text-[9px] font-black text-[#07080b] sm:inline">
                  {t.leagueCupBadge}
                </span>
              )}
              {hud.mode === 'champions_cup' && (
                <span className="hidden rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-[#07080b] sm:inline">
                  {t.championsCupBadge}
                </span>
              )}
              {hud.mode === 'clutch_match' && (
                <span className="hidden rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white sm:inline">
                  3v3
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/50"
                  style={{ backgroundColor: club.primary }}
                />
                <span className="text-[11px] font-extrabold text-[#f3d26b] whitespace-nowrap">
                  {myClubShort}{' '}
                  <span className="opacity-70 tabular-nums">
                    ({club.rating})
                  </span>
                </span>
                <div className="hidden items-center gap-1 sm:flex">
                  {hud.playerHistory.slice(0, hud.totalRounds).map((st, i) => (
                    <span
                      key={i}
                      className={`h-2 w-2 rounded-full border ${
                        st === 'goal'
                          ? 'border-emerald-300 bg-emerald-400'
                          : st === 'miss'
                          ? 'border-red-300 bg-red-500'
                          : i === (hud.round - 1) % Math.max(1, hud.totalRounds) &&
                            hud.role === 'shoot'
                          ? 'border-[#f3d26b] bg-[#d4af37]/40'
                          : 'border-white/30 bg-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="font-display text-lg font-black tracking-wider text-white tabular-nums sm:text-xl">
                {hud.playerScore} - {hud.aiScore}
              </div>

              <div className="flex items-center gap-1.5">
                <div className="hidden items-center gap-1 sm:flex">
                  {hud.aiHistory.slice(0, hud.totalRounds).map((st, i) => (
                    <span
                      key={i}
                      className={`h-2 w-2 rounded-full border ${
                        st === 'goal'
                          ? 'border-emerald-300 bg-emerald-400'
                          : st === 'miss'
                          ? 'border-red-300 bg-red-500'
                          : i === (hud.round - 1) % Math.max(1, hud.totalRounds) &&
                            hud.role === 'save'
                          ? 'border-emerald-300 bg-emerald-400/40'
                          : 'border-white/30 bg-transparent'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-extrabold text-slate-200 whitespace-nowrap">
                  {oppClubShort}{' '}
                  <span className="opacity-70 tabular-nums">
                    ({opponentClub.rating})
                  </span>
                </span>
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/50"
                  style={{ backgroundColor: opponentClub.primary }}
                />
              </div>
            </div>

            {hud.phase !== 'stadium_intro' &&
              hud.phase !== 'prematch_vs' &&
              hud.phase !== 'prematch_lineups' && (
              <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold text-slate-100 drop-shadow">
                <span
                  className={`rounded border px-2 py-0.5 ${
                    isMyTeamTurn
                      ? 'border-sky-400/70 bg-blue-950/90 text-sky-200'
                      : 'border-red-400/70 bg-red-950/90 text-red-200'
                  }`}
                >
                  {t.turnNowClub} {shootingClubFull} {turnTeamTag}
                </span>
                <span className="rounded bg-black/70 px-2 py-0.5">
                  {hud.isSuddenDeath
                    ? t.suddenDeath
                    : `${t.round} ${hud.round}/${hud.totalRounds}`}
                  {hud.activeTakerName
                    ? ` · ${hud.activeTakerName} (${hud.activeTakerSlot}/5)`
                    : ''}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-[#d4af37]/45 bg-[#07080b]/82 px-3 py-1 shadow-md">
            {hud.mode === 'timed_targets' && (
              <>
                <span className="flex items-center gap-1 text-[11px] font-black text-cyan-300 tabular-nums">
                  <Timer className="h-3.5 w-3.5" />
                  {Math.max(0, Math.ceil(hud.challengeTimeLeft))}
                  {t.secondsShort}
                </span>
                <span className="text-slate-600">·</span>
                <span className="flex items-center gap-1 text-[11px] font-black text-emerald-300 tabular-nums">
                  <Target className="h-3.5 w-3.5" />
                  {t.targetsHitLabel}: {hud.playerScore}/4
                </span>
              </>
            )}
            {hud.mode === 'freekick' && (
              <>
                <span className="flex items-center gap-1 text-[11px] font-black text-emerald-300 tabular-nums">
                  <Crosshair className="h-3.5 w-3.5" />
                  {t.freeKickLevelLabel} #{hud.freeKickLevel}
                </span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                  {hud.freeKickHasWall ? t.wallOnLabel : t.wallOffLabel}
                </span>
                <span className="font-display text-sm font-black text-white tabular-nums">
                  {hud.playerScore}/{hud.totalRounds} ({t.round} {hud.round}/{hud.totalRounds})
                </span>
              </>
            )}
            {hud.mode === 'crossbar' && (
              <>
                <span className="flex items-center gap-1 text-[11px] font-black text-amber-300">
                  <Target className="h-3.5 w-3.5" />
                  {t.crossbarChallengeTitle}
                </span>
                <span className="font-display text-sm font-black text-white tabular-nums">
                  {hud.playerScore}/2 · {t.round} {hud.round}/{hud.totalRounds}
                </span>
              </>
            )}
            {hud.mode === 'keeper_duel' && (
              <>
                <span className="flex items-center gap-1 text-[11px] font-black text-emerald-300">
                  <Shield className="h-3.5 w-3.5" />
                  {t.keeperDuelTitle}
                </span>
                <span className="font-display text-sm font-black text-white tabular-nums">
                  {hud.playerScore}/3 · {t.round} {hud.round}/{hud.totalRounds}
                </span>
              </>
            )}
            {hud.mode === 'daily' && (
              <>
                <span className="flex items-center gap-1 text-[11px] font-black text-[#facc15]">
                  <CalendarCheck className="h-3.5 w-3.5" />
                  {t.playDaily}
                </span>
                <span className="rounded bg-[#facc15]/20 px-1.5 py-0.5 text-[10px] font-black text-[#facc15]">
                  +10,000 {t.coins}
                </span>
              </>
            )}
            {hud.mode !== 'daily' && (
              <>
                <span className="text-slate-600">·</span>
                <span className="flex items-center gap-1 text-[11px] font-bold text-[#f3d26b] tabular-nums">
                  <Coins className="h-3 w-3" />+{hud.coinsEarnedThisMatch.toLocaleString()}
                </span>
              </>
            )}
          </div>
        )}

        {/* Right: Quick Action Controls */}
        <div className="pointer-events-auto flex items-center gap-1">
          {hud.cameraPanned && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                soundEngine.playClick();
                engineRef.current?.resetCameraFreeLook();
              }}
              className="flex h-8 items-center gap-1 rounded-lg border border-cyan-400/60 bg-cyan-950/90 px-2 text-[10px] font-black text-cyan-200 hover:bg-cyan-900 active:scale-95"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t.resetCameraLabel}</span>
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={saveData.muted ? t.unmute : t.mute}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#07080b]/80 text-white hover:bg-white/15 active:scale-95"
          >
            {saveData.muted ? (
              <VolumeX className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#d4af37]" />
            )}
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleFullscreen();
            }}
            aria-label={t.fullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#07080b]/80 text-white hover:bg-white/15 active:scale-95"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundEngine.playClick();
              onOpenSettings();
            }}
            aria-label={t.settings}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#07080b]/80 text-slate-200 hover:bg-white/15 active:scale-95"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              togglePause();
            }}
            aria-label={t.pause}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4af37]/45 bg-[#07080b]/80 text-[#f3d26b] hover:bg-white/15 active:scale-95"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* PRE-MATCH STEP 1: CLUB VS CLUB PRESENTATION */}
      {hud.phase === 'prematch_vs' && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.advancePrematch();
          }}
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#040814]/88 p-4"
        >
          <div className="animate-banner-pop flex w-full max-w-2xl flex-col items-center rounded-2xl border-2 border-[#d4af37]/65 bg-gradient-to-b from-[#0c1630] via-[#091124] to-[#060b18] px-5 py-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
            <span className="rounded-md border border-cyan-400/45 bg-cyan-950/60 px-3 py-0.5 text-[11px] font-black tracking-wide text-cyan-200">
              {mode === 'super_cup'
                ? `${t.superCupTitle} · ${t.cupFinalLabel}`
                : mode === 'league_cup'
                ? `${t.leagueCupTitle} · ${
                    saveData.league.leagueCupRound === 'sf'
                      ? t.cupSfLabel
                      : saveData.league.leagueCupRound === 'final'
                      ? t.cupFinalLabel
                      : t.cupQfLabel
                  }`
                : mode === 'champions_cup'
                ? `${t.championsCupTitle} · ${
                    saveData.league.championsCupRound === 'sf'
                      ? t.cupSfLabel
                      : saveData.league.championsCupRound === 'final'
                      ? t.cupFinalLabel
                      : t.cupQfLabel
                  }`
                : mode === 'cup'
                ? `${t.egyptCupBadge} · ${
                    saveData.league.cupRound === 'sf'
                      ? t.cupSfLabel
                      : saveData.league.cupRound === 'final'
                      ? t.cupFinalLabel
                      : t.cupQfLabel
                  }`
                : t.matchPresentationBadge}
            </span>

            <div className="mt-4 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
              {/* Player Club */}
              <div className="flex flex-col items-center rounded-xl border border-sky-400/40 bg-sky-950/35 px-3 py-3 text-center">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/75 shadow-lg sm:h-16 sm:w-16"
                  style={{
                    background: `linear-gradient(135deg, ${club.primary}, ${club.secondary})`,
                  }}
                >
                  <Shield className="h-7 w-7 text-white drop-shadow" />
                </div>
                <span className="mt-1.5 text-[10px] font-bold text-sky-300">
                  {t.yourTeamBadge}
                </span>
                <h2 className="mt-0.5 text-sm font-black text-white sm:text-lg">
                  {lang === 'ar' ? club.nameAr : club.nameEn}
                </h2>
                <span className="mt-1 rounded bg-black/50 px-2.5 py-0.5 text-xs font-black text-[#f3d26b] tabular-nums">
                  OVR {club.rating}
                </span>
              </div>

              {/* Center VS */}
              <div className="flex flex-col items-center justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#d4af37] bg-[#d4af37]/15 font-display text-2xl font-black text-[#f3d26b] shadow-[0_0_24px_rgba(212,175,55,0.45)]">
                  VS
                </div>
              </div>

              {/* Opponent Club */}
              <div className="flex flex-col items-center rounded-xl border border-red-400/40 bg-red-950/35 px-3 py-3 text-center">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/75 shadow-lg sm:h-16 sm:w-16"
                  style={{
                    background: `linear-gradient(135deg, ${opponentClub.primary}, ${opponentClub.secondary})`,
                  }}
                >
                  <Shield className="h-7 w-7 text-white drop-shadow" />
                </div>
                <span className="mt-1.5 text-[10px] font-bold text-red-300">
                  {t.opponentTeamBadge}
                </span>
                <h2 className="mt-0.5 text-sm font-black text-white sm:text-lg">
                  {lang === 'ar' ? opponentClub.nameAr : opponentClub.nameEn}
                </h2>
                <span className="mt-1 rounded bg-black/50 px-2.5 py-0.5 text-xs font-black text-slate-200 tabular-nums">
                  OVR {opponentClub.rating}
                </span>
              </div>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.advancePrematch();
              }}
              className="mt-4 flex min-h-[42px] items-center gap-2 rounded-xl bg-[#d4af37] px-6 text-xs font-black text-[#07080b] shadow-lg active:scale-95 sm:text-sm"
            >
              <Users className="h-4 w-4" />
              <span>{t.viewLineupsBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* PRE-MATCH STEP 2: ORGANIZED TEAM LINEUPS (HOME #1-5 vs OPPONENT #1-5) */}
      {hud.phase === 'prematch_lineups' && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.advancePrematch();
          }}
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#040814]/90 p-3 sm:p-5"
        >
          <div className="animate-fade-in flex w-full max-w-3xl flex-col rounded-2xl border-2 border-[#d4af37]/60 bg-[#0a1224] p-3.5 shadow-2xl sm:p-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-sm font-black text-[#f3d26b] sm:text-base">
                <Users className="h-4 w-4 text-cyan-300" />
                <span>{t.lineupsTitle}</span>
              </div>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.advancePrematch();
                }}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#d4af37] px-4 text-xs font-black text-[#07080b] active:scale-95 sm:text-sm"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{t.startEntranceBtn}</span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              {/* My Club Lineup */}
              <div className="rounded-xl border border-sky-400/35 bg-sky-950/25 p-2.5">
                <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-full border border-white/60"
                      style={{ backgroundColor: club.primary }}
                    />
                    <span className="text-xs font-black text-white">
                      {lang === 'ar' ? club.nameAr : club.nameEn}
                    </span>
                  </div>
                  <span className="text-[10px] font-extrabold text-sky-300">
                    {t.myTeamLineup}
                  </span>
                </div>

                <div className="space-y-1">
                  {myLineup.map((entry) => (
                    <div
                      key={entry.slot}
                      className={`flex items-center justify-between rounded-lg px-2 py-1 text-[11px] font-bold ${
                        entry.isPlayer
                          ? 'border border-[#d4af37]/70 bg-[#d4af37]/20 text-[#f3d26b]'
                          : 'bg-black/35 text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="font-mono text-[10px] opacity-75">
                          {entry.slot}.
                        </span>
                        <span className="truncate">
                          {lang === 'ar' ? entry.nameAr : entry.nameEn}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] opacity-80">
                        #{entry.number}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between rounded-lg bg-emerald-950/45 px-2 py-1 text-[11px] font-extrabold text-emerald-300">
                    <span>
                      {t.gkShort} · {lang === 'ar' ? club.shortAr : club.shortEn}
                    </span>
                    <span className="text-[10px]">🧤</span>
                  </div>
                </div>
              </div>

              {/* Opponent Club Lineup */}
              <div className="rounded-xl border border-red-400/35 bg-red-950/25 p-2.5">
                <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-3 rounded-full border border-white/60"
                      style={{ backgroundColor: opponentClub.primary }}
                    />
                    <span className="text-xs font-black text-white">
                      {lang === 'ar' ? opponentClub.nameAr : opponentClub.nameEn}
                    </span>
                  </div>
                  <span className="text-[10px] font-extrabold text-red-300">
                    {t.opponentLineup}
                  </span>
                </div>

                <div className="space-y-1">
                  {oppLineup.map((entry) => (
                    <div
                      key={entry.slot}
                      className="flex items-center justify-between rounded-lg bg-black/35 px-2 py-1 text-[11px] font-bold text-slate-200"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="font-mono text-[10px] opacity-75">
                          {entry.slot}.
                        </span>
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="font-mono text-[10px] opacity-80">
                        #{entry.number}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between rounded-lg bg-amber-950/45 px-2 py-1 text-[11px] font-extrabold text-amber-300">
                    <span>
                      {t.gkShort} ·{' '}
                      {lang === 'ar' ? opponentClub.shortAr : opponentClub.shortEn}
                    </span>
                    <span className="text-[10px]">🧤</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STADIUM INTRO CINEMATIC OVERLAY & SKIP BUTTON */}
      {hud.phase === 'stadium_intro' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex items-center justify-between px-4 sm:px-7">
          <div className="rounded-xl border border-[#d4af37]/45 bg-[#07080b]/85 px-4 py-2 shadow-xl">
            <div className="text-[11px] font-black text-[#f3d26b]">
              {lang === 'ar' ? club.nameAr : club.nameEn} VS{' '}
              {lang === 'ar' ? opponentClub.nameAr : opponentClub.nameEn}
            </div>
            <div className="mt-0.5 text-xs font-extrabold text-white">
              {introCaption}
            </div>
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.skipStadiumIntro();
            }}
            className="pointer-events-auto flex min-h-[42px] items-center gap-2 rounded-xl border-2 border-[#d4af37] bg-[#07080b]/90 px-5 text-xs font-black text-[#f3d26b] shadow-xl hover:bg-[#d4af37] hover:text-[#07080b] transition active:scale-95 sm:text-sm"
          >
            <FastForward className="h-4 w-4" />
            <span>{t.skipIntro}</span>
          </button>
        </div>
      )}

      {/* GOAL / SAVED / MISS / TURN ANNOUNCEMENT Banner */}
      {hud.banner && hud.phase !== 'match_over' && (
        <div className="pointer-events-none fixed inset-x-0 top-[21%] z-20 flex flex-col items-center justify-center px-4 text-center">
          <div
            className={`animate-banner-pop will-change-transform rounded-2xl border-2 px-6 py-2 shadow-lg ${
              hud.banner.tone === 'blue'
                ? 'border-sky-400 bg-gradient-to-r from-blue-950/95 via-blue-800/95 to-blue-950/95 text-white'
                : hud.banner.tone === 'emerald'
                ? 'border-[#d4af37] bg-gradient-to-r from-[#0a4a24]/95 via-[#10783b]/95 to-[#0a4a24]/95 text-white'
                : hud.banner.tone === 'gold'
                ? 'border-white/70 bg-gradient-to-r from-[#9e7816]/95 via-[#d4af37]/95 to-[#9e7816]/95 text-[#07080b]'
                : hud.banner.tone === 'red'
                ? 'border-red-400 bg-gradient-to-r from-red-950/95 via-red-800/95 to-red-950/95 text-white'
                : 'border-white/30 bg-slate-900/92 text-white'
            }`}
          >
            <div
              className={`font-display font-black tracking-wide ${
                hud.phase === 'turn_intro' || hud.phase === 'walk_up'
                  ? 'text-lg sm:text-2xl'
                  : 'text-2xl sm:text-4xl'
              }`}
            >
              {hud.banner.text}
            </div>
            {hud.banner.subtext && (
              <div className="mt-0.5 text-xs font-bold opacity-95">
                {hud.banner.subtext}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtle Walk-up / Place Ball Indicator */}
      {(hud.phase === 'walk_up' || hud.phase === 'place_ball') && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <div
            className={`rounded-lg border px-4 py-1.5 text-[11px] font-bold ${
              isMyTeamTurn
                ? 'border-sky-400/60 bg-blue-950/85 text-sky-200'
                : 'border-red-400/60 bg-red-950/85 text-red-200'
            }`}
          >
            {isTwoSidedInit
              ? `${t.turnNowClub} ${shootingClubFull} ${turnTeamTag} · #${hud.activeTakerNumber} ${hud.activeTakerName}`
              : `#${hud.activeTakerNumber} ${hud.activeTakerName} · ${t.freeKickLevelLabel} #${hud.freeKickLevel}`}
          </div>
        </div>
      )}

      {/* SHOOT ROLE: COMPACT UNOBSTRUCTED CORNER CONTROLS */}
      {hud.role === 'shoot' &&
        hud.isPlayerKickTurn &&
        (hud.phase === 'aiming' || hud.phase === 'charging') && (
          <>
            <div
              dir="ltr"
              className="fixed bottom-2.5 left-2.5 z-20 flex flex-col items-start gap-1.5 sm:bottom-4 sm:left-5"
            >
              <span className="pointer-events-none rounded-md border border-cyan-400/35 bg-[#07080b]/85 px-2.5 py-0.5 text-[10px] font-extrabold text-cyan-200 shadow">
                {t.aimHint}
              </span>
              <PlayStationDpad
                disabled={!hud.canControl}
                onDirectionChange={(dx, dy) =>
                  engineRef.current?.setDpadDirection(dx, dy)
                }
                onNudge={(dx, dy) => engineRef.current?.nudgeAim(dx, dy)}
              />
            </div>

            <div
              dir="ltr"
              className="fixed bottom-2.5 right-2.5 z-20 flex items-end gap-2 sm:bottom-4 sm:right-5"
            >
              {/* White Arrow Long-Press Trigger Button */}
              <div className="flex flex-col items-center gap-1">
                {hud.spinChoice && hud.spinChoice !== 'none' && (
                  <span className="rounded bg-[#07080b]/85 border border-white/40 px-2 py-0.5 text-[10px] font-black text-white shadow whitespace-nowrap">
                    {hud.spinChoice === 'right'
                      ? lang === 'ar'
                        ? 'لف يمين ↱'
                        : 'Curve R ↱'
                      : lang === 'ar'
                      ? 'لف شمال ↰'
                      : 'Curve L ↰'}
                  </span>
                )}
                <button
                  type="button"
                  disabled={!hud.canControl}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    clearArrowLongPress();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const mx = rect.left + rect.width / 2;
                    const my = rect.top - 14;
                    arrowLongPressTimerRef.current = window.setTimeout(() => {
                      arrowLongPressTimerRef.current = null;
                      openSpinMenuAt(mx, my);
                    }, 300);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    clearArrowLongPress();
                  }}
                  onPointerCancel={clearArrowLongPress}
                  onPointerLeave={clearArrowLongPress}
                  aria-label={lang === 'ar' ? 'ضغط مطول على السهم الأبيض للف' : 'Long-press white arrow to curve'}
                  title={lang === 'ar' ? 'ضغط مطوّل للفّ الكرة' : 'Long-press to Curve'}
                  className={`flex h-12 w-12 touch-none flex-col items-center justify-center rounded-full border-2 shadow-xl transition active:scale-95 ${
                    hud.spinChoice && hud.spinChoice !== 'none'
                      ? 'border-[#facc15] bg-white text-[#07080b]'
                      : 'border-white/85 bg-white/95 text-[#07080b] hover:bg-white'
                  }`}
                >
                  <ArrowUpRight className="h-5 w-5 stroke-[2.75]" />
                </button>
              </div>

              <div className="flex flex-col items-center gap-0.5">
                {hud.readinessState && (
                  <span
                    className={`mb-0.5 rounded px-1.5 py-0.5 text-[9px] font-black whitespace-nowrap ${
                      hud.readinessState === 'exhausted'
                        ? 'bg-red-600/85 text-white'
                        : hud.readinessState === 'tired'
                        ? 'bg-amber-500/85 text-[#07080b]'
                        : 'bg-emerald-500/80 text-[#031b0e]'
                    }`}
                  >
                    {hud.readinessState === 'exhausted'
                      ? t.exhaustedControlBadge
                      : hud.readinessState === 'tired'
                      ? t.tiredControlBadge
                      : t.peakControlBadge}
                  </span>
                )}
                <div className="relative h-24 w-3.5 overflow-hidden rounded-full border border-white/25 bg-[#07080b]/80 p-0.5 sm:h-28 sm:w-4">
                  <div
                    className="pointer-events-none absolute inset-x-0 border-y border-[#d4af37]/60 bg-[#d4af37]/15"
                    style={{ bottom: '50%', height: '35%' }}
                  />
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 bg-red-500/25"
                    style={{ height: '15%' }}
                  />
                  <div
                    className={`absolute inset-x-0.5 bottom-0.5 rounded-full transition-[height] duration-75 ${powerColor}`}
                    style={{ height: `calc(${powerPct}% - 4px)` }}
                  />
                </div>
                <span className="font-display text-[11px] font-extrabold text-white tabular-nums drop-shadow">
                  {powerPct}%
                </span>
              </div>

              <button
                type="button"
                onPointerDown={handleShootDown}
                onPointerUp={handleShootUp}
                onPointerCancel={handleShootUp}
                disabled={!hud.canControl}
                className={`flex h-22 w-22 touch-none flex-col items-center justify-center rounded-full border-3 shadow-xl transition active:scale-95 sm:h-26 sm:w-26 ${
                  hud.phase === 'charging'
                    ? 'border-white bg-[#d4af37] text-[#07080b] scale-105'
                    : 'border-[#d4af37]/85 bg-[#07080b]/80 text-[#f3d26b] hover:bg-[#07080b]/95'
                }`}
              >
                <span className="text-sm font-black tracking-wide sm:text-base">
                  {t.shoot}
                </span>
                <span className="mt-0.5 text-[9px] font-bold opacity-85">
                  {hud.phase === 'charging' ? t.releaseToKick : t.holdToCharge}
                </span>
              </button>
            </div>

            {/* White Arrow Explicit Curve Menu ("لف يمين" / "لف شمال") */}
            {spinMenu.open && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                style={{ left: spinMenu.x, top: spinMenu.y }}
                className="fixed z-40 flex -translate-x-1/2 -translate-y-full items-center gap-1.5 rounded-2xl border-2 border-white/85 bg-[#070d1b]/96 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.85)]"
              >
                <button
                  type="button"
                  onClick={() => closeSpinMenu('left')}
                  className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-black transition active:scale-95 whitespace-nowrap ${
                    hud.spinChoice === 'left'
                      ? 'border-[#facc15] bg-[#facc15] text-[#07080b]'
                      : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {lang === 'ar' ? '↰ لف شمال' : '↰ Curve Left'}
                </button>
                <button
                  type="button"
                  onClick={() => closeSpinMenu('right')}
                  className={`min-h-[38px] rounded-xl border px-3.5 text-xs font-black transition active:scale-95 whitespace-nowrap ${
                    hud.spinChoice === 'right'
                      ? 'border-[#facc15] bg-[#facc15] text-[#07080b]'
                      : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {lang === 'ar' ? 'لف يمين ↱' : 'Curve Right ↱'}
                </button>
              </div>
            )}
          </>
        )}

      {/* SAVE ROLE: LARGE RESPONSIVE CORNER DIVE PADS + "أنا جاهز" PINNED AT VERY BOTTOM */}
      {hud.role === 'save' &&
        (hud.phase === 'aiming' ||
          hud.phase === 'running' ||
          hud.phase === 'ball_flight') && (
          <>
            <div
              dir="ltr"
              className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex items-end justify-between px-2.5 sm:bottom-3 sm:px-5"
            >
              {/* 3 Left Corner Dive Pads (High, Mid, Low) */}
              <div className="pointer-events-auto flex flex-col gap-1">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const ban = botMonitorRef.current.recordKeeperAction(
                      e.nativeEvent.isTrusted
                    );
                    if (ban) {
                      banCallbackRef.current(ban);
                      return;
                    }
                    engineRef.current?.triggerKeeperDive('left-high');
                  }}
                  className={`min-h-[40px] min-w-[108px] rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-black active:scale-95 transition sm:min-h-[46px] sm:min-w-[126px] sm:text-xs ${
                    hud.selectedDive === 'left-high'
                      ? 'border-sky-300 bg-blue-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]'
                      : 'border-[#d4af37]/75 bg-[#07080b]/80 text-[#f3d26b] hover:bg-[#07080b]/95'
                  }`}
                >
                  ↖ {t.diveLeftHigh}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const ban = botMonitorRef.current.recordKeeperAction(
                      e.nativeEvent.isTrusted
                    );
                    if (ban) {
                      banCallbackRef.current(ban);
                      return;
                    }
                    engineRef.current?.triggerKeeperDive('left-mid');
                  }}
                  className={`min-h-[40px] min-w-[108px] rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-black active:scale-95 transition sm:min-h-[46px] sm:min-w-[126px] sm:text-xs ${
                    hud.selectedDive === 'left-mid'
                      ? 'border-sky-300 bg-blue-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]'
                      : 'border-cyan-400/55 bg-[#07080b]/80 text-cyan-200 hover:bg-[#07080b]/95'
                  }`}
                >
                  ← {t.diveLeftMid}
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const ban = botMonitorRef.current.recordKeeperAction(
                      e.nativeEvent.isTrusted
                    );
                    if (ban) {
                      banCallbackRef.current(ban);
                      return;
                    }
                    engineRef.current?.triggerKeeperDive('left-low');
                  }}
                  className={`min-h-[40px] min-w-[108px] rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-black active:scale-95 transition sm:min-h-[46px] sm:min-w-[126px] sm:text-xs ${
                    hud.selectedDive === 'left-low'
                      ? 'border-sky-300 bg-blue-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]'
                      : 'border-white/45 bg-[#07080b]/80 text-white hover:bg-[#07080b]/95'
                  }`}
                >
                  ↙ {t.diveLeftLow}
                </button>
              </div>

              {/* 3 Right Corner Dive Pads (High, Mid, Low) */}
              <div className="pointer-events-auto flex flex-col gap-1">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const ban = botMonitorRef.current.recordKeeperAction(
                      e.nativeEvent.isTrusted
                    );
                    if (ban) {
                      banCallbackRef.current(ban);
                      return;
                    }
                    engineRef.current?.triggerKeeperDive('right-high');
                  }}
                  className={`min-h-[40px] min-w-[108px] rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-black active:scale-95 transition sm:min-h-[46px] sm:min-w-[126px] sm:text-xs ${
                    hud.selectedDive === 'right-high'
                      ? 'border-sky-300 bg-blue-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]'
                      : 'border-[#d4af37]/75 bg-[#07080b]/80 text-[#f3d26b] hover:bg-[#07080b]/95'
                  }`}
                >
                  {t.diveRightHigh} ↗
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const ban = botMonitorRef.current.recordKeeperAction(
                      e.nativeEvent.isTrusted
                    );
                    if (ban) {
                      banCallbackRef.current(ban);
                      return;
                    }
                    engineRef.current?.triggerKeeperDive('right-mid');
                  }}
                  className={`min-h-[40px] min-w-[108px] rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-black active:scale-95 transition sm:min-h-[46px] sm:min-w-[126px] sm:text-xs ${
                    hud.selectedDive === 'right-mid'
                      ? 'border-sky-300 bg-blue-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]'
                      : 'border-cyan-400/55 bg-[#07080b]/80 text-cyan-200 hover:bg-[#07080b]/95'
                  }`}
                >
                  {t.diveRightMid} →
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const ban = botMonitorRef.current.recordKeeperAction(
                      e.nativeEvent.isTrusted
                    );
                    if (ban) {
                      banCallbackRef.current(ban);
                      return;
                    }
                    engineRef.current?.triggerKeeperDive('right-low');
                  }}
                  className={`min-h-[40px] min-w-[108px] rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-black active:scale-95 transition sm:min-h-[46px] sm:min-w-[126px] sm:text-xs ${
                    hud.selectedDive === 'right-low'
                      ? 'border-sky-300 bg-blue-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]'
                      : 'border-white/45 bg-[#07080b]/80 text-white hover:bg-[#07080b]/95'
                  }`}
                >
                  {t.diveRightLow} ↘
                </button>
              </div>
            </div>

            {/* Bottom Bezel Dock: Dive Goal Hint + Fitness Readiness + Lateral Position + Center Dive + "أنا جاهز 🧤" */}
            <div className="pointer-events-none fixed inset-x-0 bottom-15 z-20 flex items-center justify-center gap-2 sm:bottom-16">
              <span className="rounded-md bg-black/65 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200/95">
                {t.diveGoalHint}
              </span>
              {hud.readinessState && hud.readinessState !== 'peak' && (
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-black ${
                    hud.readinessState === 'exhausted'
                      ? 'bg-red-600/90 text-white'
                      : 'bg-amber-500/90 text-[#07080b]'
                  }`}
                >
                  {hud.readinessState === 'exhausted'
                    ? t.exhaustedControlBadge
                    : t.tiredControlBadge}
                </span>
              )}
            </div>

            <div
              dir="ltr"
              className="fixed bottom-1.5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-2.5 sm:gap-2"
            >
              {hud.phase === 'aiming' && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.moveKeeperLateral(-0.45);
                  }}
                  aria-label={t.moveLeft}
                  className="flex h-11 w-10 items-center justify-center rounded-xl border border-white/30 bg-[#07080b]/85 text-white active:scale-95"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const ban = botMonitorRef.current.recordKeeperAction(
                    e.nativeEvent.isTrusted
                  );
                  if (ban) {
                    banCallbackRef.current(ban);
                    return;
                  }
                  engineRef.current?.triggerKeeperDive('center');
                }}
                className={`min-h-[46px] min-w-[82px] rounded-xl border-2 px-3.5 text-xs font-black active:scale-95 transition sm:min-h-[50px] sm:text-sm ${
                  hud.selectedDive === 'center'
                    ? 'border-sky-300 bg-blue-600 text-white shadow-[0_0_18px_rgba(56,189,248,0.85)]'
                    : 'border-sky-400/70 bg-[#07080b]/85 text-sky-200'
                }`}
              >
                ↑ {t.diveCenter}
              </button>

              {hud.phase === 'aiming' && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const ban = botMonitorRef.current.recordKeeperAction(
                      e.nativeEvent.isTrusted
                    );
                    if (ban) {
                      banCallbackRef.current(ban);
                      return;
                    }
                    engineRef.current?.confirmKeeperReady();
                  }}
                  className="min-h-[46px] rounded-xl border-2 border-[#d4af37] bg-[#d4af37] px-5 text-xs font-black text-[#07080b] shadow-[0_0_22px_rgba(212,175,55,0.45)] hover:bg-[#f0cd5e] active:scale-95 transition whitespace-nowrap sm:min-h-[50px] sm:px-6 sm:text-sm"
                >
                  {t.imReady}
                </button>
              )}

              {hud.phase === 'aiming' && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.moveKeeperLateral(0.45);
                  }}
                  aria-label={t.moveRight}
                  className="flex h-11 w-10 items-center justify-center rounded-xl border border-white/30 bg-[#07080b]/85 text-white active:scale-95"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>
          </>
        )}

      {/* PAUSE MODAL */}
      {paused && hud.phase !== 'match_over' && hud.phase !== 'winning_celebration' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#d4af37]/40 bg-[#0d1119] p-5 text-center shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-lg font-black text-white">{t.pause}</h2>
              <button
                type="button"
                onClick={togglePause}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#d4af37] text-sm font-black text-[#07080b] hover:bg-[#f0cd5e] transition"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t.resume}</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 text-sm font-bold text-white hover:bg-white/10 transition"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.restart}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenSettings();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/10 text-xs font-bold text-[#f3d26b] hover:bg-[#d4af37]/20 transition"
              >
                <Settings className="h-4 w-4" />
                <span>{t.settings}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onExitToMenu();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 text-sm font-bold text-red-300 hover:bg-red-900/40 transition"
              >
                <span>{t.mainMenu}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MATCH OVER MODAL */}
      {hud.phase === 'match_over' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#d4af37]/60 bg-[#0d1119] p-5 text-center shadow-2xl">
            <div
              className={`mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl ${
                hud.matchWinner === 'player'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {hud.matchWinner === 'player' ? (
                <Trophy className="h-6 w-6" />
              ) : (
                <Check className="h-6 w-6" />
              )}
            </div>

            <h2 className="text-xl font-black text-white sm:text-2xl">
              {mode === 'daily'
                ? hud.matchWinner === 'player'
                  ? t.dailyScoredMsg
                  : t.dailyMissedMsg
                : hud.matchWinner === 'player'
                ? t.victory
                : t.defeat}
            </h2>

            {mode === 'daily' ? (
              <div className="my-3 flex items-center justify-center gap-2 border-y border-white/10 py-3">
                <Coins className="h-5 w-5 text-[#facc15]" />
                <span className="font-display text-2xl font-black text-[#f3d26b] tabular-nums">
                  {hud.matchWinner === 'player' ? '+10,000' : '0'} {t.coins}
                </span>
              </div>
            ) : !isTwoSidedInit ? (
              <div className="my-3 flex items-center justify-center gap-3 border-y border-white/10 py-2.5">
                <span className="text-xs font-extrabold text-cyan-200">
                  {mode === 'freekick'
                    ? `${t.freeKickLevelLabel} #${hud.freeKickLevel}`
                    : mode === 'crossbar'
                    ? t.crossbarChallengeTitle
                    : mode === 'timed_targets'
                    ? t.timedTargetsTitle
                    : t.keeperDuelTitle}
                </span>
                <span className="font-display text-2xl font-black text-[#f3d26b] tabular-nums">
                  {hud.playerScore} / {mode === 'timed_targets' ? 4 : hud.totalRounds}
                </span>
              </div>
            ) : (
              <div className="my-3 flex items-center justify-center gap-6 border-y border-white/10 py-2.5">
                <div>
                  <div className="text-xs font-bold text-[#f3d26b]">
                    {myClubShort}
                  </div>
                  <div className="font-display text-3xl font-black text-white tabular-nums">
                    {hud.playerScore}
                  </div>
                </div>
                <div className="font-display text-xl font-bold text-slate-500">
                  -
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-400">
                    {oppClubShort}
                  </div>
                  <div className="font-display text-3xl font-black text-white tabular-nums">
                    {hud.aiScore}
                  </div>
                </div>
              </div>
            )}

            {mode !== 'daily' && hud.matchWinner === 'player' && (
              <div className="animate-banner-pop mb-2.5 flex items-center justify-between rounded-xl border border-[#d4af37]/70 bg-gradient-to-r from-[#d4af37]/20 via-[#f4ce65]/25 to-[#d4af37]/20 px-4 py-2">
                <span className="text-xs font-extrabold text-white">
                  {t.winBonusLabel}
                </span>
                <span className="flex items-center gap-1 font-display text-lg font-black text-[#f3d26b] tabular-nums">
                  <Coins className="h-4 w-4 text-[#d4af37]" />+
                  {(hud.winBonusAwarded || 35_000).toLocaleString()}
                </span>
              </div>
            )}

            {/* Dynamic Rating & Fitness Change Pill */}
            <div className="mb-2.5 flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-bold">
              <span className="text-sky-300 tabular-nums">
                {t.overallLabel}: {saveData.playerProfile.overall}
                {saveData.lastRatingDelta !== 0 && (
                  <span
                    className={
                      saveData.lastRatingDelta > 0
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }
                  >
                    {' '}
                    ({saveData.lastRatingDelta > 0 ? '+' : ''}
                    {saveData.lastRatingDelta})
                  </span>
                )}
              </span>
              <span className="text-slate-600">·</span>
              <span className={fitnessTone}>
                {t.fitnessLabel}: {Math.round(saveData.playerProfile.fitness)}%
              </span>
            </div>

            {saveData.league.pendingSeasonReward && (
              <div className="animate-banner-pop mb-2.5 flex items-center justify-between rounded-xl border border-emerald-400/60 bg-emerald-950/60 px-4 py-2">
                <span className="text-xs font-extrabold text-emerald-200">
                  {t.seasonCompleteTitle} (#{saveData.league.pendingSeasonReward.rank})
                </span>
                <span className="flex items-center gap-1 text-lg font-black text-emerald-300 tabular-nums font-display">
                  <Coins className="h-4 w-4" />+
                  {saveData.league.pendingSeasonReward.coins.toLocaleString()}
                </span>
              </div>
            )}

            <div className="mb-3 flex items-center justify-center gap-4 text-xs font-bold text-slate-300 tabular-nums">
              <span className="flex items-center gap-1 text-[#f3d26b]">
                <Coins className="h-3.5 w-3.5 text-[#d4af37]" />
                {t.earnedCoins}: +
                {(mode === 'daily'
                  ? hud.matchWinner === 'player'
                    ? 10_000
                    : 0
                  : hud.coinsEarnedThisMatch
                ).toLocaleString()}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-white">
                {t.totalBalance}: {saveData.coins.toLocaleString()}
              </span>
            </div>

            {(mode === 'shootout' || mode === 'cup') && (
              <div className="mb-3 text-[11px] font-bold text-emerald-300 tabular-nums">
                {t.redirectingStandings} {redirectSec}
                {t.secondsShort}...
              </div>
            )}

            {mode === 'daily' ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onExitToMenu();
                }}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#d4af37] text-sm font-black text-[#07080b] hover:bg-[#f0cd5e] transition"
              >
                {t.mainMenu}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {mode === 'shootout' ||
                mode === 'cup' ||
                mode === 'super_cup' ||
                mode === 'league_cup' ||
                mode === 'champions_cup' ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onExitToStandings();
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] px-2 text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] transition sm:text-sm"
                  >
                    <ListOrdered className="h-4 w-4" />
                    <span>{t.viewStandings}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] px-2 text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] transition sm:text-sm"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{t.newChallenge}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onExitToMenu();
                  }}
                  className="flex min-h-[42px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white hover:bg-white/10 transition sm:text-sm"
                >
                  {t.mainMenu}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
