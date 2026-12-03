export type ManagerPlayStyle = 'balanced' | 'defensive' | 'pressing' | 'counter';

export type ManagerPosition = 'GK' | 'DEF' | 'MID' | 'FWD';

export type ManagerCompetitionKey = 'league' | 'cup' | 'super_cup' | 'league_cup';

export type ManagerInjury = 'healthy' | 'knock' | 'injured';

export type ManagerPlayerInstruction =
  | 'default'
  | 'join_attack'
  | 'stay_back'
  | 'press_high'
  | 'tight_mark'
  | 'ease_tackles';

export type ManagerScrimmageFocus =
  | 'pressing'
  | 'shooting'
  | 'defense'
  | 'passing'
  | 'fitness';

export interface ManagerPlayerQuestion {
  id: string;
  type: 'role' | 'playtime' | 'card_caution' | 'tactics';
  promptAr: string;
  promptEn: string;
  options: {
    id: string;
    labelAr: string;
    labelEn: string;
    moraleDelta: number;
    sharpnessDelta: number;
    instruction?: ManagerPlayerInstruction;
    replyAr: string;
    replyEn: string;
  }[];
}

export interface ManagerPlayer {
  id: string;
  nameAr: string;
  nameEn: string;
  position: ManagerPosition;
  number: number;
  slotIndex: number; // 0..5 if starter, -1 if bench
  pitchX: number; // 0..100 normalized free X coordinate on 2.5D pitch
  pitchY: number; // 0..100 normalized free Y coordinate on 2.5D pitch (0=top goal, 100=own GK)
  rating: number;
  baseValue: number;
  marketValue: number;
  stamina: number; // 0..100
  sharpness: number; // 0..100
  morale: number; // 20..100
  goals: number;
  assists: number;
  formScore: number; // 1..10
  injury: ManagerInjury;
  injuryDaysLeft: number;
  yellowCard?: boolean;
  redCard?: boolean;
  starter: boolean;
  kickTaker: boolean;
  instruction: ManagerPlayerInstruction;
  aptitude: number; // 0.55..0.95 personal training growth aptitude
  pendingQuestion?: ManagerPlayerQuestion | null;
  lastReplyAr?: string;
  lastReplyEn?: string;
}

export interface ManagerBroadcastEvent {
  id: string;
  minute: number;
  half: 1 | 2;
  team: 'home' | 'away';
  type: 'goal' | 'chance' | 'save' | 'yellow' | 'red';
  playerName: string;
  textAr: string;
  textEn: string;
}

export interface ManagerTransferTarget {
  id: string;
  nameAr: string;
  nameEn: string;
  position: ManagerPosition;
  clubId: string;
  clubNameAr: string;
  clubNameEn: string;
  rating: number;
  askingPrice: number;
  desiredSalary: number;
  currentWage?: number;
  releaseClauseM?: number;
  personality: 'ambitious' | 'loyal' | 'mercenary';
}

export interface ManagerClubOffer {
  id: string;
  clubId: string;
  difficultyLabelAr: string;
  difficultyLabelEn: string;
  budgetBonus: number;
  minConfidence: number;
}

export interface ManagerMatchEvent {
  minute: number;
  type:
    | 'goal'
    | 'save'
    | 'chance'
    | 'injury'
    | 'crucial'
    | 'card'
    | 'foul'
    | 'penalty'
    | 'yellow'
    | 'red'
    | 'sub'
    | 'halftime'
    | 'stoppage';
  team: 'home' | 'away';
  textAr: string;
  textEn: string;
}

export interface ManagerPressChoice {
  id: string;
  labelAr: string;
  labelEn: string;
  spiritDelta: number;
  confidenceDelta: number;
  replyAr: string;
  replyEn: string;
}

export interface ManagerChatMessage {
  id: string;
  sender: 'manager' | 'player' | 'assistant';
  authorNameAr: string;
  authorNameEn: string;
  textAr: string;
  textEn: string;
  timestamp: number;
}

export interface ManagerCompetitionsState {
  leaguePoints: number;
  leaguePlayed: number;
  leagueWon: number;
  leagueDraw: number;
  leagueLost: number;
  leagueRank: number;
  cupStage: 'qf' | 'sf' | 'final' | 'won' | 'eliminated';
  superCupStage: 'available' | 'won' | 'lost';
  leagueCupStage: 'qf' | 'sf' | 'final' | 'won' | 'eliminated';
}

export interface ManagerPerformanceEntry {
  id: string;
  kind: 'match' | 'training';
  seasonNumber: number;
  matchday: number;
  competition?: ManagerCompetitionKey;
  opponentNameAr?: string;
  opponentNameEn?: string;
  homeScore?: number;
  awayScore?: number;
  result?: 'W' | 'D' | 'L';
  weather?: string;
  playStyle: ManagerPlayStyle;
  mvpName: string;
  teamSpiritAfter: number;
  boardConfidenceAfter: number;
  ratingScore: number;
  summaryAr: string;
  summaryEn: string;
  timestamp: number;
}

export interface ManagerLeagueRow {
  clubId: string;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface ManagerLeagueScorer {
  playerId: string;
  nameAr: string;
  nameEn: string;
  clubId: string;
  position: ManagerPosition;
  rating: number;
  goals: number;
  assists: number;
  cleanSheets: number;
}

export interface ManagerSeasonAwards {
  seasonNumber: number;
  championClubId: string;
  userRank: number;
  userPoints: number;
  userWonLeague: boolean;
  prizeCoins: number;
  bestGoalkeeper: {
    nameAr: string;
    nameEn: string;
    clubId: string;
    cleanSheets: number;
    rating: number;
  };
  bestPlayer: {
    nameAr: string;
    nameEn: string;
    clubId: string;
    rating: number;
    goals: number;
  };
  topScorer: {
    nameAr: string;
    nameEn: string;
    clubId: string;
    goals: number;
  };
  bestManager: {
    managerNameAr: string;
    managerNameEn: string;
    clubId: string;
    points: number;
    isUser: boolean;
  };
}

export interface ManagerCareerState {
  clubId: string;
  managerName: string;
  onboardingCompleted: boolean;
  passingStyle: 'mixed' | 'one_touch';
  seasonNumber: number;
  matchday: number;
  restDaysRemaining: number;
  budget: number; // Independent Manager budget (Default 500)
  teamSpirit: number; // 0..100
  boardConfidence: number; // 0..100
  playStyle: ManagerPlayStyle;
  teamMentality: 'cautious' | 'balanced' | 'attacking';
  defensiveLine: 'deep' | 'normal' | 'high';
  pressingIntensity: 'low' | 'medium' | 'gegenpress';
  pitchWidth?: 'narrow' | 'balanced' | 'wider';
  tempo?: 'calm' | 'balanced' | 'fast';
  activeCompetition: ManagerCompetitionKey;
  boardObjectiveAr: string;
  boardObjectiveEn: string;
  secretTrainingCampActive: boolean;
  secretTacticsCampActive: boolean;
  opponentAnalysisActive: boolean;
  transferWindow: 'closed' | 'summer' | 'winter';
  transfersSignedThisWindow: number;
  lastWindowClosedMatchday: number;
  scrimmageFocusType: ManagerScrimmageFocus;
  trainingNoteAr: string;
  trainingNoteEn: string;
  squad: ManagerPlayer[];
  competitions: ManagerCompetitionsState;
  trophies: string[];
  chatLog: ManagerChatMessage[];
  performanceLog: ManagerPerformanceEntry[];
  signedMarketPlayerIds?: string[];
  lastPressStatementAr?: string;
  lastPressStatementEn?: string;
  pendingClubOffer?: ManagerClubOffer | null;
  activeTraining?: { playerId: string; startedAt: number; endsAt: number } | null;
  activeTrainings?: Partial<
    Record<ManagerPosition, { playerId: string; startedAt: number; endsAt: number }>
  >;
  seasonEndedOfferUnlocked?: boolean;
  thousandsUnifiedV1?: boolean;
  leagueSchedule?: [string, string][][];
  leagueStandings?: ManagerLeagueRow[];
  leagueScorers?: ManagerLeagueScorer[];
  pendingSeasonAwards?: ManagerSeasonAwards | null;
}
