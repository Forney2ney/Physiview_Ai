import { useEffect, useState, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';

interface MetricCounterProps {
  value: number;
  suffix?: string;
  decimals?: number;
  className?: string;
}

/**
 * Smoothly interpolates numeric stats counters on initial render or update,
 * jumping cleanly when prefers-reduced-motion is active.
 */
export function MetricCounter({
  value,
  suffix = '',
  decimals = 0,
  className = '',
}: MetricCounterProps) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.animation === 'minimal');

    if (reduced) {
      setDisplay(value);
      return;
    }

    const startVal = display;
    const diff = value - startVal;
    if (Math.abs(diff) < 1e-9) return;

    const duration = 380;
    const t0 = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const current = startVal + diff * eased;
      setDisplay(decimals > 0 ? Number(current.toFixed(decimals)) : Math.round(current));
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, decimals]);

  return (
    <span className={className}>
      {decimals > 0 ? display.toFixed(decimals) : display}
      {suffix}
    </span>
  );
}

interface InteractiveCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

/**
 * Interactive academic surface with subtle cursor-tracking illumination
 * and smooth hover response.
 */
export function InteractiveCard({ children, className = '', onMouseMove, ...rest }: InteractiveCardProps) {
  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
    onMouseMove?.(e);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className={`interactive-spotlight ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * Lightweight scroll-linked reading/position progress hairline anchored under the header.
 */
export function ScrollProgressHairline() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 320, damping: 32, restDelta: 0.001 });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="fixed top-14 left-0 right-0 h-[2px] z-40 bg-gradient-to-r from-blue-700 via-sky-500 to-violet-600 dark:from-sky-400 dark:via-blue-400 dark:to-violet-400 pointer-events-none"
    />
  );
}

/**
 * Scroll-triggered lightweight compositor section reveal.
 */
export function SectionReveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.22, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const LOADER_STAGES = [
  'Parsing physical bodies & units',
  'Resolving free-body coordinates',
  'Computing SI kinematics & curves',
];

export function ScientificLoader({
  label = 'Building physical model...',
}: {
  label?: string;
}) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStageIdx((s) => (s + 1) % LOADER_STAGES.length);
    }, 950);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border border-blue-600/25 dark:border-sky-400/25 bg-white dark:bg-[#0D1420] p-6 flex flex-col items-center justify-center gap-3 text-center shadow-sm"
    >
      <div className="relative w-14 h-14 flex items-center justify-center">
        <motion.span
          className="absolute inset-0 rounded-full border-2 border-blue-600/15 dark:border-sky-400/20 border-t-blue-700 dark:border-t-sky-400"
          animate={{ rotate: 360 }}
          transition={{ duration: 1.05, repeat: Infinity, ease: 'linear' }}
        />
        <motion.span
          className="absolute inset-2 rounded-full border border-violet-600/25 dark:border-violet-400/25 border-b-violet-600 dark:border-b-violet-400"
          animate={{ rotate: -360 }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
        />
        <motion.span
          className="w-2.5 h-2.5 rounded-full bg-blue-700 dark:bg-sky-400"
          animate={{ scale: [0.85, 1.25, 0.85], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 1.0, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
      <div className="space-y-1">
        <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          {label}
        </div>
        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {LOADER_STAGES[stageIdx]}
        </div>
      </div>
    </div>
  );
}
