import { useEffect, useRef } from 'react';
import katex from 'katex';

interface MathTexProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function MathTex({ latex, displayMode = false, className = '' }: MathTexProps) {
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      katex.render(latex, el, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      el.textContent = latex;
    }
  }, [latex, displayMode]);

  return <span ref={containerRef} className={className} />;
}
