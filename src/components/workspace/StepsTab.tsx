import { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Eye } from 'lucide-react';
import type { PhysicsCalculationResult } from '../../physics/types';
import { playSound } from '../../services/sound';
import { MathTex } from '../MathTex';
import { TactileButton } from '../TactileButton';
import { InteractiveCard } from '../ui/DesignPrimitives';

interface StepsTabProps {
  calculation: PhysicsCalculationResult;
}

const STAGE_LABELS = [
  'Understand',
  'Knowns',
  'Unknowns',
  'Principles',
  'Model',
  'Solve',
  'Interpret',
];

function resolveStageTag(stepIndex: number, total: number): string {
  if (total <= 1) return STAGE_LABELS[0];
  if (total >= STAGE_LABELS.length) {
    return STAGE_LABELS[Math.min(stepIndex, STAGE_LABELS.length - 1)];
  }
  const mapped = Math.round((stepIndex / Math.max(1, total - 1)) * (STAGE_LABELS.length - 1));
  return STAGE_LABELS[mapped] ?? 'Solve';
}

export function StepsTab({ calculation }: StepsTabProps) {
  const [revealedCount, setRevealedCount] = useState<number>(3);
  const totalSteps = calculation.steps.length;
  const allRevealed = revealedCount >= totalSteps;

  return (
    <div className="space-y-4">
      <div className="sci-panel flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Guided Explanation Sequence
          </h3>
          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Showing {Math.min(revealedCount, totalSteps)} of {totalSteps} logical stages
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!allRevealed && (
            <TactileButton
              onClick={() => {
                const next = Math.min(totalSteps, revealedCount + 1);
                setRevealedCount(next);
                if (next === totalSteps) playSound('complete');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Reveal Next Step</span>
            </TactileButton>
          )}
          <TactileButton
            onClick={() => setRevealedCount(allRevealed ? 2 : totalSteps)}
            className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {allRevealed ? 'Collapse to Guided Mode' : 'Reveal All Steps'}
          </TactileButton>
        </div>
      </div>

      <ol className="relative space-y-2.5">
        {calculation.steps.slice(0, revealedCount).map((step, idx, arr) => {
          const stageLabel = resolveStageTag(idx, totalSteps);
          const hasNext = idx < arr.length - 1;
          return (
            <motion.li
              key={step.stepNumber}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: Math.min(idx * 0.03, 0.15) }}
              className="relative"
            >
              <InteractiveCard className="sci-panel rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="relative flex flex-col items-center shrink-0">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-blue-500/12 dark:bg-sky-500/15 text-blue-700 dark:text-sky-400 font-mono text-xs font-bold mt-0.5 border border-blue-500/20 dark:border-sky-400/20">
                      {step.stepNumber}
                    </span>
                    {hasNext && (
                      <span
                        aria-hidden="true"
                        className="w-px h-6 mt-1.5 bg-gradient-to-b from-blue-600/40 dark:from-sky-400/35 to-transparent"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {step.title}
                        </h4>
                        <span className="font-mono text-[10px] text-blue-700 dark:text-sky-400 shrink-0">
                          · {stageLabel}
                        </span>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {step.summary}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {step.detail}
                    </p>
                    {step.latex && (
                      <div className="mt-2 rounded-md bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800/80 px-3 py-2 text-slate-900 dark:text-slate-100 overflow-x-auto">
                        <MathTex latex={step.latex} />
                      </div>
                    )}
                  </div>
                </div>
              </InteractiveCard>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
