import React, { useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';
import { Language } from '../types/game';

interface InteractiveTutorialModalProps {
  open: boolean;
  lang: Language;
  onFinish: () => void;
  onSkip: () => void;
}

interface TutorialStep {
  id: string;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  controlsAr: { key: string; label: string }[];
  controlsEn: { key: string; label: string }[];
  accent: string;
  icon: React.ReactNode;
}

const STEPS: TutorialStep[] = [
  {
    id: 'shooting',
    badgeAr: '1 · التسديد واللّف بالقدم اليمنى',
    badgeEn: '1 · Aim & Curved Right-Foot Strike',
    titleAr: 'وجّه داخل المرمى واضغط باستمرار للتسديد',
    titleEn: 'Aim Inside the Goal & Hold SHOOT',
    descAr:
      'المس أو اسحب مباشرة على المرمى أو استخدم عصا التوجيه (D-Pad) لتحديد الزاوية، ثم اضغط مع الاستمرار على زر تسديد وأفلت داخل المنطقة الذهبية (50%–85%) لتسديدة لولبية متقنة من يسار الكرة.',
    descEn:
      'Tap or drag directly on the goal (or use the D-Pad) to pick your spot, then hold SHOOT and release inside the Gold Zone (50%–85%) for a clean curved right-foot strike.',
    controlsAr: [
      { key: 'لمس المرمى / D-Pad', label: 'تحديد نقطة التسديد' },
      { key: 'ضغط مطوّل على تسديد', label: 'تعبئة القوة ثم الإفلات' },
      { key: 'المنطقة الذهبية 50-85%', label: 'دقة + لفة كيرف عالية' },
    ],
    controlsEn: [
      { key: 'Goal Tap / D-Pad', label: 'Set target reticle' },
      { key: 'Hold & Release SHOOT', label: 'Charge power meter' },
      { key: 'Gold Sweet-Spot 50–85%', label: 'Max curve & precision' },
    ],
    accent: 'from-sky-500/20 to-[#d4af37]/20 border-[#d4af37]/60',
    icon: <Crosshair className="h-6 w-6 text-[#facc15]" />,
  },
  {
    id: 'saving',
    badgeAr: '2 · حراسة المرمى والارتماء الأزرق',
    badgeEn: '2 · Goalkeeper & Blue Dive Zones',
    titleAr: 'اختر زاوية الارتماء واضغط أنا جاهز 🧤',
    titleEn: 'Pick Any Dive Spot & Tap Ready 🧤',
    descAr:
      'أثناء دورك كحارس، اضغط على أزرار الزوايا أو المس أي نقطة داخل المرمى لتضيء منطقة الحارس باللون الأزرق الساطع، ويمكنك التحرك يميناً ويساراً (< >) قبل ضغط "أنا جاهز 🧤".',
    descEn:
      'When defending, tap a corner pad or tap anywhere inside the goal frame to highlight your dive zone in bright blue. Adjust laterally (< >) then confirm with "I\'m Ready 🧤".',
    controlsAr: [
      { key: 'لمس داخل المرمى / الأزرار', label: 'تحديد زاوية الارتماء الأزرق' },
      { key: '<  /  >', label: 'تمركز جانبي على خط المرمى' },
      { key: 'أنا جاهز 🧤', label: 'إعطاء الإذن للمنافس بالتسديد' },
    ],
    controlsEn: [
      { key: 'Tap Goal / Corner Pads', label: 'Select Blue Dive Zone' },
      { key: '<  /  >', label: 'Slide laterally on goal line' },
      { key: "I'm Ready 🧤", label: 'Signal rival striker to shoot' },
    ],
    accent: 'from-blue-600/25 to-cyan-500/20 border-sky-400/65',
    icon: <Shield className="h-6 w-6 text-sky-300" />,
  },
  {
    id: 'fitness',
    badgeAr: '3 · اللياقة البدنية والتحمل الحقيقي',
    badgeEn: '3 · Real Fitness & Stamina Impact',
    titleAr: 'طاقتك ولياقتك تؤثر مباشرة على اللعب!',
    titleEn: 'Fitness & Stamina Directly Affect Matchplay!',
    descAr:
      'انخفاض اللياقة يؤدي لاهتزاز بسيط في التوجيه وسرعة أسرع لشريط القوة وتباطؤ ارتماء الحارس. استعد 100% من لياقتك وطوّر القوة والتحمل من شاشة "معلوماتي والطاقة" لثبات أعلى.',
    descEn:
      'Low fitness introduces aim sway, faster power bar oscillation, and slightly slower dives. Restore 100% fitness and upgrade Shot Power & Stamina in "Info & Energy" for rock-solid control.',
    controlsAr: [
      { key: 'لياقة عالية 60%+', label: 'توجيه ثابت وشريط قوة متوازن' },
      { key: 'إرهاق < 60%', label: 'تأرجح بالتصويب وتسارع بالشريط' },
      { key: 'ترقية التحمل', label: 'تقلل الإجهاد وتزيد ثبات الأداء' },
    ],
    controlsEn: [
      { key: 'Fitness 60%+', label: 'Steady aim & calm power bar' },
      { key: 'Fatigued < 60%', label: 'Aim sway & faster meter' },
      { key: 'Stamina Upgrade', label: 'Less drain & steadier kicks' },
    ],
    accent: 'from-emerald-500/20 to-amber-500/20 border-emerald-400/60',
    icon: <Activity className="h-6 w-6 text-emerald-300" />,
  },
  {
    id: 'league',
    badgeAr: '4 · الدوري المصري والانتقالات والجوائز',
    badgeEn: '4 · Egyptian League, Transfers & Awards',
    titleAr: 'تدرّج من مسدد #5 حتى #1 وارفع كأس الدوري',
    titleEn: 'Climb From Taker #5 to #1 & Win the Trophy',
    descAr:
      'ابدأ مع نادي مجاني في الدوري (17 جولة)، يرتفع تقييمك الإجمالي (OVR) حسب أهدافك وتصدياتك، وتظهر أخبار الانتقالات قبل 5 جولات من نهاية الموسم مع منصة تتويج وجوائز الهداف وأفضل تصدي واحتفال راية الركنية!',
    descEn:
      'Start in a free starter club across a 17-round season. Your OVR updates after every match, transfer news appears 5 rounds early, and winners sprint to celebrate at the corner flag!',
    controlsAr: [
      { key: 'تقييم ديناميكي OVR', label: 'يتقدم مركزك بين المسددين الـ 5' },
      { key: 'جولة 13–17', label: 'شريط أخبار وعروض انتقال كبرى' },
      { key: 'الفوز بالمباراة', label: 'احتفال الفريق عند راية الركنية' },
    ],
    controlsEn: [
      { key: 'Dynamic OVR', label: 'Advances your kick slot (#5 → #1)' },
      { key: 'Rounds 13–17', label: 'Transfer rumors & giant offers' },
      { key: 'Match Victory', label: 'Squad sprints to corner flag' },
    ],
    accent: 'from-amber-500/25 to-rose-500/15 border-[#d4af37]/65',
    icon: <Trophy className="h-6 w-6 text-[#f3d26b]" />,
  },
  {
    id: 'missions',
    badgeAr: '5 · المهام، الأساطير، واللعب النظيف',
    badgeEn: '5 · Missions, Legends & Fair Play',
    titleAr: 'استلم مكافآتك يدوياً واستعرض بطاقات الأساطير',
    titleEn: 'Claim Mission Rewards & Explore Legend Cards',
    descAr:
      'بعد إتمام أي مهمة ستظهر علامة جاهزة في زر "المهام والإنجازات" أسفل الشاشة لاستلام العملات يدوياً. اضغط على أي بطاقة أسطورة لعرض ملفه الكامل. تذكّر: نظام مكافحة الغش يحظر التلاعب للأبد.',
    descEn:
      'Completed missions badge up on the bottom Missions tile for manual coin claiming. Tap any Legend card for their full showcase. Anti-cheat bans bots and tampering permanently.',
    controlsAr: [
      { key: 'المهام والإنجازات', label: 'استلام المكافآت يدوياً' },
      { key: 'بطاقات الأساطير', label: 'اضغط على النجم لصفحته الكاملة' },
      { key: 'حفظ محلي 100%', label: 'بدون إنترنت · سريع ومباشر' },
    ],
    controlsEn: [
      { key: 'Missions Tile', label: 'Claim unlocked coins manually' },
      { key: 'Legend Spotlight', label: 'Tap any star for full bio page' },
      { key: '100% Local Save', label: 'Zero lag & full offline play' },
    ],
    accent: 'from-lime-500/20 to-purple-500/20 border-lime-400/60',
    icon: <Award className="h-6 w-6 text-lime-300" />,
  },
];

export const InteractiveTutorialModal: React.FC<
  InteractiveTutorialModalProps
> = ({ open, lang, onFinish, onSkip }) => {
  const [stepIndex, setStepIndex] = useState(0);

  if (!open) return null;

  const t = TEXT[lang];
  const isRtl = lang === 'ar';
  const step = STEPS[stepIndex] || STEPS[0];
  const isLast = stepIndex === STEPS.length - 1;
  const controls = isRtl ? step.controlsAr : step.controlsEn;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="animate-fade-in fixed inset-0 z-[90] flex items-center justify-center bg-[#030712]/90 p-3 sm:p-5"
    >
      <div className="animate-modal-in flex max-h-full w-full max-w-3xl flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#d4af37]/65 bg-gradient-to-br from-[#0a132c] via-[#091022] to-[#050814] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.88)] sm:p-5">
        {/* Top Bar with Persistent Skip Button */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#d4af37]/50 bg-[#d4af37]/15">
              <Sparkles className="h-4.5 w-4.5 text-[#f3d26b]" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-black text-white sm:text-base">
                {t.tutorialTitle}
              </h2>
              <p className="truncate text-[11px] font-semibold text-slate-300">
                {t.tutorialSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              setStepIndex(0);
              onSkip();
            }}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-black text-white hover:border-[#d4af37] hover:bg-[#d4af37] hover:text-[#07080b] transition active:scale-95"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t.tutorialSkip}</span>
          </button>
        </div>

        {/* Step Navigation Pills */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setStepIndex(idx);
              }}
              className={`rounded-lg px-2.5 py-1 text-[10px] font-black transition sm:text-[11px] ${
                idx === stepIndex
                  ? 'bg-[#d4af37] text-[#07080b] shadow'
                  : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
              }`}
            >
              {idx + 1}. {isRtl ? s.badgeAr.split('·')[1]?.trim() : s.badgeEn.split('·')[1]?.trim()}
            </button>
          ))}
        </div>

        {/* Active Step Content Card */}
        <div
          key={step.id}
          className={`animate-fade-in my-3 rounded-2xl border bg-gradient-to-br p-3.5 sm:p-4 ${step.accent}`}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-black/45 shadow-lg">
              {step.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-black text-[#f3d26b]">
                {isRtl ? step.badgeAr : step.badgeEn}
              </div>
              <h3 className="mt-0.5 text-base font-black text-white sm:text-lg">
                {isRtl ? step.titleAr : step.titleEn}
              </h3>
              <p className="mt-1 text-xs leading-relaxed font-semibold text-slate-100 sm:text-sm">
                {isRtl ? step.descAr : step.descEn}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {controls.map((item) => (
              <div
                key={item.key}
                className="flex flex-col justify-between rounded-xl border border-white/15 bg-black/45 px-3 py-2"
              >
                <span className="flex items-center gap-1 text-[11px] font-black text-cyan-300">
                  <Zap className="h-3 w-3 shrink-0 text-[#facc15]" />
                  {item.key}
                </span>
                <span className="mt-0.5 text-[11px] font-bold text-slate-200">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Prev / Dots / Next-or-Start Controls */}
        <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => {
              soundEngine.playClick();
              setStepIndex((i) => Math.max(0, i - 1));
            }}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-extrabold text-white transition hover:bg-white/15 disabled:opacity-35"
          >
            {isRtl ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
            <span>{t.tutorialPrev}</span>
          </button>

          <div className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`h-2 rounded-full transition-all duration-200 ${
                  idx === stepIndex ? 'w-6 bg-[#d4af37]' : 'w-2 bg-white/25'
                }`}
              />
            ))}
          </div>

          {!isLast ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#d4af37] px-5 text-xs font-black text-[#07080b] shadow-lg transition hover:bg-[#f0cd5e] active:scale-95"
            >
              <span>{t.tutorialNext}</span>
              {isRtl ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setStepIndex(0);
                onFinish();
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-400 px-5 text-xs font-black text-[#042412] shadow-lg transition hover:bg-emerald-300 active:scale-95"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.tutorialStart}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
