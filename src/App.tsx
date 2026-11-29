import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Ban,
  Loader2,
  RotateCw,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { GameView, MatchSummaryPayload } from './components/GameView';
import { InteractiveTutorialModal } from './components/InteractiveTutorialModal';
import { JerseyNameModal } from './components/JerseyNameModal';
import { LockerModal, LockerTab } from './components/LockerModal';
import { MainMenu } from './components/MainMenu';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SeasonPodiumModal } from './components/SeasonPodiumModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SplashScreen } from './components/SplashScreen';
import { TransferCeremonyModal } from './components/TransferCeremonyModal';
import {
  ACHIEVEMENTS,
  BALLS,
  EGYPTIAN_CLUBS,
  getFitnessRecoveryCost,
  getShotUpgradeCost,
  getStaminaUpgradeCost,
  TEXT,
  WIN_MATCH_BONUS_COINS,
} from './data/customization';
import { soundEngine } from './game/sound';
import {
  BanRecord,
  GameMode,
  SaveData,
  ScreenView,
  ShotOutcome,
  TurnRole,
} from './types/game';
import {
  persistBanRecord,
  readAsyncIndexedDbBan,
} from './utils/anticheat';
import {
  advanceLeagueMatchday,
  claimAchievementReward,
  claimAllAchievementRewards,
  createInitialLeagueState,
  evaluateAchievements,
  loadSaveData,
  verifyLiveStorageTamper,
  writeSaveData,
} from './utils/storage';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenView>('splash');
  const [activeMode, setActiveMode] = useState<GameMode>('shootout');
  const [showLocker, setShowLocker] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [lockerTab, setLockerTab] = useState<LockerTab>('clubs');
  const [welcomeClubId, setWelcomeClubId] = useState<string | null>(null);
  const [podiumVisible, setPodiumVisible] = useState(false);
  const [dismissedPodiumSeason, setDismissedPodiumSeason] = useState<number | null>(null);
  const [isPortrait, setIsPortrait] = useState(false);
  const [toastAchId, setToastAchId] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [pendingMatchMode, setPendingMatchMode] = useState<GameMode | null>(null);
  const [transitionLabel, setTransitionLabel] = useState<string | null>(null);

  const transitionShowTimerRef = useRef<number | null>(null);
  const transitionClearTimerRef = useRef<number | null>(null);
  const matchTransferTimerRef = useRef<number | null>(null);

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

      const startMs = performance.now();
      let shown = false;

      // Only show "Taking you to [section]..." if opening takes longer than 180ms
      transitionShowTimerRef.current = window.setTimeout(() => {
        shown = true;
        setTransitionLabel(sectionLabel);
        transitionClearTimerRef.current = window.setTimeout(() => {
          setTransitionLabel(null);
        }, 700);
      }, 180);

      action();

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const elapsed = performance.now() - startMs;
          if (elapsed < 180 && !shown && transitionShowTimerRef.current !== null) {
            window.clearTimeout(transitionShowTimerRef.current);
            transitionShowTimerRef.current = null;
            setTransitionLabel(null);
          } else if (shown) {
            window.setTimeout(() => setTransitionLabel(null), 160);
          }
        });
      });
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
    soundEngine.setMusicEnabled(saveData.musicEnabled !== false);
    soundEngine.setMusicVolume(saveData.musicVolume ?? 0.55);
  }, [lang, saveData.muted, saveData.musicEnabled, saveData.musicVolume, saveData.banRecord]);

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
      if (!saveData.unlockedClubs.includes(clubId)) return;
      soundEngine.playClick();
      updateSave((prev) => ({
        ...prev,
        selectedClubId: clubId,
      }));
      setWelcomeClubId(clubId);
    },
    [saveData.unlockedClubs, updateSave]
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

  const handleBuyOrEquipBall = useCallback(
    (ballId: string) => {
      const ball = BALLS.find((b) => b.id === ballId);
      if (!ball) return;

      updateSave((prev) => {
        if (prev.unlockedBalls.includes(ballId)) {
          soundEngine.playClick();
          return { ...prev, selectedBallId: ballId };
        }
        if (prev.coins >= ball.price) {
          soundEngine.playCoin();
          return {
            ...prev,
            coins: prev.coins - ball.price,
            unlockedBalls: [...prev.unlockedBalls, ballId],
            selectedBallId: ballId,
          };
        }
        return prev;
      });
    },
    [updateSave]
  );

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
    updateSave((prev) => ({
      ...prev,
      league: createInitialLeagueState(prev.league.seasonNumber + 1),
    }));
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
    (mode: GameMode) => {
      if (saveData.banRecord) return;
      soundEngine.unlock();
      soundEngine.playClick();
      if (matchTransferTimerRef.current !== null) {
        window.clearTimeout(matchTransferTimerRef.current);
      }
      setPendingMatchMode(mode);
      matchTransferTimerRef.current = window.setTimeout(() => {
        matchTransferTimerRef.current = null;
        setPendingMatchMode(null);
        setActiveMode(mode);
        setScreen('playing');
      }, 2400);
    },
    [saveData.banRecord]
  );

  const handleStartGame = useCallback(
    (mode: GameMode) => {
      if (saveData.banRecord) return;
      if (!saveData.selectedClubId) {
        soundEngine.playClick();
        navigateWithSmartFeedback(t.sectionTeam, () => {
          setLockerTab('clubs');
          setShowLocker(true);
        });
        return;
      }
      beginMatchTransfer(mode);
    },
    [
      saveData.selectedClubId,
      saveData.banRecord,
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
      const oppStrength = Math.max(
        0.08,
        Math.min(1, (opponentRating - 60) / 35)
      );
      const clubMult = 1 + oppStrength * 0.45;
      let earned = 0;

      if (role === 'shoot' && outcome === 'goal') {
        earned += Math.round(15 * clubMult);
      } else if (role === 'save' && outcome === 'saved') {
        earned += Math.round(20 * clubMult);
      } else if (role === 'save' && outcome !== 'goal') {
        earned += 5;
      }

      if (matchEnded) {
        earned += winner === 'player' ? WIN_MATCH_BONUS_COINS : 10;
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

        const nextProfile = {
          ...prev.playerProfile,
          overall: nextOverall,
          fitness: nextFitness,
        };

        let nextLeague = prev.league;
        let seasonBonusCoins = 0;

        if (
          matchEnded &&
          matchSummary?.mode === 'shootout' &&
          prev.selectedClubId
        ) {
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
        }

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
    []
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
            setScreen('menu');
            if (!saveData.nameRegistered) {
              setShowNamePrompt(true);
            } else if (!saveData.tutorialSeen) {
              setShowTutorial(true);
            }
          }}
        />
      )}

      {!activeBan && screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          onStartGame={handleStartGame}
          onOpenLocker={() =>
            navigateWithSmartFeedback(t.sectionTeam, () => {
              setLockerTab('clubs');
              setShowLocker(true);
            })
          }
          onOpenTraining={() =>
            navigateWithSmartFeedback(t.sectionTraining, () => {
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
          onOpenBalls={() =>
            navigateWithSmartFeedback(t.sectionBalls, () => {
              setLockerTab('balls');
              setShowLocker(true);
            })
          }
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
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}

      {!activeBan && screen === 'playing' && (
        <GameView
          mode={activeMode}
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

      {!activeBan && showLocker && (
        <LockerModal
          lang={lang}
          saveData={saveData}
          initialTab={lockerTab}
          onClose={() => setShowLocker(false)}
          onEquipClub={handleEquipClub}
          onAcceptTransferOffer={handleAcceptTransferOffer}
          onUpgradeShot={handleUpgradeShot}
          onUpgradeStamina={handleUpgradeStamina}
          onRecoverFitness={handleRecoverFitness}
          onBuyOrEquipBall={handleBuyOrEquipBall}
          onStartNewSeason={handleStartNewSeason}
          onClaimAchievement={handleClaimAchievement}
          onClaimAllAchievements={handleClaimAllAchievements}
          onUpdatePlayerName={handleUpdatePlayerName}
          onOpenPodium={
            pendingReward ? () => setPodiumVisible(true) : undefined
          }
        />
      )}

      {!activeBan && (
        <SettingsDrawer
          open={showSettings}
          lang={lang}
          muted={saveData.muted}
          musicEnabled={saveData.musicEnabled !== false}
          musicVolume={saveData.musicVolume ?? 0.55}
          registeredPlayerName={saveData.registeredPlayerName}
          onClose={() => setShowSettings(false)}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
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
              {pendingMatchMode === 'shootout' ? t.playShootout : t.playStreak}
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

      {/* Conditional Smart Transition Indicator (Only shown if navigation takes >180ms) */}
      {!activeBan && transitionLabel && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-[120] flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#d4af37]/70 bg-[#081022]/95 px-4 py-1.5 text-xs font-black text-[#f3d26b] shadow-2xl">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
          <span>
            {t.navigatingToPrefix} {transitionLabel}...
          </span>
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
              {lang === 'ar' ? toastAch.titleAr : toastAch.titleEn} · +{toastAch.reward}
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
