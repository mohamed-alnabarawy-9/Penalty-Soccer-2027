import React, { useState } from 'react';
import { Award, Crown, Flame, Shield, Star, Trophy, X } from 'lucide-react';
import { EGYPTIAN_CLUBS, TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';
import { CupRound, GameMode, Language, SaveData } from '../types/game';
import { getScheduledOpponent, sortStandings } from '../utils/storage';

interface TournamentsModalProps {
  open: boolean;
  onClose: () => void;
  saveData: SaveData;
  lang: Language;
  onSelectTournament: (mode: GameMode) => void;
}

type TournamentTabKey =
  | 'shootout'
  | 'cup'
  | 'super_cup'
  | 'league_cup'
  | 'champions_cup';

export const TournamentsModal: React.FC<TournamentsModalProps> = ({
  open,
  onClose,
  saveData,
  lang,
  onSelectTournament,
}) => {
  const [activeTab, setActiveTab] = useState<TournamentTabKey>('shootout');

  if (!open) return null;
  const t = TEXT[lang];
  const isRtl = lang === 'ar';

  const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
  const hasSelectedClub = Boolean(saveData.selectedClubId && clubMap.has(saveData.selectedClubId));
  const activeClub = clubMap.get(saveData.selectedClubId) || EGYPTIAN_CLUBS[0];
  const sortedStandings = sortStandings(saveData.league.standings);
  const myRank = sortedStandings.findIndex((r) => r.clubId === activeClub.id) + 1;
  const myRow = sortedStandings.find((r) => r.clubId === activeClub.id);

  const leagueOppId = getScheduledOpponent(saveData.league, activeClub.id);
  const leagueOpp = clubMap.get(leagueOppId) || EGYPTIAN_CLUBS[1];

  const cupRound: CupRound = saveData.league.cupRound ?? 'qf';
  const cupOpp = clubMap.get(saveData.league.cupOpponentId) || EGYPTIAN_CLUBS[2];

  const superStatus = saveData.league.superCupStatus ?? 'available';
  const superOpp =
    clubMap.get(saveData.league.superCupOpponentId || '') || EGYPTIAN_CLUBS[3];

  const leagueCupRound: CupRound = saveData.league.leagueCupRound ?? 'qf';
  const leagueCupOpp =
    clubMap.get(saveData.league.leagueCupOpponentId || '') || EGYPTIAN_CLUBS[4];

  const championsCupRound: CupRound = saveData.league.championsCupRound ?? 'qf';
  const championsCupOpp =
    clubMap.get(saveData.league.championsCupOpponentId || '') ||
    EGYPTIAN_CLUBS[5] ||
    EGYPTIAN_CLUBS[0];

  const formatCupRound = (r: CupRound) => {
    if (r === 'qf') return t.cupQfLabel;
    if (r === 'sf') return t.cupSfLabel;
    if (r === 'final') return t.cupFinalLabel;
    if (r === 'won') return lang === 'ar' ? 'بطل الكأس 🏆' : 'Champion 🏆';
    return lang === 'ar' ? 'انتهى المشوار' : 'Eliminated';
  };

  // Only show tournaments the club is currently participating in (strict isolation)
  const allCandidateTabs: {
    key: TournamentTabKey;
    label: string;
    badge?: string;
    icon: React.ReactNode;
    participating: boolean;
  }[] = hasSelectedClub
    ? [
        {
          key: 'shootout',
          label: t.premierLeagueName,
          badge: `${Math.min(
            saveData.league.matchesPlayed + 1,
            saveData.league.seasonLength
          )}/${saveData.league.seasonLength}`,
          icon: <Trophy className="h-3.5 w-3.5 text-emerald-300" />,
          participating: !saveData.league.pendingSeasonReward,
        },
        {
          key: 'cup',
          label: t.egyptCupBadge,
          badge: formatCupRound(cupRound),
          icon: <Crown className="h-3.5 w-3.5 text-amber-300" />,
          participating: cupRound === 'qf' || cupRound === 'sf' || cupRound === 'final',
        },
        {
          key: 'super_cup',
          label: t.superCupBadge,
          badge: t.cupFinalLabel,
          icon: <Flame className="h-3.5 w-3.5 text-sky-300" />,
          participating: superStatus === 'available',
        },
        {
          key: 'league_cup',
          label: t.leagueCupBadge,
          badge: formatCupRound(leagueCupRound),
          icon: <Award className="h-3.5 w-3.5 text-purple-300" />,
          participating:
            leagueCupRound === 'qf' ||
            leagueCupRound === 'sf' ||
            leagueCupRound === 'final',
        },
        {
          key: 'champions_cup',
          label: t.championsCupBadge,
          badge: formatCupRound(championsCupRound),
          icon: <Star className="h-3.5 w-3.5 text-yellow-300" />,
          participating:
            championsCupRound === 'qf' ||
            championsCupRound === 'sf' ||
            championsCupRound === 'final',
        },
      ]
    : [];

  const tabs = allCandidateTabs.filter((tb) => tb.participating);
  const resolvedTab: TournamentTabKey | null =
    tabs.find((tb) => tb.key === activeTab)?.key ?? tabs[0]?.key ?? null;

  const renderKnockoutBracket = (
    round: CupRound,
    opponent: (typeof EGYPTIAN_CLUBS)[number],
    title: string,
    desc: string,
    rewardText: string,
    mode: GameMode,
    accentClass: string,
    wonLabel: string,
    elimLabel: string
  ) => {
    const stages: { key: 'qf' | 'sf' | 'final'; label: string }[] = [
      { key: 'qf', label: t.cupQfLabel },
      { key: 'sf', label: t.cupSfLabel },
      { key: 'final', label: t.cupFinalLabel },
    ];
    const finished = round === 'won' || round === 'eliminated';
    const currentIdx =
      round === 'qf' ? 0 : round === 'sf' ? 1 : round === 'final' ? 2 : 3;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-white">{title}</h3>
              <span className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-black text-[#f3d26b]">
                {rewardText}
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-slate-300">{desc}</p>
          </div>
          <button
            type="button"
            disabled={finished}
            onClick={() => {
              soundEngine.playClick();
              onClose();
              onSelectTournament(mode);
            }}
            className={`min-h-[42px] rounded-xl px-5 text-xs font-black transition active:scale-95 ${
              finished
                ? round === 'won'
                  ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 cursor-default'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                : accentClass
            }`}
          >
            {round === 'won'
              ? wonLabel
              : round === 'eliminated'
              ? elimLabel
              : `${t.startPlayingNow} ⚽`}
          </button>
        </div>

        {/* Isolated Knockout Bracket Tree */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {stages.map((st, idx) => {
            const isPast = idx < currentIdx || round === 'won';
            const isCurrent = idx === currentIdx && !finished;
            const isElimHere = round === 'eliminated' && idx === 0;
            return (
              <div
                key={st.key}
                className={`rounded-xl border p-3.5 transition ${
                  isCurrent
                    ? 'border-[#d4af37] bg-[#d4af37]/15 shadow-[0_0_24px_rgba(212,175,55,0.18)]'
                    : isPast
                    ? 'border-emerald-400/45 bg-emerald-950/25'
                    : 'border-white/10 bg-black/30 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-black">
                  <span className="text-[#f3d26b]">{st.label}</span>
                  <span
                    className={
                      isPast
                        ? 'text-emerald-300'
                        : isCurrent
                        ? 'text-cyan-300'
                        : isElimHere
                        ? 'text-red-400'
                        : 'text-slate-500'
                    }
                  >
                    {isPast
                      ? lang === 'ar'
                        ? 'تأهل ✓'
                        : 'Qualified ✓'
                      : isCurrent
                      ? lang === 'ar'
                        ? 'المباراة الحالية'
                        : 'Active Match'
                      : lang === 'ar'
                      ? 'قادم'
                      : 'Upcoming'}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 text-xs font-bold">
                  <div className="flex items-center justify-between rounded-lg bg-black/45 px-2.5 py-1.5 text-white">
                    <span className="truncate">
                      {lang === 'ar' ? activeClub.shortAr : activeClub.shortEn}
                    </span>
                    <span className="text-[10px] text-sky-300">
                      OVR {activeClub.rating}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-black/35 px-2.5 py-1.5 text-slate-200">
                    <span className="truncate">
                      {isCurrent
                        ? lang === 'ar'
                          ? opponent.shortAr
                          : opponent.shortEn
                        : isPast
                        ? lang === 'ar'
                          ? 'منافس تم تخطيه'
                          : 'Defeated Rival'
                        : lang === 'ar'
                        ? 'يُحدد بالقرعة'
                        : 'TBD'}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] text-amber-300">
                        OVR {opponent.rating}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-3 sm:p-5"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/90 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20">
              <Shield className="h-4.5 w-4.5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-black text-white sm:text-lg">
                {t.tournamentsTitle}
              </h2>
              <p className="text-[11px] font-semibold text-slate-300">
                {t.tournamentsSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {tabs.length === 0 || !resolvedTab ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-slate-400">
              <Trophy className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-black text-white">
              {t.noTournamentsCurrently}
            </h3>
          </div>
        ) : (
          <>
            {/* Strictly Isolated Participating Tournaments Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-slate-950/55 px-4 py-2">
              {tabs.map((tb) => {
                const active = resolvedTab === tb.key;
                return (
                  <button
                    key={tb.key}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab(tb.key);
                    }}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition whitespace-nowrap ${
                      active
                        ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b] shadow'
                        : 'border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {tb.icon}
                    <span>{tb.label}</span>
                    {tb.badge && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                          active
                            ? 'bg-black/20 text-[#07080b]'
                            : 'bg-black/40 text-amber-300'
                        }`}
                      >
                        {tb.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Strictly Isolated Active Tournament Content (ZERO Standings Table / News) */}
            <div className="flex-1 overflow-y-auto p-4">
              {resolvedTab === 'shootout' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-950/25 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-white">
                          {t.premierLeagueName}
                        </h3>
                        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                          {saveData.league.division === 2
                            ? t.divisionTwoLabel
                            : t.divisionOneLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-slate-200">
                        {t.nextMatchVs}:{' '}
                        <span className="text-[#f3d26b]">
                          {lang === 'ar' ? leagueOpp.nameAr : leagueOpp.nameEn}
                        </span>{' '}
                        · {t.roundOfLabel}{' '}
                        {Math.min(
                          saveData.league.matchesPlayed + 1,
                          saveData.league.seasonLength
                        )}
                        /{saveData.league.seasonLength}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onClose();
                        onSelectTournament('shootout');
                      }}
                      className="min-h-[42px] rounded-xl bg-emerald-400 px-5 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-300 active:scale-95 transition"
                    >
                      {t.startPlayingNow} ⚽
                    </button>
                  </div>

                  {/* Next League Fixture Card (Pure Tournament Matchup Only) */}
                  <div className="grid grid-cols-3 items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-5 text-center">
                    <div>
                      <div className="text-xs font-black text-emerald-300">
                        {t.yourTeamBadge}
                      </div>
                      <div className="mt-1 text-base font-black text-white">
                        {lang === 'ar' ? activeClub.nameAr : activeClub.nameEn}
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-[#f3d26b] tabular-nums">
                        {myRank > 0 ? `${t.rankBadge} #${myRank}` : ''} ·{' '}
                        {myRow?.points ?? 0} {t.pointsShort}
                      </div>
                    </div>
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d4af37] bg-[#d4af37]/15 font-display text-lg font-black text-[#f3d26b]">
                      VS
                    </div>
                    <div>
                      <div className="text-xs font-black text-rose-300">
                        {t.opponentTeamBadge}
                      </div>
                      <div className="mt-1 text-base font-black text-white">
                        {lang === 'ar' ? leagueOpp.nameAr : leagueOpp.nameEn}
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-slate-300 tabular-nums">
                        OVR {leagueOpp.rating}
                      </div>
                    </div>
                  </div>
                </div>
              )}

          {resolvedTab === 'cup' &&
            renderKnockoutBracket(
              cupRound,
              cupOpp,
              t.cupMatchTitle,
              t.cupMatchDesc,
              '+400 🪙',
              'cup',
              'bg-amber-400 hover:bg-amber-300 text-slate-950',
              t.cupChampionLabel,
              t.cupEliminatedLabel
            )}

          {resolvedTab === 'super_cup' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/35 bg-sky-950/25 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-white">
                      {t.superCupTitle}
                    </h3>
                    <span className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-black text-sky-200">
                      +300 🪙
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-300">
                    {t.superCupDesc}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={superStatus !== 'available'}
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                    onSelectTournament('super_cup');
                  }}
                  className={`min-h-[42px] rounded-xl px-5 text-xs font-black transition active:scale-95 ${
                    superStatus === 'available'
                      ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                      : superStatus === 'won'
                      ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 cursor-default'
                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {superStatus === 'won'
                    ? t.superCupWonLabel
                    : superStatus === 'lost'
                    ? t.superCupLostLabel
                    : `${t.startPlayingNow} ⚽`}
                </button>
              </div>

              {/* Isolated Single-Match Super Cup Final Showcase */}
              <div className="grid grid-cols-3 items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-5 text-center">
                <div>
                  <div className="text-xs font-black text-sky-300">
                    {t.yourTeamBadge}
                  </div>
                  <div className="mt-1 text-base font-black text-white">
                    {lang === 'ar' ? activeClub.nameAr : activeClub.nameEn}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#f3d26b]">
                    OVR {activeClub.rating}
                  </div>
                </div>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d4af37] bg-[#d4af37]/15 font-display text-lg font-black text-[#f3d26b]">
                  VS
                </div>
                <div>
                  <div className="text-xs font-black text-rose-300">
                    {t.opponentTeamBadge}
                  </div>
                  <div className="mt-1 text-base font-black text-white">
                    {lang === 'ar' ? superOpp.nameAr : superOpp.nameEn}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-slate-300">
                    OVR {superOpp.rating}
                  </div>
                </div>
              </div>
            </div>
          )}

          {resolvedTab === 'league_cup' &&
            renderKnockoutBracket(
              leagueCupRound,
              leagueCupOpp,
              t.leagueCupTitle,
              t.leagueCupDesc,
              '+320 🪙',
              'league_cup',
              'bg-purple-400 hover:bg-purple-300 text-slate-950',
              t.leagueCupChampionLabel,
              t.leagueCupEliminatedLabel
            )}

          {resolvedTab === 'champions_cup' &&
            renderKnockoutBracket(
              championsCupRound,
              championsCupOpp,
              t.championsCupTitle,
              t.championsCupDesc,
              '+400 🪙',
              'champions_cup',
              'bg-yellow-400 hover:bg-yellow-300 text-slate-950',
              t.championsCupChampionLabel,
              t.championsCupEliminatedLabel
            )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
