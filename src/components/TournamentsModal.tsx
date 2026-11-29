import React from 'react';
import { Award, Crown, Flame, Shield, Trophy, X } from 'lucide-react';
import { EGYPTIAN_CLUBS, TEXT } from '../data/customization';
import { GameMode, Language, SaveData } from '../types/game';
import { getScheduledOpponent } from '../utils/storage';
import { soundEngine } from '../game/sound';

interface TournamentsModalProps {
  open: boolean;
  onClose: () => void;
  saveData: SaveData;
  lang: Language;
  onSelectTournament: (mode: GameMode) => void;
}

export const TournamentsModal: React.FC<TournamentsModalProps> = ({
  open,
  onClose,
  saveData,
  lang,
  onSelectTournament,
}) => {
  if (!open) return null;
  const t = TEXT[lang];
  const isRtl = lang === 'ar';

  const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
  const activeClub = clubMap.get(saveData.selectedClubId) || EGYPTIAN_CLUBS[0];

  const leagueOppId = getScheduledOpponent(saveData.league, activeClub.id);
  const leagueOpp = clubMap.get(leagueOppId) || EGYPTIAN_CLUBS[1];

  const cupRound = saveData.league.cupRound ?? 'qf';
  const cupOpp = clubMap.get(saveData.league.cupOpponentId) || EGYPTIAN_CLUBS[2];
  const cupFinished = cupRound === 'won' || cupRound === 'eliminated';

  const superStatus = saveData.league.superCupStatus ?? 'available';
  const superOpp =
    clubMap.get(saveData.league.superCupOpponentId || '') || EGYPTIAN_CLUBS[3];
  const superFinished = superStatus === 'won' || superStatus === 'lost';

  const leagueCupRound = saveData.league.leagueCupRound ?? 'qf';
  const leagueCupOpp =
    clubMap.get(saveData.league.leagueCupOpponentId || '') || EGYPTIAN_CLUBS[4];
  const leagueCupFinished =
    leagueCupRound === 'won' || leagueCupRound === 'eliminated';

  const formatCupRound = (r: string, isSuper = false) => {
    if (isSuper) {
      if (superStatus === 'won') return t.superCupWonLabel;
      if (superStatus === 'lost') return t.superCupLostLabel;
      return t.cupFinalLabel;
    }
    if (r === 'qf') return t.cupQfLabel;
    if (r === 'sf') return t.cupSfLabel;
    if (r === 'final') return t.cupFinalLabel;
    if (r === 'won') return lang === 'ar' ? 'بطل الكأس 🏆' : 'Champion 🏆';
    return lang === 'ar' ? 'انتهى المشوار' : 'Eliminated';
  };

  const leagueRoundText = `${t.roundOfLabel} ${Math.min(
    saveData.league.matchesPlayed + 1,
    saveData.league.seasonLength
  )}/${saveData.league.seasonLength}`;

  const cards: {
    mode: GameMode;
    title: string;
    desc: string;
    stageLabel: string;
    oppName: string;
    rewardText: string;
    disabled: boolean;
    won: boolean;
    accent: string;
    icon: React.ReactNode;
  }[] = [
    {
      mode: 'shootout',
      title: t.premierLeagueName,
      desc:
        saveData.league.division === 2 ? t.divisionTwoLabel : t.divisionOneLabel,
      stageLabel: leagueRoundText,
      oppName: lang === 'ar' ? leagueOpp.shortAr : leagueOpp.shortEn,
      rewardText: '+300 🪙',
      disabled: false,
      won: false,
      accent: 'emerald',
      icon: <Trophy className="w-6 h-6 text-emerald-300" />,
    },
    {
      mode: 'cup',
      title: t.cupMatchTitle,
      desc: t.cupMatchDesc,
      stageLabel: formatCupRound(cupRound),
      oppName: lang === 'ar' ? cupOpp.shortAr : cupOpp.shortEn,
      rewardText: '+400 🪙',
      disabled: cupFinished,
      won: cupRound === 'won',
      accent: 'amber',
      icon: <Crown className="w-6 h-6 text-amber-300" />,
    },
    {
      mode: 'super_cup',
      title: t.superCupTitle,
      desc: t.superCupDesc,
      stageLabel: formatCupRound('', true),
      oppName: lang === 'ar' ? superOpp.shortAr : superOpp.shortEn,
      rewardText: '+300 🪙',
      disabled: superFinished,
      won: superStatus === 'won',
      accent: 'sky',
      icon: <Flame className="w-6 h-6 text-sky-300" />,
    },
    {
      mode: 'league_cup',
      title: t.leagueCupTitle,
      desc: t.leagueCupDesc,
      stageLabel:
        leagueCupRound === 'won'
          ? t.leagueCupChampionLabel
          : leagueCupRound === 'eliminated'
          ? t.leagueCupEliminatedLabel
          : formatCupRound(leagueCupRound),
      oppName: lang === 'ar' ? leagueCupOpp.shortAr : leagueCupOpp.shortEn,
      rewardText: '+320 🪙',
      disabled: leagueCupFinished,
      won: leagueCupRound === 'won',
      accent: 'purple',
      icon: <Award className="w-6 h-6 text-purple-300" />,
    },
  ];

  const accentClasses: Record<string, { border: string; bg: string; btn: string; badge: string }> = {
    emerald: {
      border: 'border-emerald-400/35',
      bg: 'from-emerald-950/75 via-slate-900 to-slate-950',
      btn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
      badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    },
    amber: {
      border: 'border-amber-400/35',
      bg: 'from-amber-950/70 via-slate-900 to-slate-950',
      btn: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
      badge: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    },
    sky: {
      border: 'border-sky-400/35',
      bg: 'from-sky-950/70 via-slate-900 to-slate-950',
      btn: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
      badge: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
    },
    purple: {
      border: 'border-purple-400/35',
      bg: 'from-purple-950/70 via-slate-900 to-slate-950',
      btn: 'bg-purple-400 hover:bg-purple-300 text-slate-950',
      badge: 'bg-purple-500/20 text-purple-200 border-purple-400/30',
    },
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-3 sm:p-5"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-amber-400/30 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-slate-950/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <Shield className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">{t.tournamentsTitle}</h2>
              <p className="text-[11px] text-slate-300 font-semibold">
                {t.tournamentsSubtitle}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-transform active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {cards.map((c) => {
            const st = accentClasses[c.accent];
            return (
              <div
                key={c.mode}
                className={`rounded-2xl border ${st.border} bg-gradient-to-br ${st.bg} p-4 flex flex-col justify-between gap-3`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
                      {c.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white truncate">
                        {c.title}
                      </div>
                      <div className="text-[11px] text-slate-300 font-semibold line-clamp-2">
                        {c.desc}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-lg border text-[10px] font-black ${st.badge}`}
                  >
                    {c.rewardText}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2 text-[11px]">
                  <div>
                    <span className="text-slate-400 font-bold">{t.stageLabel}: </span>
                    <span className="text-white font-black">{c.stageLabel}</span>
                  </div>
                  {!c.disabled && (
                    <div>
                      <span className="text-slate-400 font-bold">{t.opponent}: </span>
                      <span className="text-amber-300 font-black">{c.oppName}</span>
                    </div>
                  )}
                </div>

                <button
                  disabled={c.disabled}
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                    onSelectTournament(c.mode);
                  }}
                  className={`w-full py-2.5 rounded-xl font-black text-xs transition-transform active:scale-95 ${
                    c.disabled
                      ? c.won
                        ? 'bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 cursor-default'
                        : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      : st.btn
                  }`}
                >
                  {c.disabled
                    ? c.stageLabel
                    : `${t.startPlayingNow} ⚽`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
