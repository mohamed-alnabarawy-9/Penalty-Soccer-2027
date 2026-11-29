import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Language } from '../types/game';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';

interface SplashScreenProps {
  lang: Language;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  lang,
  onFinish,
}) => {
  const [imgError, setImgError] = useState(false);
  const t = TEXT[lang];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onFinish();
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  const handleTap = () => {
    soundEngine.unlock();
    onFinish();
  };

  return (
    <div
      onClick={handleTap}
      className="relative flex h-full w-full cursor-pointer items-center overflow-hidden bg-[#07080b]"
      style={{
        paddingLeft: 'max(1.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.5rem, env(safe-area-inset-right))',
      }}
    >
      {/* Full-bleed Mohamed Salah Stadium Backdrop */}
      {!imgError && (
        <img
          src="/src/assets/images/salah_stadium_hero_1795803760088.jpg"
          alt="Mohamed Salah - Penalty Soccer 2026/2027"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full scale-[0.98] object-cover object-[76%_18%]"
        />
      )}

      {/* Measured cinematic scrim preserving Salah on the right */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,8,11,0.92) 0%, rgba(7,8,11,0.72) 48%, rgba(7,8,11,0.22) 100%), radial-gradient(circle at 28% 50%, rgba(212,175,55,0.12) 0%, transparent 60%)',
        }}
      />

      {/* Brand Title & Crest */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 max-w-lg"
      >
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d4af37]/75 bg-[#0b1018]/90 shadow-[0_0_32px_rgba(212,175,55,0.28)]">
          <svg viewBox="0 0 64 64" className="h-8 w-8">
            <circle
              cx="32"
              cy="34"
              r="20"
              fill="#f8fafc"
              stroke="#d4af37"
              strokeWidth="2.5"
            />
            <polygon points="32,22 41,29 38,40 26,40 23,29" fill="#11151d" />
            <path d="M20 12 L25 5 L32 10 L39 5 L44 12 Z" fill="#d4af37" />
          </svg>
        </div>

        <h1 className="gold-shimmer text-4xl font-black tracking-tight sm:text-5xl">
          {t.brand}
        </h1>

        <p className="mt-1.5 font-display text-sm font-bold tracking-[0.22em] text-slate-200 uppercase">
          PENALTY SOCCER 2026 / 2027 · النبراوي
        </p>

        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.35, duration: 1.4, ease: 'easeInOut' }}
          className="mt-4 h-0.5 w-44 origin-start bg-gradient-to-r from-[#d4af37] to-transparent"
        />

        <span className="mt-3 block text-xs font-medium text-slate-300">
          {t.tapToSkip}
        </span>
      </motion.div>
    </div>
  );
};
