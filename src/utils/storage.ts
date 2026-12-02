import {
  ACHIEVEMENTS,
  EGYPTIAN_CLUBS,
  getEffectiveOverall,
  getSeasonRewardForRank,
  SEASON_LENGTH,
  STARTER_CLUB_IDS,
} from '../data/customization';
import {
  ClubStandingRow,
  CupRound,
  LeagueSeasonState,
  MissionDef,
  PlayerProfile,
  SaveData,
  TransferOffer,
  TrophyRecord,
} from '../types/game';
import {
  computeSaveSignature,
  createBanRecord,
  persistBanRecord,
  readShadowSnapshot,
  readSyncBanRecord,
  verifySaveIntegrity,
  writeShadowSnapshot,
} from './anticheat';

const STORAGE_KEY = 'penalty_soccer_2627_save_v1';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentWeekKey(): string {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const diffDays = Math.floor(
    (now.getTime() - startOfYear.getTime()) / 86400000
  );
  const weekNum = Math.ceil((diffDays + startOfYear.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function createInitialStandings(): ClubStandingRow[] {
  return EGYPTIAN_CLUBS.map((club) => ({
    clubId: club.id,
    played: 0,
    won: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
  }));
}

export function generateRoundRobinSchedule(): [string, string][][] {
  const ids = EGYPTIAN_CLUBS.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }

  const n = ids.length;
  const roundsCount = n - 1;
  const half = n / 2;
  const rounds: [string, string][][] = [];

  const fixed = ids[0];
  const rotating = ids.slice(1);

  for (let r = 0; r < roundsCount; r++) {
    const roundMatches: [string, string][] = [];
    const firstOpponent = rotating[0];
    roundMatches.push(
      r % 2 === 0 ? [fixed, firstOpponent] : [firstOpponent, fixed]
    );

    for (let i = 1; i < half; i++) {
      const teamA = rotating[i];
      const teamB = rotating[rotating.length - i];
      roundMatches.push((r + i) % 2 === 0 ? [teamA, teamB] : [teamB, teamA]);
    }

    rounds.push(roundMatches);
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  return rounds;
}

export function pickCupOpponent(
  playerClubId: string,
  round: CupRound,
  excludeClubId?: string
): string {
  const pool = EGYPTIAN_CLUBS.filter(
    (c) => c.id !== playerClubId && c.id !== excludeClubId
  );
  if (pool.length === 0) return EGYPTIAN_CLUBS[0].id;
  const sorted = [...pool].sort((a, b) => b.rating - a.rating);
  if (round === 'final') {
    const top = sorted.slice(0, 4);
    return top[Math.floor(Math.random() * top.length)].id;
  }
  if (round === 'sf') {
    const mid = sorted.slice(0, 8);
    return mid[Math.floor(Math.random() * mid.length)].id;
  }
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function createInitialLeagueState(
  seasonNumber = 1,
  division: 1 | 2 = 1,
  playerClubId = ''
): LeagueSeasonState {
  const cupOpponentId = pickCupOpponent(playerClubId, 'qf');
  const superCupOpponentId = pickCupOpponent(playerClubId, 'final', cupOpponentId);
  const leagueCupOpponentId = pickCupOpponent(playerClubId, 'qf', superCupOpponentId);
  const championsCupOpponentId = pickCupOpponent(playerClubId, 'qf', leagueCupOpponentId);
  return {
    seasonNumber,
    division,
    matchesPlayed: 0,
    seasonLength: SEASON_LENGTH,
    schedule: generateRoundRobinSchedule(),
    standings: createInitialStandings(),
    pendingSeasonReward: null,
    seasonGoals: 0,
    seasonSaves: 0,
    seasonWins: 0,
    bestSaveScore: 0,
    transferOffers: [],
    cupRound: 'qf',
    cupOpponentId,
    superCupStatus: 'available',
    superCupOpponentId,
    leagueCupRound: 'qf',
    leagueCupOpponentId,
    championsCupRound: 'qf',
    championsCupOpponentId,
  };
}

export function getScheduledOpponent(
  league: LeagueSeasonState,
  playerClubId: string
): string {
  const roundIdx =
    league.matchesPlayed >= league.seasonLength ? 0 : league.matchesPlayed;
  const roundFixtures = league.schedule?.[roundIdx] || [];
  const match = roundFixtures.find(
    ([a, b]) => a === playerClubId || b === playerClubId
  );
  if (match) {
    return match[0] === playerClubId ? match[1] : match[0];
  }
  const fallback = EGYPTIAN_CLUBS.find((c) => c.id !== playerClubId);
  return fallback ? fallback.id : EGYPTIAN_CLUBS[0].id;
}

export function sortStandings(rows: ClubStandingRow[]): ClubStandingRow[] {
  const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    const ratA = clubMap.get(a.clubId)?.rating ?? 60;
    const ratB = clubMap.get(b.clubId)?.rating ?? 60;
    return ratB - ratA;
  });
}

function generateTransferOffers(
  currentClubId: string,
  profile: PlayerProfile,
  rank: number,
  seasonGoals: number,
  seasonSaves: number
): TransferOffer[] {
  const perfScore =
    profile.overall +
    Math.min(18, seasonGoals * 0.9) +
    Math.min(15, seasonSaves * 1.1) +
    (rank <= 3 ? 10 : rank <= 6 ? 5 : 0);

  const candidates = EGYPTIAN_CLUBS.filter((c) => c.id !== currentClubId).filter(
    (c) => {
      if (perfScore >= 86) return c.rating >= 74;
      if (perfScore >= 72) return c.rating >= 68 && c.rating <= 82;
      if (perfScore >= 56) return c.rating >= 64 && c.rating <= 75;
      return c.rating <= 70;
    }
  );

  const sorted = [...candidates].sort((a, b) => b.rating - a.rating);
  const picks = sorted.slice(0, 4);

  return picks.map((club) => ({
    clubId: club.id,
    signingBonus: Math.round((40 + club.rating * 1.2) * 1000),
    reasonAr:
      seasonGoals >= 12
        ? `مطلوب لخط الهجوم بعد تسجيل ${seasonGoals} هدفاً في الموسم`
        : seasonSaves >= 10
        ? `تعاقد لحراسة المرمى بعد ${seasonSaves} تصدٍ مميز`
        : `عرض رسمي بناءً على مستواك (${profile.overall}) والمركز #${rank}`,
    reasonEn:
      seasonGoals >= 12
        ? `Wanted after scoring ${seasonGoals} goals this season`
        : seasonSaves >= 10
        ? `Pursued for ${seasonSaves} clutch saves this season`
        : `Official bid matching your ${profile.overall} rating & #${rank} finish`,
  }));
}

export function advanceCupMatch(
  league: LeagueSeasonState,
  playerWon: boolean,
  playerClubId: string
): { nextLeague: LeagueSeasonState; wonCupTitle: boolean } {
  if (league.cupRound === 'won' || league.cupRound === 'eliminated') {
    return { nextLeague: league, wonCupTitle: false };
  }
  if (!playerWon) {
    return {
      nextLeague: {
        ...league,
        cupRound: 'eliminated',
      },
      wonCupTitle: false,
    };
  }
  if (league.cupRound === 'qf') {
    return {
      nextLeague: {
        ...league,
        cupRound: 'sf',
        cupOpponentId: pickCupOpponent(playerClubId, 'sf', league.cupOpponentId),
      },
      wonCupTitle: false,
    };
  }
  if (league.cupRound === 'sf') {
    return {
      nextLeague: {
        ...league,
        cupRound: 'final',
        cupOpponentId: pickCupOpponent(playerClubId, 'final', league.cupOpponentId),
      },
      wonCupTitle: false,
    };
  }
  // Won Final!
  return {
    nextLeague: {
      ...league,
      cupRound: 'won',
    },
    wonCupTitle: true,
  };
}

export function advanceSuperCupMatch(
  league: LeagueSeasonState,
  playerWon: boolean
): { nextLeague: LeagueSeasonState; wonSuperCupTitle: boolean } {
  if (league.superCupStatus === 'won' || league.superCupStatus === 'lost') {
    return { nextLeague: league, wonSuperCupTitle: false };
  }
  return {
    nextLeague: {
      ...league,
      superCupStatus: playerWon ? 'won' : 'lost',
    },
    wonSuperCupTitle: playerWon,
  };
}

export function advanceLeagueCupMatch(
  league: LeagueSeasonState,
  playerWon: boolean,
  playerClubId: string
): { nextLeague: LeagueSeasonState; wonLeagueCupTitle: boolean } {
  const currentRound = league.leagueCupRound ?? 'qf';
  if (currentRound === 'won' || currentRound === 'eliminated') {
    return { nextLeague: league, wonLeagueCupTitle: false };
  }
  if (!playerWon) {
    return {
      nextLeague: {
        ...league,
        leagueCupRound: 'eliminated',
      },
      wonLeagueCupTitle: false,
    };
  }
  if (currentRound === 'qf') {
    return {
      nextLeague: {
        ...league,
        leagueCupRound: 'sf',
        leagueCupOpponentId: pickCupOpponent(playerClubId, 'sf', league.leagueCupOpponentId),
      },
      wonLeagueCupTitle: false,
    };
  }
  if (currentRound === 'sf') {
    return {
      nextLeague: {
        ...league,
        leagueCupRound: 'final',
        leagueCupOpponentId: pickCupOpponent(playerClubId, 'final', league.leagueCupOpponentId),
      },
      wonLeagueCupTitle: false,
    };
  }
  return {
    nextLeague: {
      ...league,
      leagueCupRound: 'won',
    },
    wonLeagueCupTitle: true,
  };
}

export function advanceChampionsCupMatch(
  league: LeagueSeasonState,
  playerWon: boolean,
  playerClubId: string
): { nextLeague: LeagueSeasonState; wonChampionsCupTitle: boolean } {
  const currentRound = league.championsCupRound ?? 'qf';
  if (currentRound === 'won' || currentRound === 'eliminated') {
    return { nextLeague: league, wonChampionsCupTitle: false };
  }
  if (!playerWon) {
    return {
      nextLeague: {
        ...league,
        championsCupRound: 'eliminated',
      },
      wonChampionsCupTitle: false,
    };
  }
  if (currentRound === 'qf') {
    return {
      nextLeague: {
        ...league,
        championsCupRound: 'sf',
        championsCupOpponentId: pickCupOpponent(playerClubId, 'sf', league.championsCupOpponentId),
      },
      wonChampionsCupTitle: false,
    };
  }
  if (currentRound === 'sf') {
    return {
      nextLeague: {
        ...league,
        championsCupRound: 'final',
        championsCupOpponentId: pickCupOpponent(playerClubId, 'final', league.championsCupOpponentId),
      },
      wonChampionsCupTitle: false,
    };
  }
  return {
    nextLeague: {
      ...league,
      championsCupRound: 'won',
    },
    wonChampionsCupTitle: true,
  };
}

export function advanceLeagueMatchday(
  league: LeagueSeasonState,
  playerClubId: string,
  opponentClubId: string,
  playerScore: number,
  aiScore: number,
  playerWon: boolean,
  playerProfile: PlayerProfile,
  matchGoalsByPlayer: number,
  matchSavesByPlayer: number,
  matchBestSaveScore: number
): {
  nextLeague: LeagueSeasonState;
  seasonBonusCoins: number;
  earnedTrophies: TrophyRecord[];
} {
  const baseLeague =
    league.matchesPlayed >= league.seasonLength
      ? createInitialLeagueState(
          league.seasonNumber + 1,
          league.pendingSeasonReward?.divisionAfter ?? league.division ?? 1,
          playerClubId
        )
      : league;

  const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
  const rows = baseLeague.standings.map((r) => ({ ...r }));
  const rowMap = new Map(rows.map((r) => [r.clubId, r]));

  const pRow = rowMap.get(playerClubId);
  const oRow = rowMap.get(opponentClubId);
  if (pRow && oRow) {
    pRow.played += 1;
    oRow.played += 1;
    pRow.goalsFor += playerScore;
    pRow.goalsAgainst += aiScore;
    oRow.goalsFor += aiScore;
    oRow.goalsAgainst += playerScore;
    if (playerWon) {
      pRow.won += 1;
      pRow.points += 3;
      oRow.lost += 1;
    } else {
      oRow.won += 1;
      oRow.points += 3;
      pRow.lost += 1;
    }
  }

  const roundFixtures = baseLeague.schedule?.[baseLeague.matchesPlayed] || [];
  const otherMatches = roundFixtures.filter(
    ([a, b]) =>
      a !== playerClubId &&
      b !== playerClubId &&
      a !== opponentClubId &&
      b !== opponentClubId
  );

  const pairsToSimulate: [string, string][] =
    otherMatches.length > 0
      ? otherMatches
      : (() => {
          const rem = EGYPTIAN_CLUBS.map((c) => c.id).filter(
            (id) => id !== playerClubId && id !== opponentClubId
          );
          const list: [string, string][] = [];
          for (let i = 0; i + 1 < rem.length; i += 2) {
            list.push([rem[i], rem[i + 1]]);
          }
          return list;
        })();

  for (const [idA, idB] of pairsToSimulate) {
    const rowA = rowMap.get(idA);
    const rowB = rowMap.get(idB);
    const clubA = clubMap.get(idA);
    const clubB = clubMap.get(idB);
    if (!rowA || !rowB || !clubA || !clubB) continue;

    const scoreA = clubA.rating + (Math.random() - 0.5) * 26;
    const scoreB = clubB.rating + (Math.random() - 0.5) * 26;
    const aWins = scoreA >= scoreB;

    const winnerGoals = 4 + Math.floor(Math.random() * 2);
    const loserGoals = Math.max(
      2,
      winnerGoals - 1 - Math.floor(Math.random() * 2)
    );

    rowA.played += 1;
    rowB.played += 1;
    if (aWins) {
      rowA.won += 1;
      rowA.points += 3;
      rowA.goalsFor += winnerGoals;
      rowA.goalsAgainst += loserGoals;
      rowB.lost += 1;
      rowB.goalsFor += loserGoals;
      rowB.goalsAgainst += winnerGoals;
    } else {
      rowB.won += 1;
      rowB.points += 3;
      rowB.goalsFor += winnerGoals;
      rowB.goalsAgainst += loserGoals;
      rowA.lost += 1;
      rowA.goalsFor += loserGoals;
      rowA.goalsAgainst += winnerGoals;
    }
  }

  const sorted = sortStandings(rows);
  const nextMatchesPlayed = baseLeague.matchesPlayed + 1;
  const seasonGoals = (baseLeague.seasonGoals ?? 0) + matchGoalsByPlayer;
  const seasonSaves = (baseLeague.seasonSaves ?? 0) + matchSavesByPlayer;
  const seasonWins = (baseLeague.seasonWins ?? 0) + (playerWon ? 1 : 0);
  const bestSaveScore = Math.max(baseLeague.bestSaveScore ?? 0, matchBestSaveScore);

  let pendingSeasonReward = baseLeague.pendingSeasonReward;
  let transferOffers = baseLeague.transferOffers ?? [];
  let seasonBonusCoins = 0;
  const earnedTrophies: TrophyRecord[] = [];
  const divisionBefore: 1 | 2 = baseLeague.division === 2 ? 2 : 1;

  if (nextMatchesPlayed >= baseLeague.seasonLength) {
    const idx = sorted.findIndex((r) => r.clubId === playerClubId);
    const rank = idx >= 0 ? idx + 1 : sorted.length;
    const rankBonus = getSeasonRewardForRank(rank);
    const goldenBootWinner = seasonGoals >= 12;
    const goldenBootBonus = goldenBootWinner ? 150_000 : 0;
    const bestSaveWinner = bestSaveScore >= 72 || seasonSaves >= 10;
    const bestSaveBonus = bestSaveWinner ? 120_000 : 0;

    const promoted = divisionBefore === 2 && rank <= 2;
    const relegated = divisionBefore === 1 && rank >= 16;
    const divisionAfter: 1 | 2 = promoted ? 1 : relegated ? 2 : divisionBefore;

    seasonBonusCoins = rankBonus + goldenBootBonus + bestSaveBonus;
    transferOffers = generateTransferOffers(
      playerClubId,
      playerProfile,
      rank,
      seasonGoals,
      seasonSaves
    );
    pendingSeasonReward = {
      seasonNumber: baseLeague.seasonNumber,
      rank,
      coins: seasonBonusCoins,
      goldenBootWinner,
      goldenBootBonus,
      bestSaveWinner,
      bestSaveBonus,
      seasonGoals,
      seasonSaves,
      divisionBefore,
      divisionAfter,
      promoted,
      relegated,
    };

    const nowTs = Date.now();
    if (rank === 1) {
      earnedTrophies.push({
        id: `league-s${baseLeague.seasonNumber}-${divisionBefore}`,
        titleAr:
          divisionBefore === 1
            ? `درع الدوري الممتاز (الموسم ${baseLeague.seasonNumber})`
            : `كأس الصعود للدرجة الأولى (الموسم ${baseLeague.seasonNumber})`,
        titleEn:
          divisionBefore === 1
            ? `Premier League Trophy (Season ${baseLeague.seasonNumber})`
            : `Division 2 Champions (Season ${baseLeague.seasonNumber})`,
        season: baseLeague.seasonNumber,
        clubId: playerClubId,
        type: 'league',
        earnedAt: nowTs,
      });
    }
    if (goldenBootWinner) {
      earnedTrophies.push({
        id: `boot-s${baseLeague.seasonNumber}`,
        titleAr: `الحذاء الذهبي - هداف الموسم ${baseLeague.seasonNumber}`,
        titleEn: `Golden Boot Winner (Season ${baseLeague.seasonNumber})`,
        season: baseLeague.seasonNumber,
        clubId: playerClubId,
        type: 'golden_boot',
        earnedAt: nowTs,
      });
    }
    if (bestSaveWinner) {
      earnedTrophies.push({
        id: `glove-s${baseLeague.seasonNumber}`,
        titleAr: `القفاز الذهبي - أفضل تصدٍ الموسم ${baseLeague.seasonNumber}`,
        titleEn: `Golden Glove Award (Season ${baseLeague.seasonNumber})`,
        season: baseLeague.seasonNumber,
        clubId: playerClubId,
        type: 'golden_glove',
        earnedAt: nowTs,
      });
    }
  }

  return {
    nextLeague: {
      ...baseLeague,
      matchesPlayed: nextMatchesPlayed,
      standings: sorted,
      pendingSeasonReward,
      seasonGoals,
      seasonSaves,
      seasonWins,
      bestSaveScore,
      transferOffers,
    },
    seasonBonusCoins,
    earnedTrophies,
  };
}

export const DEFAULT_PROFILE: PlayerProfile = {
  overall: 40,
  shotPowerLevel: 40,
  staminaLevel: 40,
  fitness: 100,
  injuryStatus: 'healthy',
  injuryMatchesRemaining: 0,
};

export const DEFAULT_SAVE: SaveData = {
  coins: 120_000,
  totalGoals: 0,
  totalSaves: 0,
  matchesWon: 0,
  matchesPlayed: 0,
  bestStreak: 0,
  unlockedClubs: [...STARTER_CLUB_IDS],
  selectedClubId: '',
  unlockedKits: ['black-gold'],
  unlockedBalls: ['classic-star'],
  selectedKitId: 'black-gold',
  selectedBallId: 'classic-star',
  unlockedAchievements: [],
  claimedAchievements: [],
  weeklyPeriodKey: getCurrentWeekKey(),
  weeklyStats: {
    goals: 0,
    saves: 0,
    wins: 0,
    challengesWon: 0,
  },
  claimedWeeklyMissions: [],
  claimedSeasonalMissions: [],
  dailyAttempt: null,
  dailyRewardCycle: {
    dayIndex: 0,
    lastClaimAt: null,
    cycleCompleted: false,
  },
  thousandsUnifiedV1: true,
  freeKickLevel: 1,
  challengeStats: {
    crossbarHits: 0,
    targetHits: 0,
    keeperDuelWins: 0,
    freeKickWins: 0,
    cupTitles: 0,
  },
  trophies: [],
  league: createInitialLeagueState(1, 1),
  playerProfile: { ...DEFAULT_PROFILE },
  registeredPlayerName: 'النبراوي',
  lastRatingDelta: 0,
  muted: false,
  musicEnabled: true,
  musicTrack: 'arabic',
  musicVolume: 0.55,
  language: 'ar',
  difficulty: 'pro',
  nameRegistered: false,
  tutorialSeen: false,
  banRecord: null,
};

export interface TransferNewsItem {
  clubId: string;
  clubNameAr: string;
  clubNameEn: string;
  headlineAr: string;
  headlineEn: string;
  rating: number;
  primary: string;
}

export interface EndOfSeasonNewsItem {
  id: string;
  tagAr: string;
  tagEn: string;
  headlineAr: string;
  headlineEn: string;
  accentColor: string;
}

export function isContractLocked(data: SaveData): boolean {
  if (!data.selectedClubId) return false;
  if (data.league.matchesPlayed >= data.league.seasonLength) return false;
  if ((data.league.transferOffers?.length ?? 0) > 0) return false;
  return true;
}

export function getLatestFiveAmMs(now = Date.now()): number {
  const d = new Date(now);
  const fiveAm = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 5, 0, 0, 0);
  if (d.getHours() < 5) {
    fiveAm.setDate(fiveAm.getDate() - 1);
  }
  return fiveAm.getTime();
}

export function getDailyCycleDateKey(now = Date.now()): string {
  const cycleStart = new Date(getLatestFiveAmMs(now));
  const y = cycleStart.getFullYear();
  const m = String(cycleStart.getMonth() + 1).padStart(2, '0');
  const d = String(cycleStart.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyAttemptRemainingMs(data: SaveData, now = Date.now()): number {
  const rec = data.dailyAttempt;
  if (!rec) return 0;
  const latestFiveAm = getLatestFiveAmMs(now);
  const nextFiveAm = latestFiveAm + 24 * 60 * 60 * 1000;
  if (typeof rec.attemptedAt === 'number' && Number.isFinite(rec.attemptedAt)) {
    return rec.attemptedAt >= latestFiveAm ? Math.max(0, nextFiveAm - now) : 0;
  }
  // Legacy fallback (saves created before attemptedAt)
  if (rec.date === getDailyCycleDateKey(now) || rec.date === getTodayDateKey()) {
    return Math.max(0, nextFiveAm - now);
  }
  return 0;
}

export function isDailyAttemptUsedToday(data: SaveData, now = Date.now()): boolean {
  return getDailyAttemptRemainingMs(data, now) > 0;
}

export function formatRemaining24h(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function recordDailyAttempt(data: SaveData, scored: boolean): SaveData {
  const now = Date.now();
  if (isDailyAttemptUsedToday(data, now)) {
    return data;
  }
  const cycleKey = getDailyCycleDateKey(now);
  const coinsAwarded = scored ? 10_000 : 0;
  const next: SaveData = {
    ...data,
    coins: data.coins + coinsAwarded,
    dailyAttempt: {
      date: cycleKey,
      scored,
      coinsAwarded,
      attemptedAt: now,
    },
  };
  writeSaveData(next);
  return next;
}

export const DAILY_SEVEN_DAY_AMOUNTS = [7000, 6000, 5000, 4000, 3000, 2000, 1000] as const;

export function canClaimDailySevenDayReward(data: SaveData, now = Date.now()): boolean {
  const cycle = data.dailyRewardCycle ?? { dayIndex: 0, lastClaimAt: null, cycleCompleted: false };
  if (cycle.cycleCompleted || cycle.dayIndex >= 7) return false;
  if (cycle.lastClaimAt === null) return true;
  return cycle.lastClaimAt < getLatestFiveAmMs(now);
}

export function getNextDailySevenDayAmount(data: SaveData): number {
  const cycle = data.dailyRewardCycle ?? { dayIndex: 0, lastClaimAt: null, cycleCompleted: false };
  if (cycle.cycleCompleted || cycle.dayIndex >= 7) return 0;
  return DAILY_SEVEN_DAY_AMOUNTS[Math.max(0, Math.min(6, cycle.dayIndex))] ?? 0;
}

export function claimDailySevenDayReward(data: SaveData): SaveData {
  const now = Date.now();
  if (!canClaimDailySevenDayReward(data, now)) return data;
  const cycle = data.dailyRewardCycle ?? { dayIndex: 0, lastClaimAt: null, cycleCompleted: false };
  const amount = DAILY_SEVEN_DAY_AMOUNTS[Math.max(0, Math.min(6, cycle.dayIndex))] ?? 1000;
  const nextIdx = cycle.dayIndex + 1;
  const completed = nextIdx >= 7;
  const next: SaveData = {
    ...data,
    coins: data.coins + amount,
    dailyRewardCycle: {
      dayIndex: completed ? 7 : nextIdx,
      lastClaimAt: now,
      cycleCompleted: completed,
    },
  };
  writeSaveData(next);
  return next;
}

export function refreshDailySevenDayCycle(data: SaveData): SaveData {
  const next: SaveData = {
    ...data,
    dailyRewardCycle: {
      dayIndex: 0,
      lastClaimAt: null,
      cycleCompleted: false,
    },
  };
  writeSaveData(next);
  return next;
}

/**
 * Generates pre-transfer scouting news starting 5 rounds before the transfer window opens!
 */
export function getPreTransferNews(data: SaveData): {
  roundsRemaining: number;
  items: TransferNewsItem[];
} {
  const roundsRemaining = Math.max(
    0,
    data.league.seasonLength - data.league.matchesPlayed
  );
  if (roundsRemaining <= 0 || roundsRemaining > 5) {
    return { roundsRemaining, items: [] };
  }

  const playerName = (data.registeredPlayerName || 'النبراوي').trim() || 'النبراوي';
  const ovr = getEffectiveOverall(data.playerProfile);
  const currentId = data.selectedClubId;

  const interested = EGYPTIAN_CLUBS.filter((c) => c.id !== currentId)
    .sort(
      (a, b) =>
        Math.abs(a.rating - Math.max(66, ovr + 6)) -
        Math.abs(b.rating - Math.max(66, ovr + 6))
    )
    .slice(0, 4);

  const items: TransferNewsItem[] = interested.map((club) => ({
    clubId: club.id,
    clubNameAr: club.nameAr,
    clubNameEn: club.nameEn,
    rating: club.rating,
    primary: club.primary,
    headlineAr: `يريد ${club.nameAr} إبداء اهتمامه باللاعب ${playerName}`,
    headlineEn: `${club.nameEn} wants to express strong interest in ${playerName}`,
  }));

  return { roundsRemaining, items };
}

/**
 * Generates dynamic End-of-Season News headlines visible at the bottom of MainMenu all season.
 */
export function getEndOfSeasonNews(data: SaveData): EndOfSeasonNewsItem[] {
  const items: EndOfSeasonNewsItem[] = [];
  const roundsLeft = Math.max(
    0,
    data.league.seasonLength - data.league.matchesPlayed
  );
  const sorted = sortStandings(data.league.standings);
  const leader = EGYPTIAN_CLUBS.find((c) => c.id === sorted[0]?.clubId);
  const activeClub = EGYPTIAN_CLUBS.find((c) => c.id === data.selectedClubId);
  const rank = activeClub
    ? sorted.findIndex((r) => r.clubId === activeClub.id) + 1
    : 0;

  if (data.league.pendingSeasonReward) {
    const rw = data.league.pendingSeasonReward;
    items.push({
      id: 'season-summary',
      tagAr: 'تقرير نهاية الموسم',
      tagEn: 'Season Finale',
      headlineAr:
        rw.promoted
          ? `إنجاز تاريخي! ${activeClub?.shortAr || 'فريقك'} يصعد للدرجة الأولى بعد المركز #${rw.rank} (+${rw.coins} عملة)`
          : rw.relegated
          ? `هبوط للدرجة الثانية بعد المركز #${rw.rank} · افتح سوق الانتقالات لعروض جديدة!`
          : `انتهى الموسم #${rw.seasonNumber} في المركز #${rw.rank} بإجمالي جوائز +${rw.coins} عملة وعروض انتقال مفتوحة!`,
      headlineEn:
        rw.promoted
          ? `Promoted to Division 1 after finishing #${rw.rank} (+${rw.coins} Coins)!`
          : rw.relegated
          ? `Relegated to Division 2 (#${rw.rank}) · Check Transfer Market offers!`
          : `Season #${rw.seasonNumber} ended at #${rw.rank} (+${rw.coins} Coins) — Transfer Window Open!`,
      accentColor: '#facc15',
    });
  } else {
    items.push({
      id: 'title-race',
      tagAr: `الدرجة ${data.league.division === 2 ? 'الثانية' : 'الأولى'}`,
      tagEn: data.league.division === 2 ? 'Div 2' : 'Div 1',
      headlineAr:
        roundsLeft === 0
          ? `حُسمت جولات الدوري — تفقد منصة التتويج والترتيب النهائي!`
          : `${leader?.nameAr || 'الأهلي'} يتصدر الجدول · باقي ${roundsLeft} جولة على نهاية الموسم وفتح الانتقالات${
              activeClub ? ` (مركزك #${rank})` : ''
            }`,
      headlineEn:
        roundsLeft === 0
          ? `League rounds completed — check Trophy Podium & Final Table!`
          : `${leader?.nameEn || 'Al Ahly'} leads table · ${roundsLeft} rounds left before Season End & Transfer Window${
              activeClub ? ` (You: #${rank})` : ''
            }`,
      accentColor: '#38bdf8',
    });
  }

  // Cup status headline
  const cupRound = data.league.cupRound ?? 'qf';
  const cupOpp = EGYPTIAN_CLUBS.find((c) => c.id === data.league.cupOpponentId);
  items.push({
    id: 'cup-news',
    tagAr: 'كأس مصر',
    tagEn: 'Egypt Cup',
    headlineAr:
      cupRound === 'won'
        ? `تُوّج ${activeClub?.shortAr || 'فريقك'} ببطولة كأس مصر لهذا الموسم 🏆`
        : cupRound === 'eliminated'
        ? `ودّع ${activeClub?.shortAr || 'فريقك'} كأس مصر — تركيز كامل على الدوري والتحديات`
        : `كأس مصر (${
            cupRound === 'qf' ? 'ربع النهائي' : cupRound === 'sf' ? 'نصف النهائي' : 'النهائي'
          }): مواجهة منتظرة ضد ${cupOpp?.nameAr || 'المنافس'}!`,
    headlineEn:
      cupRound === 'won'
        ? `${activeClub?.shortEn || 'Your Club'} won the Egypt Cup this season 🏆`
        : cupRound === 'eliminated'
        ? `Knocked out of Egypt Cup — full focus on League & Training`
        : `Egypt Cup ${cupRound.toUpperCase()}: Knockout clash vs ${cupOpp?.nameEn || 'Rival'}!`,
    accentColor: '#f59e0b',
  });

  // Transfer rumors or contract status
  const preTransfer = getPreTransferNews(data);
  if (preTransfer.items.length > 0) {
    const first = preTransfer.items[0];
    items.push({
      id: 'rumor-news',
      tagAr: 'انتقالات',
      tagEn: 'Transfers',
      headlineAr: `${first.headlineAr} (باقي ${preTransfer.roundsRemaining} جولات)`,
      headlineEn: `${first.headlineEn} (${preTransfer.roundsRemaining} rounds left)`,
      accentColor: '#10b981',
    });
  } else if (data.selectedClubId) {
    items.push({
      id: 'contract-news',
      tagAr: 'العقود والإصابات',
      tagEn: 'Contracts & Medical',
      headlineAr:
        data.playerProfile.injuryStatus !== 'healthy'
          ? `تنبيه طبي: إصابة تؤثر على طاقتك — ادخل قسم فريقي للعلاج الفوري!`
          : `عقدك مستمر مع ${activeClub?.shortAr || 'النادي'} · ركز على التطوير وحصد بطولات الموسم`,
      headlineEn:
        data.playerProfile.injuryStatus !== 'healthy'
          ? `Medical Alert: Injury lowering your OVR — visit My Team Clinic!`
          : `Locked in contract with ${activeClub?.shortEn || 'Club'} until end-of-season transfer window`,
      accentColor:
        data.playerProfile.injuryStatus !== 'healthy' ? '#ef4444' : '#a855f7',
    });
  }

  return items;
}

export function loadSaveData(): SaveData {
  const existingBan = readSyncBanRecord();
  const currentWeek = getCurrentWeekKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh: SaveData = {
        ...DEFAULT_SAVE,
        weeklyPeriodKey: currentWeek,
        league: createInitialLeagueState(1, 1),
        banRecord: existingBan,
      };
      fresh._integritySig = computeSaveSignature(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const integrity = verifySaveIntegrity(parsed);

    const validLeague =
      parsed.league &&
      Array.isArray(parsed.league.standings) &&
      parsed.league.standings.length === EGYPTIAN_CLUBS.length &&
      Array.isArray(parsed.league.schedule) &&
      parsed.league.schedule.length === SEASON_LENGTH &&
      parsed.league.seasonLength === SEASON_LENGTH;

    const mergedProfile: PlayerProfile = {
      overall:
        typeof parsed.playerProfile?.overall === 'number'
          ? parsed.playerProfile.overall
          : DEFAULT_PROFILE.overall,
      shotPowerLevel:
        typeof parsed.playerProfile?.shotPowerLevel === 'number'
          ? parsed.playerProfile.shotPowerLevel
          : DEFAULT_PROFILE.shotPowerLevel,
      staminaLevel:
        typeof parsed.playerProfile?.staminaLevel === 'number'
          ? parsed.playerProfile.staminaLevel
          : DEFAULT_PROFILE.staminaLevel,
      fitness:
        typeof parsed.playerProfile?.fitness === 'number'
          ? parsed.playerProfile.fitness
          : DEFAULT_PROFILE.fitness,
      injuryStatus:
        parsed.playerProfile?.injuryStatus === 'injured' ||
        parsed.playerProfile?.injuryStatus === 'minor_strain'
          ? parsed.playerProfile.injuryStatus
          : 'healthy',
      injuryMatchesRemaining:
        typeof parsed.playerProfile?.injuryMatchesRemaining === 'number'
          ? Math.max(0, parsed.playerProfile.injuryMatchesRemaining)
          : 0,
    };

    const selectedClubId =
      typeof parsed.selectedClubId === 'string'
        ? parsed.selectedClubId
        : DEFAULT_SAVE.selectedClubId;

    const leagueData: LeagueSeasonState = validLeague
      ? {
          ...parsed.league!,
          division: parsed.league!.division === 2 ? 2 : 1,
          matchesPlayed: Math.max(
            0,
            Math.min(SEASON_LENGTH, parsed.league!.matchesPlayed ?? 0)
          ),
          seasonGoals: parsed.league!.seasonGoals ?? 0,
          seasonSaves: parsed.league!.seasonSaves ?? 0,
          seasonWins: parsed.league!.seasonWins ?? 0,
          bestSaveScore: parsed.league!.bestSaveScore ?? 0,
          transferOffers: Array.isArray(parsed.league!.transferOffers)
            ? parsed.league!.transferOffers
            : [],
          cupRound: parsed.league!.cupRound ?? 'qf',
          cupOpponentId:
            typeof parsed.league!.cupOpponentId === 'string' &&
            parsed.league!.cupOpponentId.length > 0
              ? parsed.league!.cupOpponentId
              : pickCupOpponent(selectedClubId, parsed.league!.cupRound ?? 'qf'),
          superCupStatus: parsed.league!.superCupStatus ?? 'available',
          superCupOpponentId:
            typeof parsed.league!.superCupOpponentId === 'string' &&
            parsed.league!.superCupOpponentId.length > 0
              ? parsed.league!.superCupOpponentId
              : pickCupOpponent(selectedClubId, 'final'),
          leagueCupRound: parsed.league!.leagueCupRound ?? 'qf',
          leagueCupOpponentId:
            typeof parsed.league!.leagueCupOpponentId === 'string' &&
            parsed.league!.leagueCupOpponentId.length > 0
              ? parsed.league!.leagueCupOpponentId
              : pickCupOpponent(selectedClubId, parsed.league!.leagueCupRound ?? 'qf'),
          championsCupRound: parsed.league!.championsCupRound ?? 'qf',
          championsCupOpponentId:
            typeof parsed.league!.championsCupOpponentId === 'string' &&
            parsed.league!.championsCupOpponentId.length > 0
              ? parsed.league!.championsCupOpponentId
              : pickCupOpponent(selectedClubId, parsed.league!.championsCupRound ?? 'qf'),
        }
      : createInitialLeagueState(1, 1, selectedClubId);

    const unlockedSet = new Set([
      ...STARTER_CLUB_IDS,
      ...(Array.isArray(parsed.unlockedClubs) ? parsed.unlockedClubs : []),
    ]);

    const sameWeek = parsed.weeklyPeriodKey === currentWeek;

    const needsThousandsMigration = !parsed.thousandsUnifiedV1;
    const scaleLegacy = (v: number | undefined, maxLegacy: number): number | undefined => {
      if (typeof v !== 'number') return v;
      return needsThousandsMigration && v <= maxLegacy ? Math.round(v * 1000) : v;
    };

    const migratedPendingReward = leagueData.pendingSeasonReward
      ? {
          ...leagueData.pendingSeasonReward,
          coins: scaleLegacy(leagueData.pendingSeasonReward.coins, 2000) ?? leagueData.pendingSeasonReward.coins,
          goldenBootBonus:
            scaleLegacy(leagueData.pendingSeasonReward.goldenBootBonus, 500) ??
            leagueData.pendingSeasonReward.goldenBootBonus,
          bestSaveBonus:
            scaleLegacy(leagueData.pendingSeasonReward.bestSaveBonus, 500) ??
            leagueData.pendingSeasonReward.bestSaveBonus,
        }
      : null;

    const migratedOffers = (leagueData.transferOffers || []).map((o) => ({
      ...o,
      signingBonus: scaleLegacy(o.signingBonus, 1000) ?? o.signingBonus,
    }));

    const merged: SaveData = {
      ...DEFAULT_SAVE,
      ...parsed,
      coins:
        typeof parsed.coins === 'number'
          ? scaleLegacy(parsed.coins, 500_000) ?? DEFAULT_SAVE.coins
          : DEFAULT_SAVE.coins,
      unlockedClubs: Array.from(unlockedSet),
      selectedClubId,
      unlockedKits: Array.isArray(parsed.unlockedKits)
        ? parsed.unlockedKits
        : DEFAULT_SAVE.unlockedKits,
      unlockedBalls: Array.isArray(parsed.unlockedBalls)
        ? parsed.unlockedBalls
        : DEFAULT_SAVE.unlockedBalls,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : DEFAULT_SAVE.unlockedAchievements,
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements
        : Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : DEFAULT_SAVE.claimedAchievements,
      weeklyPeriodKey: currentWeek,
      weeklyStats: sameWeek && parsed.weeklyStats
        ? {
            goals: parsed.weeklyStats.goals ?? 0,
            saves: parsed.weeklyStats.saves ?? 0,
            wins: parsed.weeklyStats.wins ?? 0,
            challengesWon: parsed.weeklyStats.challengesWon ?? 0,
          }
        : { ...DEFAULT_SAVE.weeklyStats },
      claimedWeeklyMissions:
        sameWeek && Array.isArray(parsed.claimedWeeklyMissions)
          ? parsed.claimedWeeklyMissions
          : [],
      claimedSeasonalMissions: Array.isArray(parsed.claimedSeasonalMissions)
        ? parsed.claimedSeasonalMissions
        : [],
      dailyAttempt:
        parsed.dailyAttempt && typeof parsed.dailyAttempt.date === 'string'
          ? {
              ...parsed.dailyAttempt,
              coinsAwarded: scaleLegacy(parsed.dailyAttempt.coinsAwarded, 100) ?? 0,
            }
          : null,
      dailyRewardCycle: parsed.dailyRewardCycle
        ? {
            dayIndex: Math.max(0, Math.min(7, parsed.dailyRewardCycle.dayIndex ?? 0)),
            lastClaimAt:
              typeof parsed.dailyRewardCycle.lastClaimAt === 'number'
                ? parsed.dailyRewardCycle.lastClaimAt
                : null,
            cycleCompleted: Boolean(parsed.dailyRewardCycle.cycleCompleted),
          }
        : { ...DEFAULT_SAVE.dailyRewardCycle! },
      thousandsUnifiedV1: true,
      freeKickLevel:
        typeof parsed.freeKickLevel === 'number'
          ? Math.max(1, Math.min(6, parsed.freeKickLevel))
          : 1,
      challengeStats: parsed.challengeStats
        ? {
            crossbarHits: parsed.challengeStats.crossbarHits ?? 0,
            targetHits: parsed.challengeStats.targetHits ?? 0,
            keeperDuelWins: parsed.challengeStats.keeperDuelWins ?? 0,
            freeKickWins: parsed.challengeStats.freeKickWins ?? 0,
            cupTitles: parsed.challengeStats.cupTitles ?? 0,
          }
        : { ...DEFAULT_SAVE.challengeStats },
      trophies: Array.isArray(parsed.trophies) ? parsed.trophies : [],
      playerProfile: mergedProfile,
      registeredPlayerName:
        typeof parsed.registeredPlayerName === 'string' &&
        parsed.registeredPlayerName.trim().length > 0
          ? parsed.registeredPlayerName.trim().slice(0, 18)
          : DEFAULT_SAVE.registeredPlayerName,
      lastRatingDelta:
        typeof parsed.lastRatingDelta === 'number' ? parsed.lastRatingDelta : 0,
      musicTrack:
        parsed.musicTrack === 'english' || parsed.musicTrack === 'arabic'
          ? parsed.musicTrack
          : DEFAULT_SAVE.musicTrack,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_SAVE.musicVolume,
      nameRegistered:
        typeof parsed.nameRegistered === 'boolean'
          ? parsed.nameRegistered
          : DEFAULT_SAVE.nameRegistered,
      tutorialSeen:
        typeof parsed.tutorialSeen === 'boolean'
          ? parsed.tutorialSeen
          : DEFAULT_SAVE.tutorialSeen,
      league: {
        ...leagueData,
        pendingSeasonReward: migratedPendingReward,
        transferOffers: migratedOffers,
      },
      managerCareer:
        parsed.managerCareer && typeof parsed.managerCareer.clubId === 'string'
          ? parsed.managerCareer
          : undefined,
      banRecord: existingBan || parsed.banRecord || null,
    };

    // Check shadow jump anomaly
    const shadow = readShadowSnapshot();
    if (!merged.banRecord) {
      if (!integrity.ok) {
        const ban = createBanRecord(
          integrity.code,
          integrity.reasonAr,
          integrity.reasonEn
        );
        persistBanRecord(ban);
        merged.banRecord = ban;
      } else if (shadow && shadow.sig !== (parsed._integritySig || '')) {
        const comparableShadowCoins = needsThousandsMigration
          ? shadow.coins * 1000
          : shadow.coins;
        if (
          merged.coins - comparableShadowCoins > 2_000_000 ||
          merged.playerProfile.overall - shadow.overall > 15
        ) {
          const ban = createBanRecord(
            'AC-SHADOW-JUMP',
            'تم رصد قفزة غير مشروعة في العملات أو التقييم خارج سير اللعب.',
            'Illegal coin/rating jump outside normal gameplay detected.'
          );
          persistBanRecord(ban);
          merged.banRecord = ban;
        }
      }
    }

    merged._integritySig = computeSaveSignature(merged);
    writeSaveData(merged);
    return merged;
  } catch {
    const fallback: SaveData = {
      ...DEFAULT_SAVE,
      weeklyPeriodKey: currentWeek,
      league: createInitialLeagueState(1, 1),
      banRecord: existingBan,
    };
    fallback._integritySig = computeSaveSignature(fallback);
    return fallback;
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    if (data.banRecord) {
      persistBanRecord(data.banRecord);
    }
    const signed: SaveData = {
      ...data,
      _integritySig: computeSaveSignature(data),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(signed));
    writeShadowSnapshot(signed);
  } catch {
    // Ignore storage quota errors
  }
}

export function verifyLiveStorageTamper(currentSave: SaveData): SaveData | null {
  if (currentSave.banRecord) return null;
  const syncBan = readSyncBanRecord();
  if (syncBan) {
    return { ...currentSave, banRecord: syncBan };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const check = verifySaveIntegrity(parsed);
    if (!check.ok) {
      const ban = createBanRecord(check.code, check.reasonAr, check.reasonEn);
      persistBanRecord(ban);
      const locked: SaveData = { ...currentSave, banRecord: ban };
      writeSaveData(locked);
      return locked;
    }
  } catch {
    const ban = createBanRecord(
      'AC-CORRUPT',
      'تم رصد تخريب أو تعديل يدوي في مخزن البيانات المحلي.',
      'Local storage corruption or manual tampering detected.'
    );
    persistBanRecord(ban);
    const locked: SaveData = { ...currentSave, banRecord: ban };
    writeSaveData(locked);
    return locked;
  }
  return null;
}

export function getAchievementProgress(
  data: SaveData,
  id: string
): { current: number; target: number } {
  const ovr = getEffectiveOverall(data.playerProfile);
  switch (id) {
    case 'first-goal':
      return { current: data.totalGoals, target: 1 };
    case 'sharpshooter-5':
      return { current: data.totalGoals, target: 5 };
    case 'hard-master':
      return { current: data.totalGoals, target: 15 };
    case 'legend-scorer-35':
      return { current: data.totalGoals, target: 35 };
    case 'first-save':
      return { current: data.totalSaves, target: 1 };
    case 'clean-gloves':
      return { current: data.totalSaves, target: 5 };
    case 'wall-15':
      return { current: data.totalSaves, target: 15 };
    case 'first-win':
      return { current: data.matchesWon, target: 1 };
    case 'champion-win':
      return { current: data.matchesWon, target: 3 };
    case 'king-10-wins':
      return { current: data.matchesWon, target: 10 };
    case 'streak-3':
      return { current: data.bestStreak, target: 3 };
    case 'streak-5':
      return { current: data.bestStreak, target: 5 };
    case 'streak-10':
      return { current: data.bestStreak, target: 10 };
    case 'ovr-65':
      return { current: ovr, target: 65 };
    case 'ovr-80':
      return { current: ovr, target: 80 };
    case 'collector-2':
      return { current: data.unlockedBalls.length, target: 2 };
    default:
      return { current: 0, target: 1 };
  }
}

export function getMissionProgress(
  data: SaveData,
  mission: MissionDef
): { current: number; target: number } {
  const w = data.weeklyStats || { goals: 0, saves: 0, wins: 0, challengesWon: 0 };
  switch (mission.metric) {
    case 'weekly_goals':
      return { current: w.goals, target: mission.target };
    case 'weekly_saves':
      return { current: w.saves, target: mission.target };
    case 'weekly_wins':
      return { current: w.wins, target: mission.target };
    case 'weekly_challenges':
      return { current: w.challengesWon, target: mission.target };
    case 'season_goals':
      return { current: data.league.seasonGoals ?? 0, target: mission.target };
    case 'season_saves':
      return { current: data.league.seasonSaves ?? 0, target: mission.target };
    case 'season_wins':
      return { current: data.league.seasonWins ?? 0, target: mission.target };
    case 'season_cup':
      return {
        current: data.league.cupRound === 'won' ? 1 : 0,
        target: mission.target,
      };
    default:
      return { current: 0, target: mission.target };
  }
}

export function getUnclaimedAchievementsCount(data: SaveData): number {
  const claimed = new Set(data.claimedAchievements || []);
  return data.unlockedAchievements.filter((id) => !claimed.has(id)).length;
}

export function getUnclaimedMissionsAndAchievementsCount(
  data: SaveData,
  weeklyMissions: MissionDef[],
  seasonalMissions: MissionDef[]
): number {
  const achCount = getUnclaimedAchievementsCount(data);
  const claimedWeekly = new Set(data.claimedWeeklyMissions || []);
  const claimedSeasonal = new Set(data.claimedSeasonalMissions || []);

  const wkReady = weeklyMissions.filter((m) => {
    if (claimedWeekly.has(m.id)) return false;
    const p = getMissionProgress(data, m);
    return p.current >= p.target;
  }).length;

  const snReady = seasonalMissions.filter((m) => {
    if (claimedSeasonal.has(m.id)) return false;
    const p = getMissionProgress(data, m);
    return p.current >= p.target;
  }).length;

  return achCount + wkReady + snReady;
}

export function claimWeeklyMission(
  data: SaveData,
  mission: MissionDef
): SaveData {
  if (data.claimedWeeklyMissions.includes(mission.id)) return data;
  const prog = getMissionProgress(data, mission);
  if (prog.current < prog.target) return data;
  const next: SaveData = {
    ...data,
    coins: data.coins + mission.reward,
    claimedWeeklyMissions: [...data.claimedWeeklyMissions, mission.id],
  };
  writeSaveData(next);
  return next;
}

export function claimSeasonalMission(
  data: SaveData,
  mission: MissionDef
): SaveData {
  if (data.claimedSeasonalMissions.includes(mission.id)) return data;
  const prog = getMissionProgress(data, mission);
  if (prog.current < prog.target) return data;
  const next: SaveData = {
    ...data,
    coins: data.coins + mission.reward,
    claimedSeasonalMissions: [...data.claimedSeasonalMissions, mission.id],
  };
  writeSaveData(next);
  return next;
}

export function evaluateAchievements(data: SaveData): {
  updated: SaveData;
  newlyUnlocked: string[];
} {
  const newlyUnlocked: string[] = [];
  const set = new Set(data.unlockedAchievements);

  for (const ach of ACHIEVEMENTS) {
    const prog = getAchievementProgress(data, ach.id);
    if (prog.current >= prog.target && !set.has(ach.id)) {
      set.add(ach.id);
      newlyUnlocked.push(ach.id);
    }
  }

  if (newlyUnlocked.length === 0) {
    return { updated: data, newlyUnlocked };
  }

  // Rewards are NOT added automatically — player claims them inside Missions & Trophy Vault!
  const updated: SaveData = {
    ...data,
    unlockedAchievements: Array.from(set),
  };
  writeSaveData(updated);
  return { updated, newlyUnlocked };
}

export function claimAchievementReward(
  data: SaveData,
  achievementId: string
): SaveData {
  if (
    !data.unlockedAchievements.includes(achievementId) ||
    data.claimedAchievements.includes(achievementId)
  ) {
    return data;
  }
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  const reward = def?.reward ?? 0;
  const next: SaveData = {
    ...data,
    coins: data.coins + reward,
    claimedAchievements: [...data.claimedAchievements, achievementId],
  };
  writeSaveData(next);
  return next;
}

export function claimAllAchievementRewards(data: SaveData): SaveData {
  const claimedSet = new Set(data.claimedAchievements);
  const readyIds = data.unlockedAchievements.filter((id) => !claimedSet.has(id));
  if (readyIds.length === 0) return data;

  let bonus = 0;
  for (const id of readyIds) {
    claimedSet.add(id);
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) bonus += def.reward;
  }
  const next: SaveData = {
    ...data,
    coins: data.coins + bonus,
    claimedAchievements: Array.from(claimedSet),
  };
  writeSaveData(next);
  return next;
}
