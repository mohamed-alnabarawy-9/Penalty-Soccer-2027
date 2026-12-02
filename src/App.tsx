import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Ban,
  CalendarCheck,
  Loader2,
  RotateCw,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { FreeKickTrainingModal } from './components/FreeKickTrainingModal';
import { GameView, MatchSummaryPayload } from './components/GameView';
import { InteractiveTutorialModal } from './components/InteractiveTutorialModal';
import { JerseyNameModal } from './components/JerseyNameModal';
import { LockerModal, LockerTab } from './components/LockerModal';
import { MainMenu } from './components/MainMenu';
import { ManagerModeView } from './components/ManagerModeView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SeasonPodiumModal } from './components/SeasonPodiumModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SplashScreen } from './components/SplashScreen';
import { TransferCeremonyModal } from './components/TransferCeremonyModal';
import {
  ACHIEVEMENTS,
  EGYPTIAN_CLUBS,
  getFitnessRecoveryCost,
  getInjuryTreatmentCost,
  getShotUpgradeCost,
  getStaminaUpgradeCost,
  TEXT,
  WIN_MATCH_BONUS_COINS,
} from './data/customization';
import { soundEngine } from './game/sound';
import {
  BanRecord,
  ChallengeLaunchConfig,
  GameMode,
  InjuryStatus,
  MissionDef,
  SaveData,
  ScreenView,
  ShotOutcome,
  TrophyRecord,
  TurnRole,
} from './types/game';
import { ManagerCareerState } from './types/manager';
import {
  persistBanRecord,
  readAsyncIndexedDbBan,
} from './utils/anticheat';
import {
  advanceChampionsCupMatch,
  advanceCupMatch,
  advanceLeagueCupMatch,
  advanceLeagueMatchday,
  advanceSuperCupMatch,
  claimAchievementReward,
  claimAllAchievementRewards,
  claimDailySevenDayReward,
  claimSeasonalMission,
  claimWeeklyMission,
  createInitialLeagueState,
  evaluateAchievements,
  isContractLocked,
  isDailyAttemptUsedToday,
  loadSaveData,
  recordDailyAttempt,
  refreshDailySevenDayCycle,
  verifyLiveStorageTamper,
  writeSaveData,
} from './utils/storage';
import {
  loadManagerCareer,
  resetManagerCareer,
  writeManagerCareer,
} from './utils/managerStorage';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [managerCareer, setManagerCareer] = useState<ManagerCareerState>(() =>
    loadManagerCareer('ghazl-mahalla')
  );
  const [screen, setScreen] = useState<ScreenView>('splash');
  const [activeMode, setActiveMode] = useState<GameMode>('shootout');
  const [activeChallengeConfig, setActiveChallengeConfig] =
    useState<ChallengeLaunchConfig | null>(null);
  const [showLocker, setShowLocker] = useState(false);
  const [showFreeKickModal, setShowFreeKickModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [lockerTab, setLockerTab] = useState<LockerTab>('clubs');
  const [welcomeClubId, setWelcomeClubId] = useState<string | null>(null);
  const [podiumVisible, setPodiumVisible] = useState(false);
  const [dismissedPodiumSeason, setDismissedPodiumSeason] = useState<number | null>(null);
  const [isPortrait, setIsPortrait] = useState(false);
  const [toastAchId, setToastAchId] = useState<string | null>(null);
  const [dailyBlockedToast, setDailyBlockedToast] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showManagerMode, setShowManagerMode] = useState(false);
  const [managerBlackFade, setManagerBlackFade] = useState<'idle' | 'out' | 'in'>('idle');
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [pendingMatchMode, setPendingMatchMode] = useState<GameMode | null>(null);
  const [soloBlackFade, setSoloBlackFade] = useState(false);
  const [menuRevealFade, setMenuRevealFade] = useState(false);
  const [transitionLabel, setTransitionLabel] = useState<string | null>(null);

  const transitionShowTimerRef = useRef<number | null>(null);
  const transitionClearTimerRef = useRef<number | null>(null);
  const matchTransferTimerRef = useRef<number | null>(null);
  const managerTransitionTimerRef = useRef<number | null>(null);
  const managerFadeInTimerRef = useRef<number | null>(null);

  const lang = saveData.language;
  const t = TEXT[lang];

  const navigateWithSmartFeedback = useCallback(
    (sectionLabel: string, action: () => void) => {
      if (transitionShowTimerRef.current !== null) {
        window.clearTimeout(transitionShowTimerRef.current);
        transitionShowTimerRef.current = null;
      }
      if (transitionClearTimerRef.current !== null) {
        window.clearTimeout(transitionClearTimerRef.current);
        transitionClearTimerRef.current = null;
      }

      setTransitionLabel(sectionLabel);
      setManagerBlackFade('out');

      transitionShowTimerRef.current = window.setTimeout(() => {
        transitionShowTimerRef.current = null;
        action();
        setManagerBlackFade('in');
        transitionClearTimerRef.current = window.setTimeout(() => {
          transitionClearTimerRef.current = null;
          setManagerBlackFade('idle');
          setTransitionLabel(null);
        }, 500);
      }, 500);
    },
    []
  );

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      if (prev.banRecord) return prev;
      const next = updater(prev);
      writeSaveData(next);
      return next;
    });
  }, []);

  const handleTriggerBan = useCallback((ban: BanRecord) => {
    persistBanRecord(ban);
    soundEngine.setMuted(true);
    setSaveData((prev) => {
      if (prev.banRecord) return prev;
      const locked: SaveData = { ...prev, banRecord: ban };
      writeSaveData(locked);
      return locked;
    });
  }, []);

  // Enforce permanent IndexedDB ban lock on startup
  useEffect(() => {
    let active = true;
    readAsyncIndexedDbBan().then((idbBan) => {
      if (!active || !idbBan) return;
      setSaveData((prev) => {
        if (prev.banRecord) return prev;
        const locked: SaveData = { ...prev, banRecord: idbBan };
        writeSaveData(locked);
        return locked;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Monitor live LocalStorage tampering & external storage edits
  useEffect(() => {
    if (saveData.banRecord) {
      soundEngine.setMuted(true);
      return;
    }
    const checkTamper = () => {
      const tampered = verifyLiveStorageTamper(saveData);
      if (tampered) {
        soundEngine.setMuted(true);
        setSaveData(tampered);
      }
    };
    const timer = window.setInterval(checkTamper, 2500);
    window.addEventListener('storage', checkTamper);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', checkTamper);
    };
  }, [saveData]);

  // Auto-open Season Podium modal when finishing a league season on menu
  useEffect(() => {
    const reward = saveData.league.pendingSeasonReward;
    if (
      screen === 'menu' &&
      reward &&
      dismissedPodiumSeason !== reward.seasonNumber &&
      !welcomeClubId
    ) {
      setPodiumVisible(true);
    }
  }, [screen, saveData.league.pendingSeasonReward, dismissedPodiumSeason, welcomeClubId]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    soundEngine.setMuted(Boolean(saveData.banRecord) || saveData.muted);
    soundEngine.setMusicTrack(saveData.musicTrack || 'arabic');
    soundEngine.setMusicEnabled(saveData.musicEnabled !== false);
    soundEngine.setMusicVolume(saveData.musicVolume ?? 0.55);
  }, [lang, saveData.muted, saveData.musicEnabled, saveData.musicVolume, saveData.musicTrack, saveData.banRecord]);

  // Attempt fullscreen + landscape lock and start official Egyptian cheering anthem + crowd cheer on launch/first interaction
  useEffect(() => {
    if (saveData.banRecord) return;
    const startAudioAndLandscape = () => {
      soundEngine.unlock();
      if (!saveData.muted) {
        soundEngine.startStadiumAmbience(screen === 'playing' ? 'match' : 'menu');
        if (saveData.musicEnabled !== false) {
          soundEngine.startOfficialTheme();
        }
      }
      try {
        const orientation = screenOrientation();
        if (orientation?.lock) {
          orientation.lock('landscape').catch(() => {});
        }
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch {
        // Ignore browser fullscreen restrictions
      }
    };
    window.addEventListener('pointerdown', startAudioAndLandscape, { once: true });
    window.addEventListener('keydown', startAudioAndLandscape, { once: true });
    window.addEventListener('touchstart', startAudioAndLandscape, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startAudioAndLandscape);
      window.removeEventListener('keydown', startAudioAndLandscape);
      window.removeEventListener('touchstart', startAudioAndLandscape);
    };
  }, [saveData.muted, saveData.musicEnabled, saveData.banRecord, screen]);

  useEffect(() => {
    if (screen === 'menu' && !saveData.banRecord) {
      soundEngine.setThemeDucking(false);
      if (!saveData.muted) {
        soundEngine.startStadiumAmbience('menu');
        if (saveData.musicEnabled !== false) {
          soundEngine.startOfficialTheme();
        }
      }
    }
  }, [screen, saveData.muted, saveData.musicEnabled, saveData.banRecord]);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (matchTransferTimerRef.current !== null) {
        window.clearTimeout(matchTransferTimerRef.current);
      }
      if (transitionShowTimerRef.current !== null) {
        window.clearTimeout(transitionShowTimerRef.current);
      }
      if (transitionClearTimerRef.current !== null) {
        window.clearTimeout(transitionClearTimerRef.current);
      }
      if (managerTransitionTimerRef.current !== null) {
        window.clearTimeout(managerTransitionTimerRef.current);
      }
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        const orientation = screenOrientation();
        if (orientation?.lock) {
          orientation.lock('landscape').catch(() => {});
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen restrictions in embedded iframes
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    updateSave((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) soundEngine.playClick();
      return { ...prev, muted: nextMuted };
    });
  }, [updateSave]);

  const handleToggleMusic = useCallback(() => {
    soundEngine.unlock();
    updateSave((prev) => {
      const nextMusic = !(prev.musicEnabled !== false);
      soundEngine.setMusicEnabled(nextMusic);
      return { ...prev, musicEnabled: nextMusic };
    });
  }, [updateSave]);

  const handleChangeMusicTrack = useCallback(
    (track: 'arabic' | 'english') => {
      soundEngine.unlock();
      soundEngine.setMusicTrack(track);
      soundEngine.setMusicEnabled(true);
      if (!saveData.muted) {
        soundEngine.startOfficialTheme();
      }
      updateSave((prev) => ({
        ...prev,
        musicTrack: track,
        musicEnabled: true,
      }));
    },
    [saveData.muted, updateSave]
  );

  const handleChangeMusicVolume = useCallback(
    (volume: number) => {
      soundEngine.unlock();
      const clamped = Math.max(0, Math.min(1, volume));
      soundEngine.setMusicVolume(clamped);
      updateSave((prev) => ({
        ...prev,
        musicVolume: clamped,
        musicEnabled: clamped > 0 ? true : prev.musicEnabled,
      }));
    },
    [updateSave]
  );

  const handleToggleLanguage = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      language: prev.language === 'ar' ? 'en' : 'ar',
    }));
  }, [updateSave]);

  const handleEquipClub = useCallback(
    (clubId: string) => {
      if (isContractLocked(saveData)) return;
      if (!saveData.unlockedClubs.includes(clubId)) return;
      soundEngine.playClick();
      updateSave((prev) => ({
        ...prev,
        selectedClubId: clubId,
      }));
      setWelcomeClubId(clubId);
    },
    [saveData, updateSave]
  );

  const handleAcceptTransferOffer = useCallback(
    (clubId: string) => {
      soundEngine.playCoin();
      updateSave((prev) => {
        const offer = prev.league.transferOffers?.find(
          (o) => o.clubId === clubId
        );
        if (!offer) return prev;
        const unlocked = new Set([...prev.unlockedClubs, clubId]);
        return {
          ...prev,
          coins: prev.coins + offer.signingBonus,
          unlockedClubs: Array.from(unlocked),
          selectedClubId: clubId,
          league: {
            ...prev.league,
            transferOffers: prev.league.transferOffers.filter(
              (o) => o.clubId !== clubId
            ),
          },
        };
      });
      setWelcomeClubId(clubId);
    },
    [updateSave]
  );

  const handleUpgradeShot = useCallback(() => {
    updateSave((prev) => {
      const lvl = prev.playerProfile.shotPowerLevel;
      const cost = getShotUpgradeCost(lvl);
      if (lvl >= 99 || prev.coins < cost) return prev;
      soundEngine.playCoin();
      return {
        ...prev,
        coins: prev.coins - cost,
        playerProfile: {
          ...prev.playerProfile,
          shotPowerLevel: Math.min(99, lvl + 3),
          overall: Math.min(99, prev.playerProfile.overall + 1),
        },
      };
    });
  }, [updateSave]);

  const handleUpgradeStamina = useCallback(() => {
    updateSave((prev) => {
      const lvl = prev.playerProfile.staminaLevel;
      const cost = getStaminaUpgradeCost(lvl);
      if (lvl >= 99 || prev.coins < cost) return prev;
      soundEngine.playCoin();
      return {
        ...prev,
        coins: prev.coins - cost,
        playerProfile: {
          ...prev.playerProfile,
          staminaLevel: Math.min(99, lvl + 3),
          fitness: Math.min(100, prev.playerProfile.fitness + 10),
        },
      };
    });
  }, [updateSave]);

  const handleRecoverFitness = useCallback(() => {
    updateSave((prev) => {
      const cost = getFitnessRecoveryCost(prev.playerProfile.fitness);
      if (prev.playerProfile.fitness >= 100 || prev.coins < cost) return prev;
      soundEngine.playCoin();
      return {
        ...prev,
        coins: prev.coins - cost,
        playerProfile: {
          ...prev.playerProfile,
          fitness: 100,
        },
      };
    });
  }, [updateSave]);

  const handleTreatInjury = useCallback(() => {
    updateSave((prev) => {
      const cost = getInjuryTreatmentCost(prev.playerProfile);
      if (
        prev.playerProfile.injuryStatus === 'healthy' ||
        prev.coins < cost
      ) {
        return prev;
      }
      soundEngine.playCoin();
      return {
        ...prev,
        coins: prev.coins - cost,
        playerProfile: {
          ...prev.playerProfile,
          injuryStatus: 'healthy',
          injuryMatchesRemaining: 0,
          fitness: Math.max(prev.playerProfile.fitness, 85),
        },
      };
    });
  }, [updateSave]);

  const handleUpdateManagerCareer = useCallback(
    (career: ManagerCareerState) => {
      setManagerCareer(career);
      writeManagerCareer(career);
    },
    []
  );

  const handleResetManagerCareer = useCallback(
    (clubId: string, managerName?: string) => {
      const fresh = resetManagerCareer(
        clubId,
        managerName ?? managerCareer.managerName ?? '',
        true
      );
      setManagerCareer(fresh);
    },
    [managerCareer.managerName]
  );

  const handleOpenManagerMode = useCallback(() => {
    if (saveData.banRecord) return;
    soundEngine.unlock();
    soundEngine.playClick();
    if (managerTransitionTimerRef.current !== null) {
      window.clearTimeout(managerTransitionTimerRef.current);
    }
    if (managerFadeInTimerRef.current !== null) {
      window.clearTimeout(managerFadeInTimerRef.current);
    }
    setShowLocker(false);
    setShowFreeKickModal(false);
    setTransitionLabel(lang === 'ar' ? 'المدير الفني' : 'Manager Mode');
    setManagerBlackFade('out');
    managerTransitionTimerRef.current = window.setTimeout(() => {
      managerTransitionTimerRef.current = null;
      setShowManagerMode(true);
      setManagerBlackFade('in');
      managerFadeInTimerRef.current = window.setTimeout(() => {
        managerFadeInTimerRef.current = null;
        setManagerBlackFade('idle');
        setTransitionLabel(null);
      }, 500);
    }, 500);
  }, [lang, saveData.banRecord]);

  const handleUpdatePlayerName = useCallback(
    (name: string) => {
      const cleaned = name.trim().slice(0, 18) || 'النبراوي';
      updateSave((prev) => ({
        ...prev,
        registeredPlayerName: cleaned,
      }));
    },
    [updateSave]
  );

  const handleStartNewSeason = useCallback(() => {
    soundEngine.playClick();
    setPodiumVisible(false);
    setDismissedPodiumSeason(null);
    updateSave((prev) => {
      const nextDiv =
        prev.league.pendingSeasonReward?.divisionAfter ??
        prev.league.division ??
        1;
      return {
        ...prev,
        league: createInitialLeagueState(
          prev.league.seasonNumber + 1,
          nextDiv,
          prev.selectedClubId
        ),
      };
    });
  }, [updateSave]);

  const handleClaimAchievement = useCallback(
    (achievementId: string) => {
      soundEngine.playCoin();
      updateSave((prev) => claimAchievementReward(prev, achievementId));
    },
    [updateSave]
  );

  const handleClaimAllAchievements = useCallback(() => {
    soundEngine.playCoin();
    updateSave((prev) => claimAllAchievementRewards(prev));
  }, [updateSave]);

  const handleClaimWeeklyMission = useCallback(
    (mission: MissionDef) => {
      soundEngine.playCoin();
      updateSave((prev) => claimWeeklyMission(prev, mission));
    },
    [updateSave]
  );

  const handleClaimSeasonalMission = useCallback(
    (mission: MissionDef) => {
      soundEngine.playCoin();
      updateSave((prev) => claimSeasonalMission(prev, mission));
    },
    [updateSave]
  );

  const handleClaimDailySevenDay = useCallback(() => {
    soundEngine.playCoin();
    updateSave((prev) => claimDailySevenDayReward(prev));
  }, [updateSave]);

  const handleRefreshDailySevenDay = useCallback(() => {
    soundEngine.playClick();
    updateSave((prev) => refreshDailySevenDayCycle(prev));
  }, [updateSave]);

  const handleCompleteTutorial = useCallback(() => {
    setShowTutorial(false);
    updateSave((prev) =>
      prev.tutorialSeen ? prev : { ...prev, tutorialSeen: true }
    );
  }, [updateSave]);

  const handleConfirmJerseyName = useCallback(
    (name: string) => {
      const cleaned = name.trim().slice(0, 18) || 'النبراوي';
      updateSave((prev) => ({
        ...prev,
        registeredPlayerName: cleaned,
        nameRegistered: true,
      }));
      setShowNamePrompt(false);
      if (!saveData.tutorialSeen) {
        setShowTutorial(true);
      }
    },
    [saveData.tutorialSeen, updateSave]
  );

  const beginMatchTransfer = useCallback(
    (mode: GameMode, config?: ChallengeLaunchConfig | null) => {
      if (saveData.banRecord) return;
      soundEngine.unlock();
      soundEngine.playClick();
      if (matchTransferTimerRef.current !== null) {
        window.clearTimeout(matchTransferTimerRef.current);
      }
      setShowLocker(false);
      setShowFreeKickModal(false);

      const isSoloDirect =
        mode === 'daily' ||
        mode === 'freekick' ||
        mode === 'crossbar' ||
        mode === 'timed_targets' ||
        mode === 'keeper_duel';

      if (isSoloDirect) {
        setSoloBlackFade(true);
        matchTransferTimerRef.current = window.setTimeout(() => {
          matchTransferTimerRef.current = null;
          setActiveChallengeConfig(config ?? null);
          setActiveMode(mode);
          setScreen('playing');
          window.setTimeout(() => setSoloBlackFade(false), 260);
        }, 380);
        return;
      }

      setPendingMatchMode(mode);
      matchTransferTimerRef.current = window.setTimeout(() => {
        matchTransferTimerRef.current = null;
        setPendingMatchMode(null);
        setActiveChallengeConfig(config ?? null);
        setActiveMode(mode);
        setScreen('playing');
      }, 2400);
    },
    [saveData.banRecord]
  );

  const handleStartGame = useCallback(
    (mode: GameMode, config?: ChallengeLaunchConfig | null) => {
      if (saveData.banRecord) return;
      if (!saveData.selectedClubId) {
        soundEngine.playClick();
        navigateWithSmartFeedback(t.sectionTeam, () => {
          setShowFreeKickModal(false);
          setLockerTab('clubs');
          setShowLocker(true);
        });
        return;
      }
      if (mode === 'daily' && isDailyAttemptUsedToday(saveData)) {
        soundEngine.playClick();
        setDailyBlockedToast(true);
        window.setTimeout(() => setDailyBlockedToast(false), 3200);
        return;
      }
      beginMatchTransfer(mode, config);
    },
    [
      saveData,
      navigateWithSmartFeedback,
      t.sectionTeam,
      beginMatchTransfer,
    ]
  );

  const handleRecordTurnResult = useCallback(
    (
      outcome: ShotOutcome,
      role: TurnRole,
      matchEnded: boolean,
      winner: 'player' | 'ai' | null,
      streak: number,
      opponentRating: number,
      isPlayerKick: boolean,
      saveQuality: number,
      matchSummary?: MatchSummaryPayload
    ): number => {
      // Exact rule for Daily Attempt: 1 kick -> Goal = +10,000 Coins, Miss = 0 Coins
      if (activeMode === 'daily' || matchSummary?.mode === 'daily') {
        const scored = outcome === 'goal';
        const dailyCoins = scored ? 10_000 : 0;
        setSaveData((prev) => {
          const withDaily = recordDailyAttempt(prev, scored);
          const next: SaveData = {
            ...withDaily,
            totalGoals: withDaily.totalGoals + (scored ? 1 : 0),
            weeklyStats: {
              ...withDaily.weeklyStats,
              goals: (withDaily.weeklyStats?.goals ?? 0) + (scored ? 1 : 0),
            },
          };
          const { updated, newlyUnlocked } = evaluateAchievements(next);
          writeSaveData(updated);
          if (newlyUnlocked.length > 0) {
            setToastAchId(newlyUnlocked[0]);
            window.setTimeout(() => setToastAchId(null), 3800);
          }
          return updated;
        });
        return dailyCoins;
      }

      const oppStrength = Math.max(
        0.08,
        Math.min(1, (opponentRating - 60) / 35)
      );
      const clubMult = 1 + oppStrength * 0.45;
      let earned = 0;

      if (role === 'shoot' && outcome === 'goal') {
        earned += Math.round(15_000 * clubMult);
      } else if (role === 'save' && outcome === 'saved') {
        earned += Math.round(20_000 * clubMult);
      } else if (role === 'save' && outcome !== 'goal') {
        earned += 5_000;
      }

      if (matchEnded) {
        const isChallengeMode =
          matchSummary?.mode === 'freekick' ||
          matchSummary?.mode === 'crossbar' ||
          matchSummary?.mode === 'timed_targets' ||
          matchSummary?.mode === 'keeper_duel';
        earned +=
          winner === 'player'
            ? isChallengeMode
              ? 40_000
              : WIN_MATCH_BONUS_COINS
            : 10_000;
      }

      setSaveData((prev) => {
        // Dynamic performance rating delta based on play!
        let ratingDelta = 0;
        if (role === 'shoot' && isPlayerKick) {
          ratingDelta += outcome === 'goal' ? 1 : -1;
        } else if (role === 'save') {
          if (outcome === 'saved') {
            ratingDelta += saveQuality >= 78 ? 2 : 1;
          } else if (outcome === 'goal') {
            ratingDelta -= 1;
          }
        }
        if (matchEnded && winner === 'player') {
          ratingDelta += 1;
        }

        const nextOverall = Math.max(
          25,
          Math.min(99, prev.playerProfile.overall + ratingDelta)
        );
        const fatigueDrain = matchEnded
          ? Math.max(
              8,
              Math.round(18 - (prev.playerProfile.staminaLevel - 40) * 0.14)
            )
          : 0;
        const nextFitness = Math.max(
          15,
          Math.min(100, prev.playerProfile.fitness - fatigueDrain)
        );

        // Injury countdown & fatigue-based injury check on match completion
        let nextInjury: InjuryStatus = prev.playerProfile.injuryStatus ?? 'healthy';
        let nextInjuryRem = prev.playerProfile.injuryMatchesRemaining ?? 0;

        if (matchEnded) {
          if (nextInjury !== 'healthy') {
            nextInjuryRem = Math.max(0, nextInjuryRem - 1);
            if (nextInjuryRem === 0) {
              nextInjury = 'healthy';
            }
          } else if (nextFitness < 35 && Math.random() < 0.35) {
            nextInjury = 'injured';
            nextInjuryRem = 2;
          } else if (nextFitness < 55 && Math.random() < 0.22) {
            nextInjury = 'minor_strain';
            nextInjuryRem = 1;
          }
        }

        const nextProfile = {
          ...prev.playerProfile,
          overall: nextOverall,
          fitness: nextFitness,
          injuryStatus: nextInjury,
          injuryMatchesRemaining: nextInjuryRem,
        };

        let nextLeague = prev.league;
        let seasonBonusCoins = 0;
        let newTrophies: TrophyRecord[] = [];
        let nextFreeKickLevel = prev.freeKickLevel;
        const nextChallengeStats = { ...prev.challengeStats };

        if (matchEnded && matchSummary) {
          if (matchSummary.mode === 'shootout' && prev.selectedClubId) {
            const result = advanceLeagueMatchday(
              prev.league,
              prev.selectedClubId,
              matchSummary.opponentId,
              matchSummary.playerScore,
              matchSummary.aiScore,
              winner === 'player',
              nextProfile,
              matchSummary.matchGoalsByPlayer,
              matchSummary.matchSavesByPlayer,
              matchSummary.matchBestSaveScore
            );
            nextLeague = result.nextLeague;
            seasonBonusCoins = result.seasonBonusCoins;
            newTrophies = [...result.earnedTrophies];
          } else if (matchSummary.mode === 'cup' && prev.selectedClubId) {
            const cupRes = advanceCupMatch(
              prev.league,
              winner === 'player',
              prev.selectedClubId
            );
            nextLeague = cupRes.nextLeague;
            if (cupRes.wonCupTitle) {
              seasonBonusCoins += 200_000;
              nextChallengeStats.cupTitles =
                (nextChallengeStats.cupTitles ?? 0) + 1;
              newTrophies.push({
                id: `cup-s${prev.league.seasonNumber}`,
                titleAr: `كأس مصر (الموسم ${prev.league.seasonNumber})`,
                titleEn: `Egypt Cup Trophy (Season ${prev.league.seasonNumber})`,
                season: prev.league.seasonNumber,
                clubId: prev.selectedClubId,
                type: 'cup',
                earnedAt: Date.now(),
              });
            }
          } else if (matchSummary.mode === 'super_cup' && prev.selectedClubId) {
            const superRes = advanceSuperCupMatch(
              prev.league,
              winner === 'player'
            );
            nextLeague = superRes.nextLeague;
            if (superRes.wonSuperCupTitle) {
              seasonBonusCoins += 300_000;
              newTrophies.push({
                id: `super-cup-s${prev.league.seasonNumber}`,
                titleAr: `كأس السوبر المصري (الموسم ${prev.league.seasonNumber})`,
                titleEn: `Egyptian Super Cup (Season ${prev.league.seasonNumber})`,
                season: prev.league.seasonNumber,
                clubId: prev.selectedClubId,
                type: 'super_cup',
                earnedAt: Date.now(),
              });
            }
          } else if (matchSummary.mode === 'league_cup' && prev.selectedClubId) {
            const lcRes = advanceLeagueCupMatch(
              prev.league,
              winner === 'player',
              prev.selectedClubId
            );
            nextLeague = lcRes.nextLeague;
            if (lcRes.wonLeagueCupTitle) {
              seasonBonusCoins += 320_000;
              newTrophies.push({
                id: `league-cup-s${prev.league.seasonNumber}`,
                titleAr: `كأس الرابطة المصرية (الموسم ${prev.league.seasonNumber})`,
                titleEn: `Egyptian League Cup (Season ${prev.league.seasonNumber})`,
                season: prev.league.seasonNumber,
                clubId: prev.selectedClubId,
                type: 'league_cup',
                earnedAt: Date.now(),
              });
            }
          } else if (matchSummary.mode === 'champions_cup' && prev.selectedClubId) {
            const chRes = advanceChampionsCupMatch(
              prev.league,
              winner === 'player',
              prev.selectedClubId
            );
            nextLeague = chRes.nextLeague;
            if (chRes.wonChampionsCupTitle) {
              seasonBonusCoins += 400_000;
              newTrophies.push({
                id: `champions-cup-s${prev.league.seasonNumber}`,
                titleAr: `بطولة النخبة المصرية (الموسم ${prev.league.seasonNumber})`,
                titleEn: `Egyptian Elite Champions Cup (Season ${prev.league.seasonNumber})`,
                season: prev.league.seasonNumber,
                clubId: prev.selectedClubId,
                type: 'champions_cup',
                earnedAt: Date.now(),
              });
            }
          } else if (matchSummary.mode === 'freekick' && winner === 'player') {
            const playedLevel = matchSummary.freeKickLevel ?? 1;
            nextFreeKickLevel = Math.min(6, Math.max(prev.freeKickLevel, playedLevel + 1));
            nextChallengeStats.freeKickWins =
              (nextChallengeStats.freeKickWins ?? 0) + 1;
          } else if (matchSummary.mode === 'crossbar') {
            nextChallengeStats.crossbarHits =
              (nextChallengeStats.crossbarHits ?? 0) +
              (matchSummary.crossbarHitsCount ?? 0);
          } else if (matchSummary.mode === 'timed_targets') {
            nextChallengeStats.targetHits =
              (nextChallengeStats.targetHits ?? 0) +
              (matchSummary.targetHitsCount ?? 0);
          } else if (matchSummary.mode === 'keeper_duel' && winner === 'player') {
            nextChallengeStats.keeperDuelWins =
              (nextChallengeStats.keeperDuelWins ?? 0) + 1;
          }
        }

        const isChallengeWin =
          matchEnded &&
          winner === 'player' &&
          (matchSummary?.mode === 'freekick' ||
            matchSummary?.mode === 'crossbar' ||
            matchSummary?.mode === 'timed_targets' ||
            matchSummary?.mode === 'keeper_duel' ||
            matchSummary?.mode === 'clutch_match');

        const existingTrophyIds = new Set((prev.trophies || []).map((tr) => tr.id));
        const mergedTrophies = [
          ...(prev.trophies || []),
          ...newTrophies.filter((tr) => !existingTrophyIds.has(tr.id)),
        ];

        const next: SaveData = {
          ...prev,
          coins: prev.coins + earned + seasonBonusCoins,
          totalGoals:
            prev.totalGoals + (role === 'shoot' && outcome === 'goal' ? 1 : 0),
          totalSaves:
            prev.totalSaves + (role === 'save' && outcome === 'saved' ? 1 : 0),
          matchesPlayed: prev.matchesPlayed + (matchEnded ? 1 : 0),
          matchesWon:
            prev.matchesWon + (matchEnded && winner === 'player' ? 1 : 0),
          bestStreak: Math.max(prev.bestStreak, streak),
          weeklyStats: {
            goals:
              (prev.weeklyStats?.goals ?? 0) +
              (role === 'shoot' && outcome === 'goal' ? 1 : 0),
            saves:
              (prev.weeklyStats?.saves ?? 0) +
              (role === 'save' && outcome === 'saved' ? 1 : 0),
            wins:
              (prev.weeklyStats?.wins ?? 0) +
              (matchEnded && winner === 'player' ? 1 : 0),
            challengesWon:
              (prev.weeklyStats?.challengesWon ?? 0) + (isChallengeWin ? 1 : 0),
          },
          freeKickLevel: nextFreeKickLevel,
          challengeStats: nextChallengeStats,
          trophies: mergedTrophies,
          playerProfile: nextProfile,
          lastRatingDelta: ratingDelta,
          league: nextLeague,
        };
        const { updated, newlyUnlocked } = evaluateAchievements(next);
        writeSaveData(updated);

        if (seasonBonusCoins > 0) {
          soundEngine.playCoin();
        }
        if (newlyUnlocked.length > 0) {
          setToastAchId(newlyUnlocked[0]);
          window.setTimeout(() => setToastAchId(null), 3800);
        }

        return updated;
      });

      return earned;
    },
    [activeMode]
  );

  const toastAch = toastAchId
    ? ACHIEVEMENTS.find((a) => a.id === toastAchId)
    : null;

  const welcomeClub = welcomeClubId
    ? EGYPTIAN_CLUBS.find((c) => c.id === welcomeClubId) || null
    : null;

  const activeClub =
    EGYPTIAN_CLUBS.find((c) => c.id === saveData.selectedClubId) ||
    EGYPTIAN_CLUBS[EGYPTIAN_CLUBS.length - 1];
  const pendingReward = saveData.league.pendingSeasonReward;
  const activeBan = saveData.banRecord || null;

  return (
    <div className="fixed inset-0 h-dvh w-dvw overflow-hidden bg-[#07080b] text-white">
      {/* PERMANENT LIFETIME ANTI-CHEAT / AI-BOT BAN SCREEN (Unskippable) */}
      {activeBan && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-[#060307] p-6 text-center">
          <div className="w-full max-w-lg rounded-2xl border-2 border-red-500/80 bg-gradient-to-b from-red-950/80 via-[#12070c] to-[#080406] p-6 shadow-[0_0_80px_rgba(239,68,68,0.45)]">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-400/60 bg-red-600/20 text-red-400">
              <Ban className="h-9 w-9" />
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-red-400/50 bg-red-500/15 px-3 py-1 text-xs font-black text-red-300">
              <ShieldAlert className="h-4 w-4" />
              <span>
                {t.antiCheatCodeLabel}: {activeBan.code}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-black text-white">
              {t.antiCheatBanTitle}
            </h1>

            <p className="mt-2 text-sm font-bold leading-relaxed text-red-200">
              {lang === 'ar' ? activeBan.reasonAr : activeBan.reasonEn}
            </p>

            <div className="mt-4 rounded-xl border border-red-500/35 bg-black/50 p-3 text-xs font-semibold text-slate-300">
              {t.antiCheatBanPermanent}
            </div>

            <div className="mt-3 font-mono text-[11px] text-slate-500">
              {new Date(activeBan.detectedAt).toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {!activeBan && screen === 'splash' && (
        <SplashScreen
          lang={lang}
          onFinish={() => {
            setMenuRevealFade(true);
            setScreen('menu');
            if (!saveData.nameRegistered) {
              setShowNamePrompt(true);
            } else if (!saveData.tutorialSeen) {
              setShowTutorial(true);
            }
            window.setTimeout(() => setMenuRevealFade(false), 80);
          }}
        />
      )}

      {!activeBan && screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          onStartGame={(m) => handleStartGame(m)}
          onOpenManagerMode={handleOpenManagerMode}
          onOpenLocker={() =>
            navigateWithSmartFeedback(t.sectionTeam, () => {
              setLockerTab('clubs');
              setShowLocker(true);
            })
          }
          onOpenTraining={() =>
            navigateWithSmartFeedback(t.sectionTeam, () => {
              setLockerTab('training');
              setShowLocker(true);
            })
          }
          onOpenStandings={() =>
            navigateWithSmartFeedback(t.sectionStandings, () => {
              setLockerTab('standings');
              setShowLocker(true);
            })
          }
          onOpenFreeKicksTraining={() =>
            navigateWithSmartFeedback(t.sectionFreeKicksTraining, () => {
              setShowFreeKickModal(true);
            })
          }
          onStartDailyAttempt={() => handleStartGame('daily')}
          onClaimDailySevenDay={handleClaimDailySevenDay}
          onRefreshDailySevenDay={handleRefreshDailySevenDay}
          onOpenAchievements={() =>
            navigateWithSmartFeedback(t.sectionMissions, () => {
              setLockerTab('achievements');
              setShowLocker(true);
            })
          }
          onOpenSettings={() =>
            navigateWithSmartFeedback(t.sectionSettings, () => {
              setShowSettings(true);
            })
          }
          onOpenTutorial={() => setShowTutorial(true)}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onChangeMusicTrack={handleChangeMusicTrack}
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}

      {!activeBan && screen === 'playing' && (
        <GameView
          mode={activeMode}
          challengeConfig={activeChallengeConfig}
          saveData={saveData}
          onExitToMenu={() =>
            navigateWithSmartFeedback(t.sectionMenu, () => {
              setShowLocker(false);
              setScreen('menu');
            })
          }
          onExitToStandings={() =>
            navigateWithSmartFeedback(t.sectionStandings, () => {
              setScreen('menu');
              setLockerTab('standings');
              setShowLocker(true);
            })
          }
          onOpenSettings={() => setShowSettings(true)}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onTriggerBan={handleTriggerBan}
          onRecordTurnResult={handleRecordTurnResult}
        />
      )}

      {!activeBan && showFreeKickModal && (
        <FreeKickTrainingModal
          lang={lang}
          saveData={saveData}
          onClose={() => setShowFreeKickModal(false)}
          onLaunchChallenge={(challengeMode, cfg) => {
            setShowFreeKickModal(false);
            handleStartGame(challengeMode, cfg);
          }}
        />
      )}

      {!activeBan && showLocker && (
        <LockerModal
          lang={lang}
          saveData={saveData}
          initialTab={lockerTab}
          isolatedMode={true}
          onClose={() => setShowLocker(false)}
          onEquipClub={handleEquipClub}
          onAcceptTransferOffer={handleAcceptTransferOffer}
          onUpgradeShot={handleUpgradeShot}
          onUpgradeStamina={handleUpgradeStamina}
          onRecoverFitness={handleRecoverFitness}
          onTreatInjury={handleTreatInjury}
          onStartNewSeason={handleStartNewSeason}
          onClaimAchievement={handleClaimAchievement}
          onClaimAllAchievements={handleClaimAllAchievements}
          onClaimWeeklyMission={handleClaimWeeklyMission}
          onClaimSeasonalMission={handleClaimSeasonalMission}
          onPlayCupMatch={() => handleStartGame('cup')}
          onUpdatePlayerName={handleUpdatePlayerName}
          onOpenPodium={
            pendingReward ? () => setPodiumVisible(true) : undefined
          }
        />
      )}

      {!activeBan && showManagerMode && (
        <ManagerModeView
          lang={lang}
          career={managerCareer}
          onUpdateCareer={handleUpdateManagerCareer}
          onResetCareer={handleResetManagerCareer}
          onExit={() =>
            navigateWithSmartFeedback(
              lang === 'ar' ? 'ضربات الجزاء' : 'Penalty Kicks',
              () => setShowManagerMode(false)
            )
          }
        />
      )}

      {!activeBan && (
        <SettingsDrawer
          open={showSettings}
          lang={lang}
          muted={saveData.muted}
          musicEnabled={saveData.musicEnabled !== false}
          musicTrack={saveData.musicTrack || 'arabic'}
          musicVolume={saveData.musicVolume ?? 0.55}
          registeredPlayerName={saveData.registeredPlayerName}
          onClose={() => setShowSettings(false)}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onChangeMusicTrack={handleChangeMusicTrack}
          onChangeMusicVolume={handleChangeMusicVolume}
          onToggleFullscreen={handleToggleFullscreen}
          onUpdatePlayerName={handleUpdatePlayerName}
          onOpenTutorial={() => {
            setShowSettings(false);
            setShowTutorial(true);
          }}
        />
      )}

      {!activeBan && (
        <JerseyNameModal
          open={showNamePrompt}
          lang={lang}
          initialName={saveData.registeredPlayerName}
          onConfirm={handleConfirmJerseyName}
        />
      )}

      {!activeBan && (
        <InteractiveTutorialModal
          open={showTutorial}
          lang={lang}
          onFinish={handleCompleteTutorial}
          onSkip={handleCompleteTutorial}
        />
      )}

      {/* Smooth Black-Gradient Fade for Training & Daily Attempts */}
      {!activeBan && (
        <div
          className={`pointer-events-none fixed inset-0 z-[135] bg-gradient-to-b from-black via-[#020409] to-black transition-opacity duration-300 ${
            soloBlackFade ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Smooth Gradual Black Fade-In Into Main Menu After Center Circle Tap */}
      {!activeBan && (
        <div
          className={`pointer-events-none fixed inset-0 z-[136] bg-black transition-opacity duration-600 ease-in-out ${
            menuRevealFade ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Centered Match Transfer Notification Overlay (2.4s before entering match) */}
      {!activeBan && pendingMatchMode && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="animate-fade-in fixed inset-0 z-[130] flex items-center justify-center bg-[#030712]/88 p-4"
        >
          <div className="animate-modal-in flex w-full max-w-md flex-col items-center rounded-2xl border-2 border-[#d4af37]/80 bg-gradient-to-b from-[#0b1530] via-[#081022] to-[#050814] p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d4af37]/60 bg-[#d4af37]/15 text-[#f3d26b] shadow-lg">
              <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
            </div>

            <div className="mb-1 text-[11px] font-black tracking-wide text-cyan-300">
              {lang === 'ar' ? activeClub.nameAr : activeClub.nameEn}
              {' · '}
              {pendingMatchMode === 'shootout'
                ? t.playShootout
                : pendingMatchMode === 'cup'
                ? t.cupMatchTitle
                : pendingMatchMode === 'super_cup'
                ? t.superCupTitle
                : pendingMatchMode === 'league_cup'
                ? t.leagueCupTitle
                : pendingMatchMode === 'champions_cup'
                ? t.championsCupTitle
                : pendingMatchMode === 'daily'
                ? t.playDaily
                : pendingMatchMode === 'freekick'
                ? t.freeKicksTab
                : pendingMatchMode === 'crossbar'
                ? t.crossbarChallengeTitle
                : pendingMatchMode === 'timed_targets'
                ? t.timedTargetsTitle
                : pendingMatchMode === 'keeper_duel'
                ? t.keeperDuelTitle
                : t.clutchMatchTitle}
            </div>

            <h2 className="text-xl font-black text-white sm:text-2xl">
              {t.matchTransferTitle}
            </h2>

            <p className="mt-1.5 text-xs font-semibold text-slate-300 sm:text-sm">
              {t.matchTransferSub}
            </p>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full border border-white/10 bg-black/60">
              <div className="animate-match-fill h-full rounded-full bg-gradient-to-r from-[#d4af37] via-[#facc15] to-cyan-300" />
            </div>
          </div>
        </div>
      )}

      {/* Smooth Gradual Black-Gradient Fade & Transfer Message Overlay (~1.0s) */}
      {!activeBan && (managerBlackFade !== 'idle' || transitionLabel) && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className={`pointer-events-none fixed inset-0 z-[135] flex items-center justify-center bg-gradient-to-b from-black via-[#02050d] to-black transition-opacity duration-500 ${
            managerBlackFade === 'out' ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {transitionLabel && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#d4af37]/65 bg-[#091224]/95 px-6 py-3.5 text-sm font-black text-[#f3d26b] shadow-[0_20px_60px_rgba(0,0,0,0.9)]">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
              <span>
                {lang === 'ar'
                  ? `سيتم نقلك إلى ${transitionLabel}...`
                  : `Taking you to ${transitionLabel}...`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Press Unveiling Transfer Ceremony Modal */}
      {!activeBan && welcomeClub && (
        <TransferCeremonyModal
          lang={lang}
          club={welcomeClub}
          playerName={saveData.registeredPlayerName}
          onClose={() => setWelcomeClubId(null)}
          onStartMatch={() => {
            setWelcomeClubId(null);
            setShowLocker(false);
            beginMatchTransfer('shootout');
          }}
        />
      )}

      {/* End-of-Season Trophy Podium & 2nd Place Ceremony Modal */}
      {!activeBan && podiumVisible && pendingReward && (
        <SeasonPodiumModal
          lang={lang}
          club={activeClub}
          playerName={saveData.registeredPlayerName}
          reward={pendingReward}
          hasTransferOffers={(saveData.league.transferOffers?.length ?? 0) > 0}
          onClose={() => {
            setPodiumVisible(false);
            setDismissedPodiumSeason(pendingReward.seasonNumber);
          }}
          onOpenTransfers={() => {
            setPodiumVisible(false);
            setDismissedPodiumSeason(pendingReward.seasonNumber);
            setLockerTab('clubs');
            setShowLocker(true);
          }}
          onStartNewSeason={handleStartNewSeason}
        />
      )}

      {/* Daily Attempt Already Used Notification Toast */}
      {dailyBlockedToast && (
        <div className="fixed top-4 left-1/2 z-[125] flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-amber-400 bg-[#120d05]/95 px-4 py-2.5 shadow-2xl">
          <CalendarCheck className="h-4 w-4 shrink-0 text-[#facc15]" />
          <span className="text-xs font-extrabold text-amber-100">
            {t.dailyReplayBlocked}
          </span>
        </div>
      )}

      {/* Mission Completed Notification (Manual Claim in Bottom-Left Missions Screen) */}
      {toastAch && (
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setToastAchId(null);
            if (screen === 'menu') {
              setLockerTab('achievements');
              setShowLocker(true);
            }
          }}
          className="fixed top-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-xl border border-[#d4af37] bg-[#0c1018]/95 px-4 py-2.5 text-start shadow-2xl hover:bg-[#141b29]"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d4af37] text-[#07080b]">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-[#f3d26b]">
              {lang === 'ar' ? toastAch.titleAr : toastAch.titleEn} · +{toastAch.reward.toLocaleString()}
            </div>
            <div className="text-[11px] text-emerald-300 font-bold">
              {t.missionReadyToast}
            </div>
          </div>
        </button>
      )}

      {/* Mandatory Landscape Guard (Active even from Splash Screen!) */}
      {isPortrait && (
        <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-[#07080b]/98 p-6 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#d4af37]/50 bg-[#0e131d] text-[#d4af37]">
            <RotateCw
              className="h-8 w-8 animate-spin"
              style={{ animationDuration: '3.5s' }}
            />
          </div>
          <h2 className="text-xl font-black text-white">{t.rotateTitle}</h2>
          <p className="mt-2 max-w-xs text-sm text-slate-300">
            {t.rotateDesc}
          </p>
          <div className="mt-5 flex w-full max-w-xs flex-col gap-2.5">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="min-h-[46px] w-full rounded-xl bg-[#d4af37] text-sm font-black text-[#07080b] shadow-lg"
            >
              {t.fullscreen}
            </button>
          </div>
        </div>
      )}

      <OfflineIndicator lang={lang} />
    </div>
  );
}

function screenOrientation(): { lock?: (o: string) => Promise<void> } | null {
  return (
    (
      window.screen as unknown as {
        orientation?: { lock?: (o: string) => Promise<void> };
      }
    )?.orientation ?? null
  );
}
