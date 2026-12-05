import { motion } from 'motion/react';
import type { AnimationIntensity, ThemePreference } from '../../physics/types';

interface AmbientBackgroundProps {
  enabled: boolean;
  animationIntensity: AnimationIntensity;
  theme: ThemePreference;
}

/**
 * Calibrated drafting-paper millimeter grid with subtle horizon illumination
 * and gentle geometric trajectory/orbital arcs. Strictly non-intrusive and
 * respects both user animation intensity and reduced-motion preferences.
 */
export function AmbientBackground({ enabled, animationIntensity }: AmbientBackgroundProps) {
  if (!enabled) return null;

  const animateCurves = animationIntensity === 'full';

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Subtle top optical illumination */}
      <div
        className="absolute inset-x-0 top-0 h-[440px] opacity-75 dark:opacity-65"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(29, 78, 216, 0.08), transparent 70%)',
        }}
      />

      {/* Precision millimeter coordinate grid */}
      <div className="absolute inset-0 sci-blueprint-grid opacity-85 dark:opacity-95" />

      {/* Subtle calibrated orbital/parabolic drafting arcs */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-[0.38] dark:opacity-[0.28]"
      >
        {/* Parabolic trajectory arc */}
        <path
          d="M -60 740 Q 420 120 960 660"
          fill="none"
          className="stroke-blue-700/15 dark:stroke-sky-400/15"
          strokeWidth="1"
          strokeDasharray="6 6"
        />
        {/* Gentle radial coordinate arc */}
        <circle
          cx="1280"
          cy="190"
          r="240"
          fill="none"
          className="stroke-slate-400/15 dark:stroke-slate-500/15"
          strokeWidth="1"
          strokeDasharray="3 7"
        />
        <circle
          cx="1280"
          cy="190"
          r="150"
          fill="none"
          className="stroke-blue-700/10 dark:stroke-sky-400/10"
          strokeWidth="1"
        />

        {animateCurves && (
          <>
            <motion.g
              style={{ transformOrigin: '1280px 190px' }}
              animate={{ rotate: 360 }}
              transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
            >
              <circle
                cx="1430"
                cy="190"
                r="3"
                className="fill-blue-700/35 dark:fill-sky-400/40"
              />
            </motion.g>
            <circle
              cx="430"
              cy="390"
              r="2.5"
              className="fill-violet-600/30 dark:fill-violet-400/35"
            />
          </>
        )}
      </svg>
    </div>
  );
}
