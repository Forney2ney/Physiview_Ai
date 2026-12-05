import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { Atom } from 'lucide-react';
import { playSound } from '../services/sound';

interface TactileButtonProps extends HTMLMotionProps<'button'> {
  children: ReactNode;
  silent?: boolean;
}

export function TactileButton({
  children,
  className = '',
  type = 'button',
  silent = false,
  onClick,
  onMouseMove,
  ...props
}: TactileButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!silent && !props.disabled) {
      playSound('click');
    }
    onClick?.(e);
  };

  const handleMove = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
    onMouseMove?.(e);
  };

  return (
    <motion.button
      type={type}
      whileHover={props.disabled ? undefined : { y: -1 }}
      whileTap={props.disabled ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 520, damping: 32 }}
      onClick={handleClick}
      onMouseMove={handleMove}
      className={className}
      {...props}
    >
      {children}
    </motion.button>
  );
}

interface StreamRevealTextProps {
  text: string;
  animate?: boolean;
  speedMs?: number;
  onComplete?: () => void;
  className?: string;
}

/**
 * Progressive word-by-word animated reveal for incoming AI responses.
 * Respects reduced-motion and skips cleanly on click.
 */
export function StreamRevealText({
  text,
  animate = true,
  speedMs = 18,
  onComplete,
  className = '',
}: StreamRevealTextProps) {
  const words = useMemo(() => text.split(/(\s+)/), [text]);
  const [visibleCount, setVisibleCount] = useState<number>(() =>
    animate ? Math.min(3, words.length) : words.length
  );

  useEffect(() => {
    if (!animate) {
      setVisibleCount(words.length);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.animation === 'minimal');
    if (reduced) {
      setVisibleCount(words.length);
      onComplete?.();
      return;
    }

    setVisibleCount(Math.min(2, words.length));
    let current = 2;
    const interval = setInterval(() => {
      current += 2;
      if (current >= words.length) {
        setVisibleCount(words.length);
        clearInterval(interval);
        onComplete?.();
      } else {
        setVisibleCount(current);
      }
    }, speedMs);

    return () => clearInterval(interval);
  }, [animate, onComplete, speedMs, words.length]);

  const isStreaming = visibleCount < words.length;

  return (
    <span
      className={className}
      onClick={() => {
        if (isStreaming) {
          setVisibleCount(words.length);
          onComplete?.();
        }
      }}
      title={isStreaming ? 'Click to show full reply immediately' : undefined}
    >
      {words.slice(0, visibleCount).join('')}
      {isStreaming && <span className="ai-stream-cursor" aria-hidden="true" />}
    </span>
  );
}

interface VisualMediaFrameProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function VisualMediaFrame({
  src,
  alt,
  className = '',
  fallbackLabel,
}: VisualMediaFrameProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 dark:from-slate-900 dark:via-[#0D1420] dark:to-sky-950/50 text-blue-700 dark:text-sky-400 ${className}`}
      >
        <Atom className="w-8 h-8 opacity-80" aria-hidden="true" />
        {fallbackLabel && (
          <span className="mt-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-95'}`}
    />
  );
}
