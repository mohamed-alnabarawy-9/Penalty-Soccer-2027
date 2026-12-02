import { BanRecord, SaveData } from '../types/game';

const BAN_LS_KEY = '_ps_guard_ban_v1';
const SHADOW_LS_KEY = '_ps_mirror_state_v1';
const BAN_SS_KEY = '_ps_session_lock_v1';
const IDB_NAME = 'ps_integrity_store';
const IDB_STORE = 'locks';
const IDB_BAN_KEY = 'permanent_ban';

const SALT_A = 0x811c9dc5;
const SALT_B = 'PS2627_NABRAAWY_GUARD_X9';

function fnvMix(input: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function computeLegacySaveSignature(data: SaveData): string {
  const payload = JSON.stringify({
    c: data.coins,
    g: data.totalGoals,
    s: data.totalSaves,
    mw: data.matchesWon,
    mp: data.matchesPlayed,
    bs: data.bestStreak,
    uc: [...(data.unlockedClubs || [])].sort(),
    sc: data.selectedClubId || '',
    ub: [...(data.unlockedBalls || [])].sort(),
    ua: [...(data.unlockedAchievements || [])].sort(),
    ca: [...(data.claimedAchievements || [])].sort(),
    pp: {
      o: data.playerProfile?.overall ?? 40,
      sp: data.playerProfile?.shotPowerLevel ?? 40,
      st: data.playerProfile?.staminaLevel ?? 40,
      f: Math.round((data.playerProfile?.fitness ?? 100) * 10),
    },
    rn: data.registeredPlayerName || '',
    lg: {
      sn: data.league?.seasonNumber ?? 1,
      mp: data.league?.matchesPlayed ?? 0,
      sg: data.league?.seasonGoals ?? 0,
      ss: data.league?.seasonSaves ?? 0,
    },
    bn: data.banRecord ? data.banRecord.code + ':' + data.banRecord.detectedAt : '',
  });
  const h1 = fnvMix(SALT_B + '|' + payload, SALT_A);
  const h2 = fnvMix(payload + '|' + SALT_B, h1 ^ 0x9e3779b9);
  return `${h1.toString(36)}-${h2.toString(36)}`;
}

export function computeSaveSignature(data: SaveData): string {
  const payload = JSON.stringify({
    c: data.coins,
    g: data.totalGoals,
    s: data.totalSaves,
    mw: data.matchesWon,
    mp: data.matchesPlayed,
    bs: data.bestStreak,
    uc: [...(data.unlockedClubs || [])].sort(),
    sc: data.selectedClubId || '',
    ub: [...(data.unlockedBalls || [])].sort(),
    ua: [...(data.unlockedAchievements || [])].sort(),
    ca: [...(data.claimedAchievements || [])].sort(),
    cw: [...(data.claimedWeeklyMissions || [])].sort(),
    cs: [...(data.claimedSeasonalMissions || [])].sort(),
    da: data.dailyAttempt
      ? `${data.dailyAttempt.date}:${data.dailyAttempt.scored ? 1 : 0}:${data.dailyAttempt.coinsAwarded}`
      : '',
    fk: data.freeKickLevel ?? 1,
    tr: (data.trophies || []).length,
    pp: {
      o: data.playerProfile.overall,
      sp: data.playerProfile.shotPowerLevel,
      st: data.playerProfile.staminaLevel,
      f: Math.round(data.playerProfile.fitness * 10),
      inj: data.playerProfile.injuryStatus || 'healthy',
    },
    rn: data.registeredPlayerName || '',
    lg: {
      sn: data.league.seasonNumber,
      dv: data.league.division ?? 1,
      mp: data.league.matchesPlayed,
      sg: data.league.seasonGoals,
      ss: data.league.seasonSaves,
      cr: data.league.cupRound ?? 'qf',
    },
    bn: data.banRecord ? data.banRecord.code + ':' + data.banRecord.detectedAt : '',
  });
  const h1 = fnvMix(SALT_B + '|' + payload, SALT_A);
  const h2 = fnvMix(payload + '|' + SALT_B, h1 ^ 0x9e3779b9);
  return `v2:${h1.toString(36)}-${h2.toString(36)}`;
}

export function verifySaveIntegrity(
  parsed: Partial<SaveData>
): { ok: boolean; reasonAr: string; reasonEn: string; code: string } {
  // Check impossible stat ranges (thousands unified)
  if (typeof parsed.coins === 'number' && (parsed.coins < 0 || parsed.coins > 500_000_000 || !Number.isFinite(parsed.coins))) {
    return {
      ok: false,
      code: 'AC-STAT-COINS',
      reasonAr: 'تم رصد تعديل غير مشروع في رصيد العملات.',
      reasonEn: 'Illegal coin balance modification detected.',
    };
  }
  if (
    parsed.dailyAttempt &&
    typeof parsed.dailyAttempt.coinsAwarded === 'number' &&
    (parsed.dailyAttempt.coinsAwarded < 0 || parsed.dailyAttempt.coinsAwarded > 100_000)
  ) {
    return {
      ok: false,
      code: 'AC-STAT-DAILY',
      reasonAr: 'تم رصد تلاعب في مكافأة المحاولة اليومية.',
      reasonEn: 'Daily attempt coin reward tampering detected.',
    };
  }
  if (
    parsed.dailyAttempt?.attemptedAt !== undefined &&
    (typeof parsed.dailyAttempt.attemptedAt !== 'number' ||
      !Number.isFinite(parsed.dailyAttempt.attemptedAt) ||
      parsed.dailyAttempt.attemptedAt < 0 ||
      parsed.dailyAttempt.attemptedAt > Date.now() + 60_000)
  ) {
    return {
      ok: false,
      code: 'AC-STAT-DAILY-TIME',
      reasonAr: 'تم رصد تلاعب في توقيت المحاولة اليومية (24 ساعة).',
      reasonEn: 'Daily 24-hour attempt timestamp tampering detected.',
    };
  }
  if (
    parsed.playerProfile &&
    (parsed.playerProfile.overall > 99 ||
      parsed.playerProfile.overall < 10 ||
      parsed.playerProfile.shotPowerLevel > 99 ||
      parsed.playerProfile.staminaLevel > 99 ||
      parsed.playerProfile.fitness > 100 ||
      parsed.playerProfile.fitness < 0)
  ) {
    return {
      ok: false,
      code: 'AC-STAT-OVR',
      reasonAr: 'تم رصد تلاعب في طاقات اللاعب خارج الحدود المسموحة.',
      reasonEn: 'Player attribute tampering out of bounds detected.',
    };
  }
  if (
    typeof parsed.matchesWon === 'number' &&
    typeof parsed.matchesPlayed === 'number' &&
    parsed.matchesWon > parsed.matchesPlayed + 25
  ) {
    return {
      ok: false,
      code: 'AC-STAT-MATCH',
      reasonAr: 'تم رصد تلاعب في سجل المباريات والانتصارات.',
      reasonEn: 'Match record tampering detected.',
    };
  }

  // Verify cryptographic signature when an existing save already carries one (support v1 legacy & v2)
  if (typeof parsed._integritySig === 'string' && parsed._integritySig.length > 0) {
    const sig = parsed._integritySig;
    const expected = sig.startsWith('v2:')
      ? computeSaveSignature(parsed as SaveData)
      : computeLegacySaveSignature(parsed as SaveData);
    if (sig !== expected) {
      return {
        ok: false,
        code: 'AC-SIG-MISMATCH',
        reasonAr: 'تم اكتشاف تعديل يدوي أو اختراق في ملف الحفظ المحلي (LocalStorage).',
        reasonEn: 'Manual save tampering or external storage hack detected.',
      };
    }
  } else if (
    (typeof parsed.coins === 'number' && parsed.coins > 2_000_000) ||
    (parsed.playerProfile && parsed.playerProfile.overall > 60)
  ) {
    return {
      ok: false,
      code: 'AC-SIG-MISSING',
      reasonAr: 'ملف حفظ غير موثّق أو معدل عبر أدوات المطورين.',
      reasonEn: 'Unsigned or externally injected save data detected.',
    };
  }

  return { ok: true, code: '', reasonAr: '', reasonEn: '' };
}

export function createBanRecord(
  code: string,
  reasonAr: string,
  reasonEn: string
): BanRecord {
  return {
    code,
    reasonAr,
    reasonEn,
    detectedAt: Date.now(),
  };
}

export function persistBanRecord(ban: BanRecord): void {
  const payload = JSON.stringify(ban);
  try {
    localStorage.setItem(BAN_LS_KEY, payload);
  } catch {
    // ignore
  }
  try {
    sessionStorage.setItem(BAN_SS_KEY, payload);
  } catch {
    // ignore
  }
  try {
    if (typeof indexedDB !== 'undefined') {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(ban, IDB_BAN_KEY);
          tx.oncomplete = () => db.close();
        } catch {
          // ignore
        }
      };
    }
  } catch {
    // ignore
  }
}

export function readSyncBanRecord(): BanRecord | null {
  for (const store of [
    () => localStorage.getItem(BAN_LS_KEY),
    () => sessionStorage.getItem(BAN_SS_KEY),
  ]) {
    try {
      const raw = store();
      if (raw) {
        const parsed = JSON.parse(raw) as BanRecord;
        if (parsed && parsed.code && parsed.detectedAt) return parsed;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export function readAsyncIndexedDbBan(): Promise<BanRecord | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(IDB_BAN_KEY);
          getReq.onsuccess = () => {
            const val = getReq.result as BanRecord | undefined;
            db.close();
            resolve(val && val.code ? val : null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function writeShadowSnapshot(data: SaveData): void {
  try {
    localStorage.setItem(
      SHADOW_LS_KEY,
      JSON.stringify({
        coins: data.coins,
        overall: data.playerProfile.overall,
        sig: data._integritySig || '',
        ts: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}

export function readShadowSnapshot(): {
  coins: number;
  overall: number;
  sig: string;
  ts: number;
} | null {
  try {
    const raw = localStorage.getItem(SHADOW_LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Behavioral AI / Bot / Scripted Input Detector
 * Monitors reaction latencies, charge durations, coordinate entropy, and event trust.
 */
export class BotBehaviorMonitor {
  private aimingStartedAt = 0;
  private chargeStartedAt = 0;
  private reactionDelays: number[] = [];
  private chargeHoldDurations: number[] = [];
  private aimPoints: { x: number; y: number }[] = [];
  private inhumanFastCount = 0;
  private microHoldCount = 0;

  public markAimingStart() {
    this.aimingStartedAt = performance.now();
  }

  public checkEventTrust(isTrusted: boolean): BanRecord | null {
    if (!isTrusted) {
      return createBanRecord(
        'AC-BOT-SYNTHETIC',
        'تم اكتشاف نقرات برمجية آلية (Bot / Script) أثناء اللعب — تم حظرك نهائياً مدى الحياة.',
        'Automated synthetic input (Bot/Script) detected — permanently banned for life.'
      );
    }
    return null;
  }

  public recordShootChargeStart(isTrusted: boolean): BanRecord | null {
    const trustBan = this.checkEventTrust(isTrusted);
    if (trustBan) return trustBan;

    const now = performance.now();
    this.chargeStartedAt = now;

    if (this.aimingStartedAt > 0) {
      const delay = now - this.aimingStartedAt;
      if (delay < 38) {
        this.inhumanFastCount++;
        if (this.inhumanFastCount >= 3) {
          return createBanRecord(
            'AC-AI-REACTION',
            'تم رصد سرعة رد فعل غير بشرية مطابقة للذكاء الاصطناعي — تم حظرك نهائياً مدى الحياة.',
            'Inhuman AI-level reaction timing detected — permanently banned for life.'
          );
        }
      }
      this.reactionDelays.push(delay);
      if (this.reactionDelays.length > 8) this.reactionDelays.shift();
    }
    return null;
  }

  public recordShootChargeRelease(
    isTrusted: boolean,
    aimX: number,
    aimY: number
  ): BanRecord | null {
    const trustBan = this.checkEventTrust(isTrusted);
    if (trustBan) return trustBan;

    const now = performance.now();
    if (this.chargeStartedAt > 0) {
      const hold = now - this.chargeStartedAt;
      if (hold < 16) {
        this.microHoldCount++;
        if (this.microHoldCount >= 3) {
          return createBanRecord(
            'AC-MACRO-HOLD',
            'تم رصد استخدام ماكرو أو ضغط آلي متكرر في التسديد — تم حظرك نهائياً مدى الحياة.',
            'Automated macro clicking detected on kick trigger — permanently banned for life.'
          );
        }
      }
      this.chargeHoldDurations.push(hold);
      if (this.chargeHoldDurations.length > 8) this.chargeHoldDurations.shift();
    }

    this.aimPoints.push({ x: aimX, y: aimY });
    if (this.aimPoints.length > 8) this.aimPoints.shift();

    // Check robotic zero-variance timing across 5+ kicks
    if (this.chargeHoldDurations.length >= 5) {
      const recent = this.chargeHoldDurations.slice(-5);
      const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
      const variance =
        recent.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) /
        recent.length;
      const stdDev = Math.sqrt(variance);
      if (stdDev < 2.2) {
        return createBanRecord(
          'AC-AI-CADENCE',
          'تم اكتشاف نمط توقيت آلي منتظم بدقة الروبوت (AI Bot) — تم حظرك نهائياً مدى الحياة.',
          'Robotic zero-variance AI cadence detected — permanently banned for life.'
        );
      }
    }

    // Check identical scripted reaction loops
    if (this.reactionDelays.length >= 5) {
      const recentR = this.reactionDelays.slice(-5);
      const meanR = recentR.reduce((a, b) => a + b, 0) / recentR.length;
      const varR =
        recentR.reduce((acc, v) => acc + (v - meanR) * (v - meanR), 0) /
        recentR.length;
      if (Math.sqrt(varR) < 2.5 && meanR < 400) {
        return createBanRecord(
          'AC-AI-LOOP',
          'تم رصد حلقة لعب آلية (AI Bot Loop) — تم حظرك نهائياً مدى الحياة.',
          'Automated AI gameplay loop detected — permanently banned for life.'
        );
      }
    }

    return null;
  }

  public recordKeeperAction(isTrusted: boolean): BanRecord | null {
    const trustBan = this.checkEventTrust(isTrusted);
    if (trustBan) return trustBan;

    if (this.aimingStartedAt > 0) {
      const delay = performance.now() - this.aimingStartedAt;
      if (delay < 34) {
        this.inhumanFastCount++;
        if (this.inhumanFastCount >= 3) {
          return createBanRecord(
            'AC-AI-KEEPER',
            'تم رصد تدخل ذكاء اصطناعي/بوت في توقيت الحراسة — تم حظرك نهائياً مدى الحياة.',
            'Inhuman AI goalkeeper timing detected — permanently banned for life.'
          );
        }
      }
    }
    return null;
  }
}
