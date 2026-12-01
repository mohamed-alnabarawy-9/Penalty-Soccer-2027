import React, { useEffect, useRef, useState } from 'react';
import { Focus, Maximize2, Radio, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { WeatherType } from '../types/game';
import {
  ManagerMatchEvent,
  ManagerPlayer,
  ManagerPlayerInstruction,
  ManagerPlayStyle,
  ManagerPosition,
  ManagerScrimmageFocus,
} from '../types/manager';
import { soundEngine } from '../game/sound';

export interface ManagerPitchProps {
  mode: 'match' | 'training';
  paused: boolean;
  playStyle: ManagerPlayStyle;
  teamMentality?: 'cautious' | 'balanced' | 'attacking';
  defensiveLine?: 'deep' | 'normal' | 'high';
  pressingIntensity?: 'low' | 'medium' | 'gegenpress';
  passingStyle?: 'mixed' | 'one_touch';
  pitchWidth?: 'narrow' | 'balanced' | 'wider';
  tempo?: 'calm' | 'balanced' | 'fast';
  matchSpeed?: 1 | 2;
  liveOrderBanner?: { text: string; nonce: number } | null;
  scrimmageFocusType?: ManagerScrimmageFocus;
  weather: WeatherType;
  squad: ManagerPlayer[];
  homeColor: string;
  awayColor: string;
  homeName: string;
  awayName: string;
  lang: 'ar' | 'en';
  secretTacticsActive: boolean;
  secretTrainingActive: boolean;
  opponentAnalysisActive: boolean;
  opponentRating: number;
  refMoveInput: { x: number; y: number };
  whistleTrigger: number;
  halftimeResumedNonce?: number;
  onClockUpdate?: (
    minute: number,
    homeScore: number,
    awayScore: number,
    stoppageExtra?: number
  ) => void;
  onMatchEvent?: (ev: ManagerMatchEvent) => void;
  onCrucialPrompt?: (prompt: {
    minute: number;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
  }) => void;
  onHalftime?: (homeScore: number, awayScore: number) => void;
  onYellowCard?: (playerId: string) => void;
  onRedCard?: (playerId: string) => void;
  onPlayerInjury?: (playerId: string, level: 'knock' | 'injured') => void;
  onMatchFinish?: (homeScore: number, awayScore: number, mvpId: string) => void;
  onTrainingComplete?: (drillsCompleted: number) => void;
}

interface SimPlayer {
  id: string;
  name: string;
  number: number;
  team: 'home' | 'away';
  position: ManagerPosition;
  instruction: ManagerPlayerInstruction;
  isGk: boolean;
  bx: number; // -1..1 pitch length
  bz: number; // -1..1 pitch width
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number; // Look & vision cone direction (radians)
  rating: number;
  kickCooldown: number;
  kickTimer: number;
  kickType: 'pass' | 'shoot' | 'none';
  yellowCard: boolean;
  ejected: boolean;
  injured: boolean;
  slotIndex: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function worldDirToScreenAngle(dx: number, dz: number): number {
  return Math.atan2(-dx, dz);
}

function isReddishColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return r > 155 && r > g * 1.45 && r > b * 1.45;
}

function mapLineupCoordsToDronePitch(
  pitchX: number,
  pitchY: number,
  isGk: boolean,
  pitchWidth: 'narrow' | 'balanced' | 'wider' = 'balanced'
): { bx: number; bz: number } {
  if (isGk) {
    return {
      bx: -0.9,
      bz: clamp(((pitchX - 50) / 42) * 0.45, -0.2, 0.2),
    };
  }
  const widthMult = pitchWidth === 'wider' ? 1.18 : pitchWidth === 'narrow' ? 0.78 : 1.0;
  const bx = clamp(((90 - pitchY) / 76) * 1.72 - 0.86, -0.86, 0.84);
  const bz = clamp(((pitchX - 50) / 42) * 0.86 * widthMult, -0.9, 0.9);
  return { bx, bz };
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function drawDroneDiscPlayer(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  radius: number,
  opts: {
    fill: string;
    rim: string;
    angle: number;
    number?: number;
    isGk?: boolean;
    isRef?: boolean;
    hasInstruction?: boolean;
    instruction?: ManagerPlayerInstruction;
    hasBallFocus?: boolean;
    isCarrier?: boolean;
    isWindingShot?: boolean;
    kickType?: 'pass' | 'shoot' | 'none';
    kickTimer?: number;
    label?: string;
    subBadge?: 'yellow' | 'red' | 'injury' | null;
    raiseHandCard?: 'yellow' | 'red' | null;
    subBoard?: { outNum: number; inNum: number } | null;
  }
) {
  const r = radius;

  // 1. Vision / Look Direction Cone (FOV wedge)
  const fovSpread = opts.isRef ? 0.4 : 0.46;
  const coneLen = r * (opts.isRef ? 2.4 : opts.isCarrier ? 3.6 : 2.9);
  const grad = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, coneLen);
  const coneColor = opts.isRef
    ? 'rgba(250, 204, 21, 0.22)'
    : opts.isWindingShot
    ? 'rgba(249, 115, 22, 0.48)'
    : opts.isCarrier
    ? 'rgba(250, 204, 21, 0.38)'
    : opts.hasBallFocus
    ? 'rgba(255, 255, 255, 0.24)'
    : 'rgba(255, 255, 255, 0.13)';
  grad.addColorStop(0, coneColor);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.arc(sx, sy, coneLen, opts.angle - fovSpread, opts.angle + fovSpread);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Ground Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.arc(sx + 1.5, sy + 2.5, r * 1.08, 0, Math.PI * 2);
  ctx.fill();

  // 3. Tactical Instruction / Ball Carrier / Shot Windup Halo
  if (opts.isWindingShot || opts.isCarrier || opts.hasBallFocus || opts.hasInstruction) {
    const instrColor =
      opts.instruction === 'join_attack'
        ? 'rgba(249, 115, 22, 0.92)'
        : opts.instruction === 'stay_back'
        ? 'rgba(56, 189, 248, 0.9)'
        : opts.instruction === 'press_high'
        ? 'rgba(244, 63, 94, 0.9)'
        : opts.instruction === 'tight_mark'
        ? 'rgba(168, 85, 247, 0.9)'
        : opts.instruction === 'ease_tackles'
        ? 'rgba(74, 222, 128, 0.9)'
        : 'rgba(56, 189, 248, 0.78)';
    ctx.strokeStyle = opts.isWindingShot
      ? '#fb923c'
      : opts.isCarrier
      ? '#facc15'
      : opts.hasBallFocus
      ? '#fef08a'
      : instrColor;
    ctx.lineWidth = Math.max(1.8, r * (opts.isWindingShot ? 0.26 : 0.18));
    ctx.beginPath();
    ctx.arc(sx, sy, r * (opts.isWindingShot ? 1.48 : 1.32), 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Explicit Soccer Foot / Boot Underneath Disc (Pass vs Shoot Swing)
  if (!opts.isRef) {
    let footExtend = r * 0.22;
    let footColor = '#111827';
    let soleColor = opts.rim;

    if (opts.isWindingShot) {
      footExtend = -r * 0.26;
      footColor = '#7c2d12';
      soleColor = '#fb923c';
    } else if (opts.kickType === 'shoot' && (opts.kickTimer ?? 0) > 0) {
      const k = Math.min(1, (opts.kickTimer ?? 0) / 0.5);
      footExtend = r * (0.28 + Math.sin(k * Math.PI) * 0.58);
      footColor = '#ea580c';
      soleColor = '#fde047';
    } else if (opts.kickType === 'pass' && (opts.kickTimer ?? 0) > 0) {
      const k = Math.min(1, (opts.kickTimer ?? 0) / 0.4);
      footExtend = r * (0.22 + Math.sin(k * Math.PI) * 0.36);
      footColor = '#1e293b';
      soleColor = '#38bdf8';
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(opts.angle);
    const footX = r * 0.62 + footExtend;
    const footY = r * 0.16;
    const bootW = Math.max(6.5, r * 0.85);
    const bootH = Math.max(4, r * 0.44);

    // Boot shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(footX + 1, footY + 1.5, bootW * 0.52, bootH * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boot / Foot body peeking cleanly beneath the disc
    ctx.fillStyle = footColor;
    ctx.beginPath();
    ctx.roundRect(footX - bootW * 0.45, footY - bootH * 0.5, bootW, bootH, bootH * 0.48);
    ctx.fill();
    ctx.strokeStyle = soleColor;
    ctx.lineWidth = Math.max(1.1, r * 0.12);
    ctx.stroke();

    // Toe stripe
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(footX + bootW * 0.16, footY - bootH * 0.3, bootW * 0.22, bootH * 0.6, 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Colored Disc Body
  ctx.fillStyle = opts.fill;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  // Inner sheen ring
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();

  // Outer crisp rim
  ctx.strokeStyle = opts.rim;
  ctx.lineWidth = Math.max(2, r * 0.21);
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Jersey Number inside Disc
  if (typeof opts.number === 'number') {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(8, Math.round(r * 0.88))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.number), sx, sy + 0.5);
    ctx.textBaseline = 'alphabetic';
  } else if (opts.isRef) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Referee Card Raised / 4th Official Electronic Board
  if (opts.raiseHandCard) {
    ctx.fillStyle = opts.raiseHandCard === 'red' ? '#ef4444' : '#facc15';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.fillRect(sx + r * 0.75, sy - r * 1.45, r * 0.7, r * 0.95);
    ctx.strokeRect(sx + r * 0.75, sy - r * 1.45, r * 0.7, r * 0.95);
  } else if (opts.subBoard) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx - r * 1.5, sy - r * 2.1, r * 3.0, r * 1.2);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - r * 1.5, sy - r * 2.1, r * 3.0, r * 1.2);
    ctx.font = `900 ${Math.max(8, Math.round(r * 0.78))}px monospace`;
    ctx.fillStyle = '#f87171';
    ctx.textAlign = 'left';
    ctx.fillText(`${opts.subBoard.outNum}`, sx - r * 1.2, sy - r * 1.2);
    ctx.fillStyle = '#4ade80';
    ctx.textAlign = 'right';
    ctx.fillText(`${opts.subBoard.inNum}`, sx + r * 1.2, sy - r * 1.2);
  }

  // 8. Card / Injury corner badge
  if (opts.subBadge === 'yellow') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx + r * 0.68, sy - r * 1.15, r * 0.45, r * 0.65);
  } else if (opts.subBadge === 'red') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx + r * 0.68, sy - r * 1.15, r * 0.45, r * 0.65);
  } else if (opts.subBadge === 'injury') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx + r * 0.55, sy - r * 1.15, r * 0.65, r * 0.65);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx + r * 0.8, sy - r * 1.07, r * 0.16, r * 0.5);
    ctx.fillRect(sx + r * 0.63, sy - r * 0.9, r * 0.5, r * 0.16);
  }

  // 9. Clean Short Name Pill Below Disc
  if (opts.label) {
    ctx.font = `800 ${Math.max(7.5, Math.round(r * 0.68))}px sans-serif`;
    ctx.textAlign = 'center';
    const textW = ctx.measureText(opts.label).width;
    const boxY = sy + r + 3;
    ctx.fillStyle = 'rgba(5, 9, 18, 0.84)';
    ctx.beginPath();
    ctx.roundRect(sx - textW / 2 - 4, boxY, textW + 8, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(opts.label, sx, boxY + 8.5);
  }
}

export const ManagerPitchCanvas: React.FC<ManagerPitchProps> = ({
  mode,
  paused,
  playStyle,
  teamMentality = 'balanced',
  defensiveLine = 'normal',
  pressingIntensity = 'medium',
  passingStyle = 'mixed',
  pitchWidth = 'balanced',
  tempo = 'calm',
  matchSpeed = 1,
  liveOrderBanner = null,
  scrimmageFocusType = 'pressing',
  weather,
  squad,
  homeColor,
  awayColor,
  homeName,
  awayName,
  lang,
  secretTacticsActive,
  secretTrainingActive,
  opponentAnalysisActive,
  opponentRating,
  refMoveInput,
  whistleTrigger,
  halftimeResumedNonce = 0,
  onClockUpdate,
  onMatchEvent,
  onCrucialPrompt,
  onHalftime,
  onYellowCard,
  onRedCard,
  onPlayerInjury,
  onMatchFinish,
  onTrainingComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const squadRef = useRef(squad);
  squadRef.current = squad;

  const tacticsRef = useRef({
    playStyle,
    teamMentality,
    defensiveLine,
    pressingIntensity,
    passingStyle,
    pitchWidth,
    tempo,
    scrimmageFocusType,
  });
  tacticsRef.current = {
    playStyle,
    teamMentality,
    defensiveLine,
    pressingIntensity,
    passingStyle,
    pitchWidth,
    tempo,
    scrimmageFocusType,
  };

  const weatherRef = useRef(weather);
  weatherRef.current = weather;
  const matchSpeedRef = useRef<1 | 2>(matchSpeed);
  matchSpeedRef.current = matchSpeed;

  const refInputRef = useRef(refMoveInput);
  refInputRef.current = refMoveInput;

  const whistlePropRef = useRef(whistleTrigger);
  whistlePropRef.current = whistleTrigger;
  const halftimeNoncePropRef = useRef(halftimeResumedNonce);
  halftimeNoncePropRef.current = halftimeResumedNonce;
  const liveOrderPropRef = useRef(liveOrderBanner);
  liveOrderPropRef.current = liveOrderBanner;

  const [followBall, setFollowBall] = useState(true);
  const [zoomUi, setZoomUi] = useState(1.16);
  const camStateRef = useRef({ panX: 0, panZ: 0, zoom: 1.16, followBall: true });
  camStateRef.current.followBall = followBall;
  const dragRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const callbacksRef = useRef({
    onClockUpdate,
    onMatchEvent,
    onCrucialPrompt,
    onHalftime,
    onYellowCard,
    onRedCard,
    onPlayerInjury,
    onMatchFinish,
    onTrainingComplete,
  });
  callbacksRef.current = {
    onClockUpdate,
    onMatchEvent,
    onCrucialPrompt,
    onHalftime,
    onYellowCard,
    onRedCard,
    onPlayerInjury,
    onMatchFinish,
    onTrainingComplete,
  };

  const prevStarterKeyRef = useRef<string>('');
  const subBoardAnimRef = useRef<{
    outNum: number;
    inNum: number;
    timer: number;
  } | null>(null);

  useEffect(() => {
    const currentStarters = squad.filter((p) => p.starter);
    const key = currentStarters
      .map((p) => p.id)
      .sort()
      .join('|');
    if (prevStarterKeyRef.current && prevStarterKeyRef.current !== key) {
      const prevIds = new Set(prevStarterKeyRef.current.split('|'));
      const newIn = currentStarters.find((p) => !prevIds.has(p.id));
      const oldOut = squad.find((p) => !p.starter && prevIds.has(p.id));
      if (newIn && oldOut) {
        subBoardAnimRef.current = {
          outNum: oldOut.number || 8,
          inNum: newIn.number || 14,
          timer: 3.6,
        };
        soundEngine.playWhistle();
        callbacksRef.current.onMatchEvent?.({
          minute: 0,
          type: 'sub',
          team: 'home',
          textAr: `تبديل تكتيكي: نزول ${newIn.nameAr} (#${newIn.number}) وخروج ${oldOut.nameAr} (#${oldOut.number})`,
          textEn: `Substitution: ${newIn.nameEn} (#${newIn.number}) replaces ${oldOut.nameEn} (#${oldOut.number})`,
        });
      }
    }
    prevStarterKeyRef.current = key;
  }, [squad, lang]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const initialStarters = squadRef.current
      .filter((p) => p.starter)
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .slice(0, 11);
    const initialBench = squadRef.current.filter((p) => !p.starter).slice(0, 5);

    const fallbackHomeCoords: [number, number][] = [
      [-0.9, 0],
      [-0.5, -0.68],
      [-0.54, -0.24],
      [-0.54, 0.24],
      [-0.5, 0.68],
      [-0.14, 0],
      [0.12, -0.44],
      [0.12, 0.44],
      [0.48, -0.64],
      [0.64, 0],
      [0.48, 0.64],
    ];

    const homePlayers: SimPlayer[] = fallbackHomeCoords.map(([fbx, fbz], idx) => {
      const p = initialStarters[idx];
      const mapped = p
        ? mapLineupCoordsToDronePitch(
            p.pitchX,
            p.pitchY,
            idx === 0 || p.position === 'GK',
            tacticsRef.current.pitchWidth
          )
        : { bx: fbx, bz: fbz };
      return {
        id: p?.id || `h-${idx}`,
        name: p ? (lang === 'ar' ? p.nameAr : p.nameEn) : `P${idx + 1}`,
        number: p?.number ?? idx + 1,
        team: 'home',
        position:
          p?.position ?? (idx === 0 ? 'GK' : idx <= 4 ? 'DEF' : idx <= 7 ? 'MID' : 'FWD'),
        instruction: p?.instruction ?? 'default',
        isGk: idx === 0 || p?.position === 'GK',
        bx: mapped.bx,
        bz: mapped.bz,
        x: Math.min(-0.08, mapped.bx),
        z: mapped.bz,
        vx: 0,
        vz: 0,
        angle: -Math.PI / 2,
        rating: p?.rating ?? 75,
        kickCooldown: 0,
        kickTimer: 0,
        kickType: 'none',
        yellowCard: Boolean(p?.yellowCard),
        ejected: Boolean(p?.redCard),
        injured: p?.injury === 'injured',
        slotIndex: idx,
      };
    });

    const awayBaseCoords: [number, number][] = [
      [0.9, 0],
      [0.5, 0.68],
      [0.54, 0.24],
      [0.54, -0.24],
      [0.5, -0.68],
      [0.14, 0],
      [-0.12, 0.44],
      [-0.12, -0.44],
      [-0.48, 0.64],
      [-0.64, 0],
      [-0.48, -0.64],
    ];

    const awayPlayers: SimPlayer[] = awayBaseCoords.map(([bx, bz], idx) => {
      const benchPlayer =
        mode === 'training' ? initialBench[idx % Math.max(1, initialBench.length)] : null;
      return {
        id: benchPlayer ? `${benchPlayer.id}-${idx}` : `opp-${idx}`,
        name:
          mode === 'training'
            ? benchPlayer
              ? `${lang === 'ar' ? benchPlayer.nameAr : benchPlayer.nameEn}${idx >= initialBench.length ? ' B' : ''}`
              : `B${idx + 1}`
            : idx === 0
            ? 'GK'
            : `${awayName.slice(0, 4)} ${idx + 1}`,
        number: benchPlayer ? benchPlayer.number : idx === 0 ? 1 : idx + 2,
        team: 'away',
        position:
          benchPlayer?.position ??
          (idx === 0 ? 'GK' : idx <= 4 ? 'DEF' : idx <= 7 ? 'MID' : 'FWD'),
        instruction: 'default',
        isGk: idx === 0,
        bx,
        bz,
        x: Math.max(0.08, bx),
        z: bz,
        vx: 0,
        vz: 0,
        angle: Math.PI / 2,
        rating: benchPlayer ? benchPlayer.rating : opponentRating,
        kickCooldown: 0,
        kickTimer: 0,
        kickType: 'none',
        yellowCard: false,
        ejected: false,
        injured: false,
        slotIndex: idx,
      };
    });

    const allPlayers = [...homePlayers, ...awayPlayers];
    const ball = { x: 0, z: 0, y: 0, vx: 0.24, vz: 0.08, vy: 0 };
    let carrierId: string | null = null;
    let carryTimer = 0;
    let shotWindup: {
      playerId: string;
      timer: number;
      targetX: number;
      targetZ: number;
      shotSpeed: number;
    } | null = null;
    let goalFreezeTimer = 0;
    let goalNetRippleSide: 'home' | 'away' | null = null;
    let goalBannerText = '';
    let offsideFreezeTimer = 0;
    let lastPass: {
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      team: 'home' | 'away';
      timer: number;
    } | null = null;
    let lastTouchPlayerId = '';
    let saveFlashTimer = 0;

    const referee = {
      x: 0.04,
      z: -0.2,
      vx: 0,
      vz: 0,
      angle: -Math.PI / 2,
      cardRaise: null as 'yellow' | 'red' | null,
      cardTimer: 0,
      whistleBanner: '',
      whistleBannerTimer: 0,
    };

    const resetToOwnHalvesForKickoff = () => {
      carrierId = null;
      shotWindup = null;
      lastTouchPlayerId = '';
      ball.x = 0;
      ball.z = 0;
      ball.vx = (Math.random() - 0.5) * 0.28;
      ball.vz = (Math.random() - 0.5) * 0.22;
      for (const p of allPlayers) {
        if (p.ejected) continue;
        p.vx = 0;
        p.vz = 0;
        p.kickCooldown = 0.35;
        if (p.team === 'home') {
          p.x = p.isGk ? -0.9 : Math.min(-0.08, p.bx * 0.72 - 0.14);
          p.z = p.bz * 0.9;
          p.angle = -Math.PI / 2;
        } else {
          p.x = p.isGk ? 0.9 : Math.max(0.08, p.bx * 0.72 + 0.14);
          p.z = p.bz * 0.9;
          p.angle = Math.PI / 2;
        }
      }
    };

    let lastSeenWhistle = whistlePropRef.current;
    let lastSeenHalftimeNonce = halftimeNoncePropRef.current;
    let lastSeenOrderNonce = liveOrderPropRef.current?.nonce ?? 0;

    let simTime = 0;
    let matchElapsedSec = 0;
    let minute = 0;
    let lastClockSent = -1;
    let homeScore = 0;
    let awayScore = 0;
    const mvpScores: Record<string, number> = {};
    let halftimeTriggered = false;
    let stoppageAssigned = 0;
    let stoppageTriggered = false;
    let foulCooldown = 16;
    let injuryDone = false;
    let crucialOneDone = false;
    let penaltyPhase: 'none' | 'setup' | 'kick' = 'none';
    let penaltyTimer = 0;
    let penaltyTeam: 'home' | 'away' = 'home';
    let drillsDone = 0;
    let ended = false;

    const raindrops = Array.from({ length: 48 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: 0.8 + Math.random() * 0.6,
    }));

    const tacticalBoost =
      (secretTacticsActive ? 4 : 0) +
      (secretTrainingActive ? 3 : 0) +
      (opponentAnalysisActive ? 3 : 0);

    let rafId = 0;
    let lastTs = performance.now();

    const syncHomeStartersFromProp = () => {
      const latestStarters = squadRef.current
        .filter((p) => p.starter)
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .slice(0, 11);
      const pwMode = tacticsRef.current.pitchWidth || 'balanced';
      homePlayers.forEach((hp, idx) => {
        const matched = latestStarters[idx];
        if (matched) {
          hp.id = matched.id;
          hp.name = lang === 'ar' ? matched.nameAr : matched.nameEn;
          hp.number = matched.number ?? idx + 1;
          hp.rating = matched.rating;
          hp.position = matched.position;
          hp.instruction = matched.instruction;
          hp.isGk = idx === 0 || matched.position === 'GK';
          const mapped = mapLineupCoordsToDronePitch(
            matched.pitchX,
            matched.pitchY,
            hp.isGk,
            pwMode
          );
          hp.bx = mapped.bx;
          hp.bz = mapped.bz;
          hp.yellowCard = Boolean(matched.yellowCard);
          hp.ejected = Boolean(matched.redCard);
          hp.injured = matched.injury === 'injured';
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.045, (now - lastTs) / 1000);
      lastTs = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        const tw = Math.round(rect.width * dpr);
        const th = Math.round(rect.height * dpr);
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
      }
      const w = canvas.width;
      const h = canvas.height;
      if (w <= 0 || h <= 0) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      syncHomeStartersFromProp();

      if (subBoardAnimRef.current) {
        subBoardAnimRef.current.timer -= dt;
        if (subBoardAnimRef.current.timer <= 0) {
          subBoardAnimRef.current = null;
        }
      }

      // Check Whistle Prop via Ref (never restarts simulation)
      if (whistlePropRef.current !== lastSeenWhistle) {
        lastSeenWhistle = whistlePropRef.current;
        soundEngine.playWhistle();
        referee.whistleBanner =
          lang === 'ar' ? 'صافرة المدرب — تنفيذ التمرين!' : 'Coach Whistle — Execute!';
        referee.whistleBannerTimer = 2.4;
        if (mode === 'training') {
          drillsDone += 1;
          carrierId = null;
          ball.vx = (Math.random() - 0.5) * 0.9;
          ball.vz = (Math.random() - 0.5) * 0.7;
        }
      }

      // Check Halftime Resume Prop via Ref (continues smoothly from 45' -> 46'!)
      if (halftimeNoncePropRef.current !== lastSeenHalftimeNonce) {
        lastSeenHalftimeNonce = halftimeNoncePropRef.current;
        if (halftimeTriggered && minute === 45) {
          minute = 46;
          resetToOwnHalvesForKickoff();
          referee.whistleBanner =
            lang === 'ar' ? 'انطلاق الشوط الثاني!' : '2nd Half Kickoff!';
          referee.whistleBannerTimer = 2.4;
        }
      }

      // Check Live Touchline Order Banner via Ref
      const curOrder = liveOrderPropRef.current;
      if (curOrder && curOrder.nonce !== lastSeenOrderNonce) {
        lastSeenOrderNonce = curOrder.nonce;
        referee.whistleBanner = curOrder.text;
        referee.whistleBannerTimer = 3.2;
      }

      const tac = tacticsRef.current;
      const activeWeather = weatherRef.current;
      const oneTouchActive =
        tac.passingStyle === 'one_touch' ||
        (mode === 'training' && tac.scrimmageFocusType === 'passing');
      const isCalmTempo = tac.tempo === 'calm';
      const isFastTempo = tac.tempo === 'fast';

      if (!pausedRef.current && !ended) {
        simTime += dt;
        const speedMult = matchSpeedRef.current;
        const stepDt = dt * (speedMult === 2 ? 1.35 : isCalmTempo ? 0.85 : isFastTempo ? 1.12 : 0.95);

        if (lastPass) {
          lastPass.timer -= dt;
          if (lastPass.timer <= 0) lastPass = null;
        }
        if (saveFlashTimer > 0) saveFlashTimer -= dt;
        if (referee.cardTimer > 0) {
          referee.cardTimer -= dt;
          if (referee.cardTimer <= 0) referee.cardRaise = null;
        }
        if (referee.whistleBannerTimer > 0) {
          referee.whistleBannerTimer -= dt;
          if (referee.whistleBannerTimer <= 0) referee.whistleBanner = '';
        }

        // Smooth vertical overhead drone camera following Home team & ball
        if (camStateRef.current.followBall) {
          let sumHomeX = 0;
          let homeCnt = 0;
          for (const hp of homePlayers) {
            if (!hp.ejected && !hp.isGk) {
              sumHomeX += hp.x;
              homeCnt += 1;
            }
          }
          const homeCenterX = homeCnt > 0 ? sumHomeX / homeCnt : 0;
          const focusX = homeCenterX * 0.35 + ball.x * 0.65;
          const targetPanX = -ball.z * 0.14;
          const targetPanZ = clamp(focusX * 0.24, -0.34, 0.34);
          camStateRef.current.panX += (targetPanX - camStateRef.current.panX) * Math.min(1, dt * 3.2);
          camStateRef.current.panZ += (targetPanZ - camStateRef.current.panZ) * Math.min(1, dt * 3.2);
        }

        if (mode === 'match' && goalFreezeTimer <= 0 && offsideFreezeTimer <= 0) {
          const baseMatchDurationSec = isCalmTempo ? 54 : isFastTempo ? 38 : 46;
          matchElapsedSec += dt * speedMult;
          const rate = 90 / baseMatchDurationSec;
          const nextMin = Math.min(90 + (stoppageAssigned || 3), Math.floor(matchElapsedSec * rate));

          if (!halftimeTriggered && nextMin >= 45) {
            halftimeTriggered = true;
            minute = 45;
            soundEngine.playWhistle();
            callbacksRef.current.onMatchEvent?.({
              minute: 45,
              type: 'halftime',
              team: 'home',
              textAr: `نهاية الشوط الأول (${homeScore} - ${awayScore}) — وقت كلمة غرفة الملابس!`,
              textEn: `Halftime (${homeScore} - ${awayScore}) — Dressing Room Talk!`,
            });
            callbacksRef.current.onClockUpdate?.(45, homeScore, awayScore, 0);
            callbacksRef.current.onHalftime?.(homeScore, awayScore);
          } else if (minute !== nextMin) {
            minute = nextMin;
            if (minute >= 89 && !stoppageTriggered) {
              stoppageTriggered = true;
              stoppageAssigned = Math.random() < 0.5 ? 2 : 3;
              callbacksRef.current.onMatchEvent?.({
                minute: 90,
                type: 'stoppage',
                team: 'home',
                textAr: `الحكم الرابع يرفع لوحة +${stoppageAssigned} دقائق وقت بدل ضائع!`,
                textEn: `4th Official signals +${stoppageAssigned} minutes stoppage time!`,
              });
            }
          }

          if (minute !== lastClockSent) {
            lastClockSent = minute;
            callbacksRef.current.onClockUpdate?.(
              Math.min(90, minute),
              homeScore,
              awayScore,
              minute > 90 ? minute - 90 : stoppageAssigned
            );
          }

          if (minute >= 67 && !crucialOneDone) {
            crucialOneDone = true;
            callbacksRef.current.onCrucialPrompt?.({
              minute,
              titleAr: 'لحظة حاسمة في المباراة!',
              titleEn: 'Crucial Tactical Turning Point!',
              descAr:
                'الخصم يفتح الخطوط للضغط! هل تطالب فريقك بالضغط الهجومي أم بالتماسك؟',
              descEn:
                'Opponent pushing lines forward! Commit to high pressing or compact defense?',
            });
          }

          if (minute >= 58 && !injuryDone) {
            injuryDone = true;
            const candidate = homePlayers[2 + Math.floor(Math.random() * 6)];
            if (candidate && !candidate.ejected && Math.random() < 0.65) {
              const severe = Math.random() < 0.28;
              candidate.injured = severe;
              soundEngine.playWhistle();
              callbacksRef.current.onPlayerInjury?.(
                candidate.id,
                severe ? 'injured' : 'knock'
              );
              callbacksRef.current.onMatchEvent?.({
                minute,
                type: 'injury',
                team: 'home',
                textAr: severe
                  ? `إصابة عضلية قوية لـ ${candidate.name} — يُنصح بتبديله فوراً!`
                  : `شد عضلي خفيف لـ ${candidate.name} — راقب جاهزيته.`,
                textEn: severe
                  ? `Muscle injury for ${candidate.name} — substitution advised!`
                  : `Minor cramp for ${candidate.name} — monitor fitness.`,
              });
            }
          }

          foulCooldown -= stepDt;
          if (foulCooldown <= 0 && penaltyPhase === 'none' && minute > 9 && minute < 87) {
            foulCooldown = 11 + Math.random() * 6.0;
            const inBox = Math.abs(ball.x) > 0.64 && Math.abs(ball.z) < 0.44;
            if (inBox && Math.random() < 0.44) {
              carrierId = null;
              shotWindup = null;
              penaltyPhase = 'setup';
              penaltyTimer = 1.6;
              penaltyTeam = ball.x > 0 ? 'home' : 'away';
              soundEngine.playWhistle();
              referee.whistleBanner =
                lang === 'ar' ? 'ضربة جزاء!!' : 'PENALTY KICK!!';
              referee.whistleBannerTimer = 2.6;
              callbacksRef.current.onMatchEvent?.({
                minute,
                type: 'penalty',
                team: penaltyTeam,
                textAr:
                  penaltyTeam === 'home'
                    ? `الحكم يحتسب ضربة جزاء لصالح ${homeName}!`
                    : `الحكم يحتسب ضربة جزاء لصالح ${awayName}!`,
                textEn:
                  penaltyTeam === 'home'
                    ? `Referee awards a PENALTY to ${homeName}!`
                    : `Referee awards a PENALTY to ${awayName}!`,
              });
            } else {
              soundEngine.playWhistle();
              const isHomeFoul = Math.random() < 0.52;
              const candidates = (isHomeFoul ? homePlayers : awayPlayers).filter(
                (p) => !p.isGk && !p.ejected
              );
              const offender = candidates[Math.floor(Math.random() * candidates.length)];
              if (offender && Math.random() < 0.55) {
                if (offender.yellowCard) {
                  offender.ejected = true;
                  if (carrierId === offender.id) carrierId = null;
                  if (shotWindup?.playerId === offender.id) shotWindup = null;
                  referee.cardRaise = 'red';
                  referee.cardTimer = 2.4;
                  referee.whistleBanner =
                    lang === 'ar'
                      ? `طرد! بطاقة حمراء لـ ${offender.name}`
                      : `RED CARD! ${offender.name}`;
                  referee.whistleBannerTimer = 2.5;
                  if (isHomeFoul) callbacksRef.current.onRedCard?.(offender.id);
                  callbacksRef.current.onMatchEvent?.({
                    minute,
                    type: 'red',
                    team: offender.team,
                    textAr: `بطاقة صفراء ثانية وطرد لـ ${offender.name}!`,
                    textEn: `Second yellow & RED CARD for ${offender.name}!`,
                  });
                } else {
                  offender.yellowCard = true;
                  referee.cardRaise = 'yellow';
                  referee.cardTimer = 2.2;
                  referee.whistleBanner =
                    lang === 'ar'
                      ? `إنذار أصفر: ${offender.name}`
                      : `Yellow Card: ${offender.name}`;
                  referee.whistleBannerTimer = 2.2;
                  if (isHomeFoul) callbacksRef.current.onYellowCard?.(offender.id);
                  callbacksRef.current.onMatchEvent?.({
                    minute,
                    type: 'yellow',
                    team: offender.team,
                    textAr: `بطاقة صفراء لـ ${offender.name} بعد تدخل قوي!`,
                    textEn: `Yellow card shown to ${offender.name} for a late tackle!`,
                  });
                }
              } else {
                referee.whistleBanner =
                  lang === 'ar' ? 'خطأ وسط الملعب' : 'Midfield Free Kick';
                referee.whistleBannerTimer = 1.4;
                callbacksRef.current.onMatchEvent?.({
                  minute,
                  type: 'foul',
                  team: isHomeFoul ? 'away' : 'home',
                  textAr: `صافرة الحكم: خطأ تكتيكي ومخالفة في منتصف الملعب.`,
                  textEn: `Referee blows for a tactical midfield foul.`,
                });
              }
            }
          }

          if (halftimeTriggered && minute >= 90 + (stoppageAssigned || 2)) {
            ended = true;
            soundEngine.playWhistle();
            let topId = homePlayers[9]?.id || homePlayers[0].id;
            let bestScore = -1;
            for (const p of homePlayers) {
              const s = mvpScores[p.id] || 0;
              if (s > bestScore) {
                bestScore = s;
                topId = p.id;
              }
            }
            callbacksRef.current.onMatchFinish?.(homeScore, awayScore, topId);
          }
        }

        // Goal Celebration Freeze (~2.0s) or Offside Freeze (~1.35s)
        if (goalFreezeTimer > 0) {
          goalFreezeTimer -= dt;
          ball.x += ball.vx * dt * 0.22;
          ball.z += ball.vz * dt * 0.22;
          ball.vx *= 0.85;
          ball.vz *= 0.85;
          if (goalFreezeTimer <= 0) {
            goalNetRippleSide = null;
            goalBannerText = '';
            resetToOwnHalvesForKickoff();
          }
        } else if (offsideFreezeTimer > 0) {
          offsideFreezeTimer -= dt;
          if (offsideFreezeTimer <= 0) {
            carrierId = null;
          }
        } else if (penaltyPhase === 'setup') {
          carrierId = null;
          shotWindup = null;
          penaltyTimer -= dt;
          const spotX = penaltyTeam === 'home' ? 0.72 : -0.72;
          ball.x = spotX;
          ball.z = 0;
          ball.vx = 0;
          ball.vz = 0;
          if (penaltyTimer <= 0) {
            penaltyPhase = 'kick';
            penaltyTimer = 1.1;
            ball.vx = penaltyTeam === 'home' ? 1.45 : -1.45;
            ball.vz = (Math.random() - 0.5) * 0.38;
            soundEngine.playKick(0.85);
          }
        } else if (penaltyPhase === 'kick') {
          penaltyTimer -= dt;
          ball.x += ball.vx * dt;
          ball.z += ball.vz * dt;
          if (Math.abs(ball.x) >= 0.97 || penaltyTimer <= 0) {
            const scored = Math.random() < 0.7;
            if (scored) {
              if (penaltyTeam === 'home') {
                homeScore += 1;
                soundEngine.playGoal();
              } else {
                awayScore += 1;
              }
              goalFreezeTimer = 2.0;
              goalNetRippleSide = penaltyTeam === 'home' ? 'away' : 'home';
              goalBannerText =
                lang === 'ar' ? `جوووول! ${penaltyTeam === 'home' ? homeName : awayName}` : `GOAL! ${penaltyTeam === 'home' ? homeName : awayName}`;
              callbacksRef.current.onMatchEvent?.({
                minute,
                type: 'goal',
                team: penaltyTeam,
                textAr:
                  penaltyTeam === 'home'
                    ? `جووول من ضربة جزاء لصالح ${homeName}!`
                    : `هدف من ضربة جزاء لصالح ${awayName}!`,
                textEn:
                  penaltyTeam === 'home'
                    ? `GOAL! Clinical penalty converted by ${homeName}!`
                    : `Penalty converted by ${awayName}!`,
              });
            } else {
              soundEngine.playSave();
              saveFlashTimer = 1.6;
              callbacksRef.current.onMatchEvent?.({
                minute,
                type: 'save',
                team: penaltyTeam === 'home' ? 'away' : 'home',
                textAr: `تم التصدي! الحارس ينقذ ضربة الجزاء ببراعة!`,
                textEn: `GREAT SAVE! Keeper denies the penalty kick!`,
              });
              resetToOwnHalvesForKickoff();
            }
            penaltyPhase = 'none';
          }
        } else {
          // Shared Tactical Parameters (Identical across Match & Training!)
          const styleBiasX =
            tac.playStyle === 'pressing' || tac.teamMentality === 'attacking'
              ? 0.13
              : tac.playStyle === 'defensive' || tac.teamMentality === 'cautious'
              ? -0.14
              : tac.playStyle === 'counter'
              ? -0.06
              : 0;
          const lineShift =
            tac.defensiveLine === 'high' ? 0.09 : tac.defensiveLine === 'deep' ? -0.1 : 0;

          // Referee / Coach movement
          if (mode === 'training') {
            referee.vx = -refInputRef.current.y * 0.52;
            referee.vz = refInputRef.current.x * 0.52;
            referee.x = clamp(referee.x + referee.vx * stepDt, -0.88, 0.88);
            referee.z = clamp(referee.z + referee.vz * stepDt, -0.85, 0.85);
            if (Math.hypot(referee.vx, referee.vz) > 0.04) {
              referee.angle = lerpAngle(
                referee.angle,
                worldDirToScreenAngle(referee.vx, referee.vz),
                Math.min(1, dt * 10)
              );
            } else {
              referee.angle = lerpAngle(
                referee.angle,
                worldDirToScreenAngle(ball.x - referee.x, ball.z - referee.z),
                Math.min(1, dt * 6)
              );
            }
          } else {
            const refTx = clamp(ball.x * 0.56 + 0.06, -0.68, 0.68);
            const refTz = clamp(ball.z * 0.48 - 0.18, -0.7, 0.7);
            referee.x += (refTx - referee.x) * stepDt * 1.4;
            referee.z += (refTz - referee.z) * stepDt * 1.4;
            referee.angle = lerpAngle(
              referee.angle,
              worldDirToScreenAngle(ball.x - referee.x, ball.z - referee.z),
              Math.min(1, dt * 7)
            );
          }

          // Closest outfield player per team allowed to close down ball in their zone
          let closestHomeId = '';
          let closestHomeDist = Infinity;
          let closestAwayId = '';
          let closestAwayDist = Infinity;
          for (const p of allPlayers) {
            if (p.ejected || p.isGk) continue;
            const d = Math.hypot(ball.x - p.x, ball.z - p.z);
            if (p.team === 'home' && d < closestHomeDist) {
              closestHomeDist = d;
              closestHomeId = p.id;
            } else if (p.team === 'away' && d < closestAwayDist) {
              closestAwayDist = d;
              closestAwayId = p.id;
            }
          }

          const activeCarrier = carrierId
            ? allPlayers.find((pl) => pl.id === carrierId && !pl.ejected) || null
            : null;
          if (!activeCarrier) carrierId = null;

          // Active Shot Telegraph Countdown
          if (shotWindup) {
            const shooter = allPlayers.find((pl) => pl.id === shotWindup?.playerId && !pl.ejected);
            if (!shooter) {
              shotWindup = null;
            } else {
              shotWindup.timer -= stepDt;
              shooter.angle = lerpAngle(
                shooter.angle,
                worldDirToScreenAngle(shotWindup.targetX - shooter.x, shotWindup.targetZ - shooter.z),
                Math.min(1, dt * 16)
              );
              ball.x = shooter.x + Math.cos(shooter.angle) * 0.048;
              ball.z = shooter.z - Math.sin(shooter.angle) * 0.048;
              ball.vx = 0;
              ball.vz = 0;

              if (shotWindup.timer <= 0) {
                const sdx = shotWindup.targetX - shooter.x;
                const sdz = shotWindup.targetZ - shooter.z;
                const sdist = Math.max(0.15, Math.hypot(sdx, sdz));
                ball.x = shooter.x + (sdx / sdist) * 0.06;
                ball.z = shooter.z + (sdz / sdist) * 0.06;
                ball.vx = (sdx / sdist) * shotWindup.shotSpeed;
                ball.vz = (sdz / sdist) * shotWindup.shotSpeed;
                shooter.kickCooldown = 0.55;
                shooter.kickTimer = 0.52;
                shooter.kickType = 'shoot';
                lastTouchPlayerId = shooter.id;
                mvpScores[shooter.id] = (mvpScores[shooter.id] || 0) + 1;
                soundEngine.playKick(0.62);
                carrierId = null;
                shotWindup = null;
              }
            }
          }

          // Free Ball Physics (when not dribbled or winding up a shot)
          if (!activeCarrier && !shotWindup) {
            const windVz = activeWeather === 'windy' ? Math.sin(simTime * 1.3) * 0.11 : 0;
            const ballDrag =
              activeWeather === 'rain' ? 0.991 : activeWeather === 'snow' ? 0.972 : 0.984;
            ball.x += ball.vx * stepDt;
            ball.z += (ball.vz + windVz) * stepDt;
            ball.vx *= Math.pow(ballDrag, stepDt * 60);
            ball.vz *= Math.pow(ballDrag, stepDt * 60);

            if (ball.z < -0.94 || ball.z > 0.94) {
              ball.z = clamp(ball.z, -0.94, 0.94);
              ball.vz = -ball.vz * 0.8;
            }
          }

          // Goalmouth / Post Check -> Trigger 2.0s GOAL Freeze & Net Ripple!
          if (!activeCarrier && !shotWindup && Math.abs(ball.x) >= 0.97) {
            if (Math.abs(ball.z) < 0.24) {
              const scoredHome = ball.x > 0;
              if (mode === 'match') {
                if (scoredHome) {
                  homeScore += 1;
                  soundEngine.playGoal();
                } else {
                  awayScore += 1;
                }
                const scorer =
                  allPlayers.find((pl) => pl.id === lastTouchPlayerId) ||
                  (scoredHome ? homePlayers[9] : awayPlayers[9]);
                mvpScores[scorer.id] = (mvpScores[scorer.id] || 0) + 10;
                callbacksRef.current.onMatchEvent?.({
                  minute,
                  type: 'goal',
                  team: scoredHome ? 'home' : 'away',
                  textAr: scoredHome
                    ? `جووول! ${scorer.name} يسجل هدفاً رائعاً لـ ${homeName}!`
                    : `هدف لـ ${awayName} عبر ${scorer.name}!`,
                  textEn: scoredHome
                    ? `GOAL! ${scorer.name} fires ${homeName} ahead!`
                    : `Goal for ${awayName} by ${scorer.name}!`,
                });
                goalBannerText =
                  lang === 'ar'
                    ? `جوووول! ${scoredHome ? homeName : awayName}`
                    : `GOAL! ${scoredHome ? homeName : awayName}`;
              } else {
                soundEngine.playGoal();
                drillsDone += 1;
                goalBannerText = lang === 'ar' ? 'جوووول التدريب!' : 'TRAINING GOAL!';
              }
              goalFreezeTimer = 2.0;
              goalNetRippleSide = scoredHome ? 'away' : 'home';
              carrierId = null;
            } else {
              ball.x = Math.sign(ball.x) * 0.93;
              ball.vx = -ball.vx * 0.65;
            }
          }

          // Helper: choose pass target (with Offside enforcement) or start shot telegraph
          const executePassOrShot = (p: SimPlayer) => {
            const attackDir = p.team === 'home' ? 1 : -1;
            const power =
              (p.rating + (p.team === 'home' ? tacticalBoost : 0)) / 96;
            const inShootRange = p.team === 'home' ? p.x > 0.45 : p.x < -0.45;
            const passBias =
              oneTouchActive
                ? 0.9
                : mode === 'training' && tac.scrimmageFocusType === 'shooting'
                ? 0.3
                : tac.playStyle === 'counter'
                ? 0.56
                : 0.72;
            const shouldPass =
              oneTouchActive
                ? !inShootRange || p.position === 'DEF' || p.position === 'MID'
                : !inShootRange || Math.random() < passBias;

            let passed = false;
            if (shouldPass) {
              const candidates = allPlayers.filter(
                (tm) =>
                  tm.team === p.team &&
                  !tm.ejected &&
                  !tm.isGk &&
                  tm.id !== p.id &&
                  tm.id !== lastTouchPlayerId
              );
              if (candidates.length > 0) {
                let bestTm = candidates[0];
                let bestScore = -999;
                for (const tm of candidates) {
                  const dist = Math.hypot(tm.x - p.x, tm.z - p.z);
                  if (dist < 0.14) continue;
                  const forwardGain = (tm.x - p.x) * attackDir;
                  const widthBonus =
                    tac.pitchWidth === 'wider' && p.team === 'home'
                      ? Math.abs(tm.z) * 0.55
                      : 0;
                  const spacingBonus = dist > 0.22 && dist < 0.88 ? 0.45 : 0;
                  // Keep passes largely onside unless striker is deep
                  const defendersAhead = allPlayers.filter(
                    (opp) =>
                      opp.team !== p.team &&
                      !opp.ejected &&
                      opp.x * attackDir >= tm.x * attackDir - 0.02
                  ).length;
                  const onsideBonus = defendersAhead >= 2 || tm.x * attackDir <= 0 ? 0.65 : -0.9;
                  const score =
                    forwardGain * 1.1 +
                    widthBonus +
                    spacingBonus +
                    onsideBonus +
                    (Math.random() - 0.5) * 0.22;
                  if (score > bestScore) {
                    bestScore = score;
                    bestTm = tm;
                  }
                }

                // Offside Rule Check on Forward Passes
                const isForwardPass = (bestTm.x - ball.x) * attackDir > 0.03;
                const inOppHalf = bestTm.x * attackDir > 0.02;
                const defendersAheadCount = allPlayers.filter(
                  (opp) =>
                    opp.team !== p.team &&
                    !opp.ejected &&
                    opp.x * attackDir >= bestTm.x * attackDir - 0.015
                ).length;

                if (
                  mode === 'match' &&
                  isForwardPass &&
                  inOppHalf &&
                  defendersAheadCount < 2 &&
                  Math.random() < 0.72
                ) {
                  soundEngine.playWhistle();
                  offsideFreezeTimer = 1.35;
                  carrierId = null;
                  ball.x = clamp(bestTm.x, -0.78, 0.78);
                  ball.z = bestTm.z;
                  ball.vx = -attackDir * 0.42;
                  ball.vz = (Math.random() - 0.5) * 0.22;
                  referee.whistleBanner =
                    lang === 'ar'
                      ? `🚩 تسلل! (${bestTm.name})`
                      : `🚩 OFFSIDE! (${bestTm.name})`;
                  referee.whistleBannerTimer = 2.3;
                  callbacksRef.current.onMatchEvent?.({
                    minute,
                    type: 'foul',
                    team: p.team,
                    textAr: `🚩 راية التسلل مرفوعة ضد ${bestTm.name} — ركلة حرة غير مباشرة.`,
                    textEn: `🚩 Offside flag raised against ${bestTm.name} — indirect free kick.`,
                  });
                  p.kickCooldown = 0.6;
                  return;
                }

                const leadX = bestTm.x + bestTm.vx * 0.12;
                const leadZ = bestTm.z + bestTm.vz * 0.12;
                const pdx = leadX - p.x;
                const pdz = leadZ - p.z;
                const pdist = Math.max(0.12, Math.hypot(pdx, pdz));
                const passSpeed =
                  (oneTouchActive ? 1.12 : isCalmTempo ? 0.92 : 1.04) * power;
                ball.x = p.x + (pdx / pdist) * 0.055;
                ball.z = p.z + (pdz / pdist) * 0.055;
                ball.vx = (pdx / pdist) * passSpeed;
                ball.vz = (pdz / pdist) * passSpeed;
                p.angle = worldDirToScreenAngle(pdx, pdz);
                lastPass = {
                  fromX: p.x,
                  fromZ: p.z,
                  toX: leadX,
                  toZ: leadZ,
                  team: p.team,
                  timer: 0.85,
                };
                passed = true;
                carrierId = null;
                p.kickCooldown = oneTouchActive ? 0.32 : 0.5;
                p.kickTimer = 0.42;
                p.kickType = 'pass';
                lastTouchPlayerId = p.id;
                soundEngine.playKick(0.38);
                mvpScores[p.id] = (mvpScores[p.id] || 0) + 1;
                if (mode === 'training' && oneTouchActive && Math.random() < 0.22) {
                  drillsDone += 1;
                }
              }
            }

            if (!passed) {
              // Initiate clear ~0.34s shot windup telegraph
              const shootBoost =
                mode === 'training' && tac.scrimmageFocusType === 'shooting'
                  ? 1.24
                  : 1.08;
              const goalTargetX = attackDir * 0.99;
              const goalTargetZ = (Math.random() - 0.5) * 0.32;
              const shotSpeed = (1.05 + Math.random() * 0.34) * power * shootBoost;
              p.kickTimer = 0.34;
              p.kickType = 'shoot';
              shotWindup = {
                playerId: p.id,
                timer: 0.34,
                targetX: goalTargetX,
                targetZ: goalTargetZ,
                shotSpeed,
              };
            }
          };

          // Player Movement, Positional Discipline, Dribbling, Offside Line & GK Saves
          const oppDefendersForHome = allPlayers
            .filter((pl) => pl.team === 'away' && !pl.ejected && !pl.isGk)
            .sort((a, b) => b.x - a.x);
          const homeOffsideCap =
            oppDefendersForHome[0] ? Math.min(0.84, oppDefendersForHome[0].x + 0.02) : 0.72;

          for (const p of allPlayers) {
            if (p.ejected) continue;
            p.kickCooldown = Math.max(0, p.kickCooldown - stepDt);
            if (p.kickTimer > 0) {
              p.kickTimer = Math.max(0, p.kickTimer - stepDt);
              if (p.kickTimer === 0) p.kickType = 'none';
            }

            if (p.isGk) {
              // Keep clear box space around keeper (-0.90 / +0.90)
              const goalX = p.team === 'home' ? -0.9 : 0.9;
              const targetZ = clamp(ball.z * 0.54, -0.2, 0.2);
              p.x += (goalX - p.x) * stepDt * 4.2;
              p.z += (targetZ - p.z) * stepDt * 3.4;
              p.angle = lerpAngle(
                p.angle,
                worldDirToScreenAngle(ball.x - p.x, ball.z - p.z),
                Math.min(1, dt * 8)
              );

              const nearGoalThreat =
                !activeCarrier &&
                !shotWindup &&
                Math.abs(ball.x - goalX) < 0.115 &&
                Math.abs(ball.z - p.z) < 0.15 &&
                p.kickCooldown <= 0;

              if (nearGoalThreat) {
                p.kickCooldown = 0.6;
                p.kickTimer = 0.42;
                p.kickType = 'pass';
                carrierId = null;
                soundEngine.playSave();
                saveFlashTimer = 1.65;
                if (mode === 'match' && Math.hypot(ball.vx, ball.vz) > 0.45) {
                  callbacksRef.current.onMatchEvent?.({
                    minute,
                    type: 'save',
                    team: p.team,
                    textAr: `🧤 تم التصدي! ${p.name} حارس ${
                      p.team === 'home' ? homeName : awayName
                    } ينقذ مرماه ببراعة!`,
                    textEn: `🧤 GREAT SAVE! ${p.name} denies a dangerous shot!`,
                  });
                }
                const teammates = allPlayers.filter(
                  (tm) => tm.team === p.team && !tm.isGk && !tm.ejected
                );
                const target =
                  teammates[Math.floor(Math.random() * Math.min(4, teammates.length))];
                if (target) {
                  const dx = target.x - p.x;
                  const dz = target.z - p.z;
                  const dist = Math.max(0.1, Math.hypot(dx, dz));
                  const passSpeed = 1.02;
                  ball.x = p.x + (dx / dist) * 0.055;
                  ball.z = p.z + (dz / dist) * 0.055;
                  ball.vx = (dx / dist) * passSpeed;
                  ball.vz = (dz / dist) * passSpeed;
                  lastPass = {
                    fromX: p.x,
                    fromZ: p.z,
                    toX: target.x,
                    toZ: target.z,
                    team: p.team,
                    timer: 0.78,
                  };
                  lastTouchPlayerId = p.id;
                  soundEngine.playKick(0.35);
                }
              }
              continue;
            }

            // Carrier Winding Up Shot -> Hold & Aim
            if (shotWindup && shotWindup.playerId === p.id) {
              p.vx = 0;
              p.vz = 0;
              continue;
            }

            // Carrier Dribbling Behavior (>= 1.08s hold unless tackled)
            if (activeCarrier && activeCarrier.id === p.id) {
              const attackDir = p.team === 'home' ? 1 : -1;
              const goalTargetX = attackDir * 0.76;
              const goalTargetZ = p.bz * 0.55;
              const ddx = goalTargetX - p.x;
              const ddz = goalTargetZ - p.z;
              const ddist = Math.max(0.1, Math.hypot(ddx, ddz));
              const dribbleSpeed = p.injured ? 0.22 : isCalmTempo ? 0.34 : 0.44;

              p.vx = (ddx / ddist) * dribbleSpeed;
              p.vz = (ddz / ddist) * dribbleSpeed;
              p.x = clamp(p.x + p.vx * stepDt, -0.78, 0.78);
              p.z = clamp(p.z + p.vz * stepDt, -0.89, 0.89);
              p.angle = lerpAngle(
                p.angle,
                worldDirToScreenAngle(p.vx, p.vz),
                Math.min(1, dt * 10)
              );

              // Ball stays right in front of carrier's feet
              ball.x = p.x - Math.sin(p.angle) * 0.052;
              ball.z = p.z + Math.cos(p.angle) * 0.052;
              ball.vx = p.vx;
              ball.vz = p.vz;

              carryTimer -= stepDt;
              const nearestEnemy = allPlayers.find(
                (opp) =>
                  opp.team !== p.team &&
                  !opp.isGk &&
                  !opp.ejected &&
                  Math.hypot(opp.x - p.x, opp.z - p.z) < 0.072
              );
              if (carryTimer <= 0 || (carryTimer < 0.78 && nearestEnemy)) {
                executePassOrShot(p);
              }
              continue;
            }

            // Off-ball Positional Discipline & Individual Instruction Execution
            let instrShiftX = 0;
            let instrPressBoost = 0;
            let instrDriftMult = 1.0;
            if (p.team === 'home') {
              if (p.instruction === 'join_attack') {
                instrShiftX = 0.16;
                instrPressBoost = 0.06;
              } else if (p.instruction === 'stay_back') {
                instrShiftX = -0.15;
                instrDriftMult = 0.45;
                instrPressBoost = -0.14;
              } else if (p.instruction === 'press_high') {
                instrPressBoost = 0.2;
              } else if (p.instruction === 'tight_mark') {
                instrPressBoost = 0.1;
              } else if (p.instruction === 'ease_tackles') {
                instrPressBoost = -0.1;
                instrDriftMult = 0.7;
              }
            }

            const dBall = Math.hypot(ball.x - p.x, ball.z - p.z);
            const dHomeZoneToBall = Math.hypot(ball.x - p.bx, ball.z - p.bz);
            const pressBase =
              tac.pressingIntensity === 'gegenpress'
                ? 0.5
                : tac.pressingIntensity === 'low'
                ? 0.22
                : 0.34;
            const pressRange = clamp(
              (oneTouchActive ? 0.34 : pressBase) +
                (mode === 'training' && tac.scrimmageFocusType === 'pressing' ? 0.12 : 0) +
                instrPressBoost,
              0.14,
              0.66
            );

            const isDesignatedChaser =
              p.team === 'home' ? p.id === closestHomeId : p.id === closestAwayId;
            const shouldChaseBall =
              isDesignatedChaser &&
              (oneTouchActive ? dHomeZoneToBall < 0.48 || dBall < 0.24 : dBall < pressRange);

            const homeShift = p.team === 'home' ? styleBiasX + lineShift + instrShiftX : 0;
            const defensePinch =
              (mode === 'training' && tac.scrimmageFocusType === 'defense') ||
              tac.playStyle === 'defensive' ||
              tac.pitchWidth === 'narrow'
                ? -Math.sign(p.bz) * 0.08
                : 0;

            const zoneBiasX = (oneTouchActive ? 0.08 : 0.12) * instrDriftMult;
            const zoneBiasZ = (oneTouchActive ? 0.07 : 0.1) * instrDriftMult;

            let targetX = shouldChaseBall
              ? ball.x
              : p.bx + homeShift + ball.x * zoneBiasX;
            const targetZ = shouldChaseBall
              ? ball.z
              : p.bz + defensePinch + ball.z * zoneBiasZ;

            // Keep attackers from camping permanently inside the GK 6-yard box
            if (p.team === 'home' && !shouldChaseBall) {
              targetX = Math.min(targetX, homeOffsideCap, 0.74);
            } else if (p.team === 'away' && !shouldChaseBall) {
              targetX = Math.max(targetX, -0.74);
            }

            const clampedTx = clamp(targetX, -0.79, 0.79);
            const clampedTz = clamp(targetZ, -0.9, 0.9);

            const injurySlow = p.injured ? 0.54 : 1.0;
            const speedBase =
              (mode === 'training' && tac.scrimmageFocusType === 'fitness'
                ? 1.42
                : isCalmTempo
                ? 1.02
                : 1.22) * injurySlow;

            const dx = clampedTx - p.x;
            const dz = clampedTz - p.z;
            p.vx = dx * speedBase;
            p.vz = dz * speedBase;
            p.x += p.vx * stepDt;
            p.z += p.vz * stepDt;

            const speedMag = Math.hypot(p.vx, p.vz);
            const lookTarget =
              speedMag > 0.12
                ? worldDirToScreenAngle(p.vx, p.vz)
                : worldDirToScreenAngle(ball.x - p.x, ball.z - p.z);
            p.angle = lerpAngle(p.angle, lookTarget, Math.min(1, dt * 7));

            // Take Possession & Dribble (>= 1.0s minimum hold)
            if (
              !carrierId &&
              !shotWindup &&
              Math.hypot(ball.x - p.x, ball.z - p.z) < 0.074 &&
              p.kickCooldown <= 0
            ) {
              carrierId = p.id;
              lastTouchPlayerId = p.id;
              carryTimer = oneTouchActive
                ? 0.25
                : isCalmTempo
                ? 1.18 + Math.random() * 0.45
                : 1.08 + Math.random() * 0.35;
            }
          }
        }
      }

      // ================================================================
      // VERTICAL OVERHEAD FM-STYLE DRONE VIEW RENDERER
      // ================================================================
      const { panX, panZ, zoom } = camStateRef.current;

      // Dark Stadium Apron
      const apronGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        w * 0.1,
        w * 0.5,
        h * 0.5,
        w * 0.78
      );
      apronGrad.addColorStop(0, '#07211a');
      apronGrad.addColorStop(1, '#040a12');
      ctx.fillStyle = apronGrad;
      ctx.fillRect(0, 0, w, h);

      // Vertical Pitch Proportions (tall vertical emerald pitch centered)
      const maxPitchH = h * 0.92;
      const maxPitchW = w * 0.9;
      let basePitchH = maxPitchH;
      let basePitchW = basePitchH * 0.72;
      if (basePitchW > maxPitchW) {
        basePitchW = maxPitchW;
        basePitchH = basePitchW / 0.72;
      }

      const pitchW = basePitchW * zoom;
      const pitchH = basePitchH * zoom;
      const centerX = w * 0.5 + panX * (pitchW * 0.5);
      const centerY = h * 0.51 + panZ * (pitchH * 0.5);

      // Vertical Projection: nx (-1 bottom Home -> +1 top Away), nz (-1 left -> +1 right)
      const project = (nx: number, nz: number) => ({
        x: centerX + nz * (pitchW * 0.5),
        y: centerY - nx * (pitchH * 0.5),
        scale: pitchW / 440,
      });

      const tl = project(1, -1); // Top-Left corner
      const br = project(-1, 1); // Bottom-Right corner
      const pw = br.x - tl.x;
      const ph = br.y - tl.y;

      // Perimeter Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath();
      ctx.roundRect(tl.x - 10, tl.y - 10, pw + 20, ph + 20, 12);
      ctx.fill();

      // Deep Emerald Vertical Turf Surface
      const turfGrad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
      turfGrad.addColorStop(0, '#07442d');
      turfGrad.addColorStop(0.5, '#0b5b3b');
      turfGrad.addColorStop(1, '#074029');
      ctx.fillStyle = turfGrad;
      ctx.fillRect(tl.x, tl.y, pw, ph);

      // Horizontal Mowing Stripes
      for (let i = 0; i < 12; i += 2) {
        const y0 = tl.y + (i / 12) * ph;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(tl.x, y0, pw, ph / 12);
      }

      // Goal Zone Ownership Tints (Bottom = OUR GOAL, Top = OPPONENT GOAL)
      const topOuter = project(1, -0.52);
      const topInner = project(0.68, 0.52);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
      ctx.fillRect(topOuter.x, topOuter.y, topInner.x - topOuter.x, topInner.y - topOuter.y);

      const botInner = project(-0.68, -0.52);
      const botOuter = project(-1, 0.52);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
      ctx.fillRect(botInner.x, botInner.y, botOuter.x - botInner.x, botOuter.y - botInner.y);

      // Crisp White Pitch Lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = Math.max(1.6, 2.1 * tl.scale);
      ctx.strokeRect(tl.x, tl.y, pw, ph);

      // Halfway Line & Center Circle
      const midLeft = project(0, -1);
      const midRight = project(0, 1);
      ctx.beginPath();
      ctx.moveTo(midLeft.x, midLeft.y);
      ctx.lineTo(midRight.x, midRight.y);
      ctx.stroke();

      const midC = project(0, 0);
      const circleR = 0.22 * (pw * 0.5);
      ctx.beginPath();
      ctx.arc(midC.x, midC.y, circleR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(midC.x, midC.y, 3.0 * tl.scale, 0, Math.PI * 2);
      ctx.fill();

      // Subtle Attack Direction Chevrons (Home attacks Bottom -> Top)
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.font = `900 ${Math.max(10, Math.round(11.5 * tl.scale))}px sans-serif`;
      ctx.textAlign = 'center';
      const atkText =
        lang === 'ar' ? `▲ هجوم ${homeName}` : `▲ ${homeName} ATTACK`;
      ctx.fillText(atkText, midC.x, midC.y - circleR - 8 * tl.scale);
      ctx.restore();

      // Penalty Boxes, 6-Yard Boxes, Spots, Nets & Net Ripple
      for (const side of [-1, 1]) {
        const isOurGoal = side === -1; // -1 = Bottom (Home), +1 = Top (Away)
        const boxA = project(side, -0.52);
        const boxB = project(side * 0.68, 0.52);
        const bxLeft = Math.min(boxA.x, boxB.x);
        const bxTop = Math.min(boxA.y, boxB.y);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = Math.max(1.5, 2.0 * tl.scale);
        ctx.strokeRect(
          bxLeft,
          bxTop,
          Math.abs(boxB.x - boxA.x),
          Math.abs(boxB.y - boxA.y)
        );

        const sixA = project(side, -0.28);
        const sixB = project(side * 0.88, 0.28);
        ctx.strokeRect(
          Math.min(sixA.x, sixB.x),
          Math.min(sixA.y, sixB.y),
          Math.abs(sixB.x - sixA.x),
          Math.abs(sixB.y - sixA.y)
        );

        const pSpot = project(side * 0.78, 0);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pSpot.x, pSpot.y, 2.4 * tl.scale, 0, Math.PI * 2);
        ctx.fill();

        // Top / Bottom Goal Frame + Net Ripple
        const gLeft = project(side, -0.24);
        const gRight = project(side, 0.24);
        const isRippling =
          (goalNetRippleSide === 'home' && isOurGoal) ||
          (goalNetRippleSide === 'away' && !isOurGoal);
        const rippleShift = isRippling ? Math.sin(simTime * 28) * 5 * tl.scale : 0;
        const netDepth = (isOurGoal ? 16 : -16) * tl.scale + (isOurGoal ? Math.abs(rippleShift) : -Math.abs(rippleShift));
        const netTop = Math.min(gLeft.y, gLeft.y + netDepth);
        const netW = gRight.x - gLeft.x;
        const netH = Math.abs(netDepth);

        ctx.fillStyle = isRippling
          ? 'rgba(250, 204, 21, 0.45)'
          : isOurGoal
          ? 'rgba(16, 185, 129, 0.26)'
          : 'rgba(244, 63, 94, 0.26)';
        ctx.fillRect(gLeft.x, netTop, netW, netH);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1;
        for (let gx = gLeft.x + 5; gx < gRight.x; gx += 7) {
          ctx.beginPath();
          ctx.moveTo(gx, netTop);
          ctx.lineTo(gx + rippleShift * 0.4, netTop + netH);
          ctx.stroke();
        }
        ctx.strokeStyle = isOurGoal ? '#4ade80' : '#fb7185';
        ctx.lineWidth = Math.max(2.2, 2.7 * tl.scale);
        ctx.strokeRect(gLeft.x, netTop, netW, netH);

        // Goal Ownership Badge cleanly anchored beside goal
        const goalLabel = isOurGoal
          ? lang === 'ar'
            ? `🛡️ مرمانا · ${homeName}`
            : `🛡️ OUR GOAL · ${homeName}`
          : lang === 'ar'
          ? `🎯 مرمى الخصم · ${awayName}`
          : `🎯 TARGET · ${awayName}`;
        ctx.save();
        ctx.font = `900 ${Math.max(8.5, Math.round(9.5 * tl.scale))}px sans-serif`;
        const gw = ctx.measureText(goalLabel).width + 12;
        const gx = tl.x + 8;
        const gy = isOurGoal ? br.y - 24 : tl.y + 6;
        ctx.fillStyle = isOurGoal
          ? 'rgba(6, 78, 59, 0.92)'
          : 'rgba(136, 19, 55, 0.92)';
        ctx.beginPath();
        ctx.roundRect(gx, gy, gw, 18, 5);
        ctx.fill();
        ctx.strokeStyle = isOurGoal ? '#4ade80' : '#fda4af';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(goalLabel, gx + gw * 0.5, gy + 12.5);
        ctx.restore();
      }

      // Faint Anchor Markers at Exact Placed Formation Positions
      ctx.save();
      for (const hp of homePlayers) {
        if (hp.ejected) continue;
        const zp = project(hp.bx, hp.bz);
        ctx.strokeStyle = oneTouchActive
          ? 'rgba(56, 189, 248, 0.35)'
          : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.0;
        ctx.setLineDash(oneTouchActive ? [4, 4] : [2, 3]);
        ctx.beginPath();
        ctx.arc(zp.x, zp.y, oneTouchActive ? 20 * zp.scale : 10 * zp.scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Shot Telegraph Aim Line
      if (shotWindup) {
        const sPlayer = allPlayers.find((pl) => pl.id === shotWindup?.playerId);
        if (sPlayer) {
          const sp = project(sPlayer.x, sPlayer.z);
          const tp = project(shotWindup.targetX, shotWindup.targetZ);
          ctx.save();
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.lineWidth = Math.max(2, 2.5 * tl.scale);
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(tp.x, tp.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Crisp Glowing Pass Trajectory Arrow
      if (lastPass && lastPass.timer > 0) {
        const pFrom = project(lastPass.fromX, lastPass.fromZ);
        const pTo = project(lastPass.toX, lastPass.toZ);
        const alpha = Math.min(1, lastPass.timer / 0.65);
        const arrowColor =
          lastPass.team === 'home'
            ? `rgba(250, 204, 21, ${0.85 * alpha})`
            : `rgba(56, 189, 248, ${0.8 * alpha})`;

        ctx.save();
        ctx.strokeStyle = arrowColor;
        ctx.lineWidth = Math.max(2, 2.3 * tl.scale);
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(pFrom.x, pFrom.y);
        ctx.lineTo(pTo.x, pTo.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const ang = Math.atan2(pTo.y - pFrom.y, pTo.x - pFrom.x);
        const head = 7.5 * tl.scale;
        ctx.fillStyle = arrowColor;
        ctx.beginPath();
        ctx.moveTo(pTo.x, pTo.y);
        ctx.lineTo(
          pTo.x - Math.cos(ang - 0.45) * head,
          pTo.y - Math.sin(ang - 0.45) * head
        );
        ctx.lineTo(
          pTo.x - Math.cos(ang + 0.45) * head,
          pTo.y - Math.sin(ang + 0.45) * head
        );
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Draw Team-Colored Tactical Discs: Home = Red (#dc2626) + Golden Rim (#facc15)
      const awayDisplayColor =
        mode === 'training'
          ? '#0ea5e9'
          : isReddishColor(awayColor)
          ? '#0284c7'
          : awayColor;
      const discRadius = Math.max(8.5, 11.4 * tl.scale);
      for (const p of allPlayers) {
        if (p.ejected) continue;
        const pt = project(p.x, p.z);
        const teamFill = p.isGk
          ? p.team === 'home'
            ? '#991b1b'
            : '#0369a1'
          : p.team === 'home'
          ? '#dc2626'
          : awayDisplayColor;
        const rimColor = p.team === 'home' ? '#facc15' : '#f8fafc';

        drawDroneDiscPlayer(ctx, pt.x, pt.y, discRadius, {
          fill: teamFill,
          rim: rimColor,
          angle: p.angle,
          number: p.number,
          isGk: p.isGk,
          hasInstruction: p.team === 'home' && p.instruction !== 'default',
          instruction: p.instruction,
          hasBallFocus: lastTouchPlayerId === p.id,
          isCarrier: carrierId === p.id,
          isWindingShot: shotWindup?.playerId === p.id,
          kickType: p.kickType,
          kickTimer: p.kickTimer,
          label: p.name.split(' ').slice(-1)[0],
          subBadge: p.ejected
            ? 'red'
            : p.injured
            ? 'injury'
            : p.yellowCard
            ? 'yellow'
            : null,
        });
      }

      // Referee / Coach Disc
      const rpt = project(referee.x, referee.z);
      drawDroneDiscPlayer(ctx, rpt.x, rpt.y, discRadius * 0.85, {
        fill: '#111827',
        rim: '#facc15',
        angle: referee.angle,
        isRef: true,
        label:
          mode === 'training'
            ? lang === 'ar'
              ? 'المدرب'
              : 'Coach'
            : lang === 'ar'
            ? 'الحكم'
            : 'Ref',
        raiseHandCard: referee.cardRaise,
      });

      // 4th Official Electronic Sub Board
      if (subBoardAnimRef.current) {
        const subInfo = subBoardAnimRef.current;
        const fpt = project(0, 1.03);
        drawDroneDiscPlayer(ctx, fpt.x, fpt.y, discRadius * 0.85, {
          fill: '#1e293b',
          rim: '#38bdf8',
          angle: Math.PI,
          isRef: true,
          label: lang === 'ar' ? 'الحكم الرابع' : '4th Official',
          subBoard: { outNum: subInfo.outNum, inNum: subInfo.inNum },
        });
      }

      // Top-Down Football
      const bp = project(ball.x, ball.z);
      const ballR = Math.max(4.5, 5.4 * bp.scale);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.arc(bp.x + 2, bp.y + 2, ballR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, ballR * 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Drone Telemetry Top-Left Badge
      ctx.fillStyle = 'rgba(6, 12, 24, 0.84)';
      ctx.beginPath();
      ctx.roundRect(10, 8, 235, 24, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(21, 20, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'left';
      const widthTag =
        tac.pitchWidth === 'wider'
          ? lang === 'ar'
            ? 'فتح الملعب'
            : 'MUCH WIDER'
          : tac.pitchWidth === 'narrow'
          ? lang === 'ar'
            ? 'تضييق العمق'
            : 'NARROW'
          : lang === 'ar'
          ? 'توازن'
          : 'BALANCED';
      const camLabel =
        lang === 'ar'
          ? `11 ضد 11 · ${widthTag}${oneTouchActive ? ' · لمسة واحدة' : ''}`
          : `11v11 DRONE · ${widthTag}${oneTouchActive ? ' · 1-TOUCH' : ''}`;
      ctx.fillText(camLabel, 30, 23.5);

      // Referee / Live Manager Order Banner inside Canvas
      if (referee.whistleBanner) {
        ctx.font = '800 11.5px sans-serif';
        const bw = Math.max(230, ctx.measureText(referee.whistleBanner).width + 32);
        ctx.fillStyle = 'rgba(7, 10, 20, 0.92)';
        ctx.beginPath();
        ctx.roundRect(w * 0.5 - bw * 0.5, 10, bw, 26, 8);
        ctx.fill();
        ctx.strokeStyle = referee.cardRaise === 'red' ? '#ef4444' : '#facc15';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(referee.whistleBanner, w * 0.5, 27);
      }

      // Prominent Centered GOAL Celebration Overlay (~2.0s)
      if (goalFreezeTimer > 0 && goalBannerText) {
        ctx.save();
        ctx.fillStyle = 'rgba(6, 12, 24, 0.88)';
        ctx.beginPath();
        ctx.roundRect(w * 0.5 - 150, h * 0.5 - 38, 300, 76, 16);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.font = '900 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(goalBannerText, w * 0.5, h * 0.5 - 4);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '800 12px sans-serif';
        ctx.fillText(
          `${homeName} ${homeScore} - ${awayScore} ${awayName}`,
          w * 0.5,
          h * 0.5 + 22
        );
        ctx.restore();
      }

      // Prominent Save Alert ("تم التصدي!")
      if (saveFlashTimer > 0) {
        ctx.fillStyle = 'rgba(5, 150, 105, 0.94)';
        ctx.beginPath();
        ctx.roundRect(w * 0.5 - 92, h - 42, 184, 28, 9);
        ctx.fill();
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 12.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lang === 'ar' ? '🧤 تم التصدي!' : '🧤 GREAT SAVE!', w * 0.5, h - 23);
      }

      // Scrimmage Focus Banner in Training
      if (mode === 'training') {
        const focusText =
          lang === 'ar'
            ? `تقسيمة فريق ضد فريق · تدريب: ${
                tac.scrimmageFocusType === 'shooting'
                  ? 'التسديد'
                  : tac.scrimmageFocusType === 'defense'
                  ? 'الدفاع'
                  : tac.scrimmageFocusType === 'passing'
                  ? 'تمرير لمسة واحدة'
                  : tac.scrimmageFocusType === 'fitness'
                  ? 'اللياقة'
                  : 'الضغط العالي'
              }`
            : `2-Team Scrimmage · Drill: ${tac.scrimmageFocusType.toUpperCase()}`;
        ctx.fillStyle = 'rgba(6, 12, 24, 0.84)';
        ctx.beginPath();
        ctx.roundRect(10, h - 30, 245, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#6ee7b7';
        ctx.font = '700 10.5px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(focusText, 18, h - 15.5);
      }

      // Weather overlay
      if (activeWeather === 'clear') {
        const sunGrad = ctx.createRadialGradient(
          w * 0.18,
          h * 0.08,
          12,
          w * 0.18,
          h * 0.08,
          w * 0.55
        );
        sunGrad.addColorStop(0, 'rgba(253, 224, 71, 0.08)');
        sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (activeWeather === 'cold') {
        const coldGrad = ctx.createRadialGradient(
          w * 0.5,
          h * 0.5,
          w * 0.18,
          w * 0.5,
          h * 0.5,
          w * 0.72
        );
        coldGrad.addColorStop(0, 'rgba(186, 230, 253, 0)');
        coldGrad.addColorStop(1, 'rgba(125, 211, 252, 0.16)');
        ctx.fillStyle = coldGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (activeWeather === 'windy') {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.3)';
        ctx.lineWidth = 1.5;
        for (let g = 0; g < 12; g++) {
          const wy = ((g * 0.08 + 0.05) % 0.92) * h;
          const wx = (((simTime * (0.4 + (g % 3) * 0.12) + g * 0.17) % 1.2) - 0.1) * w;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 24, wy - 4, wx + 54, wy + 2);
          ctx.stroke();
        }
      } else if (activeWeather === 'rain') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
        ctx.lineWidth = 1.2;
        for (const rd of raindrops) {
          rd.y = (rd.y + dt * rd.v) % 1;
          rd.x = (rd.x + dt * 0.09) % 1;
          ctx.beginPath();
          ctx.moveTo(rd.x * w, rd.y * h);
          ctx.lineTo(rd.x * w + 3.5, rd.y * h + 12);
          ctx.stroke();
        }
      } else if (activeWeather === 'snow') {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.08)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        for (const rd of raindrops) {
          rd.y = (rd.y + dt * rd.v * 0.34) % 1;
          rd.x = (rd.x + dt * (0.04 + Math.sin(simTime * 2 + rd.v * 9) * 0.02) + 1) % 1;
          ctx.beginPath();
          ctx.arc(rd.x * w, rd.y * h, 1.8 + (rd.v % 1.5), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (activeWeather === 'foggy') {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
        ctx.fillRect(0, 0, w, h);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    mode,
    homeColor,
    awayColor,
    homeName,
    awayName,
    lang,
    secretTacticsActive,
    secretTrainingActive,
    opponentAnalysisActive,
    opponentRating,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current || dragRef.current.id !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 1) {
      if (camStateRef.current.followBall) setFollowBall(false);
      camStateRef.current.panX = clamp(camStateRef.current.panX + dx * 0.0022, -0.85, 0.85);
      camStateRef.current.panZ = clamp(camStateRef.current.panZ + dy * 0.0022, -0.48, 0.48);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.id === e.pointerId) {
      dragRef.current = null;
    }
  };

  const adjustZoom = (delta: number) => {
    const next = clamp(camStateRef.current.zoom + delta, 0.78, 1.75);
    camStateRef.current.zoom = next;
    setZoomUi(next);
  };

  const resetCamera = () => {
    camStateRef.current.panX = 0;
    camStateRef.current.panZ = 0;
    camStateRef.current.zoom = 1.16;
    setZoomUi(1.16);
    setFollowBall(true);
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-[#d4af37]/45 bg-[#060c1a] shadow-2xl">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={(e) => {
          adjustZoom(e.deltaY < 0 ? 0.08 : -0.08);
        }}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      />

      {/* Compact Drone Camera Controls */}
      <div className="pointer-events-auto absolute top-2 end-2 flex items-center gap-1 rounded-xl border border-white/15 bg-black/75 p-1 backdrop-blur-sm">
        <span className="hidden items-center gap-1 px-1.5 text-[10px] font-black text-sky-300 sm:flex">
          <Radio className="h-3 w-3" />
          <span>{lang === 'ar' ? 'درون' : 'Drone'}</span>
        </span>
        <button
          type="button"
          onClick={() => adjustZoom(0.14)}
          aria-label="Zoom in"
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(-0.14)}
          aria-label="Zoom out"
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setFollowBall((v) => !v)}
          className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[10px] font-black ${
            followBall
              ? 'bg-emerald-500 text-[#052414]'
              : 'bg-white/10 text-slate-200'
          }`}
        >
          <Focus className="h-3 w-3" />
          <span>{lang === 'ar' ? 'تتبع الكرة' : 'Follow'}</span>
        </button>
        {(Math.abs(zoomUi - 1) > 0.04 || followBall) && (
          <button
            type="button"
            onClick={resetCamera}
            aria-label="Reset camera"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#d4af37]/25 text-[#f3d26b]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
        <Maximize2 className="hidden h-3 w-3 text-slate-400 sm:block" />
      </div>
    </div>
  );
};
