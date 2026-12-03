import {
  assignInitialSquadQuestions,
  buildInitialManagerLeagueScorers,
  createInitialManagerCareer,
  createInitialManagerStandings,
  FORMATION_SLOTS,
  generateManagerDoubleRoundRobinSchedule,
  sortManagerStandings,
  syncUserSquadWithLeagueScorers,
} from '../data/managerData';
import { EGYPTIAN_CLUBS } from '../data/customization';
import { ManagerCareerState, ManagerPlayer } from '../types/manager';

export const MANAGER_STORAGE_KEY = 'penalty_soccer_2627_manager_v1';
const LEGACY_PLAYER_STORAGE_KEY = 'penalty_soccer_2627_save_v1';

export function ensureManagerCareerFields(
  raw: Partial<ManagerCareerState> | null | undefined,
  fallbackClubId = 'ghazl-mahalla'
): ManagerCareerState {
  const base = createInitialManagerCareer(raw?.clubId || fallbackClubId);
  if (!raw || typeof raw !== 'object') return base;

  let rawSquad = Array.isArray(raw.squad) && raw.squad.length >= 6 ? [...raw.squad] : [...base.squad];

  // Seamless migration from legacy 10-player (6+4) squads to 16-player (11+5) squads
  if (rawSquad.length < base.squad.length) {
    const existingNames = new Set(rawSquad.map((p) => p.nameAr));
    const existingIds = new Set(rawSquad.map((p) => p.id));
    for (const bp of base.squad) {
      if (rawSquad.length >= base.squad.length) break;
      if (!existingNames.has(bp.nameAr)) {
        const safeId = existingIds.has(bp.id)
          ? `${bp.id}-mig-${rawSquad.length}`
          : bp.id;
        rawSquad.push({ ...bp, id: safeId });
        existingNames.add(bp.nameAr);
        existingIds.add(safeId);
      }
    }
  }

  let starterSlotCursor = 0;
  const seenIds = new Set<string>();
  const normalizedSquad: ManagerPlayer[] = rawSquad.map((p, idx): ManagerPlayer => {
    let uniqueId = p.id || `mgr-p-${idx}`;
    if (seenIds.has(uniqueId)) {
      uniqueId = `${uniqueId}-dup-${idx}`;
    }
    seenIds.add(uniqueId);
    const isStarter = Boolean(p.starter);
    const assignedSlot =
      isStarter && typeof p.slotIndex === 'number' && p.slotIndex >= 0 && p.slotIndex <= 10
        ? p.slotIndex
        : isStarter
        ? Math.min(10, starterSlotCursor++)
        : -1;
    if (isStarter && typeof p.slotIndex === 'number' && p.slotIndex >= 0) {
      starterSlotCursor = Math.max(starterSlotCursor, assignedSlot + 1);
    }
    const slotDef = FORMATION_SLOTS[Math.max(0, Math.min(10, assignedSlot))] || FORMATION_SLOTS[0];
    return {
      id: uniqueId,
      nameAr: p.nameAr || base.squad[idx % base.squad.length].nameAr,
      nameEn: p.nameEn || base.squad[idx % base.squad.length].nameEn,
      position: p.position || 'MID',
      number: typeof p.number === 'number' ? p.number : idx + 1,
      slotIndex: isStarter ? assignedSlot : -1,
      pitchX:
        typeof p.pitchX === 'number' && p.pitchX >= 6 && p.pitchX <= 94
          ? p.pitchX
          : Math.round(slotDef.nx * 100),
      pitchY:
        typeof p.pitchY === 'number' && p.pitchY >= 8 && p.pitchY <= 92
          ? p.pitchY
          : Math.round(slotDef.ny * 100),
      rating: typeof p.rating === 'number' ? p.rating : 75,
      baseValue:
        typeof p.baseValue === 'number'
          ? !raw.thousandsUnifiedV1 && p.baseValue < 5000
            ? p.baseValue * 1000
            : p.baseValue
          : 250_000,
      marketValue:
        typeof p.marketValue === 'number'
          ? !raw.thousandsUnifiedV1 && p.marketValue < 5000
            ? p.marketValue * 1000
            : p.marketValue
          : 250_000,
      stamina: typeof p.stamina === 'number' ? p.stamina : 90,
      sharpness: typeof p.sharpness === 'number' ? p.sharpness : 80,
      morale: typeof p.morale === 'number' ? p.morale : 76,
      goals: typeof p.goals === 'number' ? p.goals : 0,
      assists: typeof p.assists === 'number' ? p.assists : 0,
      formScore: typeof p.formScore === 'number' ? p.formScore : 7,
      injury:
        p.injury === 'injured'
          ? ('injured' as const)
          : p.injury === 'knock'
          ? ('knock' as const)
          : ('healthy' as const),
      injuryDaysLeft: typeof p.injuryDaysLeft === 'number' ? p.injuryDaysLeft : 0,
      yellowCard: Boolean(p.yellowCard),
      redCard: Boolean(p.redCard),
      starter: isStarter,
      kickTaker: Boolean(p.kickTaker),
      instruction: p.instruction || 'default',
      aptitude:
        typeof p.aptitude === 'number' && p.aptitude >= 0.4 && p.aptitude <= 1
          ? p.aptitude
          : Math.min(0.95, Math.max(0.55, Number((0.66 + ((idx % 5) * 0.05)).toFixed(2)))),
      pendingQuestion: p.pendingQuestion ?? null,
      lastReplyAr: p.lastReplyAr,
      lastReplyEn: p.lastReplyEn,
    };
  });

  // Promote bench players if legacy save only had < 11 starters
  let starterCount = normalizedSquad.filter((p) => p.starter).length;
  for (let i = 0; i < normalizedSquad.length && starterCount < 11; i++) {
    if (!normalizedSquad[i].starter) {
      const slotDef = FORMATION_SLOTS[starterCount] || FORMATION_SLOTS[0];
      normalizedSquad[i] = {
        ...normalizedSquad[i],
        starter: true,
        slotIndex: starterCount,
        pitchX: Math.round(slotDef.nx * 100),
        pitchY: Math.round(slotDef.ny * 100),
      };
      starterCount += 1;
    }
  }

  // Guarantee unique slot indices 0..10 across up to 11 starters
  const usedSlots = new Set<number>();
  const slotFixedSquad: ManagerPlayer[] = normalizedSquad.map((p): ManagerPlayer => {
    if (!p.starter) return { ...p, slotIndex: -1 };
    if (usedSlots.size >= 11) return { ...p, starter: false, slotIndex: -1 };
    let slot = p.slotIndex;
    if (slot < 0 || slot > 10 || usedSlots.has(slot)) {
      for (let s = 0; s <= 10; s++) {
        if (!usedSlots.has(s)) {
          slot = s;
          break;
        }
      }
    }
    usedSlots.add(slot);
    const slotDef = FORMATION_SLOTS[slot] || FORMATION_SLOTS[0];
    return {
      ...p,
      slotIndex: slot,
      pitchX: p.pitchX || Math.round(slotDef.nx * 100),
      pitchY: p.pitchY || Math.round(slotDef.ny * 100),
    };
  });

  const onboardingCompleted = Boolean(raw.onboardingCompleted);
  const managerName =
    typeof raw.managerName === 'string' ? raw.managerName.trim() : '';

  const hasAnyQuestion = slotFixedSquad.some((p) => Boolean(p.pendingQuestion));
  const rawSquadFixed = hasAnyQuestion
    ? slotFixedSquad
    : assignInitialSquadQuestions(slotFixedSquad);
  const finalSquad = onboardingCompleted ? rawSquadFixed : base.squad;

  const normalizedMatchday =
    typeof raw.matchday === 'number' && Number.isFinite(raw.matchday)
      ? ((Math.max(1, Math.floor(raw.matchday)) - 1) % 34) + 1
      : base.matchday;
  const normalizedSeason =
    typeof raw.seasonNumber === 'number' && Number.isFinite(raw.seasonNumber)
      ? Math.max(1, Math.floor(raw.seasonNumber))
      : base.seasonNumber;
  const mergedComp = {
    ...base.competitions,
    ...(raw.competitions || {}),
  };
  mergedComp.leaguePlayed = Math.max(0, Math.min(34, mergedComp.leaguePlayed));

  const leagueSchedule =
    Array.isArray(raw.leagueSchedule) && raw.leagueSchedule.length === 34
      ? raw.leagueSchedule
      : generateManagerDoubleRoundRobinSchedule();

  const rawStandings =
    Array.isArray(raw.leagueStandings) &&
    raw.leagueStandings.length === EGYPTIAN_CLUBS.length
      ? raw.leagueStandings.map((r) => ({ ...r }))
      : createInitialManagerStandings();

  const sortedStandings = sortManagerStandings(rawStandings);
  const rankIdx = sortedStandings.findIndex((r) => r.clubId === base.clubId);
  if (rankIdx >= 0 && raw.leagueStandings?.length === EGYPTIAN_CLUBS.length) {
    const userRow = sortedStandings[rankIdx];
    mergedComp.leaguePlayed = userRow.played;
    mergedComp.leagueWon = userRow.won;
    mergedComp.leagueDraw = userRow.draw;
    mergedComp.leagueLost = userRow.lost;
    mergedComp.leaguePoints = userRow.points;
    mergedComp.leagueRank = rankIdx + 1;
  }

  const rawScorers =
    Array.isArray(raw.leagueScorers) && raw.leagueScorers.length >= EGYPTIAN_CLUBS.length * 10
      ? syncUserSquadWithLeagueScorers(raw.leagueScorers, base.clubId, finalSquad)
      : buildInitialManagerLeagueScorers(base.clubId, finalSquad);

  return {
    ...base,
    ...raw,
    managerName,
    onboardingCompleted,
    passingStyle: raw.passingStyle === 'one_touch' ? 'one_touch' : 'mixed',
    pitchWidth:
      raw.pitchWidth === 'wider' || raw.pitchWidth === 'narrow'
        ? raw.pitchWidth
        : 'balanced',
    tempo:
      raw.tempo === 'calm' || raw.tempo === 'fast' ? raw.tempo : 'calm',
    seasonNumber: normalizedSeason,
    matchday: normalizedMatchday,
    restDaysRemaining: 0,
    budget:
      typeof raw.budget === 'number'
        ? Math.max(
            0,
            !raw.thousandsUnifiedV1 && raw.budget < 50000
              ? raw.budget * 1000
              : raw.budget
          )
        : base.budget,
    teamSpirit: typeof raw.teamSpirit === 'number' ? raw.teamSpirit : base.teamSpirit,
    boardConfidence:
      typeof raw.boardConfidence === 'number' ? raw.boardConfidence : base.boardConfidence,
    teamMentality: raw.teamMentality || 'balanced',
    defensiveLine: raw.defensiveLine || 'normal',
    pressingIntensity: raw.pressingIntensity || 'medium',
    scrimmageFocusType: raw.scrimmageFocusType || 'pressing',
    trainingNoteAr: raw.trainingNoteAr || base.trainingNoteAr,
    trainingNoteEn: raw.trainingNoteEn || base.trainingNoteEn,
    trophies: Array.isArray(raw.trophies) ? raw.trophies : [],
    chatLog: Array.isArray(raw.chatLog) ? raw.chatLog.slice(-18) : base.chatLog,
    performanceLog: Array.isArray(raw.performanceLog)
      ? raw.performanceLog.slice(-40)
      : [],
    signedMarketPlayerIds: Array.isArray(raw.signedMarketPlayerIds)
      ? raw.signedMarketPlayerIds
      : [],
    squad: finalSquad,
    competitions: mergedComp,
    pendingClubOffer: raw.pendingClubOffer
      ? {
          ...raw.pendingClubOffer,
          budgetBonus:
            !raw.thousandsUnifiedV1 && raw.pendingClubOffer.budgetBonus < 10000
              ? raw.pendingClubOffer.budgetBonus * 1000
              : raw.pendingClubOffer.budgetBonus,
        }
      : null,
    activeTraining: null,
    activeTrainings: (() => {
      const result: Partial<
        Record<ManagerPlayer['position'], { playerId: string; startedAt: number; endsAt: number }>
      > = {};
      const positions: ManagerPlayer['position'][] = ['GK', 'DEF', 'MID', 'FWD'];
      if (raw.activeTrainings && typeof raw.activeTrainings === 'object') {
        for (const pos of positions) {
          const slot = raw.activeTrainings[pos];
          if (slot && typeof slot.playerId === 'string' && typeof slot.endsAt === 'number') {
            const matchesPos = finalSquad.some((p) => p.id === slot.playerId && p.position === pos);
            if (matchesPos) {
              result[pos] = slot;
            }
          }
        }
      }
      if (
        raw.activeTraining &&
        typeof raw.activeTraining.playerId === 'string' &&
        typeof raw.activeTraining.endsAt === 'number'
      ) {
        const legacyPlayer = finalSquad.find((p) => p.id === raw.activeTraining?.playerId);
        if (legacyPlayer && !result[legacyPlayer.position]) {
          result[legacyPlayer.position] = raw.activeTraining;
        }
      }
      return result;
    })(),
    seasonEndedOfferUnlocked: Boolean(raw.seasonEndedOfferUnlocked),
    thousandsUnifiedV1: true,
    leagueSchedule,
    leagueStandings: sortedStandings,
    leagueScorers: rawScorers,
    pendingSeasonAwards: raw.pendingSeasonAwards ?? null,
  };
}

export function loadManagerCareer(preferredClubId = 'ghazl-mahalla'): ManagerCareerState {
  try {
    const raw = window.localStorage.getItem(MANAGER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ManagerCareerState>;
      const repaired = ensureManagerCareerFields(parsed, preferredClubId);
      writeManagerCareer(repaired);
      return repaired;
    }

    // One-time safe migration if user had a legacy manager career inside Player save
    const legacySaveRaw = window.localStorage.getItem(LEGACY_PLAYER_STORAGE_KEY);
    if (legacySaveRaw) {
      const legacyParsed = JSON.parse(legacySaveRaw) as {
        selectedClubId?: string;
        managerCareer?: Partial<ManagerCareerState>;
      };
      if (legacyParsed?.managerCareer) {
        const migrated = ensureManagerCareerFields(
          legacyParsed.managerCareer,
          legacyParsed.selectedClubId || preferredClubId
        );
        writeManagerCareer(migrated);
        return migrated;
      }
    }
  } catch {
    // Ignore storage read errors and start fresh manager career
  }

  const fresh = createInitialManagerCareer(preferredClubId);
  writeManagerCareer(fresh);
  return fresh;
}

export function writeManagerCareer(state: ManagerCareerState): void {
  try {
    window.localStorage.setItem(MANAGER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function resetManagerCareer(
  clubId: string,
  managerName = '',
  onboardingCompleted = true
): ManagerCareerState {
  const base = createInitialManagerCareer(clubId);
  const fresh: ManagerCareerState = {
    ...base,
    managerName: managerName.trim() || base.managerName,
    onboardingCompleted,
  };
  writeManagerCareer(fresh);
  return fresh;
}
