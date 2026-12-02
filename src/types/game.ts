export type Language = 'ar' | 'en';
export type Difficulty = 'easy' | 'pro' | 'hard';
export type GameMode =
  | 'shootout'
  | 'cup'
  | 'super_cup'
  | 'league_cup'
  | 'champions_cup'
  | 'daily'
  | 'freekick'
  | 'crossbar'
  | 'timed_targets'
  | 'keeper_duel'
  | 'clutch_match';
export type WeatherType = 'clear' | 'cold' | 'windy' | 'rain' | 'snow' | 'foggy';
export type TurnRole = 'shoot' | 'save';

export type ScreenView = 'splash' | 'menu' | 'locker' | 'playing';

export type DiveDirection =
  | 'left-high'
  | 'left-mid'
  | 'left-low'
  | 'center'
  | 'right-low'
  | 'right-mid'
  | 'right-high';

export type ShotOutcome = 'goal' | 'saved' | 'missed' | 'woodwork';

export type InjuryStatus = 'healthy' | 'minor_strain' | 'injured';

export type CupRound = 'qf' | 'sf' | 'final' | 'won' | 'eliminated';

export interface FreeKickChallengeConfig {
  level: number;
  distanceZ: number;
  offsetX: number;
  hasWall: boolean;
  kicksTotal: number;
  isCustom?: boolean;
}

export interface ChallengeLaunchConfig {
  freeKick?: FreeKickChallengeConfig;
}

export interface ClubStar {
  nameAr: string;
  nameEn: string;
  number: number;
}

export interface EgyptianClub {
  id: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  gkPrimary: string;
  gkSecondary: string;
  accent: string;
  price: number;
  tier: 'elite' | 'pro' | 'starter';
  rating: number;
  stars: ClubStar[];
}

export interface KitOption {
  id: string;
  nameAr: string;
  nameEn: string;
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  accent: string;
  price: number;
}

export interface BallOption {
  id: string;
  nameAr: string;
  nameEn: string;
  baseColor: string;
  panelColor: string;
  accentColor: string;
  price: number;
}

export interface AchievementDef {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  reward: number;
}

export interface MissionDef {
  id: string;
  scope: 'weekly' | 'seasonal';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  target: number;
  reward: number;
  metric:
    | 'weekly_goals'
    | 'weekly_saves'
    | 'weekly_wins'
    | 'weekly_challenges'
    | 'season_goals'
    | 'season_saves'
    | 'season_wins'
    | 'season_cup';
}

export interface TrophyRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  season: number;
  clubId: string;
  type:
    | 'league'
    | 'cup'
    | 'super_cup'
    | 'league_cup'
    | 'champions_cup'
    | 'golden_boot'
    | 'golden_glove'
    | 'challenge';
  earnedAt: number;
}

export interface DailyAttemptRecord {
  date: string; // YYYY-MM-DD
  scored: boolean;
  coinsAwarded: number;
  attemptedAt?: number;
}

export interface DailyRewardCycleState {
  dayIndex: number; // 0..6 active days, 7 when completed
  lastClaimAt: number | null;
  cycleCompleted: boolean;
}

export interface WeeklyStats {
  goals: number;
  saves: number;
  wins: number;
  challengesWon: number;
}

export interface ChallengeStats {
  crossbarHits: number;
  targetHits: number;
  keeperDuelWins: number;
  freeKickWins: number;
  cupTitles: number;
}

export interface ClubStandingRow {
  clubId: string;
  played: number;
  won: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface TransferOffer {
  clubId: string;
  reasonAr: string;
  reasonEn: string;
  signingBonus: number;
}

export interface SeasonRewardRecord {
  seasonNumber: number;
  rank: number;
  coins: number;
  goldenBootWinner: boolean;
  goldenBootBonus: number;
  bestSaveWinner: boolean;
  bestSaveBonus: number;
  seasonGoals: number;
  seasonSaves: number;
  divisionBefore?: 1 | 2;
  divisionAfter?: 1 | 2;
  promoted?: boolean;
  relegated?: boolean;
}

export interface LeagueSeasonState {
  seasonNumber: number;
  division: 1 | 2;
  matchesPlayed: number;
  seasonLength: number;
  schedule: [string, string][][];
  standings: ClubStandingRow[];
  pendingSeasonReward: SeasonRewardRecord | null;
  seasonGoals: number;
  seasonSaves: number;
  seasonWins: number;
  bestSaveScore: number;
  transferOffers: TransferOffer[];
  cupRound: CupRound;
  cupOpponentId: string;
  superCupStatus?: 'available' | 'won' | 'lost';
  superCupOpponentId?: string;
  leagueCupRound?: CupRound;
  leagueCupOpponentId?: string;
  championsCupRound?: CupRound;
  championsCupOpponentId?: string;
}

export interface PlayerProfile {
  overall: number; // Starts at 40, rises/falls dynamically with performance (25..99)
  shotPowerLevel: number; // Upgraded with coins (40..99)
  staminaLevel: number; // Upgraded with coins (40..99)
  fitness: number; // Current match stamina/readiness (0..100)
  injuryStatus: InjuryStatus;
  injuryMatchesRemaining: number;
}

export interface TakerLineupEntry {
  slot: number; // 1..5
  isPlayer: boolean;
  nameAr: string;
  nameEn: string;
  number: number;
  rating: number;
}

export interface BanRecord {
  code: string;
  reasonAr: string;
  reasonEn: string;
  detectedAt: number;
}

export interface SaveData {
  coins: number;
  totalGoals: number;
  totalSaves: number;
  matchesWon: number;
  matchesPlayed: number;
  bestStreak: number;
  unlockedClubs: string[];
  selectedClubId: string;
  unlockedKits: string[];
  unlockedBalls: string[];
  selectedKitId: string;
  selectedBallId: string;
  unlockedAchievements: string[];
  claimedAchievements: string[];
  weeklyPeriodKey: string;
  weeklyStats: WeeklyStats;
  claimedWeeklyMissions: string[];
  claimedSeasonalMissions: string[];
  dailyAttempt: DailyAttemptRecord | null;
  dailyRewardCycle?: DailyRewardCycleState;
  thousandsUnifiedV1?: boolean;
  freeKickLevel: number;
  challengeStats: ChallengeStats;
  trophies: TrophyRecord[];
  league: LeagueSeasonState;
  playerProfile: PlayerProfile;
  registeredPlayerName: string;
  lastRatingDelta: number;
  muted: boolean;
  musicEnabled: boolean;
  musicTrack?: 'arabic' | 'english';
  musicVolume?: number;
  language: Language;
  difficulty: Difficulty;
  nameRegistered?: boolean;
  tutorialSeen?: boolean;
  banRecord?: BanRecord | null;
  managerCareer?: import('./manager').ManagerCareerState;
  _integritySig?: string;
}

export interface KickHistoryItem {
  role: TurnRole;
  outcome: ShotOutcome;
}

export type PlayerReaction = 'none' | 'celebrate' | 'disappointed';

export interface TargetSpot {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface MatchHudState {
  mode: GameMode;
  role: TurnRole;
  round: number;
  totalRounds: number;
  playerScore: number;
  aiScore: number;
  playerHistory: ('goal' | 'miss' | 'pending')[];
  aiHistory: ('goal' | 'miss' | 'pending')[];
  streakCount: number;
  banner: {
    text: string;
    subtext: string;
    tone: 'gold' | 'emerald' | 'blue' | 'red' | 'slate';
  } | null;
  phase:
    | 'prematch_vs'
    | 'prematch_lineups'
    | 'stadium_intro'
    | 'turn_intro'
    | 'walk_up'
    | 'place_ball'
    | 'aiming'
    | 'charging'
    | 'running'
    | 'ball_flight'
    | 'result'
    | 'winning_celebration'
    | 'huddle'
    | 'fading'
    | 'match_over';
  stadiumIntroStep: 'drone' | 'midfield' | 'pickup' | null;
  power: number;
  isSuddenDeath: boolean;
  canControl: boolean;
  selectedDive: DiveDirection | null;
  matchWinner: 'player' | 'ai' | null;
  coinsEarnedThisMatch: number;
  winBonusAwarded: number;
  activeTakerName: string;
  activeTakerNumber: number;
  activeTakerSlot: number;
  playerKickSlot: number;
  isPlayerKickTurn: boolean;
  playerRating: number;
  playerOverall: number;
  fitness: number;
  readinessState?: 'peak' | 'tired' | 'exhausted';
  injuryStatus: InjuryStatus;
  opponentRating: number;
  keeperName: string;
  playerReaction: PlayerReaction;
  keeperReaction: PlayerReaction;
  strikerLabelPos: { x: number; y: number } | null;
  keeperLabelPos: { x: number; y: number } | null;
  challengeTimeLeft: number;
  freeKickLevel: number;
  freeKickHasWall: boolean;
  weather?: WeatherType;
  cameraPanned?: boolean;
  celebrationStyle?: 'siuuu' | 'messi' | 'salah';
  spinChoice?: 'none' | 'right' | 'left';
}
