import {
  computeTakerLineup,
  DEFAULT_PROFILE_CONSTANTS,
  EGYPTIAN_CLUBS,
  FREE_KICK_LEVELS,
  getEffectiveOverall,
  WIN_MATCH_BONUS_COINS,
} from '../data/customization';
import {
  ChallengeLaunchConfig,
  DiveDirection,
  EgyptianClub,
  GameMode,
  MatchHudState,
  PlayerProfile,
  PlayerReaction,
  ShotOutcome,
  TakerLineupEntry,
  TargetSpot,
  TurnRole,
  WeatherType,
} from '../types/game';
import { soundEngine } from './sound';

export const GOAL_HALF_W = 3.66;
export const GOAL_H = 2.44;
export const GOAL_DEPTH = 1.85;
export const PENALTY_Z = 8.6;
export const BALL_RADIUS = 0.115;

const DEFAULT_CAM_POS = { x: 0.0, y: 1.76, z: 12.85 };
const DEFAULT_CAM_LOOK = { x: 0.0, y: 1.06, z: 0 };

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface NetNode {
  baseX: number;
  baseY: number;
  baseZ: number;
  dispX: number;
  dispY: number;
  dispZ: number;
  velX: number;
  velY: number;
  velZ: number;
}

export interface CrowdDot {
  x: number;
  y: number;
  z: number;
  color: string;
  phase: number;
  row: number;
}

export interface FlashSpark {
  x: number;
  y: number;
  z: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export class PenaltyEngine {
  // Match config & club/player strength
  public mode: GameMode = 'shootout';
  public challengeConfig: ChallengeLaunchConfig | null = null;
  public playerClub: EgyptianClub = EGYPTIAN_CLUBS[EGYPTIAN_CLUBS.length - 1];
  public opponentClub: EgyptianClub = EGYPTIAN_CLUBS[0];
  public playerStrength = 0.2;
  public opponentStrength = 0.8;
  public playerProfile: PlayerProfile = { ...DEFAULT_PROFILE_CONSTANTS };
  public playerShotMult = 1.0;
  public keeperSpeedMult = 1.0;
  public fatigueSpray = 0;
  public weather: WeatherType = 'clear';
  public windForceX = 0;

  public takerLineup: TakerLineupEntry[] = [];
  public playerKickSlot = 5;

  public role: TurnRole = 'shoot';
  public round = 1;
  public totalRounds = 5;
  public playerScore = 0;
  public aiScore = 0;
  public playerHistory: ('goal' | 'miss' | 'pending')[] = Array(5).fill('pending');
  public aiHistory: ('goal' | 'miss' | 'pending')[] = Array(5).fill('pending');
  public streakCount = 0;
  public coinsEarnedThisMatch = 0;
  public winBonusAwarded = 0;
  public isSuddenDeath = false;
  public matchWinner: 'player' | 'ai' | null = null;
  public celebrationStyle: 'siuuu' | 'messi' | 'salah' = 'siuuu';
  public paused = false;

  // Match personal stats for awards & progression
  public matchGoalsByPlayer = 0;
  public matchSavesByPlayer = 0;
  public matchBestSaveScore = 0;
  public crossbarHitsCount = 0;
  public targetHitsCount = 0;

  // Free kick & challenge geometry
  public spotPos: Vec3 = { x: 0, y: BALL_RADIUS, z: PENALTY_Z };
  public strikerBaseYaw = 0;
  public freeKickLevel = 1;
  public freeKickHasWall = false;
  public wallPositions: Vec3[] = [];
  public wallJumpY = 0;
  public activeTargets: TargetSpot[] = [];
  public challengeTimeLeft = 0;

  // Taker & keeper HUD info
  public registeredPlayerName = 'النبراوي';
  public activeTakerName = '';
  public activeTakerNumber = 10;
  public activeTakerSlot = 1;
  public isPlayerKickTurn = false;
  public keeperName = '';
  private aiTeammateWaitingToRun = false;

  // Turn phase & stadium intro
  public phase: MatchHudState['phase'] = 'prematch_vs';
  public stadiumIntroStep: MatchHudState['stadiumIntroStep'] = null;
  private phaseTimer = 0;
  private introCheerTriggered = false;
  private fadeDir: 'out' | 'in' | 'none' = 'none';
  public curtainAlpha = 0;
  private pendingActionAfterFade: (() => void) | null = null;

  // Aiming & Power
  public aimX = 0; // -4.3 .. +4.3
  public aimY = 1.15; // 0.16 .. 3.05
  public joyX = 0;
  public joyY = 0;
  public dpadX = 0;
  public dpadY = 0;
  public curveHold = 0; // -0.55..+0.55 subtle realistic curve selected via white arrow menu
  public spinChoice: 'none' | 'right' | 'left' = 'none';
  public power = 0.5;
  private powerRising = true;
  public isCharging = false;

  // Ball physics
  public ballPos: Vec3 = { x: 0, y: BALL_RADIUS, z: PENALTY_Z };
  public ballVel: Vec3 = { x: 0, y: 0, z: 0 };
  public ballSpin: Vec3 = { x: 0, y: 0, z: 0 };
  public ballRot: Vec3 = { x: 0, y: 0, z: 0 };
  public ballTrail: Vec3[] = [];
  public ballCarried = false;
  private shotResolved = false;
  private shotOutcome: ShotOutcome | null = null;
  private hitWoodworkThisShot = false;
  public hitGoalNetThisShot = false;
  private hitTargetThisShot = false;
  private hitWallThisShot = false;
  public ballCompression = 0;
  public ballImpactDir: Vec3 = { x: 0, y: 0, z: -1 };

  // Striker animation state
  public readonly strikeDuration = 1.06;
  public strikerPos: Vec3 = { x: -0.74, y: 0, z: PENALTY_Z + 1.52 };
  public strikerProgress = 0;
  public strikerRunStage: 'step_back' | 'sprint' | 'kick_windup' = 'step_back';
  public strikerStageProgress = 0;
  public strikerStrikeSwing = 0;
  public strikerKickCycle = 0;
  public strikerHasKicked = false;
  private plantTurfDone = false;
  public strikerBend = 0;
  public strikerFacingDir = -1;
  public playerReaction: PlayerReaction = 'none';
  private queuedShot = {
    tx: 0,
    ty: 1.1,
    power: 0.7,
    spinY: 0,
  };

  // Goalkeeper animation state
  public keeperPos: Vec3 = { x: 0, y: 0, z: 0.16 };
  public keeperBaseX = 0;
  public keeperDiveStartX = 0;
  public keeperDiveDir: DiveDirection | null = null;
  public preselectedDive: DiveDirection | null = null;
  public keeperDiveProgress = 0;
  public keeperTarget: Vec3 = { x: 0, y: 0, z: 0.16 };
  public keeperDiveApexY = 0;
  private keeperSlideTurfDone = false;
  private hasCustomDiveTarget = false;
  public keeperIdlePhase = 0;
  public keeperReaction: PlayerReaction = 'none';
  private aiKeeperReactionDelay = 0.2;
  private aiKeeperReacted = false;
  private aiKeeperPlannedDive: DiveDirection = 'center';

  // Projected label screen positions
  public strikerLabelPos: { x: number; y: number } | null = null;
  public keeperLabelPos: { x: number; y: number } | null = null;

  // High-resolution deformable net mesh (21 cols x 11 rows)
  public netCols = 21;
  public netRows = 11;
  public netNodes: NetNode[] = [];
  private chargeHudCooldown = 0;
  private timerHudCooldown = 0;

  // Camera & FX
  public cameraPos: Vec3 = { ...DEFAULT_CAM_POS };
  public cameraLook: Vec3 = { ...DEFAULT_CAM_LOOK };
  public camFreeYaw = 0;
  public camFreePitch = 0;
  public shakeTime = 0;
  public shakeIntensity = 0;
  public crowdExcitement = 0;
  public crowdTime = 0;
  public crowdDots: CrowdDot[] = [];
  public flashes: FlashSpark[] = [];
  public particles: Particle[] = [];

  // Banner & callbacks
  public banner: MatchHudState['banner'] = null;
  private onMatchRecordCallback?: (
    outcome: ShotOutcome,
    role: TurnRole,
    matchEnded: boolean,
    winner: 'player' | 'ai' | null,
    streak: number,
    isPlayerKick: boolean,
    saveQuality: number
  ) => number;
  private onHudChange?: (hud: MatchHudState) => void;
  private lang: 'ar' | 'en' = 'ar';
  private texts: Record<string, string> = {};

  constructor() {
    this.initNet();
    this.initCrowd();
    this.resetCamera();
  }

  public setLocale(lang: 'ar' | 'en', texts: Record<string, string>) {
    this.lang = lang;
    this.texts = texts;
  }

  public getPhaseTime(): number {
    return this.phaseTimer;
  }

  public setCallbacks(
    onHudChange: (hud: MatchHudState) => void,
    onMatchRecord: (
      outcome: ShotOutcome,
      role: TurnRole,
      matchEnded: boolean,
      winner: 'player' | 'ai' | null,
      streak: number,
      isPlayerKick: boolean,
      saveQuality: number
    ) => number
  ) {
    this.onHudChange = onHudChange;
    this.onMatchRecordCallback = onMatchRecord;
  }

  private initNet() {
    this.netNodes = [];
    for (let r = 0; r < this.netRows; r++) {
      const y = (r / (this.netRows - 1)) * GOAL_H;
      for (let c = 0; c < this.netCols; c++) {
        const x = -GOAL_HALF_W + (c / (this.netCols - 1)) * (GOAL_HALF_W * 2);
        this.netNodes.push({
          baseX: x,
          baseY: y,
          baseZ: -GOAL_DEPTH,
          dispX: 0,
          dispY: 0,
          dispZ: 0,
          velX: 0,
          velY: 0,
          velZ: 0,
        });
      }
    }
  }

  private initCrowd() {
    this.crowdDots = [];
    const palette = [
      '#e2e8f0',
      '#d4af37',
      '#94a3b8',
      '#ef4444',
      '#22c55e',
      '#f8fafc',
      '#3b82f6',
    ];
    for (let row = 0; row < 6; row++) {
      const y = 1.8 + row * 0.8;
      const z = -6.8 - row * 1.25;
      const count = 48 + row * 6;
      for (let i = 0; i < count; i++) {
        const x = -19 + (i / (count - 1)) * 38 + (Math.random() - 0.5) * 0.4;
        this.crowdDots.push({
          x,
          y,
          z,
          color: palette[Math.floor(Math.random() * palette.length)],
          phase: Math.random() * Math.PI * 2,
          row,
        });
      }
    }
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const y = 1.8 + row * 0.78;
        const x = side * (13.5 + row * 1.15);
        for (let i = 0; i < 18; i++) {
          const z = -5 + i * 1.35;
          this.crowdDots.push({
            x,
            y,
            z,
            color: palette[Math.floor(Math.random() * palette.length)],
            phase: Math.random() * Math.PI * 2,
            row,
          });
        }
      }
    }
  }

  private isTwoSidedShootout(): boolean {
    return (
      this.mode === 'shootout' ||
      this.mode === 'cup' ||
      this.mode === 'super_cup' ||
      this.mode === 'league_cup' ||
      this.mode === 'champions_cup' ||
      this.mode === 'clutch_match'
    );
  }

  private getSpotBasis(): {
    dirX: number;
    dirZ: number;
    rightX: number;
    rightZ: number;
  } {
    const toGoalX = -this.spotPos.x;
    const toGoalZ = -this.spotPos.z;
    const len = Math.hypot(toGoalX, toGoalZ) || 1;
    const dirX = toGoalX / len;
    const dirZ = toGoalZ / len;
    return {
      dirX,
      dirZ,
      rightX: -dirZ,
      rightZ: dirX,
    };
  }

  private computeStrikerSpotOffset(backDist: number, sideLeftOffset: number): Vec3 {
    const { dirX, dirZ, rightX, rightZ } = this.getSpotBasis();
    return {
      x: this.spotPos.x - dirX * backDist - rightX * sideLeftOffset,
      y: 0,
      z: this.spotPos.z - dirZ * backDist - rightZ * sideLeftOffset,
    };
  }

  public getShotTargetX(): number {
    return this.phase === 'aiming' || this.phase === 'charging'
      ? this.aimX
      : this.queuedShot.tx;
  }

  private getDefaultCam(): { pos: Vec3; look: Vec3 } {
    if (
      Math.abs(this.spotPos.x) < 0.05 &&
      Math.abs(this.spotPos.z - PENALTY_Z) < 0.05
    ) {
      return {
        pos: { ...DEFAULT_CAM_POS },
        look: { ...DEFAULT_CAM_LOOK },
      };
    }
    const { dirX, dirZ } = this.getSpotBasis();
    const backDist = 4.35;
    return {
      pos: {
        x: this.spotPos.x - dirX * backDist,
        y: 1.92,
        z: this.spotPos.z - dirZ * backDist,
      },
      look: {
        x: this.spotPos.x * 0.16,
        y: 1.12,
        z: 0,
      },
    };
  }

  private buildFreeKickWall() {
    if (!this.freeKickHasWall) {
      this.wallPositions = [];
      return;
    }
    const { dirX, dirZ, rightX, rightZ } = this.getSpotBasis();
    const spotDist = Math.hypot(this.spotPos.x, this.spotPos.z);
    const wallDist = Math.min(8.8, Math.max(4.5, spotDist * 0.48));
    const cx = this.spotPos.x + dirX * wallDist;
    const cz = Math.max(5.8, this.spotPos.z + dirZ * wallDist);
    const wallCount = 4;
    const spacing = 0.62;
    this.wallPositions = [];
    for (let i = 0; i < wallCount; i++) {
      const offset = (i - (wallCount - 1) / 2) * spacing;
      this.wallPositions.push({
        x: cx + rightX * offset,
        y: 0,
        z: cz + rightZ * offset,
      });
    }
  }

  private spawnTargets() {
    const pickLeft = (): TargetSpot => ({
      id: 1,
      x: -2.85 + Math.random() * 1.9,
      y: 0.52 + Math.random() * 1.45,
      radius: 0.48,
    });
    const pickRight = (): TargetSpot => ({
      id: 2,
      x: 0.95 + Math.random() * 1.9,
      y: 0.52 + Math.random() * 1.45,
      radius: 0.48,
    });
    this.activeTargets = [pickLeft(), pickRight()];
  }

  private respawnTarget(hitId: number) {
    this.activeTargets = this.activeTargets.map((tgt) => {
      if (tgt.id !== hitId) return tgt;
      const onLeft = hitId === 1;
      return {
        id: hitId,
        x: onLeft ? -2.95 + Math.random() * 2.1 : 0.85 + Math.random() * 2.1,
        y: 0.48 + Math.random() * 1.52,
        radius: 0.48,
      };
    });
  }

  public startNewMatch(
    mode: GameMode,
    playerClub: EgyptianClub,
    opponentClub: EgyptianClub,
    playerProfile: PlayerProfile = DEFAULT_PROFILE_CONSTANTS,
    registeredPlayerName = 'النبراوي',
    challengeConfig: ChallengeLaunchConfig | null = null
  ) {
    this.mode = mode;
    this.challengeConfig = challengeConfig;
    this.playerClub = playerClub;
    this.opponentClub = opponentClub;
    this.playerProfile = { ...playerProfile };
    this.registeredPlayerName = registeredPlayerName.trim() || 'النبراوي';

    const effectiveOvr = getEffectiveOverall(playerProfile);
    const fitness = Math.max(0, Math.min(100, playerProfile.fitness));
    const fatigueFactor = fitness < 35 ? 0.82 : fitness < 60 ? 0.91 : 1.0;
    const injuryShotMult =
      playerProfile.injuryStatus === 'injured'
        ? 0.84
        : playerProfile.injuryStatus === 'minor_strain'
        ? 0.92
        : 1.0;
    const injuryKeeperMult =
      playerProfile.injuryStatus === 'injured'
        ? 0.82
        : playerProfile.injuryStatus === 'minor_strain'
        ? 0.92
        : 1.0;
    const injurySpray =
      playerProfile.injuryStatus === 'injured'
        ? 0.42
        : playerProfile.injuryStatus === 'minor_strain'
        ? 0.18
        : 0;

    this.playerShotMult =
      (0.76 + ((playerProfile.shotPowerLevel - 40) / 59) * 0.36) *
      fatigueFactor *
      injuryShotMult;
    this.keeperSpeedMult =
      (0.84 + ((playerProfile.staminaLevel - 40) / 59) * 0.32) *
      (fitness < 35 ? 0.76 : fitness < 60 ? 0.89 : 1.0) *
      injuryKeeperMult;
    this.fatigueSpray =
      (fitness < 35 ? 0.55 : fitness < 60 ? 0.24 : 0) + injurySpray;

    this.playerStrength = Math.max(
      0.08,
      Math.min(1, (playerClub.rating - 60) / 35)
    );
    this.opponentStrength = Math.max(
      0.08,
      Math.min(1, (opponentClub.rating - 60) / 35)
    );

    this.takerLineup = computeTakerLineup(
      playerClub,
      effectiveOvr,
      this.registeredPlayerName
    );
    this.playerKickSlot =
      this.takerLineup.find((e) => e.isPlayer)?.slot ?? 5;

    // Spot & wall defaults
    this.spotPos = { x: 0, y: BALL_RADIUS, z: PENALTY_Z };
    this.freeKickLevel = 1;
    this.freeKickHasWall = false;
    this.wallPositions = [];
    this.wallJumpY = 0;
    this.activeTargets = [];
    this.challengeTimeLeft = 0;

    if (mode === 'freekick') {
      const fk = challengeConfig?.freeKick ?? FREE_KICK_LEVELS[0];
      this.freeKickLevel = fk.level;
      this.freeKickHasWall = fk.hasWall;
      this.totalRounds = fk.kicksTotal || 3;
      this.spotPos = {
        x: fk.offsetX,
        y: BALL_RADIUS,
        z: fk.distanceZ,
      };
      this.buildFreeKickWall();
    } else if (mode === 'daily') {
      this.totalRounds = 1;
    } else if (mode === 'clutch_match') {
      this.totalRounds = 3;
    } else if (mode === 'timed_targets') {
      this.totalRounds = 99;
      this.challengeTimeLeft = 45;
      this.spawnTargets();
    } else {
      this.totalRounds = 5;
    }

    const { dirX, dirZ } = this.getSpotBasis();
    this.strikerBaseYaw = Math.atan2(-dirX, -dirZ);

    this.role = mode === 'keeper_duel' ? 'save' : 'shoot';
    this.round = 1;
    this.playerScore = 0;
    this.aiScore = 0;
    this.playerHistory = Array(Math.min(5, this.totalRounds)).fill('pending');
    this.aiHistory = Array(Math.min(5, this.totalRounds)).fill('pending');
    this.streakCount = 0;
    this.coinsEarnedThisMatch = 0;
    this.winBonusAwarded = 0;
    this.isSuddenDeath = false;
    this.matchWinner = null;
    this.paused = false;

    this.matchGoalsByPlayer = 0;
    this.matchSavesByPlayer = 0;
    this.matchBestSaveScore = 0;
    this.crossbarHitsCount = 0;
    this.targetHitsCount = 0;

    this.curtainAlpha = 0;
    this.fadeDir = 'none';

    const weathers: WeatherType[] = ['clear', 'windy', 'rain', 'cold', 'foggy', 'snow'];
    const rolledWeather =
      mode === 'daily'
        ? 'clear'
        : weathers[Math.floor(Math.random() * weathers.length)];
    this.weather = rolledWeather;
    this.windForceX =
      rolledWeather === 'windy'
        ? (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 0.9)
        : 0;

    this.resolveTurnTaker();
    this.resetTurnStateOnly();

    if (
      mode === 'shootout' ||
      mode === 'cup' ||
      mode === 'super_cup' ||
      mode === 'league_cup' ||
      mode === 'champions_cup'
    ) {
      // Full Club vs Club presentation -> Lineups -> Cinematic Stadium Intro!
      this.phase = 'prematch_vs';
      this.stadiumIntroStep = null;
      this.phaseTimer = 0;
      this.introCheerTriggered = false;
      this.crowdExcitement = 0.5;
      this.strikerPos = { x: -0.45, y: 0, z: 21.6 };
      this.ballCarried = true;
      this.updateCarriedBallPos();
      this.cameraPos = { x: -1.1, y: 2.35, z: -1.75 };
      this.cameraLook = { x: 0.15, y: 1.7, z: 12.0 };
      this.banner = null;
    } else if (mode === 'freekick') {
      // Free Kicks: solo striker walks up to chosen spot with smooth fade-in from black
      this.curtainAlpha = 1;
      this.fadeDir = 'in';
      this.stadiumIntroStep = null;
      this.strikerPos = { x: -0.45, y: 0, z: 21.6 };
      this.ballCarried = true;
      this.updateCarriedBallPos();
      this.cameraPos = { x: 0, y: 2.95, z: 26.8 };
      this.cameraLook = { x: 0, y: 1.05, z: 10.0 };
      this.enterTurnIntro();
    } else {
      // Smooth black-fade direct pitch entry for Daily Attempt, Crossbar, Timed Targets, Keeper Duel & Clutch Blitz!
      this.curtainAlpha = 1;
      this.fadeDir = 'in';
      this.stadiumIntroStep = null;
      this.ballCarried = false;
      this.ballPos = { ...this.spotPos };
      this.strikerPos = this.computeStrikerSpotOffset(1.52, 0.74);
      if (this.role === 'save') {
        this.prepareOpponentShot();
      }
      this.resetCamera();
      this.enterTurnIntro();
    }

    this.emitHud();
    soundEngine.startStadiumAmbience('match');
  }

  public advancePrematch() {
    if (this.phase === 'prematch_vs') {
      soundEngine.playClick();
      this.phase = 'prematch_lineups';
      this.phaseTimer = 0;
      this.emitHud();
    } else if (this.phase === 'prematch_lineups') {
      soundEngine.playClick();
      this.startStadiumEntrance();
    }
  }

  public startStadiumEntrance() {
    this.phase = 'stadium_intro';
    this.stadiumIntroStep = 'drone';
    this.phaseTimer = 0;
    this.introCheerTriggered = false;
    this.crowdExcitement = 0.9;
    this.curtainAlpha = 0.95;
    this.fadeDir = 'in';
    this.strikerPos = { x: -0.45, y: 0, z: 21.6 };
    this.ballCarried = true;
    this.updateCarriedBallPos();
    this.cameraPos = { x: -1.1, y: 2.35, z: -1.75 };
    this.cameraLook = { x: 0.15, y: 1.7, z: 12.0 };
    this.banner = null;
    this.emitHud();
    soundEngine.playCrowdCheerBurst(1.0);
  }

  public skipStadiumIntro() {
    if (this.phase !== 'stadium_intro') return;
    soundEngine.playClick();
    soundEngine.playWhistle();
    this.ballCarried = false;
    this.strikerBend = 0;
    this.ballPos = { ...this.spotPos };
    this.strikerPos = this.computeStrikerSpotOffset(1.52, 0.74);
    this.stadiumIntroStep = null;
    this.curtainAlpha = 0.85;
    this.fadeDir = 'in';
    this.resetCamera();
    this.enterTurnIntro();
  }

  private resolveTurnTaker() {
    const slot = ((this.round - 1) % 5) + 1;
    this.activeTakerSlot = slot;

    if (this.role === 'shoot') {
      if (!this.isTwoSidedShootout() || this.round > this.totalRounds) {
        this.isPlayerKickTurn = true;
        this.activeTakerName = this.registeredPlayerName;
        this.activeTakerNumber = 10;
      } else {
        const entry =
          this.takerLineup[slot - 1] ||
          this.takerLineup[this.takerLineup.length - 1];
        if (entry && entry.isPlayer) {
          this.isPlayerKickTurn = true;
          this.activeTakerName = this.registeredPlayerName;
          this.activeTakerNumber = 10;
        } else {
          this.isPlayerKickTurn = false;
          this.activeTakerName = entry
            ? this.lang === 'ar'
              ? entry.nameAr
              : entry.nameEn
            : this.playerClub.shortAr;
          this.activeTakerNumber = entry?.number ?? 9;
        }
      }
      this.keeperName =
        this.lang === 'ar'
          ? `حارس ${this.opponentClub.shortAr}`
          : `${this.opponentClub.shortEn} GK`;
    } else {
      this.isPlayerKickTurn = false;
      if (slot <= 4) {
        const star =
          this.opponentClub.stars[(slot - 1) % this.opponentClub.stars.length];
        this.activeTakerName =
          this.lang === 'ar' ? star.nameAr : star.nameEn;
        this.activeTakerNumber = star.number;
      } else {
        this.activeTakerName =
          this.lang === 'ar'
            ? `قائد ${this.opponentClub.shortAr}`
            : `${this.opponentClub.shortEn} Captain`;
        this.activeTakerNumber = 10;
      }
      this.keeperName =
        this.lang === 'ar'
          ? `أنت (حارس ${this.playerClub.shortAr})`
          : `You (${this.playerClub.shortEn} GK)`;
    }
  }

  private resetTurnStateOnly() {
    this.phaseTimer = 0;
    this.banner = null;
    this.isCharging = false;
    this.aiTeammateWaitingToRun = false;
    this.power = 0.25;
    this.powerRising = true;
    this.aimX = 0;
    this.aimY = 1.15;
    this.joyX = 0;
    this.joyY = 0;
    this.dpadX = 0;
    this.dpadY = 0;
    this.curveHold = 0;
    this.spinChoice = 'none';

    this.ballVel = { x: 0, y: 0, z: 0 };
    this.ballSpin = { x: 0, y: 0, z: 0 };
    this.ballTrail = [];
    this.shotResolved = false;
    this.shotOutcome = null;
    this.hitWoodworkThisShot = false;
    this.hitGoalNetThisShot = false;
    this.hitTargetThisShot = false;
    this.hitWallThisShot = false;
    this.ballCompression = 0;
    this.ballImpactDir = { x: 0, y: 0, z: -1 };
    this.wallJumpY = 0;

    this.strikerProgress = 0;
    this.strikerRunStage = 'step_back';
    this.strikerStageProgress = 0;
    this.strikerStrikeSwing = 0;
    this.strikerKickCycle = 0;
    this.strikerHasKicked = false;
    this.plantTurfDone = false;
    this.strikerBend = 0;
    this.strikerFacingDir = -1;
    this.playerReaction = 'none';

    this.keeperBaseX = 0;
    this.keeperDiveStartX = 0;
    this.keeperPos = { x: 0, y: 0, z: 0.16 };
    this.keeperDiveDir = null;
    this.preselectedDive = null;
    this.keeperDiveProgress = 0;
    this.keeperTarget = { x: 0, y: 0, z: 0.16 };
    this.keeperDiveApexY = 0;
    this.keeperSlideTurfDone = false;
    this.hasCustomDiveTarget = false;
    this.aiKeeperReacted = false;
    this.keeperReaction = 'none';

    for (const n of this.netNodes) {
      n.dispX = 0;
      n.dispY = 0;
      n.dispZ = 0;
      n.velX = 0;
      n.velY = 0;
      n.velZ = 0;
    }
  }

  private enterTurnIntro() {
    const activeClub =
      this.role === 'shoot' ? this.playerClub : this.opponentClub;
    const clubName =
      this.lang === 'ar' ? activeClub.nameAr : activeClub.nameEn;

    if (this.mode === 'daily') {
      this.phase = 'turn_intro';
      this.phaseTimer = 0.7;
      this.banner = {
        text: this.texts.playDaily || (this.lang === 'ar' ? 'محاولات يومية' : 'Daily Attempt'),
        subtext:
          this.texts.playDailyDesc ||
          (this.lang === 'ar'
            ? 'ركلة جزاء واحدة كل يوم · تسجيل = +10,000 كوينز'
            : '1 Penalty Today · Goal = +10,000 Coins'),
        tone: 'gold',
      };
      this.emitHud();
      return;
    }

    if (this.mode === 'freekick') {
      this.phase = 'turn_intro';
      this.phaseTimer = 0.85;
      this.banner = {
        text: `${this.texts.freeKickLevelLabel || (this.lang === 'ar' ? 'ركلة حرة' : 'Free Kick')} #${this.freeKickLevel}`,
        subtext:
          this.lang === 'ar'
            ? 'دخول فردي من منتصف الملعب · وجّه بالجويستيك للفّ الكرة'
            : 'Midfield Solo Run · Use Joystick to Aim & Bend',
        tone: 'blue',
      };
      this.emitHud();
      return;
    }

    if (this.mode === 'crossbar' || this.mode === 'timed_targets' || this.mode === 'keeper_duel') {
      this.phase = 'turn_intro';
      this.phaseTimer = 0.85;
      const title =
        this.mode === 'crossbar'
          ? this.texts.crossbarChallengeTitle || 'Crossbar Challenge'
          : this.mode === 'timed_targets'
          ? this.texts.timedTargetsTitle || 'Timed Targets'
          : this.texts.keeperDuelTitle || 'Goalkeeper Duel';
      const sub =
        this.mode === 'crossbar'
          ? this.texts.crossbarChallengeDesc || ''
          : this.mode === 'timed_targets'
          ? this.texts.timedTargetsDesc || ''
          : this.texts.keeperDuelDesc || '';
      this.banner = { text: title, subtext: sub, tone: 'gold' };
      this.emitHud();
      return;
    }

    const turnClubPrefix =
      this.texts.turnNowClub ||
      (this.lang === 'ar' ? 'الدور الآن على فريق' : 'Now Shooting:');

    const isMyTeam = this.role === 'shoot';
    const teamTag = isMyTeam
      ? this.lang === 'ar'
        ? '(فريقك)'
        : '(Your Team)'
      : this.lang === 'ar'
      ? '(الخصم)'
      : '(Opponent)';

    this.phase = 'turn_intro';
    this.phaseTimer = this.mode === 'clutch_match' ? 0.85 : 0;
    this.banner = {
      text: `${turnClubPrefix} ${clubName} ${teamTag}`,
      subtext:
        this.role === 'shoot'
          ? this.isPlayerKickTurn
            ? this.texts.yourTurnFifth ||
              (this.lang === 'ar'
                ? `ترتيبك #${this.activeTakerSlot} — دورك الآن للتسديد!`
                : `Order #${this.activeTakerSlot} — Your Turn!`)
            : `#${this.activeTakerNumber} ${this.activeTakerName} (${this.activeTakerSlot}/${this.totalRounds})`
          : this.lang === 'ar'
          ? `#${this.activeTakerNumber} ${this.activeTakerName} يستعد للتسديد · اختر الزاوية واضغط أنا جاهز`
          : `#${this.activeTakerNumber} ${this.activeTakerName} stepping up · Pick corner & tap Ready`,
      tone: isMyTeam ? 'blue' : 'red',
    };
    soundEngine.announceTaker(this.activeTakerName, clubName, this.lang);
    this.emitHud();
  }

  private resetTurnEntities() {
    this.resolveTurnTaker();
    this.resetTurnStateOnly();
    this.stadiumIntroStep = null;

    if (
      this.mode !== 'shootout' &&
      this.mode !== 'cup' &&
      this.mode !== 'super_cup' &&
      this.mode !== 'league_cup' &&
      this.mode !== 'champions_cup' &&
      this.mode !== 'freekick' &&
      this.role === 'shoot'
    ) {
      // Quick direct turn reset on spot for challenges & blitz
      this.resetCamera();
      this.ballCarried = false;
      this.ballPos = { ...this.spotPos };
      this.strikerPos = this.computeStrikerSpotOffset(1.52, 0.74);
      if (this.mode === 'timed_targets') {
        this.phase = 'aiming';
        this.banner = null;
        this.emitHud();
      } else {
        this.enterTurnIntro();
      }
      return;
    }

    if (this.role === 'shoot') {
      this.ballCarried = true;
      this.strikerPos = { x: -0.45, y: 0, z: 21.6 };
      this.updateCarriedBallPos();
      this.cameraPos = { x: 0, y: 2.95, z: 26.8 };
      this.cameraLook = { x: 0, y: 1.05, z: 10.0 };
    } else {
      this.resetCamera();
      this.ballCarried = false;
      this.ballPos = { ...this.spotPos };
      this.strikerPos = this.computeStrikerSpotOffset(1.52, 0.74);
      this.prepareOpponentShot();
    }

    this.enterTurnIntro();
  }

  private updateCarriedBallPos() {
    this.ballPos = {
      x: this.strikerPos.x,
      y: 0.98 - this.strikerBend * 0.52,
      z: this.strikerPos.z - 0.34,
    };
  }

  public isCameraFreePanned(): boolean {
    return Math.abs(this.camFreeYaw) > 0.03 || Math.abs(this.camFreePitch) > 0.03;
  }

  public setCameraFreeLookDelta(dx: number, dy: number) {
    if (
      this.phase === 'prematch_vs' ||
      this.phase === 'prematch_lineups' ||
      this.phase === 'stadium_intro' ||
      this.phase === 'winning_celebration' ||
      this.phase === 'match_over'
    ) {
      return;
    }
    const wasPanned = this.isCameraFreePanned();
    this.camFreeYaw = Math.max(-0.95, Math.min(0.95, this.camFreeYaw - dx * 0.0042));
    this.camFreePitch = Math.max(-0.32, Math.min(0.45, this.camFreePitch + dy * 0.0032));
    this.syncCameraWithFreeLook();
    if (wasPanned !== this.isCameraFreePanned()) {
      this.emitHud();
    }
  }

  public resetCameraFreeLook() {
    const wasPanned = this.isCameraFreePanned();
    this.camFreeYaw = 0;
    this.camFreePitch = 0;
    this.syncCameraWithFreeLook();
    if (wasPanned) {
      this.emitHud();
    }
  }

  private applyFreeLookToBase(basePos: Vec3, baseLook: Vec3): { pos: Vec3; look: Vec3 } {
    if (!this.isCameraFreePanned()) {
      return { pos: { ...basePos }, look: { ...baseLook } };
    }
    const pivotX = this.spotPos.x * 0.25;
    const pivotZ = 3.6;
    const rx = basePos.x - pivotX;
    const rz = basePos.z - pivotZ;
    const cosY = Math.cos(this.camFreeYaw);
    const sinY = Math.sin(this.camFreeYaw);
    return {
      pos: {
        x: pivotX + rx * cosY - rz * sinY,
        y: Math.max(0.85, Math.min(5.2, basePos.y + this.camFreePitch * 3.8)),
        z: pivotZ + rx * sinY + rz * cosY,
      },
      look: {
        x: baseLook.x + Math.sin(this.camFreeYaw) * 2.1,
        y: Math.max(0.4, Math.min(2.6, baseLook.y - this.camFreePitch * 1.1)),
        z: baseLook.z,
      },
    };
  }

  private syncCameraWithFreeLook() {
    if (
      this.phase === 'turn_intro' ||
      this.phase === 'aiming' ||
      this.phase === 'charging' ||
      this.phase === 'running'
    ) {
      const base = this.getDefaultCam();
      const shifted = this.applyFreeLookToBase(base.pos, base.look);
      this.cameraPos = shifted.pos;
      this.cameraLook = shifted.look;
    }
  }

  private resetCamera() {
    this.camFreeYaw = 0;
    this.camFreePitch = 0;
    const cam = this.getDefaultCam();
    this.cameraPos = { ...cam.pos };
    this.cameraLook = { ...cam.look };
  }

  private prepareOpponentShot() {
    const s = this.opponentStrength;
    const zones = [
      { x: -3.05, y: 0.52 },
      { x: -2.95, y: 1.88 },
      { x: 0, y: 1.62 },
      { x: 2.95, y: 1.88 },
      { x: 3.05, y: 0.52 },
      { x: -1.75, y: 0.65 },
      { x: 1.75, y: 0.65 },
    ];
    const pick = zones[Math.floor(Math.random() * zones.length)];
    const spread = 0.62 - s * 0.42;
    let tx = pick.x + (Math.random() - 0.5) * spread;
    let ty = Math.max(0.24, pick.y + (Math.random() - 0.5) * spread);

    const missChance = Math.max(0.04, 0.22 - s * 0.18);
    if (Math.random() < missChance) {
      tx = (Math.random() < 0.5 ? -1 : 1) * (GOAL_HALF_W + 0.48);
      ty = 1.85;
    }

    const power = 0.52 + s * 0.26 + Math.random() * 0.11;
    const spinY = -tx * (1.2 + s * 1.4);
    this.queuedShot = { tx, ty, power, spinY };
  }

  private prepareAiTeammateShot() {
    const s = this.playerStrength;
    const zones = [
      { x: -2.95, y: 0.55 },
      { x: -2.85, y: 1.82 },
      { x: -1.6, y: 0.72 },
      { x: 1.6, y: 0.72 },
      { x: 2.85, y: 1.82 },
      { x: 2.95, y: 0.55 },
    ];
    const pick = zones[Math.floor(Math.random() * zones.length)];
    const spread = 0.52 - s * 0.32;
    let tx = pick.x + (Math.random() - 0.5) * spread;
    let ty = Math.max(0.24, pick.y + (Math.random() - 0.5) * spread);

    const missChance = Math.max(0.05, 0.18 - s * 0.12);
    if (Math.random() < missChance) {
      tx = (Math.random() < 0.5 ? -1 : 1) * (GOAL_HALF_W + 0.45);
      ty = 1.75;
    }

    const power = 0.58 + s * 0.22 + Math.random() * 0.08;
    const spinY = -tx * (1.4 + s * 1.1);
    this.queuedShot = { tx, ty, power, spinY };
    this.planAiKeeperDive(tx, ty);
  }

  public setJoystick(jx: number, jy: number) {
    this.joyX = Math.max(-1, Math.min(1, jx));
    this.joyY = Math.max(-1, Math.min(1, jy));
    if (
      this.role === 'shoot' &&
      this.isPlayerKickTurn &&
      (this.phase === 'aiming' || this.phase === 'charging')
    ) {
      this.aimX = this.joyX * 4.15;
      this.aimY = 1.25 - this.joyY * 1.15;
      this.aimY = Math.max(0.18, Math.min(3.1, this.aimY));
    }
  }

  public setDpadDirection(dx: number, dy: number) {
    this.dpadX = Math.max(-1, Math.min(1, dx));
    this.dpadY = Math.max(-1, Math.min(1, dy));
  }

  public nudgeAim(dx: number, dy: number) {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      (this.phase !== 'aiming' && this.phase !== 'charging')
    ) {
      return;
    }
    this.aimX = Math.max(-4.15, Math.min(4.15, this.aimX + dx));
    this.aimY = Math.max(0.18, Math.min(3.1, this.aimY + dy));
  }

  public setAimTarget(x: number, y: number) {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      (this.phase !== 'aiming' && this.phase !== 'charging')
    ) {
      return;
    }
    this.aimX = Math.max(-4.15, Math.min(4.15, x));
    this.aimY = Math.max(0.18, Math.min(3.1, y));
  }

  public moveKeeperLateral(dx: number) {
    if (this.role !== 'save' || this.paused) return;
    if (this.phase !== 'aiming' && this.phase !== 'running') return;
    if (this.keeperDiveDir) return;
    this.keeperBaseX = Math.max(-2.15, Math.min(2.15, this.keeperBaseX + dx));
    this.keeperPos.x = this.keeperBaseX;
  }

  public startCharge() {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      this.phase !== 'aiming' ||
      this.paused
    ) {
      return;
    }
    soundEngine.unlock();
    this.isCharging = true;
    this.phase = 'charging';
    this.power = 0.2;
    this.powerRising = true;
    this.emitHud();
  }

  public adjustCurve(delta: number) {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      (this.phase !== 'aiming' && this.phase !== 'charging')
    ) {
      return;
    }
    this.curveHold = Math.max(-0.55, Math.min(0.55, this.curveHold + delta));
  }

  public setCurve(val: number) {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      (this.phase !== 'aiming' && this.phase !== 'charging')
    ) {
      return;
    }
    this.curveHold = Math.max(-0.55, Math.min(0.55, val));
    this.spinChoice =
      this.curveHold > 0.05 ? 'right' : this.curveHold < -0.05 ? 'left' : 'none';
    this.emitHud();
  }

  public toggleSpinChoice(choice: 'none' | 'right' | 'left') {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      (this.phase !== 'aiming' && this.phase !== 'charging')
    ) {
      return;
    }
    const nextChoice =
      choice === 'none' || choice === this.spinChoice ? 'none' : choice;
    this.spinChoice = nextChoice;
    this.curveHold =
      nextChoice === 'right' ? 0.55 : nextChoice === 'left' ? -0.55 : 0;
    this.emitHud();
  }

  private getPlayerShotSpinY(): number {
    if (this.spinChoice === 'none' && Math.abs(this.curveHold) < 0.02) {
      return 0;
    }
    // Subtle realistic physical curve capped by Magnus physics max
    return Math.max(-2.65, Math.min(2.65, this.curveHold * 4.8));
  }

  public releaseCharge() {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      this.phase !== 'charging'
    ) {
      return;
    }
    this.isCharging = false;

    const spinY = this.getPlayerShotSpinY();
    this.queuedShot = {
      tx: this.aimX,
      ty: this.aimY,
      power: this.power,
      spinY,
    };

    this.planAiKeeperDive(this.aimX, this.aimY);

    this.phase = 'running';
    this.phaseTimer = 0;
    this.strikerProgress = 0;
    this.strikerRunStage = 'step_back';
    this.strikerStageProgress = 0;
    this.strikerStrikeSwing = 0;
    this.strikerHasKicked = false;
    this.emitHud();
  }

  private planAiKeeperDive(tx: number, ty: number) {
    // In Crossbar challenge, GK shouldn't catch balls intended for crossbar/posts too aggressively
    if (this.mode === 'crossbar' || this.mode === 'timed_targets') {
      this.aiKeeperReactionDelay = 0.34;
      this.aiKeeperReacted = false;
      this.aiKeeperPlannedDive = tx < 0 ? 'right-low' : 'left-low';
      return;
    }

    const s = this.opponentStrength;
    const smartChance = 0.28 + s * 0.54;
    const reaction = Math.max(0.05, 0.14 - s * 0.08);
    this.aiKeeperReactionDelay = reaction;
    this.aiKeeperReacted = false;

    const allDirs: DiveDirection[] = [
      'left-high',
      'left-mid',
      'left-low',
      'center',
      'right-low',
      'right-mid',
      'right-high',
    ];

    if (Math.random() < smartChance) {
      if (tx < -1.1) {
        this.aiKeeperPlannedDive =
          ty > 1.55 ? 'left-high' : ty >= 0.85 ? 'left-mid' : 'left-low';
      } else if (tx > 1.1) {
        this.aiKeeperPlannedDive =
          ty > 1.55 ? 'right-high' : ty >= 0.85 ? 'right-mid' : 'right-low';
      } else {
        this.aiKeeperPlannedDive = 'center';
      }
    } else {
      this.aiKeeperPlannedDive =
        allDirs[Math.floor(Math.random() * allDirs.length)];
    }
  }

  public selectKeeperCorner(dir: DiveDirection) {
    if (this.role !== 'save' || this.paused) return;
    soundEngine.unlock();
    soundEngine.playClick();
    this.hasCustomDiveTarget = false;
    if (this.phase === 'aiming') {
      this.preselectedDive = dir;
      this.emitHud();
      return;
    }
    if (this.phase === 'running' || this.phase === 'ball_flight') {
      this.preselectedDive = dir;
      if (!this.keeperDiveDir) {
        this.applyKeeperDive(dir);
      }
      this.emitHud();
    }
  }

  public confirmKeeperReady() {
    if (this.role !== 'save' || this.phase !== 'aiming' || this.paused) return;
    soundEngine.unlock();
    soundEngine.playWhistle();
    this.phase = 'running';
    this.phaseTimer = 0;
    this.strikerProgress = 0;
    this.strikerRunStage = 'step_back';
    this.strikerStageProgress = 0;
    this.strikerStrikeSwing = 0;
    this.strikerHasKicked = false;
    this.emitHud();
  }

  public triggerKeeperDive(dir: DiveDirection) {
    if (this.role !== 'save' || this.paused) return;
    if (this.phase === 'aiming') {
      this.selectKeeperCorner(dir);
      return;
    }
    if (this.phase !== 'running' && this.phase !== 'ball_flight') {
      return;
    }
    if (this.keeperDiveDir) return;

    soundEngine.unlock();
    this.hasCustomDiveTarget = false;
    this.preselectedDive = dir;
    this.applyKeeperDive(dir);
    this.emitHud();
  }

  public triggerCustomKeeperDive(goalX: number, goalY: number) {
    if (this.role !== 'save' || this.paused) return;
    const clampedX = Math.max(-3.15, Math.min(3.15, goalX));
    const clampedY = Math.max(0.2, Math.min(2.25, goalY));
    let mappedDir: DiveDirection = 'center';
    if (clampedX < -0.95) {
      mappedDir =
        clampedY > 1.55 ? 'left-high' : clampedY >= 0.85 ? 'left-mid' : 'left-low';
    } else if (clampedX > 0.95) {
      mappedDir =
        clampedY > 1.55 ? 'right-high' : clampedY >= 0.85 ? 'right-mid' : 'right-low';
    } else {
      mappedDir = 'center';
    }

    if (this.phase === 'aiming') {
      soundEngine.unlock();
      soundEngine.playClick();
      this.preselectedDive = mappedDir;
      this.hasCustomDiveTarget = true;
      this.keeperTarget = {
        x: clampedX * 0.9,
        y: clampedY,
        z: 0.2,
      };
      this.emitHud();
      return;
    }
    if (this.phase !== 'running' && this.phase !== 'ball_flight') return;
    if (this.keeperDiveDir) return;

    soundEngine.unlock();
    this.hasCustomDiveTarget = true;
    this.preselectedDive = mappedDir;
    this.applyKeeperDive(mappedDir, {
      x: clampedX * 0.9,
      y: clampedY,
    });
    this.emitHud();
  }

  private applyKeeperDive(
    dir: DiveDirection,
    customTarget?: { x: number; y: number }
  ) {
    this.keeperDiveDir = dir;
    this.keeperDiveProgress = 0;
    this.keeperDiveStartX = this.keeperPos.x;

    if (customTarget) {
      const targetX = Math.max(-2.95, Math.min(2.95, customTarget.x));
      const targetY = Math.max(0.22, Math.min(1.65, customTarget.y));
      this.keeperTarget = { x: targetX, y: targetY, z: 0.2 };
      this.keeperDiveApexY =
        Math.abs(targetX - this.keeperDiveStartX) < 0.75
          ? Math.max(0.22, targetY * 0.42)
          : Math.max(0.24, Math.min(1.05, (targetY - 0.35) * 0.68));
      return;
    }

    switch (dir) {
      case 'left-high':
        this.keeperTarget = { x: -2.58, y: 1.62, z: 0.2 };
        this.keeperDiveApexY = 0.96;
        break;
      case 'left-mid':
        this.keeperTarget = { x: -2.68, y: 1.02, z: 0.2 };
        this.keeperDiveApexY = 0.62;
        break;
      case 'left-low':
        this.keeperTarget = { x: -2.78, y: 0.36, z: 0.2 };
        this.keeperDiveApexY = 0.24;
        break;
      case 'center':
        this.keeperTarget = { x: this.keeperBaseX * 0.2, y: 0.92, z: 0.24 };
        this.keeperDiveApexY = 0.36;
        break;
      case 'right-low':
        this.keeperTarget = { x: 2.78, y: 0.36, z: 0.2 };
        this.keeperDiveApexY = 0.24;
        break;
      case 'right-mid':
        this.keeperTarget = { x: 2.68, y: 1.02, z: 0.2 };
        this.keeperDiveApexY = 0.62;
        break;
      case 'right-high':
        this.keeperTarget = { x: 2.58, y: 1.62, z: 0.2 };
        this.keeperDiveApexY = 0.96;
        break;
    }
  }

  private launchBall() {
    const { tx, ty, power, spinY } = this.queuedShot;
    this.strikerHasKicked = true;

    const powerScale =
      this.role === 'shoot' && this.isPlayerKickTurn ? this.playerShotMult : 1;
    const baseSpeed = this.mode === 'freekick' ? 23.5 : 21.5;
    const speed = (baseSpeed + power * 14.2) * powerScale;
    let targetX = tx;
    let targetY = ty;

    if (this.role === 'shoot' && this.isPlayerKickTurn && this.fatigueSpray > 0) {
      targetX += (Math.random() - 0.5) * this.fatigueSpray;
      targetY += (Math.random() - 0.5) * this.fatigueSpray * 0.65;
    }

    if (power > 0.85) {
      const over = (power - 0.85) / 0.15;
      targetY += over * 1.45;
      targetX += (Math.random() - 0.5) * over * 0.95;
    }

    const dx = targetX - this.ballPos.x;
    const dy = targetY - this.ballPos.y;
    const dz = 0 - this.ballPos.z;
    const dist = Math.hypot(dx, dy, dz);
    const tFlight = dist / speed;

    const g = 9.81;
    const magnusFactor = 0.052;
    const curveShift =
      0.5 * magnusFactor * spinY * (-dz / tFlight) * tFlight * tFlight;

    this.ballVel = {
      x: (dx - curveShift) / tFlight,
      y: dy / tFlight + 0.5 * g * tFlight,
      z: dz / tFlight,
    };

    this.ballSpin = {
      x: -16 - power * 12,
      y: spinY * 3.3,
      z: -this.ballVel.x * 1.55 - spinY * 0.45,
    };

    const velLen = Math.hypot(this.ballVel.x, this.ballVel.y, this.ballVel.z) || 1;
    this.ballImpactDir = {
      x: this.ballVel.x / velLen,
      y: this.ballVel.y / velLen,
      z: this.ballVel.z / velLen,
    };
    this.ballCompression = Math.min(0.24, 0.13 + power * 0.11);

    this.phase = 'ball_flight';
    this.phaseTimer = 0;
    soundEngine.playKick(power);
    this.triggerShake(0.085, 1.3 + power * 1.6);

    if (
      this.role === 'save' &&
      this.preselectedDive &&
      !this.keeperDiveDir
    ) {
      this.applyKeeperDive(
        this.preselectedDive,
        this.hasCustomDiveTarget
          ? { x: this.keeperTarget.x, y: this.keeperTarget.y }
          : undefined
      );
    }

    for (let i = 0; i < 12; i++) {
      const isChalk = i % 4 === 0;
      const isSoil = i % 4 === 1;
      this.particles.push({
        x: this.ballPos.x + (Math.random() - 0.5) * 0.24,
        y: 0.04,
        z: this.ballPos.z + 0.06,
        vx: (Math.random() - 0.5) * 2.8 + this.ballImpactDir.x * 1.4,
        vy: 1.1 + Math.random() * 2.1,
        vz: this.ballImpactDir.z * (1.2 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.0,
        color: isChalk ? '#e2e8f0' : isSoil ? '#5c4033' : '#2e7d32',
        size: 3 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.46,
      });
    }
  }

  public getTrajectoryPreview(): Vec3[] {
    if (
      this.role !== 'shoot' ||
      !this.isPlayerKickTurn ||
      (this.phase !== 'aiming' && this.phase !== 'charging')
    ) {
      return [];
    }

    const power = this.phase === 'charging' ? this.power : 0.7;
    const spinY = this.getPlayerShotSpinY();
    const baseSpeed = this.mode === 'freekick' ? 23.5 : 21.5;
    const speed = (baseSpeed + power * 14.2) * this.playerShotMult;

    const targetX = this.aimX;
    let targetY = this.aimY;
    if (power > 0.85) {
      const over = (power - 0.85) / 0.15;
      targetY += over * 1.45;
    }

    const dx = targetX - this.ballPos.x;
    const dy = targetY - this.ballPos.y;
    const dz = 0 - this.ballPos.z;
    const dist = Math.hypot(dx, dy, dz);
    const tFlight = dist / speed;
    const g = 9.81;
    const magnusFactor = 0.052;
    const curveShift =
      0.5 * magnusFactor * spinY * (-dz / tFlight) * tFlight * tFlight;

    let px = this.ballPos.x;
    let py = this.ballPos.y;
    let pz = this.ballPos.z;
    let vx = (dx - curveShift) / tFlight;
    let vy = dy / tFlight + 0.5 * g * tFlight;
    const vz = dz / tFlight;

    const pts: Vec3[] = [{ x: px, y: py, z: pz }];
    const steps = 16;
    const dt = tFlight / steps;
    for (let i = 0; i < steps; i++) {
      vx += (magnusFactor * spinY * -vz + this.windForceX) * dt;
      vy -= g * dt;
      px += vx * dt;
      py += vy * dt;
      pz += vz * dt;
      pts.push({ x: px, y: Math.max(BALL_RADIUS, py), z: pz });
    }
    return pts;
  }

  public update(dt: number) {
    if (this.paused) return;
    const clampedDt = Math.min(dt, 0.05);

    this.crowdTime += clampedDt;
    this.keeperIdlePhase += clampedDt * 5.2;
    if (this.ballCompression > 0) {
      this.ballCompression = Math.max(0, this.ballCompression - clampedDt * 2.8);
    }
    this.crowdExcitement = Math.max(
      this.phase === 'stadium_intro' ? 0.65 : 0,
      this.crowdExcitement - clampedDt * 0.42
    );

    if (Math.random() < clampedDt * 2.2) {
      const dot =
        this.crowdDots[Math.floor(Math.random() * this.crowdDots.length)];
      if (dot && this.flashes.length < 18) {
        this.flashes.push({ x: dot.x, y: dot.y, z: dot.z, life: 0.18 });
      }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= clampedDt;
      if (this.flashes[i].life <= 0) {
        this.flashes[i] = this.flashes[this.flashes.length - 1];
        this.flashes.pop();
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * clampedDt;
      p.y = Math.max(0.02, p.y + p.vy * clampedDt);
      p.z += p.vz * clampedDt;
      p.vy -= 9.8 * clampedDt;
      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
      }
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - clampedDt);
    }

    // High-impact elastic spring + 2D neighbor wave ripple propagation for goal net animation
    for (let r = 0; r < this.netRows; r++) {
      for (let c = 0; c < this.netCols; c++) {
        const node = this.netNodes[r * this.netCols + c];
        const edgeStiffness =
          r === 0
            ? 22
            : r === this.netRows - 1 || c === 0 || c === this.netCols - 1
            ? 13
            : 6.8;
        const damping = 2.25;

        let sumZ = 0;
        let count = 0;
        if (r > 0) {
          sumZ += this.netNodes[(r - 1) * this.netCols + c].dispZ;
          count++;
        }
        if (r < this.netRows - 1) {
          sumZ += this.netNodes[(r + 1) * this.netCols + c].dispZ;
          count++;
        }
        if (c > 0) {
          sumZ += this.netNodes[r * this.netCols + (c - 1)].dispZ;
          count++;
        }
        if (c < this.netCols - 1) {
          sumZ += this.netNodes[r * this.netCols + (c + 1)].dispZ;
          count++;
        }
        const avgNeighborZ = count > 0 ? sumZ / count : node.dispZ;
        const rippleForce = (avgNeighborZ - node.dispZ) * 62;

        const az = -edgeStiffness * node.dispZ - damping * node.velZ + rippleForce;
        const ax = -11 * node.dispX - 2.8 * node.velX;
        const ay = -11 * node.dispY - 2.8 * node.velY;

        node.velZ += az * clampedDt;
        node.velX += ax * clampedDt;
        node.velY += ay * clampedDt;

        node.dispZ = Math.max(-2.15, Math.min(0.72, node.dispZ + node.velZ * clampedDt));
        node.dispX = Math.max(-0.64, Math.min(0.64, node.dispX + node.velX * clampedDt));
        node.dispY = Math.max(-0.52, Math.min(0.52, node.dispY + node.velY * clampedDt));
      }
    }

    // Fade-to-black curtain transition
    if (this.fadeDir === 'out') {
      this.curtainAlpha = Math.min(1, this.curtainAlpha + clampedDt * 2.35);
      if (this.curtainAlpha >= 1) {
        this.fadeDir = 'in';
        if (this.pendingActionAfterFade) {
          this.pendingActionAfterFade();
          this.pendingActionAfterFade = null;
        }
      }
    } else if (this.fadeDir === 'in') {
      this.curtainAlpha = Math.max(0, this.curtainAlpha - clampedDt * 2.35);
      if (this.curtainAlpha <= 0) {
        this.fadeDir = 'none';
      }
    }

    // Timed Targets countdown clock
    if (
      this.mode === 'timed_targets' &&
      this.phase !== 'turn_intro' &&
      this.phase !== 'winning_celebration' &&
      this.phase !== 'match_over'
    ) {
      this.challengeTimeLeft = Math.max(0, this.challengeTimeLeft - clampedDt);
      this.timerHudCooldown += clampedDt;
      if (this.timerHudCooldown >= 0.25) {
        this.timerHudCooldown = 0;
        this.emitHud();
      }
      if (this.challengeTimeLeft <= 0 && !this.matchWinner) {
        const won = this.playerScore >= 4;
        if (this.onMatchRecordCallback) {
          this.coinsEarnedThisMatch += this.onMatchRecordCallback(
            won ? 'goal' : 'missed',
            'shoot',
            true,
            won ? 'player' : 'ai',
            this.streakCount,
            true,
            0
          );
        }
        this.finishMatch(won ? 'player' : 'ai');
        return;
      }
    }

    // PRE-MATCH CLUB VS CLUB & SQUAD LINEUPS SCREENS
    if (this.phase === 'prematch_vs') {
      this.phaseTimer += clampedDt;
      if (this.phaseTimer >= 2.2) {
        this.phase = 'prematch_lineups';
        this.phaseTimer = 0;
        this.emitHud();
      }
      return;
    }
    if (this.phase === 'prematch_lineups') {
      this.phaseTimer += clampedDt;
      if (this.phaseTimer >= 3.6) {
        this.startStadiumEntrance();
      }
      return;
    }

    // STADIUM ENTRANCE (~10.2s)
    if (this.phase === 'stadium_intro') {
      this.phaseTimer += clampedDt;
      const tTotal = this.phaseTimer;

      if (tTotal < 4.0) {
        if (this.stadiumIntroStep !== 'drone') {
          this.stadiumIntroStep = 'drone';
          this.emitHud();
        }
        const k = tTotal / 4.0;
        if (k < 0.48) {
          const k1 = k / 0.48;
          const e1 = k1 * k1 * (3 - 2 * k1);
          this.cameraPos = {
            x: -1.1 - 11.4 * e1,
            y: 2.35 + 6.2 * e1,
            z: -1.75 + 11.0 * e1,
          };
          this.cameraLook = {
            x: 0.15 - 2.4 * e1,
            y: 1.7 + 4.4 * e1,
            z: 12.0 - 22.0 * e1,
          };
        } else {
          const k2 = (k - 0.48) / 0.52;
          const e2 = k2 * k2 * (3 - 2 * k2);
          this.cameraPos = {
            x: -12.5 + 21.5 * e2,
            y: 8.55 + 1.35 * Math.sin(e2 * Math.PI),
            z: 9.25 + 8.75 * e2,
          };
          this.cameraLook = {
            x: -2.25 + 2.25 * e2,
            y: 6.1 - 2.4 * e2,
            z: -10.0 + 18.0 * e2,
          };
        }
      } else if (tTotal < 6.8) {
        if (this.stadiumIntroStep !== 'midfield') {
          this.stadiumIntroStep = 'midfield';
          this.emitHud();
        }
        const k = (tTotal - 4.0) / 2.8;
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        this.cameraPos = {
          x: 9.0 - 9.0 * ease,
          y: 8.55 - 5.55 * ease,
          z: 18.0 + 9.2 * ease,
        };
        this.cameraLook = {
          x: 0,
          y: 3.7 - 2.55 * ease,
          z: 8.0 + 13.0 * ease,
        };
      } else if (tTotal < 10.2) {
        if (this.stadiumIntroStep !== 'pickup') {
          this.stadiumIntroStep = 'pickup';
          if (!this.introCheerTriggered) {
            this.introCheerTriggered = true;
            soundEngine.playWhistle();
          }
          this.emitHud();
        }
        const k = (tTotal - 6.8) / 3.4;
        const ease = 1 - Math.pow(1 - k, 2.0);

        this.cameraPos = {
          x: DEFAULT_CAM_POS.x * ease,
          y: 3.0 + (DEFAULT_CAM_POS.y - 3.0) * ease,
          z: 27.2 + (DEFAULT_CAM_POS.z - 27.2) * ease,
        };
        this.cameraLook = {
          x: DEFAULT_CAM_LOOK.x * ease,
          y: 1.15 + (DEFAULT_CAM_LOOK.y - 1.15) * ease,
          z: 21.0 + (DEFAULT_CAM_LOOK.z - 21.0) * ease,
        };

        if (k < 0.56) {
          const wk = k / 0.56;
          this.strikerKickCycle += clampedDt * 6.4;
          this.strikerPos = {
            x: -0.45 + (-0.14 + 0.45) * wk,
            y: 0,
            z: 21.6 + (PENALTY_Z + 0.42 - 21.6) * wk,
          };
          this.ballCarried = true;
          this.strikerBend = 0;
          this.updateCarriedBallPos();
        } else if (k < 0.78) {
          const bk = (k - 0.56) / 0.22;
          this.strikerBend = Math.sin(bk * Math.PI);
          this.ballCarried = bk < 0.55;
          if (this.ballCarried) {
            this.ballPos = {
              x: -0.05 * (1 - bk),
              y: 0.72 * (1 - bk) + BALL_RADIUS * bk,
              z: PENALTY_Z + 0.08 * (1 - bk),
            };
          } else {
            this.ballPos = { x: 0, y: BALL_RADIUS, z: PENALTY_Z };
          }
        } else {
          const rk = (k - 0.78) / 0.22;
          this.strikerBend = 0;
          this.ballCarried = false;
          this.ballPos = { x: 0, y: BALL_RADIUS, z: PENALTY_Z };
          this.strikerKickCycle += clampedDt * 5.6;
          const endPoise = this.computeStrikerSpotOffset(1.52, 0.74);
          this.strikerPos = {
            x: -0.14 + (endPoise.x - -0.14) * rk,
            y: 0,
            z: PENALTY_Z + 0.42 + (endPoise.z - (PENALTY_Z + 0.42)) * rk,
          };
        }
      } else if (this.fadeDir === 'none') {
        this.strikerBend = 0;
        this.ballCarried = false;
        this.ballPos = { ...this.spotPos };
        this.strikerPos = this.computeStrikerSpotOffset(1.52, 0.74);
        this.phase = 'fading';
        this.fadeDir = 'out';
        this.pendingActionAfterFade = () => {
          this.stadiumIntroStep = null;
          this.resetCamera();
          this.enterTurnIntro();
        };
      }
      return;
    }

    // Phase 0: Turn Intro Pause
    if (this.phase === 'turn_intro') {
      this.phaseTimer += clampedDt;
      if (this.phaseTimer >= 1.9) {
        this.banner = null;
        this.phaseTimer = 0;
        const hasWalkUpMode =
          this.mode === 'shootout' ||
          this.mode === 'cup' ||
          this.mode === 'super_cup' ||
          this.mode === 'league_cup' ||
          this.mode === 'champions_cup' ||
          this.mode === 'freekick';
        if (
          this.role === 'shoot' &&
          ((this.round === 1 && !this.ballCarried) || !hasWalkUpMode)
        ) {
          this.phase = 'aiming';
          if (!this.isPlayerKickTurn) {
            this.prepareAiTeammateShot();
            this.aiTeammateWaitingToRun = true;
          }
        } else {
          this.phase = this.role === 'shoot' ? 'walk_up' : 'aiming';
        }
        this.emitHud();
      }
      return;
    }

    // Phase 1: Walk-up from midfield carrying ball (shootout, cups & free kicks)
    if (this.phase === 'walk_up') {
      const walkDuration =
        this.mode === 'freekick' ? 1.55 : this.isPlayerKickTurn ? 2.5 : 1.6;
      this.phaseTimer += clampedDt;
      const t = Math.min(1, this.phaseTimer / walkDuration);
      this.strikerKickCycle += clampedDt * 7.2;

      const startX = -0.45;
      const startZ = 21.6;
      const approachPos = this.computeStrikerSpotOffset(0.42, 0.14);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      this.strikerPos = {
        x: startX + (approachPos.x - startX) * ease,
        y: 0,
        z: startZ + (approachPos.z - startZ) * ease,
      };
      this.ballCarried = true;
      this.strikerBend = 0;
      this.updateCarriedBallPos();

      const camBase = this.getDefaultCam();
      this.cameraPos = {
        x: camBase.pos.x * ease,
        y: 2.95 + (camBase.pos.y - 2.95) * ease,
        z: 26.8 + (camBase.pos.z - 26.8) * ease,
      };
      this.cameraLook = {
        x: camBase.look.x * ease,
        y: 1.05 + (camBase.look.y - 1.05) * ease,
        z: 10.0 + (camBase.look.z - 10.0) * ease,
      };

      if (t >= 1) {
        this.phase = 'place_ball';
        this.phaseTimer = 0;
        this.banner = null;
        this.resetCamera();
        this.emitHud();
      }
    }

    // Phase 2: Bend down, set ball on spot, step back to right-foot stance
    if (this.phase === 'place_ball') {
      const placeDuration = this.isPlayerKickTurn ? 0.78 : 0.48;
      this.phaseTimer += clampedDt;
      const t = Math.min(1, this.phaseTimer / placeDuration);

      const approachPos = this.computeStrikerSpotOffset(0.42, 0.16);
      const poisePos = this.computeStrikerSpotOffset(1.52, 0.74);

      if (t < 0.48) {
        const k = t / 0.48;
        this.strikerBend = Math.sin(k * Math.PI * 0.5);
        this.ballCarried = true;
        this.ballPos = {
          x: approachPos.x * 0.4 + this.spotPos.x * (0.6 + 0.4 * k),
          y: 0.75 * (1 - k) + BALL_RADIUS * k,
          z: approachPos.z * (1 - k) + this.spotPos.z * k,
        };
      } else {
        const k = (t - 0.48) / 0.52;
        this.ballCarried = false;
        this.ballPos = { ...this.spotPos };
        this.strikerBend = (1 - k) * 0.8;
        this.strikerKickCycle += clampedDt * 6.5;

        this.strikerPos = {
          x: approachPos.x + (poisePos.x - approachPos.x) * k,
          y: 0,
          z: approachPos.z + (poisePos.z - approachPos.z) * k,
        };
      }

      if (t >= 1 && this.fadeDir === 'none') {
        this.strikerBend = 0;
        this.ballCarried = false;
        this.ballPos = { ...this.spotPos };
        this.strikerPos = poisePos;
        this.strikerKickCycle = 0;
        this.phase = 'fading';
        this.fadeDir = 'out';
        this.pendingActionAfterFade = () => {
          this.resetCamera();
          this.phase = 'aiming';
          this.phaseTimer = 0;
          if (!this.isPlayerKickTurn) {
            this.prepareAiTeammateShot();
            this.aiTeammateWaitingToRun = true;
          }
          this.emitHud();
        };
      }
    }

    // D-Pad & Joystick aiming ONLY (explicit spin is chosen on the white arrow menu)
    if (
      this.role === 'shoot' &&
      this.isPlayerKickTurn &&
      (this.phase === 'aiming' || this.phase === 'charging')
    ) {
      if (this.dpadX !== 0 || this.dpadY !== 0) {
        this.aimX = Math.max(
          -4.15,
          Math.min(4.15, this.aimX + this.dpadX * 5.2 * clampedDt)
        );
        this.aimY = Math.max(
          0.18,
          Math.min(3.1, this.aimY - this.dpadY * 3.4 * clampedDt)
        );
      }
    } else if (
      this.role === 'save' &&
      this.phase === 'aiming' &&
      this.dpadX !== 0
    ) {
      this.moveKeeperLateral(this.dpadX * 3.2 * clampedDt);
    }

    // AI star teammate brief poise
    if (
      this.phase === 'aiming' &&
      this.role === 'shoot' &&
      !this.isPlayerKickTurn &&
      this.aiTeammateWaitingToRun
    ) {
      this.phaseTimer += clampedDt;
      if (this.phaseTimer >= 0.34) {
        this.aiTeammateWaitingToRun = false;
        this.phase = 'running';
        this.phaseTimer = 0;
        this.strikerProgress = 0;
        this.strikerRunStage = 'step_back';
        this.strikerStageProgress = 0;
        this.strikerStrikeSwing = 0;
        this.strikerHasKicked = false;
        this.emitHud();
      }
    }

    if (this.phase === 'aiming' && this.role === 'save') {
      this.phaseTimer += clampedDt;
    }

    // Fitness & Injury sway impact
    if (
      this.role === 'shoot' &&
      this.isPlayerKickTurn &&
      (this.phase === 'aiming' || this.phase === 'charging') &&
      (this.playerProfile.fitness < 60 ||
        this.playerProfile.injuryStatus !== 'healthy') &&
      this.dpadX === 0 &&
      this.dpadY === 0 &&
      Math.abs(this.joyX) < 0.08 &&
      Math.abs(this.joyY) < 0.08
    ) {
      const staminaShield =
        1 - ((this.playerProfile.staminaLevel - 40) / 59) * 0.42;
      const injAmp =
        this.playerProfile.injuryStatus === 'injured'
          ? 0.42
          : this.playerProfile.injuryStatus === 'minor_strain'
          ? 0.18
          : 0;
      const fitAmp =
        this.playerProfile.fitness < 35
          ? 0.52
          : this.playerProfile.fitness < 60
          ? 0.24
          : 0;
      const swayAmp = (fitAmp + injAmp) * staminaShield;
      this.aimX = Math.max(
        -4.15,
        Math.min(
          4.15,
          this.aimX + Math.cos(this.crowdTime * 3.1) * swayAmp * clampedDt
        )
      );
      this.aimY = Math.max(
        0.18,
        Math.min(
          3.1,
          this.aimY + Math.sin(this.crowdTime * 2.4) * swayAmp * 0.55 * clampedDt
        )
      );
    }

    if (this.phase === 'charging') {
      const fitnessRate =
        this.playerProfile.fitness < 35
          ? 1.24
          : this.playerProfile.fitness < 60
          ? 1.06
          : 0.86;
      const staminaControl =
        1 - ((this.playerProfile.staminaLevel - 40) / 59) * 0.14;
      const coldOscillation =
        this.weather === 'cold' || this.weather === 'snow' ? 1.08 : 1.0;
      const rate = fitnessRate * staminaControl * coldOscillation;
      if (this.powerRising) {
        this.power += clampedDt * rate;
        if (this.power >= 1) {
          this.power = 1;
          this.powerRising = false;
        }
      } else {
        this.power -= clampedDt * rate;
        if (this.power <= 0.2) {
          this.power = 0.2;
          this.powerRising = true;
        }
      }
      this.chargeHudCooldown += clampedDt;
      if (this.chargeHudCooldown >= 0.048) {
        this.chargeHudCooldown = 0;
        this.emitHud();
      }
    }

    // Realistic Penalty / Free-Kick Run-Up relative to spotPos
    if (this.phase === 'running') {
      const stepBackEnd = 0.16;
      const sprintEnd = 0.84;
      const strikeEnd = this.strikeDuration;
      this.phaseTimer += clampedDt;
      this.strikerProgress = Math.min(1, this.phaseTimer / strikeEnd);

      const poise = this.computeStrikerSpotOffset(1.52, 0.74);
      const back = this.computeStrikerSpotOffset(1.60, 0.82);
      const plant = this.computeStrikerSpotOffset(0.26, 0.36);

      if (this.phaseTimer < stepBackEnd) {
        this.strikerRunStage = 'step_back';
        const p = Math.min(1, this.phaseTimer / stepBackEnd);
        this.strikerStageProgress = p;
        const ease = p * p * (3 - 2 * p);
        this.strikerKickCycle += clampedDt * 4.5;
        this.strikerStrikeSwing = 0;
        this.strikerPos = {
          x: poise.x + (back.x - poise.x) * ease,
          y: 0,
          z: poise.z + (back.z - poise.z) * ease,
        };
      } else if (this.phaseTimer < sprintEnd) {
        this.strikerRunStage = 'sprint';
        const p = Math.min(1, (this.phaseTimer - stepBackEnd) / (sprintEnd - stepBackEnd));
        this.strikerStageProgress = p;
        const accel = p * p * (1.55 - 0.55 * p);
        this.strikerKickCycle += clampedDt * (7.2 + p * 8.8);
        this.strikerStrikeSwing = 0;
        const { rightX } = this.getSpotBasis();
        const arcBowX = -Math.sin(p * Math.PI) * 0.16 * rightX;
        this.strikerPos = {
          x: back.x + (plant.x - back.x) * accel + arcBowX,
          y: 0,
          z: back.z + (plant.z - back.z) * accel,
        };
      } else {
        this.strikerRunStage = 'kick_windup';
        const p = Math.min(1, (this.phaseTimer - sprintEnd) / (strikeEnd - sprintEnd));
        this.strikerStageProgress = p;
        this.strikerStrikeSwing =
          p < 0.48
            ? -Math.sin((p / 0.48) * Math.PI * 0.5)
            : -1 + ((p - 0.48) / 0.52) * 1.95;
        this.strikerPos = { ...plant };
        if (p >= 0.2 && !this.plantTurfDone) {
          this.plantTurfDone = true;
          for (let i = 0; i < 4; i++) {
            this.particles.push({
              x: plant.x + (Math.random() - 0.5) * 0.18,
              y: 0.03,
              z: plant.z + (Math.random() - 0.5) * 0.14,
              vx: (Math.random() - 0.5) * 1.4,
              vy: 0.7 + Math.random() * 0.9,
              vz: 0.6 + Math.random() * 0.9,
              color: i % 2 === 0 ? '#5c4033' : '#2e7d32',
              size: 2.5,
              life: 0,
              maxLife: 0.34,
            });
          }
        }
      }

      if (this.phaseTimer >= strikeEnd && !this.strikerHasKicked) {
        this.launchBall();
        this.emitHud();
      }
    }

    if (this.phase === 'ball_flight') {
      this.phaseTimer += clampedDt;
      this.strikerProgress = Math.min(
        1.45,
        this.strikerProgress + clampedDt * 1.4
      );
      this.strikerStrikeSwing = Math.min(1, this.strikerStrikeSwing + clampedDt * 4.5);

      // Wall defenders leap!
      if (this.wallPositions.length > 0) {
        const jumpP = Math.min(1, this.phaseTimer / 0.65);
        this.wallJumpY = Math.sin(jumpP * Math.PI) * 0.55;
      }

      // AI keeper reaction in shoot mode
      if (
        this.role === 'shoot' &&
        !this.aiKeeperReacted &&
        this.phaseTimer >= this.aiKeeperReactionDelay
      ) {
        this.aiKeeperReacted = true;
        this.applyKeeperDive(this.aiKeeperPlannedDive);
      }

      if (this.keeperDiveDir) {
        const diveRate =
          this.role === 'save' ? 2.68 * this.keeperSpeedMult : 2.68;
        this.keeperDiveProgress = Math.min(
          1,
          this.keeperDiveProgress + clampedDt * diveRate
        );
        const p = this.keeperDiveProgress;
        const horizEase = 1 - Math.pow(1 - p, 2.55);
        this.keeperPos.x =
          this.keeperDiveStartX +
          (this.keeperTarget.x - this.keeperDiveStartX) * horizEase;
        const arc =
          this.keeperDiveDir === 'center'
            ? Math.sin(p * Math.PI)
            : Math.sin(Math.pow(p, 0.82) * Math.PI);
        this.keeperPos.y = Math.max(0, this.keeperDiveApexY * arc);
        this.keeperPos.z = this.keeperTarget.z;
        if (
          this.keeperDiveDir !== 'center' &&
          p >= 0.74 &&
          this.keeperPos.y < 0.3 &&
          !this.keeperSlideTurfDone
        ) {
          this.keeperSlideTurfDone = true;
          const slideSign = Math.sign(this.keeperTarget.x - this.keeperDiveStartX || 1);
          for (let i = 0; i < 6; i++) {
            this.particles.push({
              x: this.keeperPos.x + (Math.random() - 0.5) * 0.35,
              y: 0.04,
              z: this.keeperPos.z + (Math.random() - 0.5) * 0.2,
              vx: slideSign * (0.9 + Math.random() * 1.4),
              vy: 0.6 + Math.random() * 1.1,
              vz: (Math.random() - 0.5) * 0.8,
              color: i % 2 === 0 ? '#2e7d32' : '#5c4033',
              size: 2.8,
              life: 0,
              maxLife: 0.4,
            });
          }
        }
      }

      const substeps = 6;
      const subDt = clampedDt / substeps;
      for (let s = 0; s < substeps; s++) {
        this.stepBallPhysics(subDt);
      }

      this.ballTrail.push({ ...this.ballPos });
      if (this.ballTrail.length > 14) this.ballTrail.shift();

      const camBase = this.getDefaultCam();
      const progress = Math.max(
        0,
        Math.min(1, (this.spotPos.z - this.ballPos.z) / Math.max(1, this.spotPos.z))
      );
      const flightBasePos = {
        x: camBase.pos.x + (this.ballPos.x - camBase.pos.x) * 0.14,
        y: camBase.pos.y,
        z: camBase.pos.z - progress * 1.15,
      };
      const flightBaseLook = {
        x: camBase.look.x + this.ballPos.x * 0.18,
        y: camBase.look.y,
        z: camBase.look.z,
      };
      const shiftedFlight = this.applyFreeLookToBase(flightBasePos, flightBaseLook);
      this.cameraPos = shiftedFlight.pos;
      this.cameraLook = shiftedFlight.look;

      if (
        !this.shotResolved &&
        (this.ballPos.z < -GOAL_DEPTH - 2.1 ||
          this.phaseTimer > 2.6 ||
          (this.ballVel.z > 0.5 && this.ballPos.z > Math.max(4.2, this.spotPos.z * 0.7)))
      ) {
        this.resolveShot(
          this.hitWoodworkThisShot ? 'woodwork' : this.shotOutcome ?? 'missed',
          0
        );
      }
    }

    if (this.phase === 'result') {
      this.phaseTimer += clampedDt;
      this.wallJumpY = Math.max(0, this.wallJumpY - clampedDt * 2.2);
      this.stepBallPhysics(clampedDt * 0.7);
      if (this.keeperDiveDir) {
        this.keeperDiveProgress = Math.min(
          1,
          this.keeperDiveProgress + clampedDt * 1.65
        );
        const p = this.keeperDiveProgress;
        const slideEase = 1 - Math.pow(1 - p, 2.4);
        this.keeperPos.x =
          this.keeperDiveStartX +
          (this.keeperTarget.x - this.keeperDiveStartX) * slideEase;
        const smoothArcY =
          p < 1
            ? this.keeperDiveApexY *
              Math.sin(
                (this.keeperDiveDir === 'center' ? p : Math.pow(p, 0.82)) *
                  Math.PI
              )
            : 0;
        this.keeperPos.y = Math.max(
          0,
          this.keeperPos.y + (smoothArcY - this.keeperPos.y) * Math.min(1, clampedDt * 14)
        );
      }

      const waitDur =
        this.mode === 'timed_targets' ? 0.68 : this.mode === 'daily' ? 1.55 : 1.9;
      if (this.phaseTimer >= waitDur) {
        const check = this.evaluateMatchEnd();
        if (check.ended && check.winner) {
          if (
            this.mode === 'daily' &&
            check.winner === 'ai'
          ) {
            this.finishMatch('ai');
          } else {
            this.startWinningCelebration(check.winner);
          }
        } else if (this.mode === 'timed_targets') {
          this.round++;
          this.resetTurnEntities();
        } else {
          this.phase = 'huddle';
          this.phaseTimer = 0;
          this.emitHud();
        }
      }
    }

    // Match-Winning Corner Flag Celebration (>=5.5s with iconic poses)
    if (this.phase === 'winning_celebration') {
      this.phaseTimer += clampedDt;
      const dur = 5.5;
      const p = Math.min(1, this.phaseTimer / dur);
      const winner = this.matchWinner || 'player';
      const cornerX = winner === 'player' ? -14.8 : 14.8;
      const cornerZ = 1.2;

      const strikerWon = (this.role === 'shoot') === (winner === 'player');
      const plantOrigin = this.computeStrikerSpotOffset(0.34, 0.24);
      if (strikerWon) {
        const runEase = 1 - Math.pow(1 - Math.min(1, p * 2.0), 2);
        this.strikerKickCycle += clampedDt * 12.5;
        this.strikerPos = {
          x: plantOrigin.x + (cornerX - plantOrigin.x) * runEase,
          y: 0,
          z: plantOrigin.z + (cornerZ - plantOrigin.z) * runEase,
        };
        // Ground defeated keeper cleanly on turf (prevent mid-air float from preceding dive)
        this.keeperPos.y = 0;
      } else {
        const gkEase = 1 - Math.pow(1 - Math.min(1, p * 1.1), 2);
        this.keeperPos.x =
          this.keeperPos.x +
          (cornerX * 0.86 - this.keeperPos.x) * Math.min(1, clampedDt * 3.2);
        this.keeperPos.z = 0.2 + (cornerZ + 0.9 - 0.2) * gkEase;
        this.keeperPos.y = Math.abs(Math.sin(p * Math.PI * 5)) * 0.28;
        this.strikerPos.y = 0;
      }

      const camEase = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const targetCamX = cornerX * 0.52;
      const targetCamY = 2.65;
      const targetCamZ = 10.6;
      this.cameraPos.x += (targetCamX - this.cameraPos.x) * Math.min(1, clampedDt * 3.8);
      this.cameraPos.y += (targetCamY - this.cameraPos.y) * Math.min(1, clampedDt * 3.8);
      this.cameraPos.z += (targetCamZ - this.cameraPos.z) * Math.min(1, clampedDt * 3.8);
      this.cameraLook.x +=
        (cornerX * 0.85 * camEase - this.cameraLook.x) * Math.min(1, clampedDt * 4.2);
      this.cameraLook.y += (0.85 - this.cameraLook.y) * Math.min(1, clampedDt * 4.2);
      this.cameraLook.z += (cornerZ - this.cameraLook.z) * Math.min(1, clampedDt * 4.2);

      if (this.phaseTimer >= dur) {
        this.finishMatch(this.matchWinner);
      }
      return;
    }

    // Between-kicks Huddle
    if (this.phase === 'huddle') {
      this.phaseTimer += clampedDt;
      const camBase = this.getDefaultCam();
      const t = Math.min(1, this.phaseTimer / 0.65);
      const ease = 1 - Math.pow(1 - t, 2);
      this.cameraPos.x = camBase.pos.x * (1 - ease);
      this.cameraPos.y = camBase.pos.y + 1.45 * ease;
      this.cameraPos.z = camBase.pos.z + 10.5 * ease;
      this.cameraLook.x = 0;
      this.cameraLook.y = 1.1;
      this.cameraLook.z = camBase.look.z + 15.5 * ease;

      if (this.phaseTimer >= 1.55 && this.fadeDir === 'none') {
        this.startFadeToNextTurn();
      }
    }
  }

  private stepBallPhysics(dt: number) {
    const g = 9.81;
    const magnusFactor = 0.052;

    this.ballVel.x +=
      (magnusFactor * (this.ballSpin.y / 3.3) * -this.ballVel.z + this.windForceX) *
      dt;
    this.ballVel.y -= g * dt;

    const dragCoeff = this.weather === 'rain' ? 0.015 : 0.022;
    const airDrag = Math.max(0.92, 1 - dragCoeff * dt);
    this.ballVel.x *= airDrag;
    this.ballVel.z *= airDrag;

    this.ballPos.x += this.ballVel.x * dt;
    this.ballPos.y += this.ballVel.y * dt;
    this.ballPos.z += this.ballVel.z * dt;

    this.ballRot.x += this.ballSpin.x * dt;
    this.ballRot.y += this.ballSpin.y * dt;
    this.ballRot.z += this.ballSpin.z * dt;

    if (this.ballPos.y < BALL_RADIUS) {
      this.ballPos.y = BALL_RADIUS;
      const bounceRestitution =
        this.weather === 'rain' ? 0.39 : this.weather === 'snow' ? 0.35 : 0.46;
      const groundSlideFriction = this.weather === 'rain' ? 0.94 : 0.85;
      this.ballVel.y = -this.ballVel.y * bounceRestitution;
      this.ballVel.x *= groundSlideFriction;
      this.ballVel.z *= groundSlideFriction;
      this.ballSpin.x *= 0.8;
      this.ballSpin.y *= 0.8;
    }

    // Free-Kick Jumping Wall Collision
    if (
      !this.shotResolved &&
      !this.hitWallThisShot &&
      this.wallPositions.length > 0 &&
      this.ballVel.z < 0
    ) {
      for (const wp of this.wallPositions) {
        const dWall = Math.hypot(this.ballPos.x - wp.x, this.ballPos.z - wp.z);
        if (
          dWall < 0.34 + BALL_RADIUS &&
          this.ballPos.y >= this.wallJumpY &&
          this.ballPos.y <= this.wallJumpY + 1.88
        ) {
          this.hitWallThisShot = true;
          this.ballVel.z = Math.abs(this.ballVel.z) * 0.44 + 2.2;
          this.ballVel.x += (this.ballPos.x - wp.x) * 4.8;
          this.ballVel.y = Math.max(1.8, this.ballVel.y * 0.4 + 2.0);
          soundEngine.playSave();
          this.triggerShake(0.22, 6);
          this.resolveShot('saved', 55);
          return;
        }
      }
    }

    // Timed Targets Hit Check
    if (
      !this.shotResolved &&
      this.mode === 'timed_targets' &&
      this.ballPos.z <= 0.35 &&
      this.ballPos.z >= -0.95
    ) {
      for (const tgt of this.activeTargets) {
        const dTarget = Math.hypot(this.ballPos.x - tgt.x, this.ballPos.y - tgt.y);
        if (dTarget <= tgt.radius + BALL_RADIUS + 0.14) {
          this.hitTargetThisShot = true;
          this.targetHitsCount += 1;
          for (let i = 0; i < 20; i++) {
            this.particles.push({
              x: tgt.x,
              y: tgt.y,
              z: 0,
              vx: (Math.random() - 0.5) * 6,
              vy: 1.5 + Math.random() * 4.5,
              vz: (Math.random() - 0.5) * 3,
              color: i % 2 === 0 ? '#22d3ee' : '#facc15',
              size: 4,
              life: 0,
              maxLife: 0.75,
            });
          }
          this.respawnTarget(tgt.id);
          this.resolveShot('goal', 0);
          return;
        }
      }
    }

    // Goalposts & Crossbar collision
    const postR = 0.068 + BALL_RADIUS;
    if (Math.abs(this.ballPos.z) < postR && !this.hitGoalNetThisShot) {
      const dLeft = Math.hypot(this.ballPos.x + GOAL_HALF_W, this.ballPos.z);
      if (dLeft < postR && this.ballPos.y <= GOAL_H + postR) {
        this.bounceOffPost(-GOAL_HALF_W, 0);
      }
      const dRight = Math.hypot(this.ballPos.x - GOAL_HALF_W, this.ballPos.z);
      if (dRight < postR && this.ballPos.y <= GOAL_H + postR) {
        this.bounceOffPost(GOAL_HALF_W, 0);
      }
      if (Math.abs(this.ballPos.x) <= GOAL_HALF_W + postR) {
        const dBar = Math.hypot(this.ballPos.y - GOAL_H, this.ballPos.z);
        if (dBar < postR) {
          const ny = (this.ballPos.y - GOAL_H) / (dBar || 1);
          const nz = this.ballPos.z / (dBar || 1);
          const dot = this.ballVel.y * ny + this.ballVel.z * nz;
          if (dot < 0) {
            this.ballVel.y = (this.ballVel.y - 2 * dot * ny) * 0.74;
            this.ballVel.z = (this.ballVel.z - 2 * dot * nz) * 0.74;
            this.ballPos.y = GOAL_H + ny * (postR + 0.01);
            this.ballPos.z = nz * (postR + 0.01);
            this.onWoodworkHit();
          }
        }
      }
    }

    // Goalkeeper Glove Collision
    if (
      !this.shotResolved &&
      this.mode !== 'timed_targets' &&
      this.ballVel.z < 0 &&
      this.ballPos.z <= 0.58 &&
      this.ballPos.z >= -0.15
    ) {
      let gloveOffsetX = 0;
      let gloveOffsetY = 0.9;
      if (this.keeperDiveDir) {
        const dxTarget = this.keeperTarget.x - this.keeperDiveStartX;
        const p = Math.min(1, this.keeperDiveProgress);
        if (this.keeperDiveDir === 'center' && Math.abs(dxTarget) < 0.75) {
          gloveOffsetX = dxTarget * 0.35;
          gloveOffsetY = this.keeperTarget.y > 1.25 ? 1.15 : 0.72;
        } else {
          gloveOffsetX = Math.sign(dxTarget || -1) * 0.48 * p;
          gloveOffsetY =
            this.keeperTarget.y > 1.1
              ? 0.94
              : this.keeperTarget.y > 0.65
              ? 0.72
              : 0.46;
        }
      }
      const kCenterX = this.keeperPos.x + gloveOffsetX;
      const kCenterY = this.keeperPos.y + gloveOffsetY;
      const gkBonus =
        this.role === 'save' ? this.playerStrength * 0.1 : 0;
      const reachX =
        (this.keeperDiveDir && this.keeperDiveDir !== 'center' ? 0.98 : 0.72) +
        gkBonus;
      const reachY = 0.98 + gkBonus * 0.5;
      const dx = (this.ballPos.x - kCenterX) / reachX;
      const dy = (this.ballPos.y - kCenterY) / reachY;
      if (dx * dx + dy * dy <= 1.0) {
        const cornerDist = Math.abs(this.ballPos.x) * 14;
        const heightBonus = this.ballPos.y > 1.3 ? 12 : 4;
        const saveQuality = Math.min(
          99,
          Math.round(
            48 +
              cornerDist +
              heightBonus +
              this.opponentStrength * 14
          )
        );
        const deflectSign =
          Math.abs(this.ballPos.x - kCenterX) > 0.06
            ? Math.sign(this.ballPos.x - kCenterX)
            : Math.sign(this.ballPos.x || (Math.random() < 0.5 ? -1 : 1));
        this.ballPos.z = Math.max(this.ballPos.z, 0.54);
        this.ballVel.z = Math.max(4.6, Math.abs(this.ballVel.z) * 0.45 + 2.9);
        this.ballVel.x =
          deflectSign * (3.6 + Math.min(4.5, Math.abs(this.ballPos.x - kCenterX) * 4.4));
        this.ballVel.y = Math.max(2.4, Math.abs(this.ballVel.y) * 0.42 + 2.3);
        this.ballSpin.y *= -0.5;
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            x: this.ballPos.x,
            y: Math.max(0.15, this.ballPos.y),
            z: this.ballPos.z,
            vx: (Math.random() - 0.5) * 4.5 + deflectSign * 1.4,
            vy: 0.8 + Math.random() * 2.5,
            vz: 1.0 + Math.random() * 2.8,
            color: i % 2 === 0 ? '#f8fafc' : '#38bdf8',
            size: 3,
            life: 0,
            maxLife: 0.36,
          });
        }
        soundEngine.playSave();
        this.triggerShake(0.2, 5);
        this.resolveShot('saved', saveQuality);
        return;
      }
    }

    if (
      !this.shotResolved &&
      this.ballPos.z < -BALL_RADIUS &&
      Math.abs(this.ballPos.x) < GOAL_HALF_W - 0.05 &&
      this.ballPos.y < GOAL_H - 0.04
    ) {
      if (this.mode === 'timed_targets' && !this.hitTargetThisShot) {
        this.resolveShot('missed', 0);
      } else {
        this.resolveShot('goal', 0);
      }
    }

    if (
      Math.abs(this.ballPos.x) <= GOAL_HALF_W &&
      this.ballPos.y <= GOAL_H &&
      this.ballPos.z < 0
    ) {
      const netPlaneZ = -GOAL_DEPTH + BALL_RADIUS;
      if (this.ballPos.z <= netPlaneZ) {
        if (!this.hitGoalNetThisShot) {
          this.hitGoalNetThisShot = true;
          this.impulseNet(
            this.ballPos.x,
            this.ballPos.y,
            Math.max(12, Math.abs(this.ballVel.z))
          );
        } else {
          this.impulseNet(
            this.ballPos.x,
            this.ballPos.y,
            Math.abs(this.ballVel.z) * 0.28
          );
        }

        const penetration = netPlaneZ - this.ballPos.z;
        const maxPocket = 0.85;
        if (this.ballVel.z < 0) {
          this.ballVel.z += Math.min(34, 14 + penetration * 36) * dt * 7.5;
          if (this.ballVel.z > -0.5) {
            this.ballVel.z = 0.48;
          }
        }
        if (this.ballPos.z < netPlaneZ - maxPocket) {
          this.ballPos.z = netPlaneZ - maxPocket;
          this.ballVel.z = Math.min(0.85, Math.abs(this.ballVel.z) * 0.04 + 0.35);
        }
        this.ballVel.x *= Math.pow(0.16, dt * 3.5);
        this.ballVel.y = Math.min(this.ballVel.y, 0.5) * Math.pow(0.24, dt * 3.2);
      }

      // Keep scored ball naturally resting inside the goal net pocket instead of rolling back onto the pitch
      if (this.hitGoalNetThisShot) {
        const settleDamp = Math.pow(0.22, dt * 2.4);
        this.ballVel.x *= settleDamp;
        if (this.ballVel.z > 0) {
          this.ballVel.z *= Math.pow(0.15, dt * 3.2);
        }
        if (this.ballPos.z > -0.25 && this.ballVel.z > 0) {
          this.ballVel.z = -0.08;
        }
      }

      if (Math.abs(this.ballPos.x) >= GOAL_HALF_W - BALL_RADIUS) {
        this.ballPos.x =
          Math.sign(this.ballPos.x) * (GOAL_HALF_W - BALL_RADIUS);
        this.ballVel.x = -this.ballVel.x * 0.22;
      }
      if (this.ballPos.y >= GOAL_H - BALL_RADIUS) {
        this.ballPos.y = GOAL_H - BALL_RADIUS;
        this.ballVel.y = -this.ballVel.y * 0.22;
      }
    }
  }

  private bounceOffPost(postX: number, postZ: number) {
    const dx = this.ballPos.x - postX;
    const dz = this.ballPos.z - postZ;
    const d = Math.hypot(dx, dz) || 1;
    const nx = dx / d;
    const nz = dz / d;
    const dot = this.ballVel.x * nx + this.ballVel.z * nz;
    if (dot < 0) {
      this.ballVel.x = (this.ballVel.x - 2 * dot * nx) * 0.72;
      this.ballVel.z = (this.ballVel.z - 2 * dot * nz) * 0.72;
      this.onWoodworkHit();
    }
  }

  private onWoodworkHit() {
    if (this.hitWoodworkThisShot) return;
    this.hitWoodworkThisShot = true;
    soundEngine.playCrossbar();
    this.triggerShake(0.28, 9);
    if (this.mode === 'crossbar' && !this.shotResolved) {
      this.crossbarHitsCount += 1;
      this.resolveShot('woodwork', 0);
    }
  }

  private impulseNet(wx: number, wy: number, impactSpeed: number) {
    const radius = 3.8;
    const force = Math.min(44, Math.max(14, impactSpeed * 1.15));
    for (const node of this.netNodes) {
      const dx = node.baseX - wx;
      const dy = node.baseY - wy;
      const dist = Math.hypot(dx, dy);
      if (dist < radius) {
        const falloff = Math.pow(1 - dist / radius, 1.15);
        node.velZ -= force * falloff * 2.15;
        if (dist > 0.08) {
          node.velX -= (dx / dist) * force * falloff * 0.65;
          node.velY -= (dy / dist) * force * falloff * 0.6;
        }
      }
    }
  }

  private triggerShake(duration: number, intensity: number) {
    this.shakeTime = duration;
    this.shakeIntensity = intensity;
  }

  private resolveShot(outcome: ShotOutcome, saveQuality: number) {
    if (this.shotResolved) return;
    this.shotResolved = true;
    const effectiveOutcome: ShotOutcome =
      this.mode === 'crossbar' && this.hitWoodworkThisShot ? 'woodwork' : outcome;
    this.shotOutcome = effectiveOutcome;
    this.preselectedDive = null;
    this.phase = 'result';
    this.phaseTimer = 0;

    const isMyTeam = this.role === 'shoot';
    const teamTag = isMyTeam
      ? this.lang === 'ar'
        ? '(فريقك)'
        : '(Your Team)'
      : this.lang === 'ar'
      ? '(الخصم)'
      : '(Opponent)';
    const bannerTone = isMyTeam ? 'blue' : 'red';

    const shootingClub = isMyTeam ? this.playerClub : this.opponentClub;
    const defendingClub = isMyTeam ? this.opponentClub : this.playerClub;
    const shootingClubName =
      this.lang === 'ar' ? shootingClub.nameAr : shootingClub.nameEn;
    const defendingClubName =
      this.lang === 'ar' ? defendingClub.nameAr : defendingClub.nameEn;

    if (this.mode === 'crossbar' && effectiveOutcome === 'woodwork') {
      this.playerReaction = 'celebrate';
      this.keeperReaction = 'disappointed';
      this.crowdExcitement = 1.0;
      this.banner = {
        text: this.texts.crossbarHitBanner || 'CROSSBAR HIT! 🎯',
        subtext: `${this.playerScore + 1} / 2`,
        tone: 'gold',
      };
    } else if (this.mode === 'timed_targets' && this.hitTargetThisShot) {
      this.playerReaction = 'celebrate';
      this.keeperReaction = 'disappointed';
      soundEngine.playGoal();
      this.crowdExcitement = 0.95;
      this.banner = {
        text: this.texts.targetHitBanner || 'TARGET HIT! 🎯',
        subtext: `${this.playerScore + 1} / 4`,
        tone: 'gold',
      };
    } else if (this.hitWallThisShot) {
      this.playerReaction = 'disappointed';
      this.keeperReaction = 'celebrate';
      this.banner = {
        text: this.texts.savedBanner || 'BLOCKED!',
        subtext: this.texts.wallBlockedBanner || 'Blocked by the Wall!',
        tone: 'red',
      };
    } else if (effectiveOutcome === 'goal') {
      this.playerReaction = 'celebrate';
      this.keeperReaction = 'disappointed';
      if (isMyTeam && this.isPlayerKickTurn) {
        this.matchGoalsByPlayer += 1;
      }

      soundEngine.playGoal();
      soundEngine.announceGoal(this.activeTakerName, shootingClubName, this.lang);
      this.triggerShake(0.36, 11);
      this.crowdExcitement = 1.0;

      for (let i = 0; i < 28; i++) {
        this.particles.push({
          x: this.ballPos.x,
          y: Math.max(0.5, this.ballPos.y),
          z: -0.6,
          vx: (Math.random() - 0.5) * 6.5,
          vy: 2.2 + Math.random() * 5.2,
          vz: (Math.random() - 0.5) * 3.4,
          color: i % 2 === 0 ? '#f4ce65' : '#ffffff',
          size: 4 + Math.random() * 3,
          life: 0,
          maxLife: 1.15,
        });
      }

      const soloMode = !this.isTwoSidedShootout();
      this.banner = {
        text: this.texts.goalBanner || 'GOAL!',
        subtext: soloMode
          ? this.texts.goalSub ||
            (this.lang === 'ar'
              ? 'هدف رائع في الشباك!'
              : 'Clinical finish into the net!')
          : this.lang === 'ar'
          ? `فريق ${shootingClubName} ${teamTag} سجل هدفاً!`
          : `${shootingClubName} ${teamTag} scored a goal!`,
        tone: bannerTone,
      };
    } else if (effectiveOutcome === 'saved') {
      this.playerReaction = 'disappointed';
      this.keeperReaction = 'celebrate';
      soundEngine.announceSave(this.lang);
      if (!isMyTeam) {
        this.matchSavesByPlayer += 1;
        this.matchBestSaveScore = Math.max(
          this.matchBestSaveScore,
          saveQuality
        );
      }

      const soloMode = !this.isTwoSidedShootout();
      this.crowdExcitement = 0.72;
      this.banner = {
        text: this.texts.savedBanner || 'SAVED!',
        subtext: soloMode
          ? isMyTeam
            ? this.texts.aiSavedSub ||
              (this.lang === 'ar' ? 'الحارس أنقذ الكرة!' : 'Keeper saved the shot!')
            : this.texts.savedSub ||
              (this.lang === 'ar' ? 'تصدي بطولي رائع!' : 'Brilliant diving save!')
          : this.lang === 'ar'
          ? `تصدي رائع من حارس ${defendingClubName}!`
          : `Brilliant save by ${defendingClubName} GK!`,
        tone: isMyTeam ? 'red' : 'emerald',
      };
    } else {
      const soloMode = !this.isTwoSidedShootout();
      this.playerReaction = 'disappointed';
      this.keeperReaction = 'celebrate';
      soundEngine.playMiss();
      soundEngine.announceMiss(this.lang);
      this.banner = {
        text: this.hitWoodworkThisShot
          ? this.texts.woodworkBanner || 'CROSSBAR!'
          : this.texts.missedBanner || 'MISS!',
        subtext: soloMode
          ? this.hitWoodworkThisShot
            ? this.texts.woodworkSub ||
              (this.lang === 'ar' ? 'ارتطمت الكرة بالعارضة!' : 'Off the woodwork!')
            : this.texts.missedSub ||
              (this.lang === 'ar' ? 'خرجت الكرة عن المرمى!' : 'Off target!')
          : this.lang === 'ar'
          ? `فريق ${shootingClubName} ${teamTag} أهدر الركلة!`
          : `${shootingClubName} ${teamTag} missed!`,
        tone: bannerTone,
      };
    }

    // Scoring updates per GameMode
    const idx = this.round - 1;
    if (this.isTwoSidedShootout()) {
      if (this.role === 'shoot') {
        if (idx < this.playerHistory.length) {
          this.playerHistory[idx] = effectiveOutcome === 'goal' ? 'goal' : 'miss';
        }
        if (effectiveOutcome === 'goal') this.playerScore++;
      } else {
        if (idx < this.aiHistory.length) {
          this.aiHistory[idx] = effectiveOutcome === 'goal' ? 'goal' : 'miss';
        }
        if (effectiveOutcome === 'goal') this.aiScore++;
      }
    } else if (this.mode === 'daily') {
      if (effectiveOutcome === 'goal') {
        this.playerScore = 1;
        this.playerHistory[0] = 'goal';
        this.streakCount++;
      } else {
        this.aiScore = 1;
        this.playerHistory[0] = 'miss';
        this.streakCount = 0;
      }
    } else if (this.mode === 'freekick') {
      const scored = effectiveOutcome === 'goal';
      if (idx < this.playerHistory.length) {
        this.playerHistory[idx] = scored ? 'goal' : 'miss';
      }
      if (scored) {
        this.playerScore++;
        this.streakCount++;
      } else {
        this.aiScore++;
        this.streakCount = 0;
      }
    } else if (this.mode === 'crossbar') {
      const hitBar = effectiveOutcome === 'woodwork';
      if (idx < this.playerHistory.length) {
        this.playerHistory[idx] = hitBar ? 'goal' : 'miss';
      }
      if (hitBar) {
        this.playerScore++;
        this.streakCount++;
      } else {
        this.aiScore++;
        this.streakCount = 0;
      }
    } else if (this.mode === 'timed_targets') {
      if (this.hitTargetThisShot) {
        this.playerScore++;
        this.streakCount++;
      } else {
        this.streakCount = 0;
      }
    } else if (this.mode === 'keeper_duel') {
      const saved = effectiveOutcome === 'saved';
      if (idx < this.playerHistory.length) {
        this.playerHistory[idx] = saved ? 'goal' : 'miss';
      }
      if (saved) {
        this.playerScore++;
        this.streakCount++;
      } else {
        this.aiScore++;
        this.streakCount = 0;
      }
    }

    const matchCheck = this.evaluateMatchEnd();
    if (this.onMatchRecordCallback) {
      const earned = this.onMatchRecordCallback(
        effectiveOutcome,
        this.role,
        matchCheck.ended,
        matchCheck.winner,
        this.streakCount,
        this.isPlayerKickTurn,
        saveQuality
      );
      this.coinsEarnedThisMatch += earned;
    }

    this.emitHud();
  }

  private evaluateMatchEnd(): {
    ended: boolean;
    winner: 'player' | 'ai' | null;
  } {
    if (this.mode === 'daily') {
      return {
        ended: true,
        winner: this.playerScore >= 1 ? 'player' : 'ai',
      };
    }

    if (this.mode === 'freekick') {
      if (this.playerScore >= 2) return { ended: true, winner: 'player' };
      if (this.round >= this.totalRounds) {
        return {
          ended: true,
          winner: this.playerScore >= 2 ? 'player' : 'ai',
        };
      }
      return { ended: false, winner: null };
    }

    if (this.mode === 'crossbar') {
      if (this.playerScore >= 2) return { ended: true, winner: 'player' };
      if (this.round >= this.totalRounds) {
        return {
          ended: true,
          winner: this.playerScore >= 2 ? 'player' : 'ai',
        };
      }
      return { ended: false, winner: null };
    }

    if (this.mode === 'timed_targets') {
      if (this.playerScore >= 4) return { ended: true, winner: 'player' };
      if (this.challengeTimeLeft <= 0) {
        return {
          ended: true,
          winner: this.playerScore >= 4 ? 'player' : 'ai',
        };
      }
      return { ended: false, winner: null };
    }

    if (this.mode === 'keeper_duel') {
      if (this.playerScore >= 3) return { ended: true, winner: 'player' };
      if (this.round >= this.totalRounds) {
        return {
          ended: true,
          winner: this.playerScore >= 3 ? 'player' : 'ai',
        };
      }
      return { ended: false, winner: null };
    }

    // Two-sided Shootout / Cup / Clutch Blitz
    const total = this.totalRounds;
    if (this.round <= total) {
      const playerKicksTaken = this.round;
      const aiKicksTaken = this.role === 'shoot' ? this.round - 1 : this.round;
      const playerRemaining = total - playerKicksTaken;
      const aiRemaining = total - aiKicksTaken;

      if (this.playerScore > this.aiScore + aiRemaining) {
        return { ended: true, winner: 'player' };
      }
      if (this.aiScore > this.playerScore + playerRemaining) {
        return { ended: true, winner: 'ai' };
      }
      if (this.round === total && this.role === 'save') {
        if (this.playerScore > this.aiScore) {
          return { ended: true, winner: 'player' };
        }
        if (this.aiScore > this.playerScore) {
          return { ended: true, winner: 'ai' };
        }
        this.isSuddenDeath = true;
      }
    } else {
      if (this.role === 'save') {
        if (this.playerScore > this.aiScore) {
          return { ended: true, winner: 'player' };
        }
        if (this.aiScore > this.playerScore) {
          return { ended: true, winner: 'ai' };
        }
      }
    }
    return { ended: false, winner: null };
  }

  private startWinningCelebration(winner: 'player' | 'ai') {
    this.matchWinner = winner;
    const styles: ('siuuu' | 'messi' | 'salah')[] = ['siuuu', 'messi', 'salah'];
    this.celebrationStyle = styles[Math.floor(Math.random() * styles.length)];
    this.phase = 'winning_celebration';
    this.phaseTimer = 0;
    this.crowdExcitement = 1.0;
    soundEngine.playVictory();
    soundEngine.playCrowdCheerBurst(1.25);

    const winClub = winner === 'player' ? this.playerClub : this.opponentClub;
    const winClubName = this.lang === 'ar' ? winClub.nameAr : winClub.nameEn;

    this.banner = {
      text:
        winner === 'player'
          ? this.texts.winningCelebrationTitle ||
            (this.lang === 'ar'
              ? 'احتفالية الفوز عند الراية الركنية!'
              : 'CORNER FLAG CELEBRATION!')
          : this.texts.defeat || (this.lang === 'ar' ? 'انتهت المباراة' : 'Match Over'),
      subtext:
        this.lang === 'ar'
          ? `فريق ${winClubName} يحتفل بالانتصار!`
          : `${winClubName} celebrates victory!`,
      tone: winner === 'player' ? 'gold' : 'red',
    };
    this.emitHud();
  }

  private finishMatch(winner: 'player' | 'ai' | null) {
    this.matchWinner = winner;
    this.phase = 'match_over';
    if (winner === 'player') {
      this.winBonusAwarded =
        this.mode === 'daily' ? 10_000 : WIN_MATCH_BONUS_COINS;
      window.setTimeout(() => soundEngine.playCoin(), 240);
    }
    this.emitHud();
  }

  private startFadeToNextTurn() {
    const check = this.evaluateMatchEnd();
    if (check.ended && check.winner) {
      this.startWinningCelebration(check.winner);
      return;
    }

    this.phase = 'fading';
    this.fadeDir = 'out';
    this.pendingActionAfterFade = () => {
      if (this.isTwoSidedShootout()) {
        if (this.role === 'shoot') {
          this.role = 'save';
        } else {
          this.role = 'shoot';
          this.round++;
        }
      } else {
        this.round++;
      }
      this.resetTurnEntities();
      soundEngine.playWhistle();
      this.emitHud();
    };
  }

  public getHudState(): MatchHudState {
    const fitness = Math.round(this.playerProfile.fitness);
    const readinessState: 'peak' | 'tired' | 'exhausted' =
      fitness < 35 || this.playerProfile.injuryStatus === 'injured'
        ? 'exhausted'
        : fitness < 60 || this.playerProfile.injuryStatus === 'minor_strain'
        ? 'tired'
        : 'peak';
    return {
      mode: this.mode,
      role: this.role,
      round: this.round,
      totalRounds: this.totalRounds,
      playerScore: this.playerScore,
      aiScore: this.aiScore,
      playerHistory: [...this.playerHistory],
      aiHistory: [...this.aiHistory],
      streakCount: this.streakCount,
      banner: this.banner,
      phase: this.phase,
      stadiumIntroStep: this.stadiumIntroStep,
      power: this.power,
      isSuddenDeath: this.isSuddenDeath,
      canControl:
        !this.paused &&
        ((this.role === 'shoot' &&
          this.isPlayerKickTurn &&
          (this.phase === 'aiming' || this.phase === 'charging')) ||
          (this.role === 'save' &&
            (this.phase === 'aiming' ||
              this.phase === 'running' ||
              this.phase === 'ball_flight'))),
      selectedDive: this.preselectedDive,
      matchWinner: this.matchWinner,
      coinsEarnedThisMatch: this.coinsEarnedThisMatch,
      winBonusAwarded: this.winBonusAwarded,
      activeTakerName: this.activeTakerName,
      activeTakerNumber: this.activeTakerNumber,
      activeTakerSlot: this.activeTakerSlot,
      playerKickSlot: this.playerKickSlot,
      isPlayerKickTurn: this.isPlayerKickTurn,
      playerRating: this.playerClub.rating,
      playerOverall: getEffectiveOverall(this.playerProfile),
      fitness,
      readinessState,
      injuryStatus: this.playerProfile.injuryStatus ?? 'healthy',
      opponentRating: this.opponentClub.rating,
      keeperName: this.keeperName,
      playerReaction: this.playerReaction,
      keeperReaction: this.keeperReaction,
      strikerLabelPos: this.strikerLabelPos,
      keeperLabelPos: this.keeperLabelPos,
      challengeTimeLeft: Math.ceil(this.challengeTimeLeft),
      freeKickLevel: this.freeKickLevel,
      freeKickHasWall: this.freeKickHasWall,
      weather: this.weather,
      cameraPanned: this.isCameraFreePanned(),
      celebrationStyle: this.celebrationStyle,
      spinChoice: this.spinChoice,
    };
  }

  private emitHud() {
    if (this.onHudChange) {
      this.onHudChange(this.getHudState());
    }
  }
}
