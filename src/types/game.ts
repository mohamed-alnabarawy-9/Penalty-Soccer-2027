export type Language = 'ar' | 'en';
export type Difficulty = 'easy' | 'pro' | 'hard';
export type GameMode = 'shootout' | 'streak';
export type TurnRole = 'shoot' | 'save';

export type ScreenView = 'splash' | 'menu' | 'locker' | 'playing';

export type DiveDirection =
  | 'left-high'
  | 'left-low'
  | 'center'
  | 'right-low'
  | 'right-high';

export type ShotOutcome =
  | 'goal'
  | 'saved'
  | 'missed'
  | 'woodwork';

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
}

export interface LeagueSeasonState {
  seasonNumber: number;
  matchesPlayed: number;
  seasonLength: number;
  schedule: [string, string][][];
  standings: ClubStandingRow[];
  pendingSeasonReward: SeasonRewardRecord | null;
  seasonGoals: number;
  seasonSaves: number;
  bestSaveScore: number;
  transferOffers: TransferOffer[];
}

export interface PlayerProfile {
  overall: number; // Starts at 40, rises/falls dynamically with performance (25..99)
  shotPowerLevel: number; // Upgraded with coins (40..99)
  staminaLevel: number; // Upgraded with coins (40..99)
  fitness: number; // Current match stamina/readiness (0..100)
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
  league: LeagueSeasonState;
  playerProfile: PlayerProfile;
  registeredPlayerName: string;
  lastRatingDelta: number;
  muted: boolean;
  musicEnabled: boolean;
  musicVolume?: number;
  language: Language;
  difficulty: Difficulty;
  nameRegistered?: boolean;
  tutorialSeen?: boolean;
  banRecord?: BanRecord | null;
  _integritySig?: string;
}

export interface KickHistoryItem {
  role: TurnRole;
  outcome: ShotOutcome;
}

export type PlayerReaction = 'none' | 'celebrate' | 'disappointed';

export interface MatchHudState {
  mode: GameMode;
  role: TurnRole;
  round: number;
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
  opponentRating: number;
  keeperName: string;
  playerReaction: PlayerReaction;
  keeperReaction: PlayerReaction;
  strikerLabelPos: { x: number; y: number } | null;
  keeperLabelPos: { x: number; y: number } | null;
}
