import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Play } from 'lucide-react';
import { Language } from '../types/game';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';

interface SplashScreenProps {
  lang: Language;
  onFinish: () => void;
}

type SplashStage = 'intro' | 'cover';

export const SplashScreen: React.FC<SplashScreenProps> = ({
  lang,
  onFinish,
}) => {
  const [stage, setStage] = useState<SplashStage>('intro');
  const [curtainOpaque, setCurtainOpaque] = useState(true);
  const [imgError, setImgError] = useState(false);
  const enteringRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const t = TEXT[lang];
  const isRtl = lang === 'ar';

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    // Stage 1: Smoothly open into 4-second intro, then gradually fade to black,
    // then open into the Cristiano ELA 2027 main entry screen.
    schedule(() => setCurtainOpaque(false), 60);

    schedule(() => {
      setCurtainOpaque(true);
    }, 4000);

    schedule(() => {
      setStage('cover');
      schedule(() => {
        setCurtainOpaque(false);
      }, 60);
    }, 4650);

    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const engageAutoLandscape = () => {
    try {
      const orient = (
        window.screen as unknown as {
          orientation?: { lock?: (o: string) => Promise<void> };
        }
      )?.orientation;
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement
          .requestFullscreen()
          .then(() => orient?.lock?.('landscape')?.catch(() => {}))
          .catch(() => {
            orient?.lock?.('landscape')?.catch(() => {});
          });
      } else {
        orient?.lock?.('landscape')?.catch(() => {});
      }
    } catch {
      // Ignore browser restrictions
    }
  };

  useEffect(() => {
    try {
      const orient = (
        window.screen as unknown as {
          orientation?: { lock?: (o: string) => Promise<void> };
        }
      )?.orientation;
      orient?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Ignore
    }
  }, []);

  const handleEnterGame = () => {
    if (enteringRef.current) return;
    enteringRef.current = true;
    soundEngine.unlock();
    soundEngine.playClick();
    engageAutoLandscape();
    setCurtainOpaque(true);
    schedule(() => {
      onFinish();
    }, 650);
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#05070c]"
      style={{
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      {/* STAGE 1: 4-SECOND CINEMATIC INTRO */}
      {stage === 'intro' && (
        <div className="relative flex h-full w-full flex-col items-center justify-center px-6 text-center">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(212,175,55,0.2) 0%, rgba(16,185,129,0.08) 38%, rgba(5,7,12,0.98) 72%)',
            }}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center"
          >
            <div className="mb-4 h-20 w-20 overflow-hidden rounded-2xl border-2 border-[#d4af37] bg-[#0b1018] shadow-[0_0_40px_rgba(212,175,55,0.35)] sm:h-24 sm:w-24">
              <img
                src="/ela-192x192.png"
                alt="Egyptian League Arena"
                className="h-full w-full object-cover"
              />
            </div>

            <span className="mb-2 rounded-full border border-[#d4af37]/45 bg-[#d4af37]/12 px-3.5 py-1 text-[11px] font-black tracking-[0.2em] text-[#f3d26b] uppercase">
              ELA 2027 · {t.creatorName}
            </span>

            <h1 className="gold-shimmer text-3xl font-black tracking-tight sm:text-5xl">
              {t.brand}
            </h1>

            <p className="mt-2 text-xs font-bold text-slate-300 sm:text-sm">
              {t.subtitle}
            </p>

            {/* 4-Second Intro Progress Bar */}
            <div className="mt-6 h-1.5 w-52 overflow-hidden rounded-full border border-white/15 bg-black/70 sm:w-64">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 3.85, ease: 'linear' }}
                className="h-full w-full origin-left bg-gradient-to-r from-[#d4af37] via-[#fde047] to-emerald-400"
              />
            </div>
          </motion.div>
        </div>
      )}

      {/* STAGE 2: CRISTIANO RONALDO ELA 2027 MAIN ENTRY PAGE + CENTER CIRCLE */}
      {stage === 'cover' && (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#060911]">
          {/* Subtle Stadium Spotlight Aura Behind Cover */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(212,175,55,0.26) 0%, rgba(16,185,129,0.12) 40%, rgba(5,8,15,0.98) 76%)',
            }}
          />

          {/* Side Title Pillmarks (Clear of Center Portrait) */}
          <div className="pointer-events-none absolute top-4 start-4 z-10 hidden sm:block">
            <div className="rounded-xl border border-[#d4af37]/50 bg-[#070b14]/90 px-3.5 py-2 shadow-xl">
              <div className="gold-shimmer text-sm font-black tracking-tight">
                {t.brand}
              </div>
              <div className="text-[10px] font-bold tracking-[0.18em] text-slate-300 uppercase">
                ELA 2027
              </div>
            </div>
          </div>

          {/* Crisp Uncropped Cristiano Ronaldo ELA 2027 Main Artwork */}
          {!imgError ? (
            <div className="relative z-10 flex h-full w-full items-center justify-center py-2">
              <img
                src="/assets/aistudio/1796232751936_96a7b74b.jpg"
                alt="Egyptian League Arena 2027"
                onError={() => setImgError(true)}
                className="h-full max-h-[95dvh] w-auto max-w-full rounded-2xl border-2 border-[#d4af37]/80 object-contain shadow-[0_0_65px_rgba(0,0,0,0.95)]"
              />
            </div>
          ) : (
            <div className="relative z-10 text-center">
              <h2 className="gold-shimmer text-4xl font-black">{t.brand}</h2>
            </div>
          )}

          {/* CENTER INTERACTIVE CIRCLE BUTTON TO GRADUALLY FADE & ENTER GAME */}
          <button
            type="button"
            onClick={handleEnterGame}
            aria-label={isRtl ? 'اضغط للدخول إلى اللعبة' : 'Tap to Enter Game'}
            className="group absolute top-1/2 left-1/2 z-20 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-full border-[3px] border-[#fde047] bg-[#070a12]/88 text-white shadow-[0_0_38px_rgba(250,204,21,0.65)] transition duration-200 hover:scale-105 hover:border-white active:scale-95 sm:h-28 sm:w-28"
          >
            <span className="pointer-events-none absolute -inset-2.5 animate-ping rounded-full border-2 border-[#facc15]/45" />
            <Play className="h-9 w-9 translate-x-0.5 fill-[#fde047] text-[#fde047] drop-shadow sm:h-10 sm:w-10" />
            <span className="mt-1 text-[10px] font-black tracking-wide text-[#fde047] sm:text-xs">
              {isRtl ? 'دخول' : 'PLAY'}
            </span>
          </button>
        </div>
      )}

      {/* GRADUAL BLACK FADE CURTAIN (650ms) */}
      <div
        className={`pointer-events-none fixed inset-0 z-30 bg-black transition-opacity duration-600 ease-in-out ${
          curtainOpaque ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
