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
  LeagueSeasonState,
  PlayerProfile,
  SaveData,
  TransferOffer,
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

export function createInitialLeagueState(seasonNumber = 1): LeagueSeasonState {
  return {
    seasonNumber,
    matchesPlayed: 0,
    seasonLength: SEASON_LENGTH,
    schedule: generateRoundRobinSchedule(),
    standings: createInitialStandings(),
    pendingSeasonReward: null,
    seasonGoals: 0,
    seasonSaves: 0,
    bestSaveScore: 0,
    transferOffers: [],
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
    signingBonus: Math.round(40 + club.rating * 1.2),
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
): { nextLeague: LeagueSeasonState; seasonBonusCoins: number } {
  const baseLeague =
    league.matchesPlayed >= league.seasonLength
      ? createInitialLeagueState(league.seasonNumber + 1)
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
  const bestSaveScore = Math.max(baseLeague.bestSaveScore ?? 0, matchBestSaveScore);

  let pendingSeasonReward = baseLeague.pendingSeasonReward;
  let transferOffers = baseLeague.transferOffers ?? [];
  let seasonBonusCoins = 0;

  if (nextMatchesPlayed >= baseLeague.seasonLength) {
    const idx = sorted.findIndex((r) => r.clubId === playerClubId);
    const rank = idx >= 0 ? idx + 1 : sorted.length;
    const rankBonus = getSeasonRewardForRank(rank);
    const goldenBootWinner = seasonGoals >= 12;
    const goldenBootBonus = goldenBootWinner ? 150 : 0;
    const bestSaveWinner = bestSaveScore >= 72 || seasonSaves >= 10;
    const bestSaveBonus = bestSaveWinner ? 120 : 0;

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
    };
  }

  return {
    nextLeague: {
      ...baseLeague,
      matchesPlayed: nextMatchesPlayed,
      standings: sorted,
      pendingSeasonReward,
      seasonGoals,
      seasonSaves,
      bestSaveScore,
      transferOffers,
    },
    seasonBonusCoins,
  };
}

export const DEFAULT_PROFILE: PlayerProfile = {
  overall: 40,
  shotPowerLevel: 40,
  staminaLevel: 40,
  fitness: 100,
};

export const DEFAULT_SAVE: SaveData = {
  coins: 120,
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
  league: createInitialLeagueState(1),
  playerProfile: { ...DEFAULT_PROFILE },
  registeredPlayerName: 'النبراوي',
  lastRatingDelta: 0,
  muted: false,
  musicEnabled: true,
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
    .sort((a, b) => Math.abs(a.rating - Math.max(66, ovr + 6)) - Math.abs(b.rating - Math.max(66, ovr + 6)))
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

export function loadSaveData(): SaveData {
  const existingBan = readSyncBanRecord();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh: SaveData = {
        ...DEFAULT_SAVE,
        league: createInitialLeagueState(1),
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
    };

    const leagueData = validLeague
      ? {
          ...parsed.league!,
          seasonGoals: parsed.league!.seasonGoals ?? 0,
          seasonSaves: parsed.league!.seasonSaves ?? 0,
          bestSaveScore: parsed.league!.bestSaveScore ?? 0,
          transferOffers: Array.isArray(parsed.league!.transferOffers)
            ? parsed.league!.transferOffers
            : [],
        }
      : createInitialLeagueState(1);

    const unlockedSet = new Set([
      ...STARTER_CLUB_IDS,
      ...(Array.isArray(parsed.unlockedClubs) ? parsed.unlockedClubs : []),
    ]);

    const merged: SaveData = {
      ...DEFAULT_SAVE,
      ...parsed,
      unlockedClubs: Array.from(unlockedSet),
      selectedClubId:
        typeof parsed.selectedClubId === 'string'
          ? parsed.selectedClubId
          : DEFAULT_SAVE.selectedClubId,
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
      playerProfile: mergedProfile,
      registeredPlayerName:
        typeof parsed.registeredPlayerName === 'string' &&
        parsed.registeredPlayerName.trim().length > 0
          ? parsed.registeredPlayerName.trim().slice(0, 18)
          : DEFAULT_SAVE.registeredPlayerName,
      lastRatingDelta:
        typeof parsed.lastRatingDelta === 'number' ? parsed.lastRatingDelta : 0,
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
      league: leagueData,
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
      } else if (
        shadow &&
        shadow.sig !== (parsed._integritySig || '') &&
        (merged.coins - shadow.coins > 2000 ||
          merged.playerProfile.overall - shadow.overall > 15)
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

    merged._integritySig = computeSaveSignature(merged);
    writeSaveData(merged);
    return merged;
  } catch {
    const fallback: SaveData = {
      ...DEFAULT_SAVE,
      league: createInitialLeagueState(1),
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

export function getUnclaimedAchievementsCount(data: SaveData): number {
  const claimed = new Set(data.claimedAchievements || []);
  return data.unlockedAchievements.filter((id) => !claimed.has(id)).length;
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

  // Rewards are NOT added automatically anymore — player claims them inside Missions & Achievements!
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
