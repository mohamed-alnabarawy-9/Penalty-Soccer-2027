import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Globe,
  Maximize2,
  MessageCircle,
  Music,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TEXT } from '../data/customization';
import { soundEngine } from '../game/sound';
import { Language } from '../types/game';
import {
  CUSTOM_3D_MODELS_ENABLED,
  CustomModelMeta,
  CustomModelRole,
  deleteCustomModel,
  getCustomModelMeta,
  saveCustomModelFile,
} from '../utils/modelStorage';

interface SettingsDrawerProps {
  open: boolean;
  lang: Language;
  muted: boolean;
  musicEnabled: boolean;
  musicTrack: 'arabic' | 'english';
  musicVolume: number;
  registeredPlayerName: string;
  onClose: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeMusicTrack: (track: 'arabic' | 'english') => void;
  onChangeMusicVolume: (volume: number) => void;
  onToggleFullscreen: () => void;
  onUpdatePlayerName: (name: string) => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  lang,
  muted,
  musicEnabled,
  musicTrack,
  musicVolume,
  registeredPlayerName,
  onClose,
  onToggleLanguage,
  onToggleMute,
  onToggleMusic,
  onChangeMusicTrack,
  onChangeMusicVolume,
  onToggleFullscreen,
  onUpdatePlayerName,
}) => {
  const [nameInput, setNameInput] = useState(registeredPlayerName || 'النبراوي');
  const [savedFlash, setSavedFlash] = useState(false);
  const [modelMeta, setModelMeta] = useState<{
    shooter: CustomModelMeta | null;
    keeper: CustomModelMeta | null;
  }>({ shooter: null, keeper: null });
  const [uploadingRole, setUploadingRole] = useState<CustomModelRole | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const shooterInputRef = useRef<HTMLInputElement | null>(null);
  const keeperInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNameInput(registeredPlayerName || 'النبراوي');
  }, [registeredPlayerName]);

  useEffect(() => {
    if (!open || !CUSTOM_3D_MODELS_ENABLED) return;
    void getCustomModelMeta().then(setModelMeta);
  }, [open]);

  const handleModelFilePick = async (
    role: CustomModelRole,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setModelError(null);
    setUploadingRole(role);
    try {
      const meta = await saveCustomModelFile(role, file);
      setModelMeta((prev) => ({ ...prev, [role]: meta }));
      soundEngine.playCoin();
    } catch {
      setModelError(
        lang === 'ar'
          ? 'تأكد من اختيار ملف بصيغة .glb أو .fbx صحيح'
          : 'Please pick a valid .glb or .fbx 3D file'
      );
    } finally {
      setUploadingRole(null);
    }
  };

  const handleClearModel = async (role: CustomModelRole) => {
    soundEngine.playClick();
    await deleteCustomModel(role);
    setModelMeta((prev) => ({ ...prev, [role]: null }));
  };

  if (!open) return null;

  const t = TEXT[lang];
  const isRtl = lang === 'ar';

  return (
    <div className="fixed inset-0 z-[80] flex">
      {/* Backdrop */}
      <div
        onClick={() => {
          soundEngine.playClick();
          onClose();
        }}
        className="flex-1 bg-black/75"
      />

      {/* Side Settings Drawer */}
      <aside
        dir={isRtl ? 'rtl' : 'ltr'}
        className="flex h-full w-full max-w-xs flex-col justify-between border-s border-[#d4af37]/35 bg-[#0b0f17] p-4 shadow-2xl sm:max-w-sm"
      >
        <div className="flex flex-col gap-3 overflow-y-auto">
          {/* Header with explicit Back Button */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-white/15 transition"
            >
              {isRtl ? (
                <ArrowRight className="h-3.5 w-3.5 text-[#f3d26b]" />
              ) : (
                <ArrowLeft className="h-3.5 w-3.5 text-[#f3d26b]" />
              )}
              <span>{t.back}</span>
            </button>

            <div className="flex items-center gap-2 text-sm font-black text-[#f3d26b]">
              <Settings className="h-4 w-4" />
              <span>{t.settings}</span>
            </div>
          </div>

          {/* Language Selector (Arabic & English) */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-2 flex items-center gap-2 text-xs font-extrabold text-slate-200">
              <Globe className="h-3.5 w-3.5 text-[#d4af37]" />
              <span>{t.languageLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  if (lang !== 'ar') onToggleLanguage();
                }}
                className={`min-h-[38px] rounded-lg border text-xs font-extrabold transition ${
                  lang === 'ar'
                    ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                العربية
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  if (lang !== 'en') onToggleLanguage();
                }}
                className={`min-h-[38px] rounded-lg border text-xs font-extrabold transition ${
                  lang === 'en'
                    ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Sound & Fullscreen */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-xs font-bold text-white hover:bg-white/10 transition"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-red-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#d4af37]" />
              )}
              <span>{muted ? t.unmute : t.mute}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onToggleFullscreen();
              }}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-xs font-bold text-white hover:bg-white/10 transition"
            >
              <Maximize2 className="h-4 w-4 text-[#d4af37]" />
              <span>{t.fullscreen}</span>
            </button>
          </div>

          {/* Stadium Music Player: Arabic Song / English Song Switcher + Volume */}
          <div
            className={`rounded-xl border p-3 transition ${
              musicEnabled && !muted
                ? 'border-[#d4af37]/60 bg-[#d4af37]/12'
                : 'border-white/15 bg-white/[0.03]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onToggleMusic();
              }}
              className="flex min-h-[34px] w-full items-center justify-between text-xs font-extrabold"
            >
              <span
                className={`flex items-center gap-2 ${
                  musicEnabled && !muted ? 'text-[#f3d26b]' : 'text-slate-300'
                }`}
              >
                <Music className="h-4 w-4 shrink-0" />
                <span>{t.officialAnthemLabel}</span>
              </span>
              <span className="rounded bg-black/55 px-2 py-0.5 text-[10px] text-white">
                {musicEnabled ? t.anthemOn : t.anthemOff}
              </span>
            </button>

            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-300">
              <span>{t.musicTrackLabel}:</span>
              <span className="truncate font-extrabold text-cyan-200">
                {musicTrack === 'english' ? t.englishSongTitle : t.arabicSongTitle}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeMusicTrack('arabic');
                }}
                className={`min-h-[34px] rounded-lg border px-2 text-xs font-extrabold transition ${
                  musicTrack === 'arabic'
                    ? 'border-[#d4af37] bg-[#d4af37] text-[#07080b]'
                    : 'border-white/12 bg-black/40 text-slate-200 hover:bg-white/10'
                }`}
              >
                {t.arabicSongLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeMusicTrack('english');
                }}
                className={`min-h-[34px] rounded-lg border px-2 text-xs font-extrabold transition ${
                  musicTrack === 'english'
                    ? 'border-cyan-300 bg-cyan-400 text-[#041126]'
                    : 'border-white/12 bg-black/40 text-slate-200 hover:bg-white/10'
                }`}
              >
                {t.englishSongLabel}
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-slate-300 whitespace-nowrap">
                {t.musicVolumeLabel}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(musicVolume * 100)}
                onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                className="h-1.5 w-full cursor-pointer accent-[#d4af37]"
              />
              <span className="min-w-[34px] text-end font-mono text-[11px] font-extrabold text-[#f3d26b] tabular-nums">
                {Math.round(musicVolume * 100)}%
              </span>
            </div>
          </div>

          {/* Registered Jersey Name */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              soundEngine.playClick();
              onUpdatePlayerName(nameInput);
              setSavedFlash(true);
              window.setTimeout(() => setSavedFlash(false), 1600);
            }}
            className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
          >
            <div className="mb-2 flex items-center gap-2 text-xs font-extrabold text-slate-200">
              <User className="h-3.5 w-3.5 text-[#d4af37]" />
              <span>{t.playerNameLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={18}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={t.playerNamePlaceholder}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/45 px-2.5 py-2 text-xs font-extrabold text-white outline-none focus:border-[#d4af37]"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-[#d4af37] px-3 py-2 text-xs font-black text-[#07080b] hover:bg-[#f0cd5e] transition"
              >
                {savedFlash ? '✓' : t.saveNameBtn}
              </button>
            </div>
          </form>

          {/* Custom 3D Graphics Models (.glb / .fbx) for Shooter & Keeper */}
          {CUSTOM_3D_MODELS_ENABLED && (
          <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/25 p-3">
            <div className="mb-2 flex items-center gap-2 text-xs font-extrabold text-cyan-200">
              <Box className="h-4 w-4 text-[#facc15]" />
              <span>
                {isRtl
                  ? 'شخصيات 3D واقعية (.glb / .fbx)'
                  : 'Custom 3D Models (.glb / .fbx)'}
              </span>
            </div>

            <input
              ref={shooterInputRef}
              type="file"
              accept=".glb,.gltf,.fbx"
              className="hidden"
              onChange={(e) => void handleModelFilePick('shooter', e)}
            />
            <input
              ref={keeperInputRef}
              type="file"
              accept=".glb,.gltf,.fbx"
              className="hidden"
              onChange={(e) => void handleModelFilePick('keeper', e)}
            />

            <div className="space-y-2">
              {(['shooter', 'keeper'] as CustomModelRole[]).map((role) => {
                const meta = modelMeta[role];
                const isBusy = uploadingRole === role;
                const roleLabel =
                  role === 'shooter'
                    ? isRtl
                      ? 'ملف التسديد (المسدد)'
                      : 'Shooter Model'
                    : isRtl
                    ? 'ملف التصدي (الحارس)'
                    : 'Keeper Model';
                return (
                  <div
                    key={role}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/45 px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-black text-white">
                        {roleLabel}
                      </div>
                      <div className="truncate text-[10px] font-bold text-slate-400">
                        {meta
                          ? `${meta.fileName} (${Math.max(1, Math.round(meta.sizeBytes / 1024))} KB)`
                          : isRtl
                          ? 'الافتراضي حالياً'
                          : 'Default Rig'}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          soundEngine.playClick();
                          if (role === 'shooter') shooterInputRef.current?.click();
                          else keeperInputRef.current?.click();
                        }}
                        className="flex items-center gap-1 rounded-lg bg-[#d4af37] px-2.5 py-1.5 text-[11px] font-black text-[#07080b] hover:bg-[#f0cd5e] disabled:opacity-60 transition"
                      >
                        <Upload className="h-3 w-3" />
                        <span>
                          {isBusy
                            ? '...'
                            : isRtl
                            ? 'اختر ملف'
                            : 'Choose'}
                        </span>
                      </button>
                      {meta && (
                        <button
                          type="button"
                          onClick={() => void handleClearModel(role)}
                          aria-label="Reset model"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-400/40 bg-red-950/60 text-red-300 hover:bg-red-900/70 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {modelError && (
              <p className="mt-2 text-[11px] font-bold text-red-300">
                {modelError}
              </p>
            )}

            <p className="mt-2 text-[10px] leading-relaxed font-semibold text-slate-300">
              {isRtl
                ? 'اختر الملفين من جهازك للتشغيل فوراً هنا، ولنسخة GitHub ضعهما في public/models/shooter.glb و public/models/keeper.glb'
                : 'Pick both files from your device to preview live, or place them in public/models/shooter.glb & keeper.glb for GitHub builds.'}
            </p>
          </div>
          )}

          {/* Creator & Game Credits */}
          <div className="rounded-xl border border-[#d4af37]/30 bg-gradient-to-br from-[#d4af37]/10 to-transparent p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#f3d26b]">
                <ShieldCheck className="h-4 w-4" />
                <span>{t.gameInfoLabel}</span>
              </div>
              <img
                src="/ela-192x192.png"
                alt={t.title}
                className="h-8 w-8 rounded-lg border border-[#d4af37]/65 object-cover"
              />
            </div>
            <div className="mt-2 space-y-1 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>{t.creatorLabel}:</span>
                <strong className="text-white">{t.creatorName}</strong>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{t.title}</span>
                <span className="font-mono text-[11px]">ELA 2027</span>
              </div>
            </div>
          </div>

          {/* Developer Support (WhatsApp) */}
          <a
            href="https://wa.me/201034910183"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => soundEngine.playClick()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/60 px-4 text-xs font-extrabold text-emerald-300 hover:bg-emerald-900/60 transition"
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>{t.supportDev}</span>
          </a>
        </div>

        {/* Bottom Back CTA */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#d4af37] text-sm font-black text-[#07080b] hover:bg-[#f0cd5e] transition"
        >
          {isRtl ? (
            <ArrowRight className="h-4 w-4" />
          ) : (
            <ArrowLeft className="h-4 w-4" />
          )}
          <span>{t.back}</span>
        </button>
      </aside>
    </div>
  );
};
