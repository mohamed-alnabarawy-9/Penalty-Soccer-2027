import React, { useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Crosshair,
  Gamepad2,
  Play,
  Shield,
  Sparkles,
  X,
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

interface GuideStep {
  id: string;
  titleAr: string;
  titleEn: string;
  whereAr: string;
  whereEn: string;
  whatHappensAr: string;
  whatHappensEn: string;
  hotspotArea: 'bottom_right' | 'dpad_goal' | 'shoot_gold' | 'keeper_ready' | 'top_manager' | 'bottom_team';
  icon: React.ReactNode;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'start_match',
    titleAr: '1. أين تضغط لبدء المباراة فوراً؟',
    titleEn: '1. Where to Tap to Start Playing',
    whereAr: 'اضغط على زر «ابدأ الماتش» أسفل يمين الشاشة الرئيسية (أو بطاقة المباراة التي تعلوه).',
    whereEn: 'Tap "Start Match" in the bottom-right corner (or the match card directly above it).',
    whatHappensAr: 'تظهر شاشة مواجهة الناديين والتشكيلة ثم تدخل الملعب 2.5D المائل مباشرة بركلات الترجيح.',
    whatHappensEn: 'Shows Club VS Club and Lineups, then launches directly into the 2.5D stadium shootout.',
    hotspotArea: 'bottom_right',
    icon: <Play className="h-5 w-5 text-cyan-300" />,
  },
  {
    id: 'aim_curve',
    titleAr: '2. التوجيه وتقويس الكرة (D-Pad)',
    titleEn: '2. Aiming & Bending Curve (D-Pad)',
    whereAr: 'استخدم دائرة التوجيه (يسار الشاشة) لتحريك دائرة التصويب، واستمر بالضغط يميناً أو يساراً لتقويس السهم.',
    whereEn: 'Use the left D-Pad / Joystick to aim inside the goal, and hold Left/Right to bend the curve arrow.',
    whatHappensAr: 'ينحني مسار الكرة أمام الحارس بدقة لتسديدات R2 المقوّسة بعيداً عن متناول القفازات.',
    whatHappensEn: 'Your curved shot arcs smoothly around the diving goalkeeper into the top or bottom corner.',
    hotspotArea: 'dpad_goal',
    icon: <Gamepad2 className="h-5 w-5 text-emerald-300" />,
  },
  {
    id: 'shoot_power',
    titleAr: '3. زر «تسديد» والمنطقة الذهبية',
    titleEn: '3. Holding SHOOT & Gold Zone',
    whereAr: 'اضغط مع الاستمرار على زر «تسديد» أسفل يمين الملعب ثم ارفع إصبعك عندما يصل المؤشر للمنطقة الذهبية (50–85%).',
    whereEn: 'Press and hold the bottom-right SHOOT button and release inside the Gold Zone (50–85%).',
    whatHappensAr: 'اللاعب يأخذ خطوة للخلف ويميل ليسار الكرة ثم يسدد بالقدم اليمنى بدقة وأقصى قوة.',
    whatHappensEn: 'The striker steps back cleanly, plants left, and whips a high-precision right-foot strike.',
    hotspotArea: 'shoot_gold',
    icon: <Crosshair className="h-5 w-5 text-[#facc15]" />,
  },
  {
    id: 'keeper_dive',
    titleAr: '4. حراسة المرمى والارتماء + «أنا جاهز»',
    titleEn: '4. Keeper Dive Zones + Ready',
    whereAr: 'أثناء دور الدفاع، المس أي زاوية داخل المرمى (أو أزرار الزوايا) لتضيء باللون الأزرق ثم اضغط «أنا جاهز 🧤».',
    whereEn: 'On defense turns, tap any spot inside the goal (or corner pads) for the blue zone, then tap "Ready 🧤".',
    whatHappensAr: 'يركض مهاجم الخصم ويسدد بينما يرتمي حارسك بالقفازين نحو النقطة الزرقاء التي حددتها.',
    whatHappensEn: 'The opponent shoots while your keeper dives hands-first toward your chosen blue zone.',
    hotspotArea: 'keeper_ready',
    icon: <Shield className="h-5 w-5 text-sky-300" />,
  },
  {
    id: 'manager_mode',
    titleAr: '5. وضع المدير الفني والتفاوض 2.5D',
    titleEn: '5. Manager Mode & 2.5D Negotiation',
    whereAr: 'من الشريط العلوي اضغط «المدير الفني» لإدارة 5 لاعبين + حارس + 4 بدلاء والتدريب والميركاتو.',
    whereEn: 'Tap "Manager Mode" in the Top Bar to manage your 5+GK squad, 4 subs, training pitch & transfers.',
    whatHappensAr: 'يمكنك إيقاف المباراة بـ«انتظار / بريك» للتبديل، التدريب كحكم على الملعب، أو دخول منزل اللاعب للتفاوض 2.5D!',
    whatHappensEn: 'Pause live matches with Break for tactics & subs, drill on the 2.5D pitch as referee, or negotiate transfers at the player’s house!',
    hotspotArea: 'top_manager',
    icon: <Briefcase className="h-5 w-5 text-amber-300" />,
  },
  {
    id: 'fitness_coins',
    titleAr: '6. تطوير الحالة البدنية بالكوينز فقط',
    titleEn: '6. Upgrading Physical Fitness with Coins',
    whereAr: 'اضغط على زر «فريقي» أسفل الشاشة ثم افتح تبويب «الحالة البدنية والتدريب».',
    whereEn: 'Tap "My Team" at the bottom, then select the "Training & Clinic" tab.',
    whatHappensAr: 'تستخدم الكوينز فقط لرفع قوة التسديد والتحمّل واستعادة اللياقة وعلاج الإصابات ليبقى تصويبك ثابتاً دون اهتزاز.',
    whatHappensEn: 'Spend Coins only to boost Shot Power, Stamina, Fitness recovery and Clinic treatment so your aim stays rock-steady.',
    hotspotArea: 'bottom_team',
    icon: <Sparkles className="h-5 w-5 text-emerald-300" />,
  },
];

export const InteractiveTutorialModal: React.FC<InteractiveTutorialModalProps> = ({
  open,
  lang,
  onFinish,
  onSkip,
}) => {
  const [stepIdx, setStepIdx] = useState(0);

  if (!open) return null;

  const t = TEXT[lang];
  const isRtl = lang === 'ar';
  const step = GUIDE_STEPS[stepIdx] || GUIDE_STEPS[0];
  const isLast = stepIdx === GUIDE_STEPS.length - 1;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="animate-fade-in fixed inset-0 z-[90] flex items-center justify-center bg-[#030712]/90 p-3 sm:p-5"
    >
      <div className="animate-modal-in flex max-h-full w-full max-w-4xl flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#d4af37]/65 bg-gradient-to-br from-[#0a132c] via-[#091022] to-[#050814] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.88)] sm:p-5">
        {/* Top Bar */}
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
                {stepIdx + 1} / {GUIDE_STEPS.length} · {t.tutorialSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              setStepIdx(0);
              onSkip();
            }}
            className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-black text-white hover:border-[#d4af37] hover:bg-[#d4af37] hover:text-[#07080b] transition active:scale-95"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t.tutorialSkip}</span>
          </button>
        </div>

        {/* Visual Interactive Hotspot Screen Map + Clear Instructions */}
        <div className="my-3 grid grid-cols-1 gap-4 md:grid-cols-2 items-center">
          {/* Interactive Mini Screen Mockup Showing Exact Hotspot */}
          <div
            dir="ltr"
            className="relative flex h-48 flex-col justify-between overflow-hidden rounded-2xl border border-cyan-400/35 bg-gradient-to-b from-[#04112e] via-[#09281a] to-[#071e14] p-2.5 shadow-inner sm:h-56"
          >
            {/* Mini Top Nav */}
            <div className="flex items-center justify-between gap-1 rounded-lg bg-black/55 px-2 py-1 text-[8px] font-black text-slate-300">
              <span>{t.navHome}</span>
              <span>{t.navStandings}</span>
              <span>{t.navFreeKicksTraining}</span>
              <span
                className={`rounded px-1.5 py-0.5 transition ${
                  step.hotspotArea === 'top_manager'
                    ? 'animate-pulse bg-[#facc15] text-[#040924] ring-2 ring-white'
                    : 'text-amber-200'
                }`}
              >
                {t.navManagerMode}
              </span>
            </div>

            {/* Mini Goal & Pitch Center */}
            <div className="relative mx-auto flex h-24 w-48 items-center justify-center rounded-lg border-2 border-white/60 bg-black/25">
              {step.hotspotArea === 'dpad_goal' && (
                <div className="flex items-center gap-3">
                  <div className="h-5 w-5 animate-ping rounded-full bg-cyan-400/75" />
                  <div className="h-3.5 w-16 rounded-full bg-gradient-to-r from-cyan-400 to-amber-300" />
                </div>
              )}
              {step.hotspotArea === 'keeper_ready' && (
                <div className="grid h-full w-full grid-cols-3 gap-1 p-1.5">
                  <div className="animate-pulse rounded border-2 border-sky-300 bg-sky-500/45 flex items-center justify-center text-[9px] font-black text-white">
                    🧤
                  </div>
                  <div className="rounded border border-white/20" />
                  <div className="rounded border border-white/20" />
                </div>
              )}
              {step.hotspotArea === 'shoot_gold' && (
                <div className="w-36 space-y-1 text-center">
                  <div className="h-3 w-full overflow-hidden rounded-full border border-white/40 bg-black/60">
                    <div className="h-full w-3/4 bg-gradient-to-r from-emerald-400 via-[#facc15] to-red-500" />
                  </div>
                  <div className="text-[9px] font-black text-[#facc15]">
                    GOLD ZONE 50–85%
                  </div>
                </div>
              )}
            </div>

            {/* Mini Bottom Controls / Bottom Bar */}
            <div className="flex items-end justify-between gap-2">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border text-[8px] font-black ${
                  step.hotspotArea === 'dpad_goal'
                    ? 'animate-pulse border-cyan-300 bg-cyan-500/35 text-white ring-2 ring-cyan-300'
                    : 'border-white/20 bg-black/45 text-slate-400'
                }`}
              >
                D-PAD
              </div>

              <div className="flex items-center gap-1.5">
                {step.hotspotArea === 'keeper_ready' && (
                  <div className="animate-pulse rounded-lg border-2 border-white bg-emerald-400 px-2.5 py-1 text-[9px] font-black text-[#042412] shadow-lg">
                    {isRtl ? 'أنا جاهز 🧤' : 'Ready 🧤'}
                  </div>
                )}
                {step.hotspotArea === 'shoot_gold' && (
                  <div className="animate-pulse rounded-xl border-2 border-white bg-[#d4af37] px-3 py-1.5 text-[10px] font-black text-[#07080b] shadow-lg">
                    {t.shoot}
                  </div>
                )}
                {step.hotspotArea === 'bottom_right' && (
                  <div className="animate-pulse rounded-xl border-2 border-white bg-cyan-400 px-3 py-1.5 text-[10px] font-black text-[#040924] shadow-[0_0_20px_rgba(34,211,238,0.8)]">
                    ▶ {t.startMatchBtn}
                  </div>
                )}
                {step.hotspotArea === 'bottom_team' && (
                  <div className="animate-pulse rounded-xl border-2 border-white bg-emerald-400 px-3 py-1.5 text-[10px] font-black text-[#042412] shadow-[0_0_20px_rgba(52,211,153,0.8)]">
                    🪙 {t.locker} · {t.trainingTab}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Step Explanation Text */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                {step.icon}
              </div>
              <h3 className="text-base font-black text-white sm:text-lg">
                {isRtl ? step.titleAr : step.titleEn}
              </h3>
            </div>

            <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/35 p-3">
              <div className="text-[11px] font-black text-cyan-300">
                {isRtl ? 'أين تضغط؟' : 'Where to tap:'}
              </div>
              <p className="mt-1 text-xs font-bold leading-relaxed text-white sm:text-sm">
                {isRtl ? step.whereAr : step.whereEn}
              </p>
            </div>

            <div className="rounded-xl border border-amber-400/35 bg-amber-950/25 p-3">
              <div className="text-[11px] font-black text-[#f3d26b]">
                {isRtl ? 'ماذا يحدث عند الضغط؟' : 'What happens:'}
              </div>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-200 sm:text-sm">
                {isRtl ? step.whatHappensAr : step.whatHappensEn}
              </p>
            </div>
          </div>
        </div>

        {/* Footer: Dots + "ماشي" Button */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5">
          <div className="flex items-center gap-1.5">
            {GUIDE_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setStepIdx(idx);
                }}
                aria-label={s.id}
                className={`h-2.5 rounded-full transition-all ${
                  idx === stepIdx ? 'w-7 bg-[#d4af37]' : 'w-2.5 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              if (!isLast) {
                setStepIdx((i) => i + 1);
              } else {
                setStepIdx(0);
                onFinish();
              }
            }}
            className="flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-400 px-6 text-sm font-black text-[#042412] shadow-lg hover:bg-emerald-300 active:scale-95 transition"
          >
            {isLast ? <CheckCircle2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            <span>{t.tutorialOkNext}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
