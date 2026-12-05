import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Info,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AnimationIntensity,
  AppSettings,
  ExplanationLevel,
  ThemePreference,
  UnitSystemPreference,
} from '../../physics/types';
import type { ApiHealthResponse } from '../../services/api';
import { previewSound, type SoundEvent } from '../../services/sound';
import { DEFAULT_SETTINGS } from '../../services/storage';
import { TactileButton } from '../TactileButton';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { InteractiveCard } from '../ui/DesignPrimitives';
import { useToast } from '../ui/ToastContext';

interface SettingsViewProps {
  settings: AppSettings;
  geminiConfigured: boolean | null;
  aiRouterHealth?: ApiHealthResponse['aiRouter'] | null;
  onUpdateSettings: (next: AppSettings) => void;
  onResetAllData: () => void;
}

const PREVIEW_SOUNDS: Array<{ event: SoundEvent; label: string }> = [
  { event: 'click', label: 'Click' },
  { event: 'calculate', label: 'Model' },
  { event: 'simStart', label: 'Sim Start' },
  { event: 'quizCorrect', label: 'Quiz Pass' },
  { event: 'notify', label: 'Notify' },
];

export function SettingsView({
  settings,
  geminiConfigured,
  aiRouterHealth,
  onUpdateSettings,
  onResetAllData,
}: SettingsViewProps) {
  const { showToast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const update = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: val });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          Settings
        </h1>
        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
          AI routing · Physical constants · Audio SFX · Motion &amp; Theme
        </p>
      </div>

      {/* AI Configuration */}
      <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Gemini AI &amp; Auto-Rerouting
          </h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-blue-700 dark:text-sky-400">
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Auto-failover active</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="setting-model"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Primary Gemini Model
            </label>
            <select
              id="setting-model"
              value={settings.modelId}
              onChange={(e) =>
                update('modelId', e.target.value as AppSettings['modelId'])
              }
              className="w-full rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B111C] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Primary)</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (Fast)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="setting-level"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Explanation Depth
            </label>
            <select
              id="setting-level"
              value={settings.explanationLevel}
              onChange={(e) =>
                update('explanationLevel', e.target.value as ExplanationLevel)
              }
              className="w-full rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B111C] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value="simple">Simple (Conceptual)</option>
              <option value="standard">Standard (IB / AP / A-Level)</option>
              <option value="advanced">Advanced (University)</option>
            </select>
          </div>
        </div>

        <div className="rounded-md bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800/80 p-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-blue-700 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              Server Gemini API:{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {geminiConfigured === null
                  ? 'Checking...'
                  : geminiConfigured
                    ? 'Connected (auto-reroutes on rate limits or busy traffic)'
                    : 'Waiting for GEMINI_API_KEY in Secrets'}
              </span>
            </div>
          </div>

          {aiRouterHealth?.models && aiRouterHealth.models.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
              {aiRouterHealth.models.map((m) => (
                <div
                  key={m.model}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-white dark:bg-[#0B111C] border border-slate-200 dark:border-slate-800"
                >
                  <span className="text-slate-700 dark:text-slate-300 truncate">{m.model}</span>
                  <span
                    className={
                      m.status === 'healthy'
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-400 font-semibold'
                    }
                  >
                    {m.status === 'healthy' ? 'Ready' : 'Cooldown'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </InteractiveCard>

      {/* Physics & Unit Preferences */}
      <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Constants &amp; Units
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="setting-gravity"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Gravity g (m/s²)
            </label>
            <input
              id="setting-gravity"
              type="number"
              step="0.01"
              min="0.1"
              max="50"
              value={settings.defaultGravity}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0.1 && v <= 50) {
                  update('defaultGravity', v);
                }
              }}
              className="w-full font-mono rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B111C] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {[
                { label: 'Earth 9.81', val: 9.81 },
                { label: 'Std 9.807', val: 9.80665 },
                { label: 'Moon 1.62', val: 1.62 },
              ].map((preset) => (
                <TactileButton
                  key={preset.label}
                  onClick={() => update('defaultGravity', preset.val)}
                  className="text-[11px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:border-blue-500"
                >
                  {preset.label}
                </TactileButton>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="setting-units"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Unit System
            </label>
            <select
              id="setting-units"
              value={settings.unitPreference}
              onChange={(e) =>
                update('unitPreference', e.target.value as UnitSystemPreference)
              }
              className="w-full rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B111C] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value="si">SI Units (m, kg, s, N)</option>
              <option value="mixed">Convert Mixed Units to SI</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="setting-sigfigs"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Sig Figs
            </label>
            <select
              id="setting-sigfigs"
              value={settings.significantFigures}
              onChange={(e) => update('significantFigures', Number(e.target.value))}
              className="w-full font-mono rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B111C] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value={3}>3 sig figs</option>
              <option value={4}>4 sig figs</option>
              <option value={5}>5 sig figs</option>
            </select>
          </div>
        </div>
      </InteractiveCard>

      {/* Sound Effects (Web Audio API — OFF by default) */}
      <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-blue-700 dark:text-sky-400" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
            )}
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Sound Effects (SFX)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Subtle synthesized interface and simulation tones (off by default)
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            aria-label="Enable UI and simulation sound effects"
            onClick={() => update('soundEnabled', !settings.soundEnabled)}
            className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
              settings.soundEnabled
                ? 'border-blue-500/45 bg-blue-500/12 text-blue-700 dark:text-sky-300'
                : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#070B12] text-slate-600 dark:text-slate-300'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                settings.soundEnabled ? 'bg-blue-700 dark:bg-sky-500 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <motion.span layout transition={{ type: 'spring', stiffness: 520, damping: 32 }} className="w-3 h-3 rounded-full bg-white shadow-xs" />
            </span>
            <span>{settings.soundEnabled ? 'SFX Enabled' : 'SFX Muted'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="setting-volume" className="font-medium text-slate-700 dark:text-slate-300">
                Master Volume
              </label>
              <span className="font-mono text-blue-700 dark:text-sky-400">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </div>
            <input
              id="setting-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) => update('soundVolume', Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, var(--slider-accent) ${Math.round(settings.soundVolume * 100)}%, var(--slider-track) ${Math.round(settings.soundVolume * 100)}%)`,
              }}
              className="w-full physiview-slider"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Preview Audio</span>
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({
                    ...settings,
                    soundEnabled: DEFAULT_SETTINGS.soundEnabled,
                    soundVolume: DEFAULT_SETTINGS.soundVolume,
                  });
                  showToast('Audio preferences restored to defaults (muted)', 'info');
                }}
                className="text-[11px] text-blue-700 dark:text-sky-400 hover:underline"
              >
                Restore Defaults
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PREVIEW_SOUNDS.map((item) => (
                <TactileButton
                  key={item.event}
                  silent
                  onClick={() => previewSound(item.event, settings.soundVolume)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#070B12] text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-700 dark:hover:text-sky-300"
                >
                  {item.label}
                </TactileButton>
              ))}
            </div>
          </div>
        </div>
      </InteractiveCard>

      {/* Motion, Visual Effects & Theme */}
      <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Motion &amp; Visual Effects
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Control animation intensity and drafting grid backdrop
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.decorativeEffects}
            aria-label="Toggle drafting coordinate grid backdrop"
            onClick={() => update('decorativeEffects', !settings.decorativeEffects)}
            className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              settings.decorativeEffects
                ? 'border-blue-500/45 bg-blue-500/10 text-blue-700 dark:text-sky-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                settings.decorativeEffects ? 'bg-blue-700 dark:bg-sky-500 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <motion.span layout transition={{ type: 'spring', stiffness: 520, damping: 32 }} className="w-3 h-3 rounded-full bg-white shadow-xs" />
            </span>
            <span>Drafting Grid: {settings.decorativeEffects ? 'On' : 'Off'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Animation Intensity
            </div>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800">
            {(['full', 'reduced', 'minimal'] as AnimationIntensity[]).map((level) => (
              <TactileButton
                key={level}
                onClick={() => update('animationIntensity', level)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  settings.animationIntensity === level
                    ? 'bg-white dark:bg-[#131C2E] text-blue-700 dark:text-sky-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {level}
              </TactileButton>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Theme
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daylight academic paper or dark chalkboard slate
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800">
            {(['light', 'dark'] as ThemePreference[]).map((t) => (
              <TactileButton
                key={t}
                onClick={() => update('theme', t)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  settings.theme === t
                    ? 'bg-white dark:bg-[#131C2E] text-blue-700 dark:text-sky-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {t}
              </TactileButton>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Reset Workspace Data
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Clears saved models, history, and progress
            </p>
          </div>

          <div className="flex items-center gap-3">
            {resetDone && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <Check className="w-3.5 h-3.5" />
                <span>Cleared</span>
              </span>
            )}
            <TactileButton
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All</span>
            </TactileButton>
          </div>
        </div>
      </InteractiveCard>

      <ConfirmDialog
        open={confirmOpen}
        title="Reset All Workspace Data?"
        description="This permanently clears your saved models, solution history, progress statistics, and custom preferences."
        confirmLabel="Confirm Reset"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          onResetAllData();
          setConfirmOpen(false);
          setResetDone(true);
          showToast('All local workspace data reset', 'info');
          setTimeout(() => setResetDone(false), 2500);
        }}
      />
    </div>
  );
}
