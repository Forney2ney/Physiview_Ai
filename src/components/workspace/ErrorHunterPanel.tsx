import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, RefreshCw, SearchCheck } from 'lucide-react';
import type {
  ErrorHunterResponse,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsParameters,
} from '../../physics/types';
import { analyzeErrorHunterAPI } from '../../services/api';
import { playSound } from '../../services/sound';
import { StreamRevealText, TactileButton } from '../TactileButton';
import { InteractiveCard } from '../ui/DesignPrimitives';

interface ErrorHunterPanelProps {
  problemPrompt: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  calculation: PhysicsCalculationResult;
  modelId: string;
  recentMistakes?: string[];
  onErrorCheckCompleted: () => void;
  onMistakeLogged?: (mistakeSummary: string, correctionHint: string) => void;
  prefillWork?: { id: number; text: string } | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  trig: 'Trig',
  sign: 'Sign',
  unit: 'Units',
  formula: 'Formula',
  algebra: 'Algebra',
  concept: 'Concept',
  other: 'Check',
};

function getSampleMistakeForModel(modelType: PhysicsParameters['modelType']): string {
  switch (modelType) {
    case 'projectile_motion':
      return 'At peak height v = 0 m/s, and R = v0 * t_peak = 20 * 1.44 = 28.8 m';
    case 'circular_motion':
      return 'Centripetal acceleration is a_c = v / r and outward centrifugal force balances F_c';
    case 'energy_work':
      return 'Work done is W = F * d = 30 * 8 = 240 J (ignoring force angle cos 25°)';
    case 'momentum_impulse':
      return 'After collision both carts stick together so v1f = v2f = p_total / (m1 + m2) even for e = 1';
    case 'constant_acceleration':
      return 'Displacement is s = v_final * t = 15 * 5 = 75 m';
    case 'newtons_second_law':
      return 'a = F_applied / m = 50 / 10 = 5 m/s^2 (ignoring friction)';
    default:
      return 'N = mg sin(30) = 24.53 N, and a = g cos(30) = 8.50 m/s^2';
  }
}

export function ErrorHunterPanel({
  problemPrompt,
  interpretation,
  parameters,
  calculation,
  modelId,
  recentMistakes,
  onErrorCheckCompleted,
  onMistakeLogged,
  prefillWork,
}: ErrorHunterPanelProps) {
  const [studentWork, setStudentWork] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ErrorHunterResponse | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (prefillWork?.text) {
      setStudentWork(prefillWork.text);
      setError(null);
      textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      textareaRef.current?.focus();
    }
  }, [prefillWork]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = studentWork.trim();
    if (trimmed.length < 3) {
      setError('Enter your equation or working first.');
      return;
    }

    const nextAttempt = attemptCount + 1;
    const priorIssues = result?.issues.map((i) => i.possibleMistake).slice(0, 6) ?? [];

    setError(null);
    setLoading(true);
    try {
      const res = await analyzeErrorHunterAPI({
        problemPrompt,
        interpretation,
        parameters,
        calculation,
        studentWork: trimmed,
        modelId,
        priorIssues,
        attemptNumber: nextAttempt,
        recentMistakes: recentMistakes?.slice(0, 4),
      });
      setResult({ ...res, attemptNumber: res.attemptNumber ?? nextAttempt });
      setAttemptCount(nextAttempt);
      playSound(res.isValidApproach && res.issues.length === 0 ? 'quizCorrect' : 'notify');
      onErrorCheckCompleted();
      if ((!res.isValidApproach || res.issues.length > 0) && onMistakeLogged) {
        const top = res.issues[0];
        if (top) {
          onMistakeLogged(top.possibleMistake, top.suggestedCorrection);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze working.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <InteractiveCard className="sci-panel rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2">
          <SearchCheck className="w-4 h-4 text-blue-700 dark:text-sky-400" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Error Hunter
          </h3>
          {attemptCount > 0 && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              Attempt #{attemptCount}
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          Vectors · Trig · Units · Algebra
        </span>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-3">
        <div>
          <label htmlFor="error-hunter-textarea" className="sr-only">
            Paste your equation or step-by-step working
          </label>
          <textarea
            ref={textareaRef}
            id="error-hunter-textarea"
            rows={2}
            value={studentWork}
            onChange={(e) => setStudentWork(e.target.value)}
            placeholder="Paste working: e.g., N = mg sin(30) = 24.5 N, a = 8.5 m/s^2"
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] px-3 py-2 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setStudentWork(getSampleMistakeForModel(parameters.modelType))}
            className="text-xs text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-sky-300 underline"
          >
            Load sample mistake
          </button>

          <TactileButton
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-md text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 transition-colors"
          >
            {loading
              ? 'Checking...'
              : result && result.issues.length > 0
                ? 'Re-Check Revision'
                : 'Check Working'}
          </TactileButton>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800"
        >
          <div
            className={`flex items-start justify-between gap-2.5 rounded-md p-3 border text-xs ${
              result.isValidApproach && result.issues.length === 0
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {result.isValidApproach && result.issues.length === 0 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="leading-relaxed font-medium">
                  <StreamRevealText text={result.overallAssessment} />
                </p>
                {result.verifiedResultSummary && result.issues.length === 0 && (
                  <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                    ✓ Verified: {result.verifiedResultSummary}
                  </p>
                )}
              </div>
            </div>
            {result.aiMeta?.rerouted && (
              <span
                className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-700 dark:text-amber-300 shrink-0"
                title={`Auto-rerouted from ${result.aiMeta.primaryModel}`}
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>↻ {result.aiMeta.modelUsed}</span>
              </span>
            )}
          </div>

          {result.resolvedIssues && result.resolvedIssues.length > 0 && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/8 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
              <div className="font-semibold text-[11px] font-mono">
                Resolved since previous check:
              </div>
              <ul className="space-y-0.5">
                {result.resolvedIssues.map((resolved, i) => (
                  <li key={i} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{resolved}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.issues.map((issue, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: idx * 0.05 }}
              className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B12] p-3.5 space-y-1.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-rose-600 dark:text-rose-400">
                  #{idx + 1} · {issue.possibleMistake}
                </div>
                {issue.category && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300">
                    {CATEGORY_LABELS[issue.category] ?? issue.category}
                  </span>
                )}
              </div>
              {issue.relevantPrinciple && (
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Principle: {issue.relevantPrinciple}
                </div>
              )}
              <p className="text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Why: </span>
                {issue.whyIncorrect}
              </p>
              <p className="text-emerald-700 dark:text-emerald-300">
                <span className="font-semibold">Fix: </span>
                {issue.suggestedCorrection}
              </p>
              <p className="text-blue-700 dark:text-sky-300">
                <span className="font-semibold">Hint: </span>
                {issue.learningHint}
              </p>
            </motion.div>
          ))}

          {result.issues.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  textareaRef.current?.focus();
                  textareaRef.current?.select();
                }}
                className="text-xs font-medium text-blue-700 dark:text-sky-300 hover:underline"
              >
                Focus working box to revise &amp; re-check
              </button>
            </div>
          )}
        </motion.div>
      )}
    </InteractiveCard>
  );
}
