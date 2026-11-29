import React, { useState } from 'react';
import { Shirt, Sparkles } from 'lucide-react';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';
import { Language } from '../types/game';

interface JerseyNameModalProps {
  open: boolean;
  lang: Language;
  initialName: string;
  onConfirm: (name: string) => void;
}

export const JerseyNameModal: React.FC<JerseyNameModalProps> = ({
  open,
  lang,
  initialName,
  onConfirm,
}) => {
  const [nameInput, setNameInput] = useState(
    initialName && initialName !== 'النبراوي' ? initialName : ''
  );

  if (!open) return null;

  const t = TEXT[lang];
  const isRtl = lang === 'ar';
  const previewName = nameInput.trim().slice(0, 18) || 'النبراوي';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlock();
    soundEngine.playClick();
    onConfirm(previewName);
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="animate-fade-in fixed inset-0 z-[92] flex items-center justify-center bg-[#030712]/92 p-3 sm:p-5"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-modal-in grid w-full max-w-2xl grid-cols-1 items-center gap-4 rounded-2xl border-2 border-[#d4af37]/70 bg-gradient-to-br from-[#0b1530] via-[#091022] to-[#050814] p-5 shadow-[0_24px_75px_rgba(0,0,0,0.9)] sm:grid-cols-[200px_1fr] sm:p-6"
      >
        {/* Live Jersey Back Preview */}
        <div className="mx-auto flex h-44 w-44 flex-col items-center justify-center rounded-2xl border border-[#d4af37]/45 bg-gradient-to-b from-[#0f172a] to-[#060b16] p-3 shadow-inner sm:h-48 sm:w-48">
          <div className="relative flex h-36 w-32 flex-col items-center justify-start rounded-t-2xl rounded-b-lg border-2 border-[#d4af37]/80 bg-gradient-to-b from-[#b91c1c] to-[#7f1d1d] pt-3 shadow-xl">
            {/* Collar */}
            <div className="mb-1.5 h-2.5 w-10 rounded-b-full border-b-2 border-[#facc15] bg-[#070b14]" />
            {/* Printed Player Name */}
            <span className="max-w-[92%] truncate px-1 text-center text-sm font-black tracking-wide text-[#facc15] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
              {previewName}
            </span>
            {/* Squad Number */}
            <span className="mt-0.5 font-display text-5xl leading-none font-black text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]">
              10
            </span>
          </div>
        </div>

        {/* Name Registration Prompt */}
        <div className="flex flex-col gap-3 text-start">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-950/60 px-3 py-1 text-[11px] font-black text-cyan-200">
            <Shirt className="h-3.5 w-3.5 text-[#facc15]" />
            <span>{t.title}</span>
          </div>

          <h2 className="text-lg font-black text-white sm:text-2xl">
            {t.jerseyPromptTitle}
          </h2>

          <p className="text-xs leading-relaxed font-semibold text-slate-300 sm:text-sm">
            {t.jerseyPromptSub}
          </p>

          <input
            type="text"
            autoFocus
            maxLength={18}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={t.jerseyPromptPlaceholder}
            className="min-h-[46px] w-full rounded-xl border-2 border-white/20 bg-black/55 px-4 text-sm font-black text-white placeholder:text-slate-400 outline-none focus:border-[#d4af37] transition"
          />

          <button
            type="submit"
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#facc15] px-5 text-sm font-black text-[#07080b] shadow-[0_8px_24px_rgba(212,175,55,0.4)] hover:brightness-110 active:scale-95 transition"
          >
            <Sparkles className="h-4 w-4" />
            <span>{t.jerseyPromptConfirm}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
