import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  BookmarkPlus,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  FlaskConical,
  GitCompare,
  GraduationCap,
  Loader2,
  Minus,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { getVariableControls } from '../../physics/engine';
import { BUILT_IN_EXAMPLES, type BuiltInExample } from '../../physics/examples';
import {
  buildCsvExport,
  buildStudySummaryMarkdown,
  buildTrialsCsvExport,
} from '../../physics/export';
import { computeMetricDelta, evaluateStudentAnswer, type QuizCheckResult } from '../../physics/quiz';
import type {
  AIRouteInfo,
  AppSettings,
  CalculatedMetric,
  DiagnosticMistakeEntry,
  ExperimentTrial,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsParameters,
} from '../../physics/types';
import { formatNumber } from '../../physics/units';
import { playSound } from '../../services/sound';
import { PhysicsDiagram } from '../diagrams/PhysicsDiagram';
import { Physics3DViewport } from '../three/Physics3DViewport';
import { EquationsTab } from '../workspace/EquationsTab';
import { GraphTab } from '../workspace/GraphTab';
import { StepsTab } from '../workspace/StepsTab';
import { AITutorPanel } from '../workspace/AITutorPanel';
import { ErrorHunterPanel } from '../workspace/ErrorHunterPanel';
import { TactileButton } from '../TactileButton';
import { InteractiveCard, ScientificLoader } from '../ui/DesignPrimitives';
import { useToast } from '../ui/ToastContext';

export type WorkspaceTab = 'diagram' | '3d' | 'equations' | 'graph' | 'steps';

interface WorkspaceViewProps {
  problemSessionId: number;
  promptText: string;
  onPromptTextChange: (val: string) => void;
  interpretation: PhysicsInterpretation | null;
  interpretMeta?: AIRouteInfo | null;
  parameters: PhysicsParameters | null;
  baseParameters: PhysicsParameters | null;
  calculation: PhysicsCalculationResult | null;
  baseCalculation: PhysicsCalculationResult | null;
  unitWarnings: string[];
  settings: AppSettings;
  isInterpreting: boolean;
  interpretError: string | null;
  recentMistakes?: string[];
  onOpenLabs?: () => void;
  onGenerateModel: (overridePrompt?: string) => void;
  onClearProblem: () => void;
  onLoadExamplePreset: (example: BuiltInExample) => void;
  onUpdateParameter: (key: keyof PhysicsParameters, value: number) => void;
  onResetParameters: () => void;
  onPinBaseline: () => void;
  onSaveProblem: (customTitle: string) => void;
  onQuizSolvedCorrectly: (metricLabel: string) => void;
  onMistakeLogged?: (entry: Omit<DiagnosticMistakeEntry, 'id' | 'timestamp'>) => void;
  onHintRevealed: () => void;
  onErrorCheckCompleted: () => void;
}

function mapMetricToVectorId(metricId: string): string | null {
  switch (metricId) {
    case 'weight':
      return 'weight';
    case 'normal':
      return 'normal';
    case 'parallel':
      return 'w_parallel';
    case 'friction':
      return 'friction';
    case 'fc':
      return 'fc';
    case 'acceleration':
      return 'accel';
    default:
      return null;
  }
}

export function WorkspaceView({
  problemSessionId,
  promptText,
  onPromptTextChange,
  interpretation,
  interpretMeta,
  parameters,
  baseParameters,
  calculation,
  baseCalculation,
  unitWarnings,
  settings,
  isInterpreting,
  interpretError,
  recentMistakes,
  onOpenLabs,
  onGenerateModel,
  onClearProblem,
  onLoadExamplePreset,
  onUpdateParameter,
  onResetParameters,
  onPinBaseline,
  onSaveProblem,
  onQuizSolvedCorrectly,
  onMistakeLogged,
  onHintRevealed,
  onErrorCheckCompleted,
}: WorkspaceViewProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('diagram');
  const [showInterpretationDetails, setShowInterpretationDetails] = useState(false);
  const [showSupportingMetrics, setShowSupportingMetrics] = useState(false);
  const [hoveredForceId, setHoveredForceId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveTitle, setSaveTitle] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const [quizMode, setQuizMode] = useState(false);
  const [quizInputs, setQuizInputs] = useState<Record<string, string>>({});
  const [quizResults, setQuizResults] = useState<Record<string, QuizCheckResult>>({});
  const [revealedQuizIds, setRevealedQuizIds] = useState<Record<string, boolean>>({});
  const [compareBaseline, setCompareBaseline] = useState(true);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedMetricId, setCopiedMetricId] = useState<string | null>(null);
  const [errorHunterPrefill, setErrorHunterPrefill] = useState<{ id: number; text: string } | null>(null);
  const [dismissedClarify, setDismissedClarify] = useState(false);
  const [clarifyAnswer, setClarifyAnswer] = useState('');
  const [trials, setTrials] = useState<ExperimentTrial[]>([]);

  useEffect(() => {
    setActiveTab('diagram');
    setShowSupportingMetrics(false);
    setHoveredForceId(null);
    setQuizInputs({});
    setQuizResults({});
    setRevealedQuizIds({});
    setErrorHunterPrefill(null);
    setDismissedClarify(false);
    setClarifyAnswer('');
    setTrials([]);
  }, [problemSessionId]);

  useEffect(() => {
    if (!interpretation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === '1') setActiveTab('diagram');
      else if (e.key === '2') setActiveTab('3d');
      else if (e.key === '3') setActiveTab('equations');
      else if (e.key === '4') setActiveTab('graph');
      else if (e.key === '5') setActiveTab('steps');
      else if (e.key === 'q' || e.key === 'Q') setQuizMode((q) => !q);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [interpretation]);

  const controls = parameters ? getVariableControls(parameters.modelType) : [];

  const hasBaselineDiff = useMemo(() => {
    if (!parameters || !baseParameters || parameters.modelType !== baseParameters.modelType) {
      return false;
    }
    return controls.some(
      (ctrl) => Math.abs((parameters[ctrl.key] as number) - (baseParameters[ctrl.key] as number)) > 1e-6
    );
  }, [parameters, baseParameters, controls]);

  const { primaryMetrics, supportingMetrics } = useMemo(() => {
    if (!calculation) return { primaryMetrics: [], supportingMetrics: [] };
    const primaries = calculation.metrics.filter((m) => m.isPrimary);
    if (primaries.length > 0) {
      return {
        primaryMetrics: primaries,
        supportingMetrics: calculation.metrics.filter((m) => !m.isPrimary),
      };
    }
    return {
      primaryMetrics: calculation.metrics.slice(0, 2),
      supportingMetrics: calculation.metrics.slice(2),
    };
  }, [calculation]);

  const triggerGenerate = () => {
    const trimmed = promptText.trim();
    if (!trimmed) {
      setValidationError('Enter a Physics question first.');
      return;
    }
    if (trimmed.length < 8) {
      setValidationError('Add objects, values, and target unknown.');
      return;
    }
    setValidationError(null);
    onGenerateModel();
  };

  const handleSubmitGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    triggerGenerate();
  };

  const handleSave = () => {
    if (!interpretation) return;
    const title = saveTitle.trim() || interpretation.title;
    onSaveProblem(title);
    setSaveTitle('');
    setSavedNotice(true);
    showToast(`Saved "${title}" to Study Review`, 'success');
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleCheckQuizMetric = (metric: CalculatedMetric) => {
    if (!parameters || !calculation) return;
    const raw = quizInputs[metric.id]?.trim() ?? '';
    const numeric = Number(raw);
    if (!raw || !Number.isFinite(numeric)) return;

    const alreadySolved = quizResults[metric.id]?.isCorrect;
    const res = evaluateStudentAnswer(metric, numeric, parameters, calculation);
    setQuizResults((prev) => ({ ...prev, [metric.id]: res }));
    if (res.isCorrect) {
      playSound('quizCorrect');
      setRevealedQuizIds((prev) => ({ ...prev, [metric.id]: true }));
      if (!alreadySolved) {
        onQuizSolvedCorrectly(metric.label);
      }
    } else {
      playSound('quizIncorrect');
      onMistakeLogged?.({
        source: 'workspace_check',
        topic: interpretation?.topic || 'Physics',
        title: `${interpretation?.title || 'Lab Check'} (${metric.symbol})`,
        mistakeSummary: `Entered ${numeric} ${metric.unit} for ${metric.label}`,
        correctionHint: res.feedbackDetail,
      });
    }
  };

  const handleLogTrial = () => {
    if (!parameters || !calculation) return;
    const primary = primaryMetrics[0] ?? calculation.metrics[0];
    const secondary = calculation.metrics
      .filter((m) => m.id !== primary?.id)
      .slice(0, 2)
      .map((m) => `${m.symbol}=${m.formatted}`)
      .join(' · ');

    const inputs: Record<string, number> = {};
    const paramSummary = controls
      .slice(0, 4)
      .map((c) => {
        const val = parameters[c.key] as number;
        inputs[c.symbol] = val;
        return `${c.symbol}=${formatNumber(val, 3)}${c.unit ? c.unit : ''}`;
      })
      .join(', ');

    const nextRun = trials.length + 1;
    const entry: ExperimentTrial = {
      id: `trial-${Date.now()}-${nextRun}`,
      runNumber: nextRun,
      modelType: parameters.modelType,
      recordedAt: Date.now(),
      parameterSummary: paramSummary,
      primaryMetricLabel: primary ? `${primary.label} (${primary.symbol})` : 'Output',
      primaryMetricValue: primary?.formatted ?? '—',
      secondaryMetricSummary: secondary,
      csvRow: {
        inputs,
        outputs: primary ? { [primary.symbol]: primary.formatted } : {},
      },
    };
    setTrials((prev) => [entry, ...prev].slice(0, 25));
    playSound('click');
    showToast(`Logged Trial #${nextRun}`, 'success');
  };

  const handleExportTrialsCsv = () => {
    if (trials.length === 0) return;
    const { filename, csvContent } = buildTrialsCsvExport([...trials].reverse());
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`, 'success');
  };

  const handleExportCsv = () => {
    if (!calculation) return;
    const { filename, csvContent } = buildCsvExport(calculation);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`, 'success');
  };

  const handleCopySummary = async () => {
    if (!interpretation || !parameters || !calculation) return;
    const md = buildStudySummaryMarkdown(promptText, interpretation, parameters, calculation, trials);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    setCopiedSummary(true);
    showToast('Model summary copied to clipboard', 'success');
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  const handleDownloadReport = () => {
    if (!interpretation || !parameters || !calculation) return;
    const md = buildStudySummaryMarkdown(promptText, interpretation, parameters, calculation, trials);
    const filename = `physiview-${parameters.modelType}-report.md`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`, 'success');
  };

  const handleClarifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const reply = clarifyAnswer.trim();
    if (!reply || isInterpreting) return;
    const updatedPrompt = `${promptText.trim()} (Clarification: ${reply})`;
    onPromptTextChange(updatedPrompt);
    setClarifyAnswer('');
    setValidationError(null);
    onGenerateModel(updatedPrompt);
  };

  const isUnsupportedEmPrompt =
    interpretation?.problemType === 'unsupported' &&
    Boolean(onOpenLabs) &&
    /circuit|resistor|volt|ohm|current|amp|capacitor|charge|coulomb|electric|magnetic|lorentz/i.test(
      `${promptText} ${interpretation.topic} ${interpretation.summary}`
    );

  const handleCopyMetric = async (metric: CalculatedMetric) => {
    const text = `${metric.symbol} = ${metric.formatted}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    playSound('notify');
    setCopiedMetricId(metric.id);
    showToast(`Copied ${text}`, 'info');
    setTimeout(() => setCopiedMetricId((cur) => (cur === metric.id ? null : cur)), 1800);
  };

  const renderMetricCard = (m: CalculatedMetric) => {
    const isMasked = quizMode && Boolean(m.isPrimary) && !revealedQuizIds[m.id];
    const quizCheck = quizResults[m.id];
    const baseMetric = baseCalculation?.metrics.find((bm) => bm.id === m.id);
    const deltaInfo =
      compareBaseline && hasBaselineDiff && !isMasked
        ? computeMetricDelta(m, baseMetric)
        : null;
    const isCopied = copiedMetricId === m.id;
    const linkedVectorId = mapMetricToVectorId(m.id);
    const isLinkedHover = linkedVectorId !== null && hoveredForceId === linkedVectorId;

    return (
      <InteractiveCard
        key={m.id}
        data-testid={`metric-${m.id}`}
        onMouseEnter={() => {
          if (linkedVectorId) setHoveredForceId(linkedVectorId);
        }}
        onMouseLeave={() => {
          if (linkedVectorId) setHoveredForceId(null);
        }}
        className={`rounded-xl border p-3.5 transition-all ${
          isLinkedHover
            ? 'border-blue-600 dark:border-sky-400 ring-1 ring-blue-500/20 dark:ring-sky-400/25 bg-blue-50/70 dark:bg-sky-500/10'
            : m.isPrimary
              ? 'border-blue-500/35 dark:border-sky-500/35 bg-blue-50/40 dark:bg-sky-500/8'
              : 'border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1420]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="truncate font-medium">{m.label}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono text-blue-700 dark:text-sky-400">{m.symbol}</span>
            {!isMasked && (
              <button
                type="button"
                onClick={() => handleCopyMetric(m)}
                aria-label={`Copy ${m.label}`}
                title="Copy result"
                className="p-0.5 rounded text-slate-400 hover:text-blue-700 dark:hover:text-sky-300 transition-colors"
              >
                {isCopied ? (
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            )}
          </div>
        </div>

        {isMasked ? (
          <div className="mt-2 space-y-2">
            <div className="font-mono text-sm font-semibold text-violet-700 dark:text-violet-400">
              ? {m.unit}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                step="any"
                aria-label={`Predict ${m.label}`}
                placeholder="Value"
                value={quizInputs[m.id] ?? ''}
                onChange={(e) =>
                  setQuizInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCheckQuizMetric(m);
                  }
                }}
                className="min-w-0 flex-1 px-2 py-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B111C] text-slate-900 dark:text-white focus:outline-none focus:border-violet-600"
              />
              <TactileButton
                onClick={() => handleCheckQuizMetric(m)}
                className="px-2.5 py-1 rounded text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white transition-colors shrink-0"
              >
                Check
              </TactileButton>
              <TactileButton
                onClick={() =>
                  setRevealedQuizIds((prev) => ({ ...prev, [m.id]: true }))
                }
                className="px-2 py-1 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                Reveal
              </TactileButton>
            </div>
            {quizCheck && !quizCheck.isCorrect && (
              <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-900 dark:text-amber-200 space-y-1.5">
                <div className="font-semibold">{quizCheck.feedbackTitle}</div>
                <p className="leading-snug">{quizCheck.feedbackDetail}</p>
                {quizCheck.suggestedWorkForErrorHunter && (
                  <button
                    type="button"
                    onClick={() =>
                      setErrorHunterPrefill({
                        id: Date.now(),
                        text: quizCheck.suggestedWorkForErrorHunter,
                      })
                    }
                    className="font-medium text-blue-700 dark:text-sky-300 hover:underline"
                  >
                    Diagnose in Error Hunter
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="mt-1.5 flex items-baseline gap-1 font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-slate-50">
              <span>{m.formatted}</span>
              {isLinkedHover && (
                <span className="ml-auto font-mono text-[10px] font-medium text-blue-700 dark:text-sky-400">
                  vector linked
                </span>
              )}
            </div>
            {quizCheck?.isCorrect && (
              <div className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {quizCheck.feedbackTitle} {quizCheck.feedbackDetail}
              </div>
            )}
            {deltaInfo && (
              <div
                className={`mt-1 font-mono tabular-nums text-[11px] ${
                  deltaInfo.delta === 0
                    ? 'text-slate-500 dark:text-slate-400'
                    : deltaInfo.delta > 0
                      ? 'text-blue-700 dark:text-sky-400'
                      : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                Δ {deltaInfo.formattedDelta}
              </div>
            )}
          </>
        )}
      </InteractiveCard>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* A. Problem Input Panel */}
      <section className="sci-panel rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Physics Lab
          </h1>

          <div className="flex flex-wrap items-center gap-1.5">
            {BUILT_IN_EXAMPLES.slice(0, 5).map((ex) => (
              <TactileButton
                key={ex.id}
                onClick={() => {
                  setValidationError(null);
                  onLoadExamplePreset(ex);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#070B12] text-slate-700 dark:text-slate-300 hover:border-blue-500/60 hover:text-blue-700 dark:hover:text-sky-300 transition-colors whitespace-nowrap"
              >
                {ex.label}
              </TactileButton>
            ))}
            <select
              aria-label="More physics model examples"
              value=""
              onChange={(e) => {
                const chosen = BUILT_IN_EXAMPLES.find((ex) => ex.id === e.target.value);
                if (chosen) {
                  setValidationError(null);
                  onLoadExamplePreset(chosen);
                }
              }}
              className="px-2 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#070B12] text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-600"
            >
              <option value="" disabled>
                More...
              </option>
              {BUILT_IN_EXAMPLES.slice(5).map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.label} ({ex.topicBadge})
                </option>
              ))}
            </select>
          </div>
        </div>

        <form onSubmit={handleSubmitGenerate} className="space-y-3">
          <div>
            <label htmlFor="physics-problem-input" className="sr-only">
              Physics problem statement
            </label>
            <textarea
              id="physics-problem-input"
              rows={interpretation ? 2 : 3}
              value={promptText}
              onChange={(e) => {
                onPromptTextChange(e.target.value);
                if (validationError) setValidationError(null);
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !isInterpreting) {
                  e.preventDefault();
                  triggerGenerate();
                }
              }}
              placeholder="Describe any physics scenario (e.g., A 5 kg block slides down a frictionless 30° ramp. Find acceleration a.)"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700/90 bg-slate-50/70 dark:bg-[#070B12] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 dark:focus:border-sky-400 transition-colors"
            />
          </div>

          {(validationError || interpretError) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{validationError || interpretError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TactileButton
                type="submit"
                disabled={isInterpreting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-60 text-white dark:text-slate-950 transition-colors whitespace-nowrap shadow-sm"
              >
                {isInterpreting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Modeling...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Model</span>
                  </>
                )}
              </TactileButton>

              <TactileButton
                onClick={() => {
                  setValidationError(null);
                  onClearProblem();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border border-slate-300 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </TactileButton>
            </div>

            {interpretation && (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="save-problem-title" className="sr-only">
                  Title for saved problem
                </label>
                <input
                  id="save-problem-title"
                  type="text"
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  placeholder={interpretation.title}
                  className="w-44 sm:w-52 px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B111C] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
                <TactileButton
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-blue-500/35 bg-blue-500/8 text-blue-700 dark:text-sky-300 hover:bg-blue-500/15 transition-colors whitespace-nowrap"
                >
                  {savedNotice ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </>
                  )}
                </TactileButton>
              </div>
            )}
          </div>
        </form>
      </section>

      {/* AI Interpretation Loading Scanner */}
      {isInterpreting && <ScientificLoader />}

      {/* Empty Workspace State */}
      {!interpretation && !isInterpreting && (
        <section className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/75 dark:bg-[#101826]/70 p-8 text-center space-y-2">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Select a preset above or type a Physics question
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate an interactive free-body diagram, live curves, and guided equations.
          </p>
        </section>
      )}

      {/* Active Model Workspace */}
      {interpretation && parameters && calculation && (
        <>
          {/* Warnings */}
          {( (interpretation.needsClarification && !dismissedClarify) ||
            interpretation.warnings.length > 0 ||
            calculation.warnings.length > 0 ||
            unitWarnings.length > 0 ) && (
            <section
              role="status"
              data-testid="workspace-warnings"
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2 text-xs text-amber-900 dark:text-amber-200"
            >
              {interpretation.needsClarification && !dismissedClarify && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                    <span>
                      Clarify: {interpretation.clarificationQuestion || 'Default SI values applied for omitted variables.'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('physics-problem-input') as HTMLTextAreaElement | null;
                          el?.focus();
                          el?.select();
                        }}
                        className="px-2 py-0.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 font-medium"
                      >
                        Edit Prompt
                      </button>
                      <button
                        type="button"
                        onClick={() => setDismissedClarify(true)}
                        className="px-2 py-0.5 rounded border border-amber-500/30 hover:bg-amber-500/15 font-medium"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                  <form onSubmit={handleClarifySubmit} className="flex flex-wrap items-center gap-2">
                    <label htmlFor="clarify-inline-input" className="sr-only">
                      Reply with missing physics values
                    </label>
                    <input
                      id="clarify-inline-input"
                      type="text"
                      value={clarifyAnswer}
                      onChange={(e) => setClarifyAnswer(e.target.value)}
                      placeholder="Reply with missing value (e.g., m = 4 kg, μ = 0)..."
                      className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-md border border-amber-500/40 bg-white/90 dark:bg-[#070B12] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="submit"
                      disabled={isInterpreting || !clarifyAnswer.trim()}
                      className="px-3 py-1.5 rounded-md font-semibold bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white transition-colors"
                    >
                      Apply &amp; Re-Model
                    </button>
                  </form>
                </div>
              )}
              {interpretation.warnings.map((w, i) => (
                <div key={`w-${i}`}>{w}</div>
              ))}
              {calculation.warnings.map((cw, i) => (
                <div key={`cw-${i}`}>{cw}</div>
              ))}
              {unitWarnings.map((uw, i) => (
                <div key={`uw-${i}`}>Unit check: {uw}</div>
              ))}
              {isUnsupportedEmPrompt && onOpenLabs && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={onOpenLabs}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Open Circuit &amp; E&amp;M Labs</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* B. Interpretation Inspection Header */}
          <section className="sci-panel rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowInterpretationDetails((v) => !v)}
              aria-expanded={showInterpretationDetails}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  {interpretation.title}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-400">·</span>
                <span className="font-medium text-blue-700 dark:text-sky-400">
                  {interpretation.topic}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-400">·</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  {interpretation.problemType}
                </span>
                {interpretMeta?.rerouted && (
                  <span
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-700 dark:text-amber-300 ml-1"
                    title={`Primary model ${interpretMeta.primaryModel} was busy (${interpretMeta.rerouteReason ?? 'fallback'})`}
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>↻ {interpretMeta.modelUsed}</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                <span>{showInterpretationDetails ? 'Hide details' : 'Model details'}</span>
                {showInterpretationDetails ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>

            <AnimatePresence initial={false}>
              {showInterpretationDetails && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden border-t border-slate-100 dark:border-slate-800/80"
                >
                  <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div>
                      <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                        Bodies
                      </h3>
                      <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                        {interpretation.objects.length > 0 ? (
                          interpretation.objects.map((o) => (
                            <li key={o.id}>
                              {o.label}
                              {o.mass ? ` (${o.mass.value} ${o.mass.unit})` : ''}
                            </li>
                          ))
                        ) : (
                          <li>Primary body</li>
                        )}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                        Knowns &amp; Targets
                      </h3>
                      <ul className="space-y-1 font-mono text-slate-600 dark:text-slate-400">
                        {interpretation.knownVariables.map((kv, idx) => (
                          <li key={idx}>
                            {kv.symbol} = {kv.value} {kv.unit}
                          </li>
                        ))}
                        {interpretation.unknownVariables.map((uv, idx) => (
                          <li key={`u-${idx}`} className="text-blue-700 dark:text-sky-400">
                            ? {uv.symbol} ({uv.unit})
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                        Axes
                      </h3>
                      <div className="space-y-1 font-mono text-slate-600 dark:text-slate-400">
                        <p>O: {interpretation.coordinateSystem.origin}</p>
                        <p>x: {interpretation.coordinateSystem.xAxis}</p>
                        <p>y: {interpretation.coordinateSystem.yAxis}</p>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                        Assumptions
                      </h3>
                      <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                        {interpretation.assumptions.slice(0, 3).map((a, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-blue-600 dark:text-sky-400" aria-hidden="true">·</span>
                            <span>{a}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* C & D & E. Main Visualization + Representation Tabs + Variable Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left/Main Stage (8 cols on desktop) */}
            <div className="lg:col-span-8 space-y-4">
              {/* Representation Tabs & Utility Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Model representations"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/75 dark:bg-[#0D1420] border border-slate-200 dark:border-slate-800"
                >
                  {(
                    [
                      { id: 'diagram', label: 'Diagram' },
                      { id: '3d', label: '3D Lab' },
                      { id: 'equations', label: 'Equations' },
                      { id: 'graph', label: 'Graph' },
                      { id: 'steps', label: 'Steps' },
                    ] as { id: WorkspaceTab; label: string }[]
                  ).map((tab) => {
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => {
                          playSound('click');
                          setActiveTab(tab.id);
                        }}
                        className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'text-blue-700 dark:text-sky-300'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="workspace-tab-pill"
                            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                            className="absolute inset-0 rounded-md bg-white dark:bg-[#131C2E] shadow-sm"
                          />
                        )}
                        {tab.id === '3d' && <Box className="relative z-10 w-3.5 h-3.5" aria-hidden="true" />}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <TactileButton
                    aria-pressed={quizMode}
                    onClick={() => setQuizMode((q) => !q)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                      quizMode
                        ? 'border-violet-500/60 bg-violet-500/12 text-violet-700 dark:text-violet-300'
                        : 'border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Quiz Mode</span>
                  </TactileButton>

                  <TactileButton
                    aria-pressed={compareBaseline}
                    onClick={() => setCompareBaseline((c) => !c)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                      compareBaseline && hasBaselineDiff
                        ? 'border-blue-500/60 bg-blue-500/12 text-blue-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    <span>Δ</span>
                  </TactileButton>

                  <TactileButton
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </TactileButton>

                  <TactileButton
                    onClick={handleCopySummary}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    {copiedSummary ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Summary</span>
                      </>
                    )}
                  </TactileButton>

                  <TactileButton
                    onClick={handleDownloadReport}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    title="Download Markdown physics lab report"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Report (.md)</span>
                  </TactileButton>
                </div>
              </div>

              {/* Synchronized Tab Content */}
              <AnimatePresence mode="wait">
                {activeTab === 'diagram' && (
                  <motion.div
                    key="tab-diagram"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <PhysicsDiagram
                      parameters={parameters}
                      calculation={calculation}
                      baselineCalculation={baseCalculation}
                      showBaseline={compareBaseline && hasBaselineDiff}
                      sigFigs={settings.significantFigures}
                      onUpdateParameter={onUpdateParameter}
                      hoveredForceId={hoveredForceId}
                      onHoverForce={setHoveredForceId}
                      hideAnswerHud={
                        quizMode &&
                        calculation.metrics.some((m) => m.isPrimary && !revealedQuizIds[m.id])
                      }
                    />

                    {/* Focused Primary Target Outputs + Collapsible Supporting Quantities */}
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {primaryMetrics.map((m) => renderMetricCard(m))}
                      </div>

                      {supportingMetrics.length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowSupportingMetrics((s) => !s)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-sky-300 transition-colors"
                          >
                            {showSupportingMetrics ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {showSupportingMetrics
                                ? 'Hide supporting quantities'
                                : `Supporting quantities (${supportingMetrics.length})`}
                            </span>
                          </button>

                          <AnimatePresence initial={false}>
                            {showSupportingMetrics && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.18 }}
                                className="overflow-hidden pt-2.5"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {supportingMetrics.map((m) => renderMetricCard(m))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {activeTab === '3d' && (
                  <motion.div
                    key="tab-3d"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <Physics3DViewport
                      mode="mechanics"
                      parameters={parameters}
                      calculation={calculation}
                      heightClass="h-[430px]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {primaryMetrics.map((m) => renderMetricCard(m))}
                    </div>
                  </motion.div>
                )}

                {activeTab === 'equations' && (
                  <motion.div
                    key="tab-equations"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <EquationsTab
                      key={`eq-${problemSessionId}`}
                      interpretation={interpretation}
                      parameters={parameters}
                      calculation={calculation}
                    />
                  </motion.div>
                )}

                {activeTab === 'graph' && (
                  <motion.div
                    key="tab-graph"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <GraphTab
                      key={`gr-${problemSessionId}`}
                      calculation={calculation}
                      baselineCalculation={baseCalculation}
                      compareBaseline={compareBaseline && hasBaselineDiff}
                    />
                  </motion.div>
                )}

                {activeTab === 'steps' && (
                  <motion.div
                    key="tab-steps"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <StepsTab key={`st-${problemSessionId}`} calculation={calculation} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Right Parameter Controls Deck (4 cols on desktop) */}
            <aside className="lg:col-span-4 sci-panel rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800/80">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    Variables
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Drag diagram handles or sliders
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {hasBaselineDiff && (
                    <TactileButton
                      onClick={() => {
                        onPinBaseline();
                        showToast('Baseline pinned for Δ comparison', 'info');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border border-blue-500/40 text-blue-700 dark:text-sky-300 hover:bg-blue-500/10 transition-colors whitespace-nowrap"
                    >
                      <Pin className="w-3 h-3" />
                      <span>Pin Δ</span>
                    </TactileButton>
                  )}
                  <TactileButton
                    onClick={() => {
                      onResetParameters();
                      playSound('simReset');
                      showToast('Variables reset to initial baseline', 'info');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </TactileButton>
                </div>
              </div>

              {controls.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No sliders for unsupported model.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {controls.map((ctrl) => {
                    const value = parameters[ctrl.key] as number;
                    const inputId = `param-${ctrl.key}`;
                    const pct = Math.max(
                      0,
                      Math.min(100, ((value - ctrl.min) / Math.max(1e-6, ctrl.max - ctrl.min)) * 100)
                    );
                    const stepPrecision = (String(ctrl.step).split('.')[1] || '').length;
                    const nudge = (dir: -1 | 1) => {
                      const next = Number((value + dir * ctrl.step).toFixed(Math.max(2, stepPrecision)));
                      const clamped = Math.max(ctrl.min, Math.min(ctrl.max, next));
                      onUpdateParameter(ctrl.key, clamped);
                    };

                    return (
                      <div
                        key={ctrl.key}
                        className="rounded-lg p-2 -mx-2 hover:bg-slate-50/90 dark:hover:bg-slate-800/35 transition-colors space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <label
                            htmlFor={inputId}
                            className="font-medium text-slate-700 dark:text-slate-200"
                          >
                            {ctrl.label}{' '}
                            <span className="font-mono text-blue-700 dark:text-sky-400">
                              ({ctrl.symbol})
                            </span>
                          </label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Decrease ${ctrl.label}`}
                              onClick={() => nudge(-1)}
                              disabled={value <= ctrl.min}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700/80 text-slate-500 hover:text-blue-700 dark:hover:text-sky-300 disabled:opacity-35"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>
                            <input
                              type="number"
                              aria-label={`${ctrl.label} numeric value`}
                              min={ctrl.min}
                              max={ctrl.max}
                              step={ctrl.step}
                              value={value}
                              onChange={(e) => {
                                const num = Number(e.target.value);
                                if (Number.isFinite(num)) {
                                  const clamped = Math.max(ctrl.min, Math.min(ctrl.max, num));
                                  onUpdateParameter(ctrl.key, clamped);
                                }
                              }}
                              className="w-16 px-1.5 py-1 text-right font-mono tabular-nums text-xs rounded border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#070B12] text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-sky-400"
                            />
                            <button
                              type="button"
                              aria-label={`Increase ${ctrl.label}`}
                              onClick={() => nudge(1)}
                              disabled={value >= ctrl.max}
                              className="p-1 rounded border border-slate-200 dark:border-slate-700/80 text-slate-500 hover:text-blue-700 dark:hover:text-sky-300 disabled:opacity-35"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 w-9 text-left pl-0.5">
                              {ctrl.unit}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <input
                            id={inputId}
                            type="range"
                            min={ctrl.min}
                            max={ctrl.max}
                            step={ctrl.step}
                            value={value}
                            onChange={(e) => onUpdateParameter(ctrl.key, Number(e.target.value))}
                            style={{
                              background: `linear-gradient(to right, var(--slider-accent) ${pct}%, var(--slider-track) ${pct}%)`,
                            }}
                            className="w-full physiview-slider"
                          />
                          <div className="flex items-center justify-between px-0.5" aria-hidden="true">
                            {[0, 1, 2, 3, 4].map((tick) => (
                              <span
                                key={tick}
                                className="w-px h-1 bg-slate-300 dark:bg-slate-700"
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact Experiment Trials Recorder */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <FlaskConical className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                    <span>Experiment Trials ({trials.length})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {trials.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={handleExportTrialsCsv}
                          className="px-2 py-1 rounded text-[11px] font-mono border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500"
                          title="Export logged trials to CSV"
                        >
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrials([])}
                          className="px-1.5 py-1 rounded text-[11px] text-slate-400 hover:text-rose-500"
                          title="Clear logged trials"
                        >
                          Clear
                        </button>
                      </>
                    )}
                    <TactileButton
                      onClick={handleLogTrial}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Log Run</span>
                    </TactileButton>
                  </div>
                </div>

                {trials.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Adjust sliders and click Log Run to record a parameter sweep table.
                  </p>
                ) : (
                  <ul className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                    {trials.map((t) => (
                      <li
                        key={t.id}
                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-[#070B12] px-2.5 py-1.5 text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono">
                          <span className="text-slate-500 dark:text-slate-400">Run #{t.runNumber}</span>
                          <span className="font-bold text-blue-700 dark:text-sky-400">
                            {t.primaryMetricValue}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-600 dark:text-slate-300 truncate">
                          {t.parameterSummary}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>

          {/* F & G. AI Insights + Socratic Tutor + Progressive Hints */}
          <AITutorPanel
            key={`tutor-${problemSessionId}`}
            problemPrompt={promptText}
            interpretation={interpretation}
            parameters={parameters}
            baselineParameters={baseParameters}
            calculation={calculation}
            explanationLevel={settings.explanationLevel}
            modelId={settings.modelId}
            activeTab={activeTab}
            recentMistakes={recentMistakes}
            onHintRevealed={onHintRevealed}
          />

          {/* H. Error Hunter */}
          <ErrorHunterPanel
            key={`eh-${problemSessionId}`}
            problemPrompt={promptText}
            interpretation={interpretation}
            parameters={parameters}
            calculation={calculation}
            modelId={settings.modelId}
            recentMistakes={recentMistakes}
            onErrorCheckCompleted={onErrorCheckCompleted}
            onMistakeLogged={(mistakeSummary, correctionHint) => {
              onMistakeLogged?.({
                source: 'error_hunter',
                topic: interpretation.topic,
                title: interpretation.title,
                mistakeSummary,
                correctionHint,
              });
            }}
            prefillWork={errorHunterPrefill}
          />
        </>
      )}
    </div>
  );
}
