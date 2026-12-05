import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';
import { calculatePhysicsModel, getVariableControls } from '../../physics/engine';
import { GUIDED_LESSONS, type GuidedLessonStep } from '../../physics/lessons';
import { computeMetricDelta } from '../../physics/quiz';
import type { LessonProgressRecord, PhysicsParameters } from '../../physics/types';
import { playSound } from '../../services/sound';
import { DEFAULT_LESSON_PROGRESS } from '../../services/storage';
import { PhysicsDiagram } from '../diagrams/PhysicsDiagram';
import { MathTex } from '../MathTex';
import { TactileButton } from '../TactileButton';
import { InteractiveCard } from '../ui/DesignPrimitives';

interface GuidedLessonPlayerProps {
  lessonProgress?: LessonProgressRecord;
  onUpdateLessonProgress?: (next: LessonProgressRecord) => void;
  onOpenModelTypeInWorkspace: (modelType: GuidedLessonStep['modelType']) => void;
}

export function GuidedLessonPlayer({
  lessonProgress = DEFAULT_LESSON_PROGRESS,
  onUpdateLessonProgress,
  onOpenModelTypeInWorkspace,
}: GuidedLessonPlayerProps) {
  const [activeLessonId, setActiveLessonId] = useState<string>(GUIDED_LESSONS[0].id);
  const activeLesson =
    GUIDED_LESSONS.find((l) => l.id === activeLessonId) ?? GUIDED_LESSONS[0];

  const [lessonParams, setLessonParams] = useState<Record<string, PhysicsParameters>>(() => {
    const map: Record<string, PhysicsParameters> = {};
    for (const lesson of GUIDED_LESSONS) {
      map[lesson.id] = { ...lesson.baselineParameters };
    }
    return map;
  });

  const savedAnswers = lessonProgress.quizAnswersByLesson[activeLesson.id] ?? {};
  const selectedPredict = typeof savedAnswers.predict === 'number' ? savedAnswers.predict : null;
  const selectedFollowUp = typeof savedAnswers.followUp === 'number' ? savedAnswers.followUp : null;

  const params = lessonParams[activeLesson.id] ?? activeLesson.baselineParameters;
  const baselineParams = activeLesson.baselineParameters;

  const calculation = useMemo(() => calculatePhysicsModel(params, 3), [params]);
  const baselineCalculation = useMemo(
    () => calculatePhysicsModel(baselineParams, 3),
    [baselineParams]
  );

  const controls = getVariableControls(params.modelType);
  const primaryCtrl =
    controls.find((c) => c.key === activeLesson.targetControlKey) ?? controls[0];
  const secondaryCtrl = controls.find((c) => c.key !== primaryCtrl?.key) ?? null;

  const goalReached = activeLesson.targetGoal.check(params);
  const isLessonComplete =
    selectedPredict === activeLesson.correctPredictIndex &&
    goalReached &&
    selectedFollowUp === activeLesson.correctFollowUpIndex;

  useEffect(() => {
    if (!onUpdateLessonProgress || !isLessonComplete) return;
    if (lessonProgress.completedLessonIds.includes(activeLesson.id)) return;
    onUpdateLessonProgress({
      ...lessonProgress,
      completedLessonIds: [...lessonProgress.completedLessonIds, activeLesson.id],
    });
  }, [activeLesson.id, isLessonComplete, lessonProgress, onUpdateLessonProgress]);

  const setAnswer = (kind: 'predict' | 'followUp', idx: number) => {
    if (!onUpdateLessonProgress) return;
    const prevLessonAnswers = lessonProgress.quizAnswersByLesson[activeLesson.id] ?? {};
    onUpdateLessonProgress({
      ...lessonProgress,
      quizAnswersByLesson: {
        ...lessonProgress.quizAnswersByLesson,
        [activeLesson.id]: {
          ...prevLessonAnswers,
          [kind]: idx,
        },
      },
    });
  };

  const updateLessonParam = (key: keyof PhysicsParameters, val: number) => {
    setLessonParams((prev) => ({
      ...prev,
      [activeLesson.id]: {
        ...(prev[activeLesson.id] ?? activeLesson.baselineParameters),
        [key]: val,
      },
    }));
  };

  const resetLesson = () => {
    playSound('simReset');
    setLessonParams((prev) => ({
      ...prev,
      [activeLesson.id]: { ...activeLesson.baselineParameters },
    }));
  };

  return (
    <div className="space-y-5" data-testid="guided-lesson-player">
      {/* Lesson Selector Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {GUIDED_LESSONS.map((lesson, idx) => {
          const active = lesson.id === activeLesson.id;
          const ans = lessonProgress.quizAnswersByLesson[lesson.id] ?? {};
          const pDone = ans.predict === lesson.correctPredictIndex;
          const fDone = ans.followUp === lesson.correctFollowUpIndex;
          const gDone = lesson.targetGoal.check(lessonParams[lesson.id] ?? lesson.baselineParameters);
          const completed =
            lessonProgress.completedLessonIds.includes(lesson.id) || (pDone && fDone && gDone);

          return (
            <TactileButton
              key={lesson.id}
              onClick={() => {
                playSound('click');
                setActiveLessonId(lesson.id);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                active
                  ? 'border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] text-slate-700 dark:text-slate-300 hover:border-blue-400'
              }`}
            >
              <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
              <span>{lesson.title}</span>
              {completed && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
            </TactileButton>
          );
        })}
      </div>

      {/* Main Guided Inquiry Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Interactive Apparatus & Deltas */}
        <div className="lg:col-span-7 space-y-4">
          <div className="sci-panel rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-blue-700 dark:text-sky-400">
                  Interactive Apparatus
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {activeLesson.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeLesson.subtitle}
                </p>
              </div>
              <TactileButton
                onClick={() => onOpenModelTypeInWorkspace(activeLesson.modelType)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950"
              >
                <span>Open Full Lab</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </TactileButton>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 px-3.5 py-2 overflow-x-auto">
              <MathTex latex={activeLesson.primaryLatex} />
            </div>

            <PhysicsDiagram
              parameters={params}
              calculation={calculation}
              baselineCalculation={baselineCalculation}
              showBaseline
              compact
              onUpdateParameter={updateLessonParam}
            />

            {/* Live Primary Output & Δ Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {calculation.metrics
                .filter((m) => m.isPrimary)
                .slice(0, 3)
                .map((m) => {
                  const baseM = baselineCalculation.metrics.find((bm) => bm.id === m.id);
                  const delta = computeMetricDelta(m, baseM);
                  return (
                    <div
                      key={m.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070B12] px-3 py-2"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">{m.label}</span>
                        <span className="font-mono text-blue-700 dark:text-sky-400">{m.symbol}</span>
                      </div>
                      <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                        {m.formatted}
                      </div>
                      {delta && delta.delta !== 0 && (
                        <div className="font-mono text-[10px] text-amber-600 dark:text-amber-400">
                          Δ {delta.formattedDelta}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Right: 4-Stage Scientific Inquiry Progression */}
        <div className="lg:col-span-5 space-y-4">
          {/* Stage 1: Predict */}
          <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-violet-700 dark:text-violet-400">
              <Lightbulb className="w-4 h-4" />
              <span>1 · PREDICT BEFORE TESTING</span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
              {activeLesson.predictQuestion}
            </p>
            <div className="space-y-1.5">
              {activeLesson.predictOptions.map((opt, idx) => {
                const chosen = selectedPredict === idx;
                const isCorrect = idx === activeLesson.correctPredictIndex;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setAnswer('predict', idx);
                      playSound(isCorrect ? 'quizCorrect' : 'quizIncorrect');
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs border flex items-center justify-between gap-2 transition-colors ${
                      chosen
                        ? isCorrect
                          ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-semibold'
                          : 'border-rose-500/60 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-400 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{opt}</span>
                    {chosen &&
                      (isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      ))}
                  </button>
                );
              })}
            </div>
            {selectedPredict !== null && (
              <div className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 rounded-md bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 p-2.5">
                {activeLesson.predictExplanation}
              </div>
            )}
          </InteractiveCard>

          {/* Stage 2: Experiment & Goal Check */}
          <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                <FlaskConical className="w-4 h-4" />
                <span>2 · LIVE EXPERIMENT</span>
              </div>
              <button
                type="button"
                onClick={resetLesson}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 hover:text-blue-700 dark:hover:text-sky-300"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {activeLesson.experimentPrompt}
            </p>

            {[primaryCtrl, secondaryCtrl]
              .filter((c): c is NonNullable<typeof primaryCtrl> => Boolean(c))
              .map((ctrl) => {
                const val = params[ctrl.key] as number;
                const pct = Math.max(
                  0,
                  Math.min(100, ((val - ctrl.min) / Math.max(1e-6, ctrl.max - ctrl.min)) * 100)
                );
                return (
                  <div key={ctrl.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {ctrl.label} ({ctrl.symbol})
                      </span>
                      <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                        {val} {ctrl.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      aria-label={`Lesson ${ctrl.label}`}
                      value={val}
                      onChange={(e) => updateLessonParam(ctrl.key, Number(e.target.value))}
                      className="w-full physiview-slider"
                      style={{
                        background: `linear-gradient(to right, var(--slider-accent) ${pct}%, var(--slider-track) ${pct}%)`,
                      }}
                    />
                  </div>
                );
              })}

            <div
              className={`rounded-lg px-3 py-2 text-xs font-mono flex items-center gap-2 border ${
                goalReached
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B12] text-slate-600 dark:text-slate-400'
              }`}
            >
              <Target className="w-4 h-4 shrink-0" />
              <span>
                {goalReached ? `Goal Verified: ${activeLesson.targetGoal.label}` : activeLesson.targetGoal.label}
              </span>
            </div>
          </InteractiveCard>

          {/* Stage 3 & 4: Follow-Up Synthesis Check */}
          <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
            <div className="text-xs font-mono font-semibold text-blue-700 dark:text-sky-400">
              3 · SYNTHESIS CHECK
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
              {activeLesson.followUpQuestion}
            </p>
            <div className="space-y-1.5">
              {activeLesson.followUpOptions.map((opt, idx) => {
                const chosen = selectedFollowUp === idx;
                const isCorrect = idx === activeLesson.correctFollowUpIndex;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setAnswer('followUp', idx);
                      playSound(isCorrect ? 'complete' : 'quizIncorrect');
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs border flex items-center justify-between gap-2 transition-colors ${
                      chosen
                        ? isCorrect
                          ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-semibold'
                          : 'border-rose-500/60 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-400 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{opt}</span>
                    {chosen &&
                      (isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      ))}
                  </button>
                );
              })}
            </div>

            {selectedFollowUp !== null && (
              <div className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 rounded-md bg-blue-50/60 dark:bg-sky-500/10 border border-blue-500/30 p-2.5">
                <strong>Takeaway:</strong> {activeLesson.conceptTakeaway}
              </div>
            )}

            {isLessonComplete && (
              <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 pt-1">
                ✓ Guided Experiment Mastered
              </div>
            )}
          </InteractiveCard>
        </div>
      </div>
    </div>
  );
}
