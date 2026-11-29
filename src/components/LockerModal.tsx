import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Check,
  Coins,
  Crown,
  Dumbbell,
  Flame,
  HeartPulse,
  ListOrdered,
  Lock,
  Medal,
  Play,
  Shield,
  Sparkles,
  Stethoscope,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  BALLS,
  computeTakerLineup,
  EGYPTIAN_CLUBS,
  getEffectiveOverall,
  getFitnessRecoveryCost,
  getInjuryTreatmentCost,
  getShotUpgradeCost,
  getStaminaUpgradeCost,
  SEASONAL_MISSIONS,
  STARTER_CLUB_IDS,
  TEXT,
  WEEKLY_MISSIONS,
} from '../data/customization';
import { soundEngine } from '../game/sound';
import { Language, MissionDef, SaveData } from '../types/game';
import {
  getAchievementProgress,
  getMissionProgress,
  getPreTransferNews,
  getUnclaimedMissionsAndAchievementsCount,
  isContractLocked,
  sortStandings,
} from '../utils/storage';

export type LockerTab = 'training' | 'clubs' | 'standings' | 'achievements';

interface LockerModalProps {
  lang: Language;
  saveData: SaveData;
  initialTab?: LockerTab;
  onClose: () => void;
  onEquipClub: (clubId: string) => void;
  onAcceptTransferOffer: (clubId: string) => void;
  onUpgradeShot: () => void;
  onUpgradeStamina: () => void;
  onRecoverFitness: () => void;
  onTreatInjury: () => void;
  onBuyOrEquipBall: (ballId: string) => void;
  onStartNewSeason: () => void;
  onClaimAchievement: (id: string) => void;
  onClaimAllAchievements: () => void;
  onClaimWeeklyMission: (mission: MissionDef) => void;
  onClaimSeasonalMission: (mission: MissionDef) => void;
  onPlayCupMatch: () => void;
  onUpdatePlayerName: (name: string) => void;
  onOpenPodium?: () => void;
}

export const LockerModal: React.FC<LockerModalProps> = ({
  lang,
  saveData,
  initialTab = 'clubs',
  onClose,
  onEquipClub,
  onAcceptTransferOffer,
  onUpgradeShot,
  onUpgradeStamina,
  onRecoverFitness,
  onTreatInjury,
  onBuyOrEquipBall,
  onStartNewSeason,
  onClaimAchievement,
  onClaimAllAchievements,
  onClaimWeeklyMission,
  onClaimSeasonalMission,
  onPlayCupMatch,
  onUpdatePlayerName,
  onOpenPodium,
}) => {
  const [tab, setTab] = useState<LockerTab>(initialTab);
  const [nameInput, setNameInput] = useState(saveData.registeredPlayerName || 'النبراوي');
  const [nameSavedFlash, setNameSavedFlash] = useState(false);
  const t = TEXT[lang];

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setNameInput(saveData.registeredPlayerName || 'النبراوي');
  }, [saveData.registeredPlayerName]);

  const activeClub =
    EGYPTIAN_CLUBS.find((c) => c.id === saveData.selectedClubId) ||
    EGYPTIAN_CLUBS.find((c) => STARTER_CLUB_IDS.includes(c.id)) ||
    EGYPTIAN_CLUBS[EGYPTIAN_CLUBS.length - 1];

  const profile = saveData.playerProfile;
  const effectiveOvr = getEffectiveOverall(profile);
  const shotCost = getShotUpgradeCost(profile.shotPowerLevel);
  const staminaCost = getStaminaUpgradeCost(profile.staminaLevel);
  const recoveryCost = getFitnessRecoveryCost(profile.fitness);
  const injuryCost = getInjuryTreatmentCost(profile);
  const injuryStatus = profile.injuryStatus ?? 'healthy';
  const takerLineup = computeTakerLineup(
    activeClub,
    effectiveOvr,
    saveData.registeredPlayerName
  );
  const transferNews = getPreTransferNews(saveData);

  const starterClubs = EGYPTIAN_CLUBS.filter((c) =>
    STARTER_CLUB_IDS.includes(c.id)
  );
  const otherClubs = EGYPTIAN_CLUBS.filter(
    (c) => !STARTER_CLUB_IDS.includes(c.id)
  );
  const isFreeAgent = !saveData.selectedClubId;
  const contractLocked = isContractLocked(saveData);

  const sortedStandings = sortStandings(saveData.league.standings);
  const clubLookup = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
  const seasonDone =
    saveData.league.matchesPlayed >= saveData.league.seasonLength;

  const transferOffers = saveData.league.transferOffers ?? [];
  const unclaimedAchCount = getUnclaimedMissionsAndAchievementsCount(
    saveData,
    WEEKLY_MISSIONS,
    SEASONAL_MISSIONS
  );
  const claimedAchSet = new Set(saveData.claimedAchievements || []);
  const claimedWeeklySet = new Set(saveData.claimedWeeklyMissions || []);
  const claimedSeasonalSet = new Set(saveData.claimedSeasonalMissions || []);

  const cupRound = saveData.league.cupRound ?? 'qf';
  const cupOpponent = clubLookup.get(saveData.league.cupOpponentId);
  const cupActive = cupRound === 'qf' || cupRound === 'sf' || cupRound === 'final';
  const division = saveData.league.division === 2 ? 2 : 1;

  const renderClubCard = (club: (typeof EGYPTIAN_CLUBS)[number]) => {
    const unlocked = saveData.unlockedClubs.includes(club.id);
    const selected = saveData.selectedClubId === club.id;
    const isStarter = STARTER_CLUB_IDS.includes(club.id);
    const isElite = club.tier === 'elite';
    const disabledBtn = !unlocked || contractLocked || selected;

    return (
      <div
        key={club.id}
        className={`flex flex-col justify-between rounded-xl border p-2.5 transition ${
          selected
            ? 'border-[#d4af37] bg-[#d4af37]/12'
            : isElite
            ? 'border-[#d4af37]/35 bg-[#15120a]/90'
            : 'border-white/10 bg-white/[0.03]'
        }`}
      >
        <div className="flex flex-col items-center">
          <div className="flex w-full items-center justify-between text-[10px] font-black">
            <span className="flex items-center gap-0.5 text-[#f3d26b] tabular-nums">
              <Zap className="h-3 w-3" />
              {club.rating}
            </span>
            {isElite ? (
              <Crown className="h-3.5 w-3.5 text-[#f3d26b]" />
            ) : isStarter ? (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                {lang === 'ar' ? 'بداية' : 'Start'}
              </span>
            ) : null}
          </div>
          <div className="relative my-1 flex h-11 w-11 items-center justify-center rounded-xl bg-[#07090e]">
            <svg viewBox="0 0 64 64" className="h-8 w-8">
              <path
                d="M20 14 L10 22 L16 32 L21 28 L21 52 L43 52 L43 28 L48 32 L54 22 L44 14 L38 18 L26 18 Z"
                fill={club.primary}
                stroke={club.secondary}
                strokeWidth="2.8"
              />
              <text
                x="32"
                y="38"
                textAnchor="middle"
                fill={club.secondary}
                fontSize="13"
                fontWeight="800"
              >
                10
              </text>
            </svg>
          </div>
          <p className="text-center text-xs font-extrabold text-white line-clamp-1">
            {lang === 'ar' ? club.nameAr : club.nameEn}
          </p>
        </div>

        <button
          type="button"
          disabled={disabledBtn}
          onClick={() => !disabledBtn && onEquipClub(club.id)}
          className={`mt-2 flex min-h-[34px] w-full items-center justify-center gap-1 rounded-lg text-[10px] font-bold transition ${
            selected
              ? 'bg-[#d4af37] text-[#07080b]'
              : contractLocked
              ? 'cursor-not-allowed bg-white/5 text-amber-300/75'
              : unlocked
              ? 'bg-emerald-700/80 text-white hover:bg-emerald-600'
              : 'cursor-not-allowed bg-white/5 text-slate-400'
          }`}
        >
          {selected ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>{t.equipped}</span>
            </>
          ) : contractLocked ? (
            <>
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">{t.contractLockedBadge}</span>
            </>
          ) : unlocked ? (
            <span>{t.equip}</span>
          ) : (
            <>
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">{t.lockedByTransfer}</span>
            </>
          )}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3">
      <div className="flex h-full max-h-[480px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#d4af37]/35 bg-[#0c1018] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-extrabold text-white hover:bg-white/15 transition"
            >
              {lang === 'ar' ? (
                <ArrowRight className="h-3.5 w-3.5 text-[#f3d26b]" />
              ) : (
                <ArrowLeft className="h-3.5 w-3.5 text-[#f3d26b]" />
              )}
              <span>{t.back}</span>
            </button>
            <h2 className="text-sm font-extrabold text-white sm:text-base">
              {tab === 'standings'
                ? t.leagueTableTitle
                : tab === 'training'
                ? t.trainingTab
                : tab === 'achievements'
                ? t.missionsTab
                : t.locker}
            </h2>
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#f3d26b] tabular-nums">
              <Coins className="h-4 w-4 text-[#d4af37]" />
              <span>{saveData.coins}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('training');
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === 'training'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Dumbbell className="h-3.5 w-3.5" />
              <span>{t.trainingTab}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('clubs');
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === 'clubs'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              <span>{t.clubsTab}</span>
              {transferOffers.length > 0 && (
                <span className="ms-0.5 rounded-full bg-emerald-500 px-1.5 text-[10px] font-black text-[#07080b]">
                  {transferOffers.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('standings');
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === 'standings'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              <span>{t.standingsTab}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab('achievements');
              }}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                tab === 'achievements'
                  ? 'bg-[#d4af37] text-[#07080b]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>{t.missionsTab}</span>
              {unclaimedAchCount > 0 && (
                <span className="ms-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-black text-white tabular-nums">
                  {unclaimedAchCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {/* TRAINING, FITNESS & 5-TAKER ORDER TAB */}
          {tab === 'training' && (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
              {/* Left 7 cols: Player Stats, Upgrades & Fitness Recovery */}
              <div className="space-y-3 md:col-span-7">
                {/* Overall & Fitness Status */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#d4af37]/40 bg-gradient-to-br from-[#d4af37]/15 to-transparent p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                      <span>{t.overallLabel}</span>
                      <Activity className="h-4 w-4 text-[#f3d26b]" />
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-display text-3xl font-black text-white tabular-nums">
                        {effectiveOvr}
                      </span>
                      {effectiveOvr < profile.overall && (
                        <span className="text-xs font-bold text-red-400 tabular-nums">
                          ({profile.overall})
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {t.autoDifficultyNote}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/15 bg-white/[0.03] p-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                      <span>{t.fitnessLabel}</span>
                      <HeartPulse
                        className={`h-4 w-4 ${
                          profile.fitness < 60
                            ? 'text-red-400'
                            : 'text-emerald-400'
                        }`}
                      />
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span
                        className={`font-display text-2xl font-black tabular-nums ${
                          profile.fitness < 35
                            ? 'text-red-400'
                            : profile.fitness < 60
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {Math.round(profile.fitness)}%
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {profile.fitness >= 60 ? t.fitnessReady : ''}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full transition-all ${
                          profile.fitness < 35
                            ? 'bg-red-500'
                            : profile.fitness < 60
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{
                          width: `${Math.max(4, Math.min(100, profile.fitness))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {(profile.fitness < 60 || injuryStatus !== 'healthy') && (
                  <div className="rounded-xl border border-red-500/40 bg-red-950/35 px-3 py-2 text-xs font-bold text-red-200">
                    {t.fatigueWarning}
                  </div>
                )}

                {/* Medical Clinic / Injury Status Card */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Stethoscope
                      className={`h-4 w-4 ${
                        injuryStatus === 'injured'
                          ? 'text-red-400'
                          : injuryStatus === 'minor_strain'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-black text-white">
                        {injuryStatus === 'injured'
                          ? t.injuryInjuredLabel
                          : injuryStatus === 'minor_strain'
                          ? t.injuryStrainLabel
                          : t.injuryHealthyLabel}
                      </div>
                      {injuryStatus !== 'healthy' &&
                        profile.injuryMatchesRemaining > 0 && (
                          <div className="text-[10px] font-bold text-slate-300">
                            {lang === 'ar'
                              ? `الشفاء التلقائي بعد ${profile.injuryMatchesRemaining} مباراة`
                              : `Auto-recovers in ${profile.injuryMatchesRemaining} matches`}
                          </div>
                        )}
                    </div>
                  </div>
                  {injuryStatus !== 'healthy' && (
                    <button
                      type="button"
                      disabled={saveData.coins < injuryCost}
                      onClick={onTreatInjury}
                      className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-black transition ${
                        saveData.coins >= injuryCost
                          ? 'bg-emerald-500 text-[#07080b] hover:bg-emerald-400'
                          : 'cursor-not-allowed bg-white/5 text-slate-500'
                      }`}
                    >
                      <span>{t.treatInjuryBtn}</span>
                      <span className="tabular-nums">· {injuryCost}</span>
                    </button>
                  )}
                </div>

                {/* Registered Jersey Name Editor (Shown on back of 3D jersey + Transfer News) */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    soundEngine.playClick();
                    onUpdatePlayerName(nameInput);
                    setNameSavedFlash(true);
                    window.setTimeout(() => setNameSavedFlash(false), 1600);
                  }}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                >
                  <label className="text-xs font-bold text-slate-300">
                    {t.playerNameLabel}:
                  </label>
                  <div className="flex flex-1 items-center justify-end gap-2">
                    <input
                      type="text"
                      maxLength={18}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder={t.playerNamePlaceholder}
                      className="min-w-[130px] flex-1 max-w-[210px] rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs font-extrabold text-white outline-none focus:border-[#d4af37]"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#d4af37] px-3 py-1.5 text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] transition"
                    >
                      {nameSavedFlash ? '✓' : t.saveNameBtn}
                    </button>
                  </div>
                </form>

                {/* Upgrade & Recovery Actions */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {/* Shot Power Upgrade */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                        <span>{t.shotPowerLabel}</span>
                        <Flame className="h-4 w-4 text-orange-400" />
                      </div>
                      <div className="mt-1 font-display text-2xl font-black text-white tabular-nums">
                        {profile.shotPowerLevel}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        profile.shotPowerLevel >= 99 ||
                        saveData.coins < shotCost
                      }
                      onClick={onUpgradeShot}
                      className={`mt-2.5 flex min-h-[36px] w-full items-center justify-center gap-1 rounded-lg text-xs font-black transition ${
                        profile.shotPowerLevel >= 99
                          ? 'bg-white/10 text-slate-400'
                          : saveData.coins >= shotCost
                          ? 'bg-[#d4af37] text-[#07080b] hover:bg-[#f0cd5e]'
                          : 'cursor-not-allowed bg-white/5 text-slate-500'
                      }`}
                    >
                      {profile.shotPowerLevel >= 99 ? (
                        <span>{t.maxedOut}</span>
                      ) : (
                        <>
                          <span>{t.upgradeShotBtn}</span>
                          <span className="tabular-nums">· {shotCost}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Stamina Upgrade */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                        <span>{t.staminaLabel}</span>
                        <Zap className="h-4 w-4 text-sky-400" />
                      </div>
                      <div className="mt-1 font-display text-2xl font-black text-white tabular-nums">
                        {profile.staminaLevel}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        profile.staminaLevel >= 99 ||
                        saveData.coins < staminaCost
                      }
                      onClick={onUpgradeStamina}
                      className={`mt-2.5 flex min-h-[36px] w-full items-center justify-center gap-1 rounded-lg text-xs font-black transition ${
                        profile.staminaLevel >= 99
                          ? 'bg-white/10 text-slate-400'
                          : saveData.coins >= staminaCost
                          ? 'bg-sky-500 text-[#07080b] hover:bg-sky-400'
                          : 'cursor-not-allowed bg-white/5 text-slate-500'
                      }`}
                    >
                      {profile.staminaLevel >= 99 ? (
                        <span>{t.maxedOut}</span>
                      ) : (
                        <>
                          <span>{t.upgradeStaminaBtn}</span>
                          <span className="tabular-nums">· {staminaCost}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Fitness Recovery */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                        <span>{t.fitnessLabel}</span>
                        <HeartPulse className="h-4 w-4 text-emerald-400" />
                      </div>
                      <div className="mt-1 font-display text-2xl font-black text-emerald-400 tabular-nums">
                        {Math.round(profile.fitness)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        profile.fitness >= 100 ||
                        saveData.coins < recoveryCost
                      }
                      onClick={onRecoverFitness}
                      className={`mt-2.5 flex min-h-[36px] w-full items-center justify-center gap-1 rounded-lg text-xs font-black transition ${
                        profile.fitness >= 100
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : saveData.coins >= recoveryCost
                          ? 'bg-emerald-500 text-[#07080b] hover:bg-emerald-400'
                          : 'cursor-not-allowed bg-white/5 text-slate-500'
                      }`}
                    >
                      {profile.fitness >= 100 ? (
                        <span>100%</span>
                      ) : (
                        <>
                          <span>{t.recoverFitnessBtn}</span>
                          <span className="tabular-nums">· {recoveryCost}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right 5 cols: 5-Taker Club Lineup Ranked by Rating */}
              <div className="rounded-xl border border-white/10 bg-[#080b10] p-3 md:col-span-5">
                <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-extrabold text-[#f3d26b]">
                    {t.clubPowerTitle}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    {lang === 'ar' ? activeClub.shortAr : activeClub.shortEn}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {takerLineup.map((entry) => (
                    <div
                      key={`${entry.slot}-${entry.nameEn}`}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                        entry.isPlayer
                          ? 'border-[#d4af37] bg-[#d4af37]/15 font-black text-white'
                          : 'border-white/5 bg-white/[0.02] text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded font-display text-[11px] font-black tabular-nums ${
                            entry.isPlayer
                              ? 'bg-[#d4af37] text-[#07080b]'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          #{entry.slot}
                        </span>
                        <span>
                          {lang === 'ar' ? entry.nameAr : entry.nameEn}
                        </span>
                      </div>
                      <span className="font-display text-xs font-black text-[#f3d26b] tabular-nums">
                        OVR {entry.rating}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Compact Match Ball Selector inside Training & Locker */}
                <div className="mt-3 border-t border-white/10 pt-2.5">
                  <div className="mb-1.5 text-[11px] font-extrabold text-[#f3d26b]">
                    {t.matchBallsCustomize}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BALLS.map((ball) => {
                      const unlocked = saveData.unlockedBalls.includes(ball.id);
                      const selected = saveData.selectedBallId === ball.id;
                      const canAfford = saveData.coins >= ball.price;
                      return (
                        <button
                          key={ball.id}
                          type="button"
                          disabled={!unlocked && !canAfford}
                          onClick={() => onBuyOrEquipBall(ball.id)}
                          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${
                            selected
                              ? 'border-[#d4af37] bg-[#d4af37]/20 text-white'
                              : unlocked
                              ? 'border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10'
                              : canAfford
                              ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200 hover:bg-emerald-900/50'
                              : 'cursor-not-allowed border-white/5 bg-white/[0.02] text-slate-500'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-white/50"
                              style={{ backgroundColor: ball.baseColor }}
                            />
                            <span className="truncate">
                              {lang === 'ar' ? ball.nameAr : ball.nameEn}
                            </span>
                          </span>
                          <span className="shrink-0 text-[10px] font-black tabular-nums">
                            {selected ? '✓' : unlocked ? t.equip : ball.price}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CLUBS & TRANSFER MARKET TAB (NO COIN BUYING!) */}
          {tab === 'clubs' && (
            <div className="space-y-4">
              {isFreeAgent && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#d4af37]/50 bg-[#d4af37]/10 px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#f3d26b]" />
                    <span className="text-xs font-extrabold text-white sm:text-sm">
                      {t.freeAgentPrompt}
                    </span>
                  </div>
                </div>
              )}

              {contractLocked && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-950/35 px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Lock className="h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <div className="text-xs font-black text-amber-200">
                        {t.contractLockedBadge}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-200">
                        {t.contractLockedMsg}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* End-of-Season Transfer Market Offers */}
              <div className="rounded-xl border border-[#d4af37]/40 bg-gradient-to-br from-[#d4af37]/10 to-transparent p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-[#f3d26b]">
                    <Award className="h-4 w-4" />
                    <span>{t.transferMarketTitle}</span>
                  </div>
                  <span className="text-[11px] text-slate-300">
                    {t.transferMarketHint}
                  </span>
                </div>

                {transferOffers.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {transferOffers.map((offer) => {
                      const club = clubLookup.get(offer.clubId);
                      if (!club) return null;
                      return (
                        <div
                          key={offer.clubId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#d4af37]/50 bg-[#080c14] p-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                                style={{ backgroundColor: club.primary }}
                              />
                              <span className="truncate text-xs font-black text-white">
                                {lang === 'ar' ? club.nameAr : club.nameEn}
                              </span>
                              <span className="rounded bg-[#d4af37]/20 px-1.5 py-0.5 text-[10px] font-black text-[#f3d26b] tabular-nums">
                                {club.rating}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[10px] text-slate-300">
                              {lang === 'ar' ? offer.reasonAr : offer.reasonEn}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAcceptTransferOffer(offer.clubId)}
                            className="shrink-0 rounded-lg bg-[#d4af37] px-3 py-2 text-[11px] font-black text-[#07080b] hover:bg-[#f0cd5e] transition"
                          >
                            {t.acceptOffer} (+{offer.signingBonus})
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pre-Transfer Scouting News (Active 5 Rounds Prior to Market) */}
              {transferNews.items.length > 0 && (
                <div className="rounded-xl border border-sky-400/40 bg-sky-950/25 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs font-black text-sky-300">
                    <span>{t.transferRumorsTitle}</span>
                    <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] tabular-nums">
                      {t.transferRumorsSub}: {transferNews.roundsRemaining}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {transferNews.items.map((item) => (
                      <div
                        key={item.clubId}
                        className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 px-2.5 py-2 text-xs font-bold text-slate-100"
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: item.primary }}
                        />
                        <span className="truncate">
                          {lang === 'ar' ? item.headlineAr : item.headlineEn}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Starter Clubs (Free) */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-emerald-300">
                  {t.freeAgentTitle}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {starterClubs.map(renderClubCard)}
                </div>
              </div>

              {/* Higher Tier Clubs (Earned via Transfer Market) */}
              <div>
                <div className="mb-2 text-xs font-bold text-slate-300">
                  {t.eliteTier} & {t.leagueTier}
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
                  {otherClubs.map(renderClubCard)}
                </div>
              </div>
            </div>
          )}

          {/* LEAGUE STANDINGS, CUP & END OF SEASON AWARDS TAB */}
          {tab === 'standings' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-200">
                  <span className="rounded bg-[#d4af37]/20 px-2 py-0.5 text-[11px] font-black text-[#f3d26b]">
                    {division === 2 ? t.divisionTwoLabel : t.divisionOneLabel}
                  </span>
                  <span>
                    {t.seasonLabel} {saveData.league.seasonNumber} ·{' '}
                    <span className="text-[#f3d26b] tabular-nums">
                      {t.roundOfLabel} {saveData.league.matchesPlayed} /{' '}
                      {saveData.league.seasonLength}
                    </span>
                  </span>
                </div>
                <div className="text-[11px] font-medium text-slate-400">
                  {t.seasonRewardsInfo}
                </div>
              </div>

              {/* Egypt Cup Knockout Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d4af37]/45 bg-gradient-to-r from-[#d4af37]/15 via-black/35 to-transparent px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#d4af37] text-[#07080b]">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-xs font-black text-[#f3d26b]">
                      <span>{t.egyptCupBadge}</span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-white">
                        {cupRound === 'qf'
                          ? t.cupQfLabel
                          : cupRound === 'sf'
                          ? t.cupSfLabel
                          : cupRound === 'final'
                          ? t.cupFinalLabel
                          : cupRound === 'won'
                          ? t.cupChampionLabel
                          : t.cupEliminatedLabel}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-300">
                      {cupActive && cupOpponent
                        ? `${t.nextMatchVs}: ${
                            lang === 'ar' ? cupOpponent.nameAr : cupOpponent.nameEn
                          } (${cupOpponent.rating})`
                        : t.cupMatchDesc}
                    </div>
                  </div>
                </div>
                {cupActive && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onPlayCupMatch();
                    }}
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#d4af37] px-3.5 text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] active:scale-95 transition"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{t.startPlayingNow}</span>
                  </button>
                )}
              </div>

              {seasonDone && saveData.league.pendingSeasonReward && (() => {
                const reward = saveData.league.pendingSeasonReward;
                const championRow = sortedStandings[0];
                const championClub = championRow
                  ? clubLookup.get(championRow.clubId)
                  : undefined;
                const isPlayerChampion = reward.rank === 1;
                const isPlayerRunnerUp = reward.rank === 2;
                return (
                  <div className="space-y-2.5 rounded-xl border-2 border-[#d4af37] bg-gradient-to-r from-[#d4af37]/20 via-[#f4ce65]/15 to-[#d4af37]/10 px-4 py-3 shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-black text-[#f3d26b]">
                          <Trophy className="h-4 w-4" />
                          <span>
                            {isPlayerChampion
                              ? t.championHeadline
                              : isPlayerRunnerUp
                              ? t.runnerUpHeadline
                              : t.seasonCompleteTitle}
                          </span>
                        </div>
                        {championClub && (
                          <div className="text-xs font-extrabold text-white">
                            {t.leagueChampionLabel}:{' '}
                            <span className="text-[#f3d26b]">
                              {lang === 'ar'
                                ? championClub.nameAr
                                : championClub.nameEn}
                            </span>{' '}
                            ({championRow.points} {t.ptsCol})
                          </div>
                        )}
                        <div className="text-xs font-bold text-slate-200 tabular-nums">
                          {t.yourFinalRank}: #{reward.rank} ·{' '}
                          {t.seasonRewardEarned}: +{reward.coins} {t.coins}
                          {reward.promoted && (
                            <span className="ms-2 rounded bg-emerald-500/25 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                              ↑ {t.promotionZoneLabel}
                            </span>
                          )}
                          {reward.relegated && (
                            <span className="ms-2 rounded bg-red-500/25 px-2 py-0.5 text-[10px] font-black text-red-300">
                              ↓ {t.relegationZoneLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {onOpenPodium && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onOpenPodium();
                            }}
                            className="flex items-center gap-1 rounded-lg border border-[#d4af37]/70 bg-black/50 px-3 py-2 text-xs font-black text-[#f3d26b] hover:bg-[#d4af37]/20 transition"
                          >
                            <Trophy className="h-3.5 w-3.5" />
                            <span>{t.viewPodiumBtn}</span>
                          </button>
                        )}
                        {transferOffers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setTab('clubs');
                            }}
                            className="rounded-lg border border-emerald-400 bg-emerald-950/70 px-3 py-2 text-xs font-black text-emerald-200 hover:bg-emerald-900 transition"
                          >
                            {t.clubsTab} ({transferOffers.length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onStartNewSeason();
                          }}
                          className="rounded-lg bg-[#d4af37] px-3.5 py-2 text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] transition"
                        >
                          {t.startNewSeason}
                        </button>
                      </div>
                    </div>

                    {/* Individual Season Awards */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div
                        className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                          reward.goldenBootWinner
                            ? 'border-[#d4af37] bg-[#d4af37]/20 text-white'
                            : 'border-white/10 bg-black/30 text-slate-400'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-bold">
                          <Flame className="h-3.5 w-3.5 text-orange-400" />
                          <span>{t.goldenBootAward}</span>
                        </span>
                        <span className="font-display font-black tabular-nums">
                          {reward.goldenBootWinner
                            ? `✓ +${reward.goldenBootBonus}`
                            : `${reward.seasonGoals}/12`}
                        </span>
                      </div>

                      <div
                        className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                          reward.bestSaveWinner
                            ? 'border-emerald-400 bg-emerald-950/40 text-white'
                            : 'border-white/10 bg-black/30 text-slate-400'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-bold">
                          <Shield className="h-3.5 w-3.5 text-emerald-400" />
                          <span>{t.bestSaveAward}</span>
                        </span>
                        <span className="font-display font-black tabular-nums">
                          {reward.bestSaveWinner
                            ? `✓ +${reward.bestSaveBonus}`
                            : `${reward.seasonSaves}/10`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Standings Table */}
              <div className="overflow-hidden rounded-xl border border-white/10 bg-[#080b10]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.04] text-[11px] font-bold text-slate-400">
                      <th className="w-9 px-2.5 py-2 text-center">
                        {t.rankCol}
                      </th>
                      <th className="px-2.5 py-2 text-start">{t.clubCol}</th>
                      <th className="px-2 py-2 text-center">{t.playedCol}</th>
                      <th className="px-2 py-2 text-center">{t.wonCol}</th>
                      <th className="px-2 py-2 text-center">{t.lostCol}</th>
                      <th className="px-2 py-2 text-center">{t.gdCol}</th>
                      <th className="px-3 py-2 text-center text-[#f3d26b]">
                        {t.ptsCol}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sortedStandings.map((row, idx) => {
                      const c = clubLookup.get(row.clubId);
                      if (!c) return null;
                      const isPlayerClub = c.id === saveData.selectedClubId;
                      const gd = row.goalsFor - row.goalsAgainst;
                      const rank = idx + 1;
                      return (
                        <tr
                          key={row.clubId}
                          className={
                            isPlayerClub
                              ? 'bg-[#d4af37]/16 font-extrabold text-white'
                              : 'text-slate-300 hover:bg-white/[0.02]'
                          }
                        >
                          <td className="px-2.5 py-1.5 text-center font-display font-black tabular-nums">
                            <span
                              className={
                                division === 2
                                  ? rank <= 2
                                    ? 'text-emerald-400'
                                    : 'text-slate-400'
                                  : rank === 1
                                  ? 'text-[#f3d26b]'
                                  : rank <= 3
                                  ? 'text-emerald-400'
                                  : rank >= 16
                                  ? 'text-red-400'
                                  : 'text-slate-400'
                              }
                            >
                              {rank}
                            </span>
                          </td>
                          <td className="px-2.5 py-1.5">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full border"
                                style={{
                                  backgroundColor: c.primary,
                                  borderColor: c.secondary,
                                }}
                              />
                              <span className="truncate">
                                {lang === 'ar' ? c.nameAr : c.nameEn}
                              </span>
                              {isPlayerClub && (
                                <span className="text-[10px] font-black text-[#f3d26b]">
                                  ★
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-1.5 text-center tabular-nums">
                            {row.played}
                          </td>
                          <td className="px-2 py-1.5 text-center text-emerald-400 tabular-nums">
                            {row.won}
                          </td>
                          <td className="px-2 py-1.5 text-center text-red-400 tabular-nums">
                            {row.lost}
                          </td>
                          <td className="px-2 py-1.5 text-center tabular-nums">
                            {gd > 0 ? `+${gd}` : gd}
                          </td>
                          <td className="px-3 py-1.5 text-center font-display text-sm font-black text-[#f3d26b] tabular-nums">
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-400">
                <span className="flex items-center gap-1 text-[#f3d26b]">
                  <span className="h-2 w-2 rounded-full bg-[#f3d26b]" />
                  {t.championZoneLabel}
                </span>
                {division === 2 ? (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {t.promotionZoneLabel} (#1 - #2)
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-red-400">
                    <span className="h-2 w-2 rounded-full bg-red-400" />
                    {t.relegationZoneLabel} (#16 - #18)
                  </span>
                )}
              </div>
            </div>
          )}

          {/* ACHIEVEMENTS ROOM, TROPHY VAULT & WEEKLY/SEASONAL MISSIONS */}
          {tab === 'achievements' && (
            <div className="space-y-4">
              {/* Trophy Vault Showcase */}
              <div className="rounded-xl border border-[#d4af37]/40 bg-gradient-to-br from-[#d4af37]/15 via-[#0a0f1d] to-transparent p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-[#f3d26b] sm:text-sm">
                    <Medal className="h-4 w-4" />
                    <span>{t.trophyVaultTitle}</span>
                  </div>
                  <span className="rounded-md bg-black/40 px-2 py-0.5 text-[11px] font-black text-white tabular-nums">
                    🏆 {saveData.trophies?.length ?? 0}
                  </span>
                </div>

                {!saveData.trophies || saveData.trophies.length === 0 ? (
                  <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2.5 text-xs font-semibold text-slate-300">
                    {t.trophyVaultEmpty}
                  </div>
                ) : (
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {saveData.trophies.map((tr) => {
                      const trClub = clubLookup.get(tr.clubId);
                      return (
                        <div
                          key={tr.id}
                          className="flex min-w-[180px] shrink-0 items-center gap-2.5 rounded-xl border border-[#d4af37]/50 bg-black/50 p-2.5"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#d4af37] text-[#07080b]">
                            <Trophy className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black text-white">
                              {lang === 'ar' ? tr.titleAr : tr.titleEn}
                            </div>
                            <div className="truncate text-[10px] font-bold text-[#f3d26b]">
                              {trClub
                                ? lang === 'ar'
                                  ? trClub.shortAr
                                  : trClub.shortEn
                                : ''}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Weekly Missions */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-cyan-300">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{t.weeklyMissionsTitle}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {WEEKLY_MISSIONS.map((mission) => {
                    const prog = getMissionProgress(saveData, mission);
                    const completed = prog.current >= prog.target;
                    const claimed = claimedWeeklySet.has(mission.id);
                    const ready = completed && !claimed;
                    const pct = Math.min(
                      100,
                      Math.round((Math.min(prog.current, prog.target) / prog.target) * 100)
                    );
                    return (
                      <div
                        key={mission.id}
                        className={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
                          ready
                            ? 'border-[#d4af37] bg-[#d4af37]/15'
                            : claimed
                            ? 'border-emerald-500/35 bg-emerald-950/20'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-white">
                              {lang === 'ar' ? mission.titleAr : mission.titleEn}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {lang === 'ar' ? mission.descAr : mission.descEn}
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-[11px] font-black text-[#f3d26b] tabular-nums">
                            +{mission.reward}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1">
                            <div className="mb-1 flex justify-between text-[10px] font-bold text-slate-400 tabular-nums">
                              <span>
                                {Math.min(prog.current, prog.target)} / {prog.target}
                              </span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full ${
                                  ready
                                    ? 'bg-[#d4af37]'
                                    : claimed
                                    ? 'bg-emerald-400'
                                    : 'bg-cyan-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          {ready ? (
                            <button
                              type="button"
                              onClick={() => onClaimWeeklyMission(mission)}
                              className="shrink-0 rounded-lg bg-[#d4af37] px-2.5 py-1 text-[11px] font-black text-[#07080b] hover:bg-[#f0cd5e]"
                            >
                              {t.claimRewardBtn}
                            </button>
                          ) : claimed ? (
                            <span className="shrink-0 text-[11px] font-bold text-emerald-300">
                              {t.claimedDone}
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] font-bold text-slate-500">
                              {t.locked}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Seasonal Missions */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t.seasonalMissionsTitle}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SEASONAL_MISSIONS.map((mission) => {
                    const prog = getMissionProgress(saveData, mission);
                    const completed = prog.current >= prog.target;
                    const claimed = claimedSeasonalSet.has(mission.id);
                    const ready = completed && !claimed;
                    const pct = Math.min(
                      100,
                      Math.round((Math.min(prog.current, prog.target) / prog.target) * 100)
                    );
                    return (
                      <div
                        key={mission.id}
                        className={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
                          ready
                            ? 'border-[#d4af37] bg-[#d4af37]/15'
                            : claimed
                            ? 'border-emerald-500/35 bg-emerald-950/20'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-white">
                              {lang === 'ar' ? mission.titleAr : mission.titleEn}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {lang === 'ar' ? mission.descAr : mission.descEn}
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-[11px] font-black text-[#f3d26b] tabular-nums">
                            +{mission.reward}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1">
                            <div className="mb-1 flex justify-between text-[10px] font-bold text-slate-400 tabular-nums">
                              <span>
                                {Math.min(prog.current, prog.target)} / {prog.target}
                              </span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full ${
                                  ready
                                    ? 'bg-[#d4af37]'
                                    : claimed
                                    ? 'bg-emerald-400'
                                    : 'bg-amber-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          {ready ? (
                            <button
                              type="button"
                              onClick={() => onClaimSeasonalMission(mission)}
                              className="shrink-0 rounded-lg bg-[#d4af37] px-2.5 py-1 text-[11px] font-black text-[#07080b] hover:bg-[#f0cd5e]"
                            >
                              {t.claimRewardBtn}
                            </button>
                          ) : claimed ? (
                            <span className="shrink-0 text-[11px] font-bold text-emerald-300">
                              {t.claimedDone}
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] font-bold text-slate-500">
                              {t.locked}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Career Achievements Summary Bar + Claim All */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#d4af37]/35 bg-gradient-to-r from-[#d4af37]/15 via-white/[0.03] to-transparent px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-200">
                  <span className="flex items-center gap-1.5 text-[#f3d26b]">
                    <Trophy className="h-4 w-4" />
                    <span>
                      {t.careerAchievementsTitle}: {saveData.unlockedAchievements.length} /{' '}
                      {ACHIEVEMENTS.length} {t.unlocked}
                    </span>
                  </span>
                  {unclaimedAchCount > 0 && (
                    <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-black text-emerald-300 tabular-nums">
                      {unclaimedAchCount} {t.readyToClaimLabel}
                    </span>
                  )}
                </div>

                {unclaimedAchCount > 0 && (
                  <button
                    type="button"
                    onClick={onClaimAllAchievements}
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#d4af37] px-4 text-xs font-black text-[#07080b] shadow-lg hover:bg-[#f0cd5e] active:scale-95 transition"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>{t.claimAllBtn}</span>
                  </button>
                )}
              </div>

              {/* Sorted Career Achievement Cards: Claimable -> In Progress -> Claimed */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {[...ACHIEVEMENTS]
                  .sort((a, b) => {
                    const aUn = saveData.unlockedAchievements.includes(a.id);
                    const bUn = saveData.unlockedAchievements.includes(b.id);
                    const aCl = claimedAchSet.has(a.id);
                    const bCl = claimedAchSet.has(b.id);
                    const aRank = aUn && !aCl ? 0 : !aUn ? 1 : 2;
                    const bRank = bUn && !bCl ? 0 : !bUn ? 1 : 2;
                    return aRank - bRank;
                  })
                  .map((ach) => {
                    const completed = saveData.unlockedAchievements.includes(ach.id);
                    const claimed = claimedAchSet.has(ach.id);
                    const readyToClaim = completed && !claimed;
                    const prog = getAchievementProgress(saveData, ach.id);
                    const pct = Math.min(
                      100,
                      Math.round((Math.min(prog.current, prog.target) / prog.target) * 100)
                    );

                    return (
                      <div
                        key={ach.id}
                        className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition ${
                          readyToClaim
                            ? 'border-[#d4af37] bg-[#d4af37]/15 shadow-[0_0_20px_rgba(212,175,55,0.16)]'
                            : claimed
                            ? 'border-emerald-500/35 bg-emerald-950/20'
                            : 'border-white/10 bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                                readyToClaim
                                  ? 'bg-[#d4af37] text-[#07080b]'
                                  : claimed
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-white/10 text-slate-400'
                              }`}
                            >
                              {claimed ? (
                                <Check className="h-5 w-5" />
                              ) : (
                                <Trophy className="h-5 w-5" />
                              )}
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-white">
                                {lang === 'ar' ? ach.titleAr : ach.titleEn}
                              </h3>
                              <p className="text-xs text-slate-400">
                                {lang === 'ar' ? ach.descAr : ach.descEn}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-black tabular-nums ${
                              readyToClaim
                                ? 'bg-[#d4af37]/25 text-[#f3d26b]'
                                : claimed
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            <Coins className="h-3 w-3" />+{ach.reward}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <div className="flex-1">
                            <div className="mb-1 flex items-center justify-between text-[10px] font-bold text-slate-400 tabular-nums">
                              <span>
                                {Math.min(prog.current, prog.target)} / {prog.target}
                              </span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className={`h-full transition-all ${
                                  readyToClaim
                                    ? 'bg-[#d4af37]'
                                    : claimed
                                    ? 'bg-emerald-400'
                                    : 'bg-cyan-400/75'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {readyToClaim ? (
                            <button
                              type="button"
                              onClick={() => onClaimAchievement(ach.id)}
                              className="shrink-0 rounded-lg bg-[#d4af37] px-3 py-1.5 text-xs font-black text-[#07080b] shadow hover:bg-[#f0cd5e] active:scale-95 transition"
                            >
                              {t.claimRewardBtn}
                            </button>
                          ) : claimed ? (
                            <span className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                              {t.claimedDone}
                            </span>
                          ) : (
                            <span className="shrink-0 text-[11px] font-bold text-slate-500">
                              {t.locked}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
