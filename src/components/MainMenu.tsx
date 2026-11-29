import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  HelpCircle,
  ListOrdered,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import salahImg from '../assets/images/salah_stadium_hero_1795803760088.jpg';
import messiImg from '../assets/images/legend_messi_1795896813396.jpg';
import ronaldoImg from '../assets/images/legend_ronaldo_1795896814731.jpg';
import peleImg from '../assets/images/legend_pele_1795896816196.jpg';
import maradonaImg from '../assets/images/legend_maradona_1795896814913.jpg';
import ronaldinhoImg from '../assets/images/legend_ronaldinho_1795896815239.jpg';
import neymarImg from '../assets/images/legend_neymar_1795896815537.jpg';
import {
  ACHIEVEMENTS,
  computeTakerLineup,
  EGYPTIAN_CLUBS,
  getEffectiveOverall,
  STARTER_CLUB_IDS,
  TEXT,
} from '../data/customization';
import { soundEngine } from '../game/sound';
import { GameMode, Language, SaveData } from '../types/game';
import {
  getPreTransferNews,
  getScheduledOpponent,
  getUnclaimedAchievementsCount,
  sortStandings,
} from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  saveData: SaveData;
  onStartGame: (mode: GameMode) => void;
  onOpenLocker: () => void;
  onOpenTraining: () => void;
  onOpenStandings: () => void;
  onOpenBalls: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

interface LegendSpotlight {
  id: string;
  image: string;
  ovr: number;
  number: number;
  position: string;
  nameAr: string;
  nameEn: string;
  titleAr: string;
  titleEn: string;
  originAr: string;
  originEn: string;
  infoAr: string;
  infoEn: string;
  highlightsAr: string[];
  highlightsEn: string[];
  stats: { shooting: number; technique: number; clutch: number };
  accentFrom: string;
  accentTo: string;
}

const LEGENDS: LegendSpotlight[] = [
  {
    id: 'salah',
    image: salahImg,
    ovr: 96,
    number: 11,
    position: 'RWF',
    nameAr: 'محمد صلاح',
    nameEn: 'Mohamed Salah',
    titleAr: 'الملك المصري · فخر العرب',
    titleEn: 'The Egyptian King',
    originAr: 'مصر · ليفربول',
    originEn: 'Egypt · Liverpool',
    infoAr:
      'أيقونة الكرة المصرية وأحد أسرع الأجنحة في العالم؛ يشتهر بدقة تسديداته بالقدم اليسرى وأرقامه القياسية في الدوري الإنجليزي ودوري أبطال أوروبا.',
    infoEn:
      'Egypt’s all-time icon and Premier League record-breaker, famed for his blistering pace, Champions League triumph, and lethal left-footed curlers.',
    highlightsAr: [
      'أكثر من 200 هدف بقميص ليفربول وحامل لقب دوري أبطال أوروبا 2019',
      'الحذاء الذهبي للدوري الإنجليزي الممتاز 3 مرات',
      'الهداف التاريخي لمصر في تصفيات كأس العالم وقائد الفراعنة',
    ],
    highlightsEn: [
      '200+ Liverpool goals & 2019 UEFA Champions League winner',
      '3x Premier League Golden Boot winner',
      'Captain of Egypt and record scorer in World Cup qualifiers',
    ],
    stats: { shooting: 95, technique: 94, clutch: 97 },
    accentFrom: '#b91c1c',
    accentTo: '#ef4444',
  },
  {
    id: 'messi',
    image: messiImg,
    ovr: 99,
    number: 10,
    position: 'AMF',
    nameAr: 'ليونيل ميسي',
    nameEn: 'Lionel Messi',
    titleAr: 'البرغوث · أسطورة الأرجنتين',
    titleEn: 'La Pulga · GOAT',
    originAr: 'الأرجنتين · بطل العالم',
    originEn: 'Argentina · World Champion',
    infoAr:
      'أكثر لاعب تتويجاً بالكرة الذهبية (8 مرات) وبطل كأس العالم 2022؛ يتميز بالمراوغة المستحيلة والركلات الدقيقة في أضيق الزوايا.',
    infoEn:
      'Eight-time Ballon d’Or winner and 2022 World Cup champion with unmatched close control, vision, and pinpoint finishing.',
    highlightsAr: [
      '8 كرات ذهبية · رقم قياسي تاريخي غير مسبوق',
      'بطل كأس العالم 2022 وأفضل لاعب في البطولة',
      'أكثر من 840 هدفاً رسمياً و45 لقباً جماعياً',
    ],
    highlightsEn: [
      'Record 8 Ballon d’Or trophies',
      '2022 FIFA World Cup Champion & Golden Ball winner',
      '840+ career goals and 45 major team trophies',
    ],
    stats: { shooting: 97, technique: 99, clutch: 99 },
    accentFrom: '#0284c7',
    accentTo: '#38bdf8',
  },
  {
    id: 'ronaldo',
    image: ronaldoImg,
    ovr: 98,
    number: 7,
    position: 'CF',
    nameAr: 'كريستيانو رونالدو',
    nameEn: 'Cristiano Ronaldo',
    titleAr: 'الدون · صاروخ ماديرا',
    titleEn: 'CR7 · All-Time Top Scorer',
    originAr: 'البرتغال · بطل يورو',
    originEn: 'Portugal · Euro Champion',
    infoAr:
      'الهداف التاريخي لكرة القدم الرسمية وأحد أعظم مسددي ركلات الجزاء تحت الضغط بقوة تسديد خارقة وارتقاء أسطوري في الملاعب الكبرى.',
    infoEn:
      'Football’s all-time leading official goalscorer, renowned for thunderous strikes, aerial power, and ice-cold penalties under pressure.',
    highlightsAr: [
      'أكثر من 900 هدف رسمي · الهداف التاريخي لكرة القدم',
      '5 ألقاب دوري أبطال أوروبا و5 كرات ذهبية',
      'قائد البرتغال المتوج ببطولة يورو 2016 ودوري الأمم',
    ],
    highlightsEn: [
      '900+ official career goals — all-time world record',
      '5 UEFA Champions League titles & 5 Ballons d’Or',
      'Led Portugal to UEFA Euro 2016 & Nations League glory',
    ],
    stats: { shooting: 99, technique: 94, clutch: 99 },
    accentFrom: '#d97706',
    accentTo: '#f59e0b',
  },
  {
    id: 'pele',
    image: peleImg,
    ovr: 99,
    number: 10,
    position: 'SS',
    nameAr: 'بيليه',
    nameEn: 'Pelé',
    titleAr: 'الجوهرة السوداء · الملك',
    titleEn: 'O Rei · The King of Football',
    originAr: 'البرازيل · 3 بطولات عالم',
    originEn: 'Brazil · 3x World Cup',
    infoAr:
      'اللاعب الوحيد في التاريخ المتوج بثلاث بطولات كأس عالم (1958، 1962، 1970)، وسجل أكثر من ألف هدف في مسيرته الساحرة مع سانتوس والبرازيل.',
    infoEn:
      'The only player in history to win three FIFA World Cups, netting over 1,000 goals with timeless athleticism and flair.',
    highlightsAr: [
      'اللاعب الوحيد المتوج بـ 3 بطولات كأس عالم في التاريخ',
      'سجل أول هاتريك في نهائي وملحمة مونديال 1958 بعمر 17 عاماً',
      'أسطورة نادي سانتوس وأيقونة الكرة البرازيلية الخالدة',
    ],
    highlightsEn: [
      'Only player ever to win 3 FIFA World Cups',
      'World Cup champion at age 17 in Sweden 1958',
      'Scored over 1,000 goals for Santos and Brazil',
    ],
    stats: { shooting: 97, technique: 98, clutch: 99 },
    accentFrom: '#15803d',
    accentTo: '#eab308',
  },
  {
    id: 'maradona',
    image: maradonaImg,
    ovr: 98,
    number: 10,
    position: 'AMF',
    nameAr: 'دييغو مارادونا',
    nameEn: 'Diego Maradona',
    titleAr: 'ساحر التانغو الذهبي',
    titleEn: 'El Pibe de Oro',
    originAr: 'الأرجنتين · مونديال 86',
    originEn: 'Argentina · Mexico 86',
    infoAr:
      'صاحب أعظم بطولة فردية في تاريخ كأس العالم 1986؛ جمع بين العبقرية الفطرية والشجاعة في أصعب المباريات الحاسمة مع الأرجنتين ونابولي.',
    infoEn:
      'Mastermind of the 1986 World Cup triumph, celebrated for fearless dribbling, vision, and unforgettable big-stage magic for Argentina and Napoli.',
    highlightsAr: [
      'قاد الأرجنتين للقب كأس العالم 1986 وسجل هدف القرن',
      'صنع معجزة نابولي وقادهم لأول لقبين للدوري الإيطالي',
      'أعظم قدم يسرى كلاسيكية في تاريخ أمريكا الجنوبية',
    ],
    highlightsEn: [
      'Captained Argentina to 1986 World Cup glory & Goal of the Century',
      'Led Napoli to historic Serie A & UEFA Cup titles',
      'Legendary playmaker revered across generations',
    ],
    stats: { shooting: 95, technique: 99, clutch: 98 },
    accentFrom: '#1d4ed8',
    accentTo: '#60a5fa',
  },
  {
    id: 'ronaldinho',
    image: ronaldinhoImg,
    ovr: 96,
    number: 10,
    position: 'LWF',
    nameAr: 'رونالدينيو',
    nameEn: 'Ronaldinho',
    titleAr: 'ساحر الكرة الجميلة',
    titleEn: 'The Magician of Joy',
    originAr: 'البرازيل · بطل 2002',
    originEn: 'Brazil · 2002 World Cup',
    infoAr:
      'أمتع جماهير العالم بمهاراته الخيالية وابتسامته الدائمة؛ فاز بالكرة الذهبية 2005 وحول كرة القدم مع برشلونة والسيليساو إلى لوحة فنية.',
    infoEn:
      '2005 Ballon d’Or winner whose dazzling no-look passes, elastico skills, and infectious smile defined Joga Bonito.',
    highlightsAr: [
      'بطل كأس العالم 2002 مع البرازيل ودوري الأبطال 2006 مع برشلونة',
      'متوج بالكرة الذهبية 2005 وأفضل لاعب في العالم مرتين',
      'صفق له ملعب سانتياغو برنابيو إجلالاً لمهارته الساحرة',
    ],
    highlightsEn: [
      '2002 World Cup & 2006 Champions League winner',
      '2005 Ballon d’Or & 2x FIFA World Player of the Year',
      'Earned a standing ovation at the Santiago Bernabéu',
    ],
    stats: { shooting: 93, technique: 99, clutch: 94 },
    accentFrom: '#7c3aed',
    accentTo: '#facc15',
  },
  {
    id: 'neymar',
    image: neymarImg,
    ovr: 95,
    number: 10,
    position: 'LWF',
    nameAr: 'نيمار جونيور',
    nameEn: 'Neymar Jr',
    titleAr: 'أمير السامبا والمهارة',
    titleEn: 'Prince of Samba',
    originAr: 'البرازيل · الهداف التاريخي',
    originEn: 'Brazil · All-Time Scorer',
    infoAr:
      'الهداف التاريخي لمنتخب البرازيل؛ معروف بخدعته الشهيرة قبل تسديد ركلات الجزاء وقدرته المذهلة على إرباك الحراس وتجاوز المدافعين.',
    infoEn:
      'Brazil’s all-time top scorer, famous for his signature stutter-step penalty technique and mesmerizing one-on-one dribbling.',
    highlightsAr: [
      'الهداف التاريخي لمنتخب البرازيل متخطياً رقم بيليه',
      'حامل ذهبية أولمبياد ريو 2016 بتسجيل الركلة الحاسمة',
      'بطل دوري أبطال أوروبا 2015 الثلاثية التاريخية',
    ],
    highlightsEn: [
      'Brazil’s all-time leading international goalscorer',
      'Scored the winning penalty for Rio 2016 Olympic Gold',
      '2015 UEFA Champions League & treble winner',
    ],
    stats: { shooting: 93, technique: 98, clutch: 95 },
    accentFrom: '#0f766e',
    accentTo: '#22d3ee',
  },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onStartGame,
  onOpenLocker,
  onOpenTraining,
  onOpenStandings,
  onOpenBalls,
  onOpenAchievements,
  onOpenSettings,
  onOpenTutorial,
  onToggleMute,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [pausedSlide, setPausedSlide] = useState(false);
  const [selectedLegendIdx, setSelectedLegendIdx] = useState<number | null>(null);
  const [newsIdx, setNewsIdx] = useState(0);

  const lang: Language = saveData.language;
  const t = TEXT[lang];

  const transferNews = getPreTransferNews(saveData);

  // Gradual automatic legend showcase rotation every 4.5s (paused when modal open or hovered)
  useEffect(() => {
    if (pausedSlide || selectedLegendIdx !== null) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % LEGENDS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [pausedSlide, selectedLegendIdx]);

  useEffect(() => {
    if (transferNews.items.length <= 1) return;
    const timer = window.setInterval(() => {
      setNewsIdx((prev) => (prev + 1) % transferNews.items.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [transferNews.items.length]);

  const activeClub = saveData.selectedClubId
    ? EGYPTIAN_CLUBS.find((c) => c.id === saveData.selectedClubId) || null
    : null;

  const lineupPreviewClub =
    activeClub ||
    EGYPTIAN_CLUBS.find((c) => STARTER_CLUB_IDS.includes(c.id)) ||
    EGYPTIAN_CLUBS[0];

  const nextOpponentClub = activeClub
    ? EGYPTIAN_CLUBS.find(
        (c) => c.id === getScheduledOpponent(saveData.league, activeClub.id)
      ) || null
    : null;

  const sortedStandings = sortStandings(saveData.league.standings);
  const currentRank = activeClub
    ? sortedStandings.findIndex((r) => r.clubId === activeClub.id) + 1
    : 0;

  const effectiveOvr = getEffectiveOverall(saveData.playerProfile);
  const fitness = Math.round(saveData.playerProfile.fitness);
  const playerSlot =
    computeTakerLineup(
      lineupPreviewClub,
      effectiveOvr,
      saveData.registeredPlayerName
    ).find((e) => e.isPlayer)?.slot ?? 5;
  const offersCount = saveData.league.transferOffers?.length ?? 0;

  const unlockedAchCount = saveData.unlockedAchievements.length;
  const unclaimedMissionsCount = getUnclaimedAchievementsCount(saveData);
  const currentLegend = LEGENDS[activeIdx];
  const prevLegend = LEGENDS[(activeIdx - 1 + LEGENDS.length) % LEGENDS.length];
  const nextLegend = LEGENDS[(activeIdx + 1) % LEGENDS.length];
  const selectedLegend =
    selectedLegendIdx !== null ? LEGENDS[selectedLegendIdx] : null;
  const currentNews =
    transferNews.items.length > 0
      ? transferNews.items[newsIdx % transferNews.items.length]
      : null;

  const goPrevLegend = () => {
    soundEngine.playClick();
    setActiveIdx((prev) => (prev - 1 + LEGENDS.length) % LEGENDS.length);
  };

  const goNextLegend = () => {
    soundEngine.playClick();
    setActiveIdx((prev) => (prev + 1) % LEGENDS.length);
  };

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#040924] via-[#06113a] to-[#04081d]"
      style={{
        paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.45rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Subtle Stadium Spotlights & Diagonal Blue Energy Glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(34, 211, 238, 0.22), transparent 58%), radial-gradient(circle at 18% 82%, rgba(56, 189, 248, 0.14), transparent 45%), radial-gradient(circle at 86% 80%, rgba(234, 179, 8, 0.12), transparent 45%)',
        }}
      />

      {/* TOP STATUS BAR: Coins, OVR, Install, Sound & Settings (matches Screenshot #2) */}
      <header className="relative z-10 flex items-center justify-between gap-2">
        {/* Left Status Cluster: Brand + Currency Pills */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1">
            <Coins className="h-3.5 w-3.5 text-[#facc15]" />
            <span className="font-display text-xs font-black text-[#f3d26b] tabular-nums sm:text-sm">
              {saveData.coins.toLocaleString()}
            </span>
          </div>

          <div className="hidden items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-950/55 px-2.5 py-1 sm:flex">
            <Activity className="h-3.5 w-3.5 text-cyan-300" />
            <span className="font-display text-xs font-black text-cyan-200 tabular-nums">
              OVR {effectiveOvr}
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-1.5">
            <Trophy className="h-4 w-4 shrink-0 text-[#d4af37]" />
            <h1 className="truncate text-xs font-black tracking-tight text-white sm:text-sm">
              {t.title}
            </h1>
          </div>
        </div>

        {/* Center Segmented eFootball Nav Strip */}
        <nav
          aria-label="Main Navigation"
          className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/10 p-1 md:flex"
        >
          <span className="rounded-full bg-slate-100 px-3.5 py-1 text-xs font-black text-[#040924] shadow">
            {lang === 'ar' ? 'الصفحة الرئيسية' : 'Home'}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenStandings();
            }}
            className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
          >
            <ListOrdered className="h-3.5 w-3.5 text-cyan-300" />
            <span>{t.standingsTab}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenBalls();
            }}
            className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#facc15]" />
            <span>{t.balls}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onStartGame('streak');
            }}
            className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
          >
            <Flame className="h-3.5 w-3.5 text-emerald-400" />
            <span>{t.playStreak}</span>
          </button>
        </nav>

        {/* Right Controls: PWA Install, Guide, Mute, Settings */}
        <div className="flex shrink-0 items-center gap-1.5">
          <PWAInstallButton lang={lang} />

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenTutorial();
            }}
            aria-label={t.tutorialBtnLabel}
            title={t.tutorialBtnLabel}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-400/35 bg-cyan-950/60 text-cyan-200 hover:bg-cyan-900/70 transition active:scale-95"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={saveData.muted ? t.unmute : t.mute}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-slate-100 hover:bg-white/20 transition active:scale-95"
          >
            {saveData.muted ? (
              <VolumeX className="h-4 w-4 text-red-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#facc15]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenSettings();
            }}
            aria-label={t.settings}
            className="flex h-9 items-center gap-1.5 rounded-full border border-[#d4af37]/50 bg-black/50 px-3 text-xs font-extrabold text-[#f3d26b] hover:bg-[#d4af37]/20 transition active:scale-95 whitespace-nowrap"
          >
            <Settings className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{t.settings}</span>
          </button>
        </div>
      </header>

      {/* Compact Secondary Pills Row on Small Landscape Screens */}
      <div className="relative z-10 mt-1 flex items-center justify-center gap-1.5 md:hidden">
        <span className="rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-black text-[#040924]">
          {lang === 'ar' ? 'الرئيسية' : 'Home'}
        </span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onOpenStandings();
          }}
          className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-slate-200"
        >
          {t.standingsTab}
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onOpenBalls();
          }}
          className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-slate-200"
        >
          {t.balls}
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onStartGame('streak');
          }}
          className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300"
        >
          {t.playStreak} ({saveData.bestStreak})
        </button>
      </div>

      {/* CENTER GRADUALLY SLIDING LEGEND SPOTLIGHT TRACK (7 Individual Players + Rich Bio Info) */}
      <section
        onMouseEnter={() => setPausedSlide(true)}
        onMouseLeave={() => setPausedSlide(false)}
        className="relative z-10 my-auto flex w-full items-center justify-center gap-2.5 py-1"
      >
        {/* Left Peek Card (Click to Open Legend Page) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSelectedLegendIdx((activeIdx - 1 + LEGENDS.length) % LEGENDS.length);
          }}
          aria-label={lang === 'ar' ? prevLegend.nameAr : prevLegend.nameEn}
          className="relative hidden h-[176px] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#08153f]/80 opacity-75 transition duration-500 hover:opacity-100 hover:border-cyan-400/50 lg:block xl:h-[196px] xl:w-36"
        >
          <img
            src={prevLegend.image}
            alt={lang === 'ar' ? prevLegend.nameAr : prevLegend.nameEn}
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040924] via-[#040924]/35 to-transparent" />
          <div className="absolute inset-x-2 bottom-2 text-start">
            <div className="truncate text-[11px] font-black text-white">
              {lang === 'ar' ? prevLegend.nameAr : prevLegend.nameEn}
            </div>
            <div className="text-[10px] font-bold text-cyan-300">
              OVR {prevLegend.ovr}
            </div>
          </div>
        </button>

        {/* Main Active Legend Spotlight Banner (Click to Open Full-Screen Star Showcase!) */}
        <div
          key={currentLegend.id}
          role="button"
          tabIndex={0}
          onClick={() => {
            soundEngine.playClick();
            setSelectedLegendIdx(activeIdx);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              soundEngine.playClick();
              setSelectedLegendIdx(activeIdx);
            }
          }}
          className="animate-fade-in relative flex h-[156px] w-full max-w-4xl cursor-pointer items-center justify-between overflow-hidden rounded-2xl border border-cyan-400/45 bg-gradient-to-r from-[#09184d]/95 via-[#10296e]/90 to-[#061136]/95 p-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.55)] transition hover:border-[#facc15]/80 sm:h-[182px] sm:p-3.5"
        >
          {/* Dynamic Electric Light Streak */}
          <div
            className="pointer-events-none absolute -top-12 end-24 h-48 w-64 rotate-12 rounded-full opacity-18"
            style={{
              background: `linear-gradient(135deg, ${currentLegend.accentFrom}, ${currentLegend.accentTo})`,
            }}
          />

          {/* Player Solo Portrait Card Frame */}
          <div className="relative h-full w-28 shrink-0 overflow-hidden rounded-xl border-2 border-[#facc15]/80 bg-[#050b21] shadow-2xl sm:w-36">
            <img
              src={currentLegend.image}
              alt={
                lang === 'ar' ? currentLegend.nameAr : currentLegend.nameEn
              }
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/55 to-transparent px-2 py-1.5">
              <div className="flex items-center justify-between text-[10px] font-black">
                <span className="rounded bg-[#facc15] px-1.5 py-0.5 text-[#040924] tabular-nums">
                  {currentLegend.ovr}
                </span>
                <span className="text-white/90">
                  #{currentLegend.number} · {currentLegend.position}
                </span>
              </div>
            </div>
          </div>

          {/* Legend Name + Career Info + Next Fixture Strip */}
          <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col justify-between px-3 sm:px-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="text-[11px] font-black tracking-wide text-cyan-300">
                    {lang === 'ar'
                      ? currentLegend.titleAr
                      : currentLegend.titleEn}
                  </span>
                </div>
                <span className="rounded-md border border-[#facc15]/35 bg-black/40 px-2 py-0.5 text-[10px] font-bold text-[#f3d26b]">
                  {lang === 'ar'
                    ? currentLegend.originAr
                    : currentLegend.originEn}
                </span>
              </div>

              <div className="mt-0.5 flex items-center justify-between gap-2">
                <h2 className="truncate text-lg font-black text-white sm:text-2xl">
                  {lang === 'ar' ? currentLegend.nameAr : currentLegend.nameEn}
                </h2>
                <span className="hidden shrink-0 rounded-full border border-cyan-300/35 bg-cyan-400/15 px-2.5 py-0.5 text-[10px] font-extrabold text-cyan-200 sm:inline-block">
                  {t.legendProfileHint}
                </span>
              </div>

              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed font-medium text-slate-200 sm:line-clamp-3 sm:text-xs">
                {lang === 'ar' ? currentLegend.infoAr : currentLegend.infoEn}
              </p>
            </div>

            {/* Bottom Row Inside Banner: Next Match Tag + Carousel Dots & Arrows */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-bold text-slate-200 sm:text-[11px]">
                {activeClub && nextOpponentClub ? (
                  <>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: activeClub.primary }}
                    />
                    <span className="truncate font-black text-white">
                      {lang === 'ar'
                        ? activeClub.shortAr
                        : activeClub.shortEn}
                    </span>
                    <span className="text-[#facc15]">VS</span>
                    <span className="truncate">
                      {lang === 'ar'
                        ? nextOpponentClub.shortAr
                        : nextOpponentClub.shortEn}
                    </span>
                  </>
                ) : (
                  <span className="truncate text-[#f3d26b]">
                    {t.freeAgentPrompt}
                  </span>
                )}
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="flex shrink-0 items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={goPrevLegend}
                  aria-label="Prev"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white hover:bg-white/15"
                >
                  {lang === 'ar' ? (
                    <ChevronRight className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronLeft className="h-3.5 w-3.5" />
                  )}
                </button>

                <div className="flex items-center gap-1">
                  {LEGENDS.map((leg, idx) => (
                    <button
                      key={leg.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setActiveIdx(idx);
                      }}
                      aria-label={leg.nameEn}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === activeIdx
                          ? 'w-5 bg-cyan-300'
                          : 'w-1.5 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={goNextLegend}
                  aria-label="Next"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white hover:bg-white/15"
                >
                  {lang === 'ar' ? (
                    <ChevronLeft className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Peek Card (Click to Open Legend Page) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSelectedLegendIdx((activeIdx + 1) % LEGENDS.length);
          }}
          aria-label={lang === 'ar' ? nextLegend.nameAr : nextLegend.nameEn}
          className="relative hidden h-[176px] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#08153f]/80 opacity-75 transition duration-500 hover:opacity-100 hover:border-cyan-400/50 lg:block xl:h-[196px] xl:w-36"
        >
          <img
            src={nextLegend.image}
            alt={lang === 'ar' ? nextLegend.nameAr : nextLegend.nameEn}
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040924] via-[#040924]/35 to-transparent" />
          <div className="absolute inset-x-2 bottom-2 text-start">
            <div className="truncate text-[11px] font-black text-white">
              {lang === 'ar' ? nextLegend.nameAr : nextLegend.nameEn}
            </div>
            <div className="text-[10px] font-bold text-cyan-300">
              OVR {nextLegend.ovr}
            </div>
          </div>
        </button>
      </section>

      {/* PRE-TRANSFER RUMORS TICKER (Appears 5 Rounds Before Window Opens) */}
      {currentNews && (
        <div className="relative z-10 mx-auto mb-1 w-full max-w-4xl">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenLocker();
            }}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#d4af37]/55 bg-[#0a132c]/90 px-3 py-1.5 text-start shadow-md hover:border-[#facc15] transition"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded bg-[#d4af37] px-2 py-0.5 text-[10px] font-black text-[#040924]">
                {t.transferRumorsTitle}
              </span>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                style={{ backgroundColor: currentNews.primary }}
              />
              <span className="truncate text-xs font-extrabold text-white">
                {lang === 'ar' ? currentNews.headlineAr : currentNews.headlineEn}
              </span>
            </div>
            <span className="shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200 tabular-nums">
              {t.transferRumorsSub}: {transferNews.roundsRemaining}
            </span>
          </button>
        </div>
      )}

      {/* BOTTOM 4 COLORED ACTION TILES (Screenshot #2 eFootball Style: Match, My Team, Energy & Info, Records/Achievements) */}
      <footer className="relative z-10 mx-auto w-full max-w-4xl">
        <div className="grid grid-cols-4 gap-2 sm:gap-3.5">
          {/* 1. Match & Shootout (Cyan Tile + Live Callout) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onStartGame('shootout');
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span className="mb-1 rounded-md bg-cyan-300 px-2 py-0.5 text-[9px] font-black text-[#040924] shadow sm:text-[10px]">
              {activeClub
                ? lang === 'ar'
                  ? 'متاح الآن!'
                  : 'PLAY NOW!'
                : t.chooseClubAction}
            </span>
            <div className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#22d3ee] to-[#0284c7] shadow-[0_8px_22px_rgba(34,211,238,0.35)] transition group-hover:brightness-110 sm:h-14">
              <Play className="h-6 w-6 fill-white text-white sm:h-7 sm:w-7" />
            </div>
            <span className="mt-1 truncate text-[11px] font-black text-white sm:text-xs">
              {lang === 'ar' ? 'المباراة والتسديد' : 'Match'}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-cyan-200/85 sm:block">
              {t.roundOfLabel}{' '}
              {Math.min(
                saveData.league.matchesPlayed + 1,
                saveData.league.seasonLength
              )}
              /{saveData.league.seasonLength}
            </span>
          </button>

          {/* 2. My Team & Transfers (Crimson Rose Tile) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenLocker();
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span className="mb-1 rounded-md bg-white/10 px-2 py-0.5 text-[9px] font-bold text-rose-200 sm:text-[10px]">
              {offersCount > 0
                ? `+${offersCount} ${lang === 'ar' ? 'عروض' : 'Offers'}`
                : currentRank > 0
                ? `#${currentRank} ${t.rankShort}`
                : t.clubsTab}
            </span>
            <div className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff3b6b] to-[#be123c] shadow-[0_8px_22px_rgba(244,63,94,0.32)] transition group-hover:brightness-110 sm:h-14">
              <Shield className="h-6 w-6 text-white sm:h-7 sm:w-7" />
            </div>
            <span className="mt-1 truncate text-[11px] font-black text-white sm:text-xs">
              {lang === 'ar' ? 'فريقي' : 'My Team'}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-slate-300 sm:block">
              {activeClub
                ? lang === 'ar'
                  ? activeClub.shortAr
                  : activeClub.shortEn
                : t.freeAgentTitle}
            </span>
          </button>

          {/* 3. My Info & Energy/Training (Electric Purple Tile) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenTraining();
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span className="mb-1 rounded-md bg-white/10 px-2 py-0.5 text-[9px] font-bold text-purple-200 tabular-nums sm:text-[10px]">
              OVR {effectiveOvr} · {fitness}%
            </span>
            <div className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#c026d3] to-[#7e22ce] shadow-[0_8px_22px_rgba(168,85,247,0.32)] transition group-hover:brightness-110 sm:h-14">
              <Activity className="h-6 w-6 text-white sm:h-7 sm:w-7" />
            </div>
            <span className="mt-1 truncate text-[11px] font-black text-white sm:text-xs">
              {lang === 'ar' ? 'معلوماتي والطاقة' : 'Info & Energy'}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-slate-300 tabular-nums sm:block">
              #{playerSlot} · {t.fitnessLabel} {fitness}%
            </span>
          </button>

          {/* 4. Scoring & Missions / Achievements (Bottom-Left in RTL + Ready-to-Claim Badge) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onOpenAchievements();
            }}
            className="group relative flex flex-col items-center focus:outline-none active:scale-95 transition"
          >
            <span
              className={`mb-1 rounded-md px-2 py-0.5 text-[9px] font-bold tabular-nums sm:text-[10px] ${
                unclaimedMissionsCount > 0
                  ? 'bg-[#d4af37] text-[#040924] font-black'
                  : 'bg-white/10 text-lime-200'
              }`}
            >
              {unclaimedMissionsCount > 0
                ? `${unclaimedMissionsCount} ${t.readyToClaimLabel}`
                : `${unlockedAchCount}/${ACHIEVEMENTS.length} ${
                    lang === 'ar' ? 'مهمة' : 'Tasks'
                  }`}
            </span>
            <div className="relative flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#a3e635] to-[#16a34a] shadow-[0_8px_22px_rgba(132,204,22,0.3)] transition group-hover:brightness-110 sm:h-14">
              <Award className="h-6 w-6 text-white sm:h-7 sm:w-7" />
              {unclaimedMissionsCount > 0 && (
                <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-white/60 bg-red-600 px-1.5 text-[10px] font-black text-white shadow tabular-nums">
                  {unclaimedMissionsCount}
                </span>
              )}
            </div>
            <span className="mt-1 truncate text-[11px] font-black text-white sm:text-xs">
              {t.missionsTab}
            </span>
            <span className="hidden truncate text-[10px] font-semibold text-slate-300 tabular-nums sm:block">
              {saveData.totalGoals} {t.goals} · {saveData.totalSaves} {t.saves}
            </span>
          </button>
        </div>

        {/* Quiet Attribution Line */}
        <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-400">
          <span>
            <strong className="text-[#f3d26b]">النبراوي · Nabraawy</strong> ·{' '}
            {t.brand}
          </span>
          <span className="tabular-nums">
            {t.seasonLabel} {saveData.league.seasonNumber} · {t.wins}:{' '}
            {saveData.matchesWon}
          </span>
        </div>
      </footer>

      {/* FULL-SCREEN LEGEND DETAIL PAGE (Opened on Clicking Any Star Card) */}
      {selectedLegend && (
        <div
          className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#030718] via-[#081542] to-[#04091f]"
          style={{
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
            paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          }}
        >
          {/* Ambient Star Aura */}
          <div
            className="pointer-events-none absolute -top-24 start-1/3 h-96 w-96 rounded-full opacity-18"
            style={{
              background: `linear-gradient(135deg, ${selectedLegend.accentFrom}, ${selectedLegend.accentTo})`,
            }}
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedLegendIdx(null);
              }}
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-white/20 bg-black/50 px-4 text-xs font-black text-white hover:bg-white/15 transition"
            >
              {lang === 'ar' ? (
                <ArrowRight className="h-4 w-4 text-[#facc15]" />
              ) : (
                <ArrowLeft className="h-4 w-4 text-[#facc15]" />
              )}
              <span>{t.back}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLegendIdx((prev) =>
                    prev === null
                      ? 0
                      : (prev - 1 + LEGENDS.length) % LEGENDS.length
                  );
                }}
                aria-label="Previous Star"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white hover:bg-white/15"
              >
                {lang === 'ar' ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
              <span className="rounded-lg bg-black/45 px-3 py-1.5 text-xs font-black text-cyan-200 tabular-nums">
                {(selectedLegendIdx ?? 0) + 1} / {LEGENDS.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLegendIdx((prev) =>
                    prev === null ? 0 : (prev + 1) % LEGENDS.length
                  );
                }}
                aria-label="Next Star"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white hover:bg-white/15"
              >
                {lang === 'ar' ? (
                  <ChevronLeft className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLegendIdx(null);
                }}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-slate-300 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Main Full-Screen Two-Column Showcase */}
          <div className="relative z-10 mx-auto my-auto grid h-full max-h-[calc(100dvh-5rem)] w-full max-w-6xl grid-cols-12 gap-4 py-2">
            {/* Portrait Column */}
            <div className="col-span-5 flex h-full items-center justify-center sm:col-span-4">
              <div className="relative h-full max-h-[380px] w-full overflow-hidden rounded-2xl border-2 border-[#facc15] bg-[#060c20] shadow-[0_20px_60px_rgba(0,0,0,0.75)]">
                <img
                  src={selectedLegend.image}
                  alt={
                    lang === 'ar'
                      ? selectedLegend.nameAr
                      : selectedLegend.nameEn
                  }
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/25" />
                <div className="absolute top-3 start-3 flex items-center gap-1.5 rounded-xl bg-[#facc15] px-3 py-1 text-sm font-black text-[#040924] shadow-lg tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span>OVR {selectedLegend.ovr}</span>
                </div>
                <div className="absolute inset-x-3 bottom-3 flex items-end justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-cyan-300">
                      {lang === 'ar'
                        ? selectedLegend.originAr
                        : selectedLegend.originEn}
                    </div>
                    <div className="text-lg font-black text-white sm:text-xl">
                      {lang === 'ar'
                        ? selectedLegend.nameAr
                        : selectedLegend.nameEn}
                    </div>
                  </div>
                  <span className="font-display text-2xl font-black text-[#facc15] tabular-nums">
                    #{selectedLegend.number}
                  </span>
                </div>
              </div>
            </div>

            {/* Bio, Stats & Highlights Column */}
            <div className="col-span-7 flex flex-col justify-between overflow-y-auto rounded-2xl border border-white/15 bg-black/45 p-4 sm:col-span-8 sm:p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-950/60 px-2.5 py-1 text-xs font-black text-cyan-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    {lang === 'ar'
                      ? selectedLegend.titleAr
                      : selectedLegend.titleEn}
                  </span>
                  <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-black text-[#facc15]">
                    {selectedLegend.position}
                  </span>
                </div>

                <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
                  {lang === 'ar'
                    ? selectedLegend.nameAr
                    : selectedLegend.nameEn}
                </h2>

                <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {lang === 'ar'
                    ? selectedLegend.infoAr
                    : selectedLegend.infoEn}
                </p>

                {/* Career Highlights */}
                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-[#f3d26b]">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>{t.careerHighlightsLabel}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {(lang === 'ar'
                      ? selectedLegend.highlightsAr
                      : selectedLegend.highlightsEn
                    ).map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-100"
                      >
                        <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Legend Skill Attributes Bars */}
              <div className="mt-3 grid grid-cols-3 gap-2.5 border-t border-white/10 pt-3">
                {[
                  {
                    label: lang === 'ar' ? 'التسديد' : 'Shooting',
                    val: selectedLegend.stats.shooting,
                    color: 'bg-[#facc15]',
                  },
                  {
                    label: lang === 'ar' ? 'المهارة' : 'Technique',
                    val: selectedLegend.stats.technique,
                    color: 'bg-cyan-400',
                  },
                  {
                    label: lang === 'ar' ? 'الحسم' : 'Clutch',
                    val: selectedLegend.stats.clutch,
                    color: 'bg-emerald-400',
                  },
                ].map((st) => (
                  <div
                    key={st.label}
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                      <span>{st.label}</span>
                      <span className="font-display font-black text-white tabular-nums">
                        {st.val}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full ${st.color}`}
                        style={{ width: `${st.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
