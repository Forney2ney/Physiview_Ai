import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Flame,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { evaluateStudentAnswer, type QuizCheckResult } from '../../physics/quiz';
import {
  buildQuizDeck,
  createParametricVariation,
  type QuizQuestionItem,
} from '../../physics/quizBank';
import type { DiagnosticMistakeEntry, PhysicsModelType } from '../../physics/types';
import { playSound } from '../../services/sound';
import { PhysicsDiagram } from '../diagrams/PhysicsDiagram';
import { TactileButton } from '../TactileButton';
import { InteractiveCard } from '../ui/DesignPrimitives';

interface QuizViewProps {
  initialTopicFilter?: Exclude<PhysicsModelType, 'unsupported'> | 'all';
  sigFigs: number;
  onQuizSolvedCorrectly: (label: string, topic: string) => void;
  onMistakeLogged?: (entry: Omit<DiagnosticMistakeEntry, 'id' | 'timestamp'>) => void;
  onOpenInWorkspace: (item: QuizQuestionItem) => void;
}

const FILTER_OPTIONS: Array<{
  id: Exclude<PhysicsModelType, 'unsupported'> | 'all';
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'inclined_plane', label: 'Incline' },
  { id: 'projectile_motion', label: 'Projectile' },
  { id: 'newtons_second_law', label: 'Forces' },
  { id: 'constant_acceleration', label: '1D Motion' },
  { id: 'energy_work', label: 'Energy' },
  { id: 'momentum_impulse', label: 'Momentum' },
  { id: 'circular_motion', label: 'Circular' },
];

export function QuizView({
  initialTopicFilter = 'all',
  sigFigs,
  onQuizSolvedCorrectly,
  onMistakeLogged,
  onOpenInWorkspace,
}: QuizViewProps) {
  const baseDeck = useMemo(() => buildQuizDeck(sigFigs), [sigFigs]);
  const [topicFilter, setTopicFilter] = useState<Exclude<PhysicsModelType, 'unsupported'> | 'all'>(
    initialTopicFilter
  );
  const [questionIdx, setQuestionIdx] = useState(0);
  const [variationSeed, setVariationSeed] = useState(0);

  const [numericAnswer, setNumericAnswer] = useState('');
  const [numericResult, setNumericResult] = useState<QuizCheckResult | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missedItems, setMissedItems] = useState<QuizQuestionItem[]>([]);
  const [showSummary, setShowSummary] = useState(false);

  const filteredDeck = useMemo(() => {
    if (topicFilter === 'all') return baseDeck;
    return baseDeck.filter((q) => q.modelType === topicFilter);
  }, [baseDeck, topicFilter]);

  const deckLen = Math.max(1, filteredDeck.length);
  const currentPosition = questionIdx % deckLen;
  const activeBase = filteredDeck[currentPosition] ?? baseDeck[0];
  const activeQuestion = useMemo(() => {
    if (variationSeed === 0) return activeBase;
    return createParametricVariation(activeBase, variationSeed, sigFigs);
  }, [activeBase, sigFigs, variationSeed]);

  const resetCurrentInputs = () => {
    setNumericAnswer('');
    setNumericResult(null);
    setSelectedOption(null);
    setRevealed(false);
  };

  const handleFilterChange = (nextFilter: Exclude<PhysicsModelType, 'unsupported'> | 'all') => {
    playSound('click');
    setTopicFilter(nextFilter);
    setQuestionIdx(0);
    setVariationSeed(0);
    setShowSummary(false);
    resetCurrentInputs();
  };

  const handleNext = () => {
    if (currentPosition === deckLen - 1 && attempts > 0) {
      playSound('complete');
      setShowSummary(true);
      return;
    }
    setQuestionIdx((i) => (i + 1) % deckLen);
    setVariationSeed(0);
    resetCurrentInputs();
  };

  const handleRestartDeck = () => {
    setQuestionIdx(0);
    setVariationSeed(0);
    setScore(0);
    setAttempts(0);
    setStreak(0);
    setBestStreak(0);
    setMissedItems([]);
    setShowSummary(false);
    resetCurrentInputs();
  };

  const handleNewNumbers = () => {
    setVariationSeed((s) => s + 1);
    resetCurrentInputs();
  };

  const handleSubmitNumeric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuestion.targetMetric) return;
    const val = Number(numericAnswer.trim());
    if (!numericAnswer.trim() || !Number.isFinite(val)) return;

    const alreadySolved = numericResult?.isCorrect;
    const res = evaluateStudentAnswer(
      activeQuestion.targetMetric,
      val,
      activeQuestion.parameters,
      activeQuestion.calculation
    );
    setNumericResult(res);
    if (!alreadySolved) {
      setAttempts((a) => a + 1);
      if (res.isCorrect) {
        playSound('quizCorrect');
        setScore((s) => s + 1);
        setStreak((st) => {
          const next = st + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
        setRevealed(true);
        onQuizSolvedCorrectly(activeQuestion.title, activeQuestion.topic);
      } else {
        playSound('quizIncorrect');
        setStreak(0);
        setMissedItems((prev) =>
          prev.some((q) => q.id === activeQuestion.id) ? prev : [...prev, activeQuestion]
        );
        onMistakeLogged?.({
          source: 'quiz',
          topic: activeQuestion.topic,
          title: activeQuestion.title,
          mistakeSummary: `Submitted ${val} ${activeQuestion.targetMetric.unit} for ${activeQuestion.symbolTarget}`,
          correctionHint: res.feedbackDetail,
        });
      }
    }
  };

  const handleSelectConceptOption = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    setAttempts((a) => a + 1);
    const isCorrect = idx === activeQuestion.correctOptionIndex;
    if (isCorrect) {
      playSound('quizCorrect');
      setScore((s) => s + 1);
      setStreak((st) => {
        const next = st + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
      onQuizSolvedCorrectly(activeQuestion.title, activeQuestion.topic);
    } else {
      playSound('quizIncorrect');
      setStreak(0);
      setMissedItems((prev) =>
        prev.some((q) => q.id === activeQuestion.id) ? prev : [...prev, activeQuestion]
      );
      onMistakeLogged?.({
        source: 'quiz',
        topic: activeQuestion.topic,
        title: activeQuestion.title,
        mistakeSummary: `Selected "${activeQuestion.options?.[idx] ?? ''}"`,
        correctionHint: activeQuestion.conceptExplanation || 'Inspect the free-body diagram in Workspace.',
      });
    }
  };

  const accuracy = attempts > 0 ? Math.round((score / attempts) * 100) : 100;
  const progressPct = Math.round(((currentPosition + 1) / deckLen) * 100);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header + Score Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <GraduationCap className="w-6 h-6 text-violet-600 dark:text-violet-400" aria-hidden="true" />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              Physics Quiz Lab
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-xs sm:text-sm tabular-nums">
          <motion.div
            key={`streak-${streak}`}
            initial={streak > 0 ? { scale: 1.15 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold"
          >
            <Flame className="w-4 h-4" aria-hidden="true" />
            <span>Streak: {streak}</span>
          </motion.div>
          <div className="text-slate-700 dark:text-slate-100">
            Score: <span className="font-bold text-blue-700 dark:text-sky-400">{score}/{attempts}</span>
          </div>
          <div className="text-slate-500 dark:text-slate-400">
            {accuracy}%
          </div>
          {attempts > 0 && !showSummary && (
            <TactileButton
              onClick={() => setShowSummary(true)}
              className="px-2.5 py-1 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-500"
            >
              Summary
            </TactileButton>
          )}
        </div>
      </div>

      {/* Topic Filter Tabs & Deck Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Quiz topic filter"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/75 dark:bg-[#0D1420] border border-slate-200 dark:border-slate-800 w-fit"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = topicFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleFilterChange(opt.id)}
                className={`relative px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'text-blue-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="quiz-filter-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-white dark:bg-[#131C2E] shadow-sm"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 min-w-[180px]">
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Question {currentPosition + 1} of {deckLen}
          </span>
          <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <motion.div
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="h-full bg-violet-600 dark:bg-violet-400"
            />
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
      {showSummary ? (
        <motion.section
          key="quiz-summary"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          className="sci-panel rounded-xl p-6 sm:p-8 max-w-2xl mx-auto space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-500/12 text-blue-700 dark:text-sky-400">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Quiz Session Summary
              </h2>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                Topic Filter: {FILTER_OPTIONS.find((f) => f.id === topicFilter)?.label}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1524] p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Score</div>
              <div className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {score}/{attempts}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1524] p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Accuracy</div>
              <div className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {accuracy}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1524] p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Best Streak</div>
              <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {bestStreak}
              </div>
            </div>
          </div>

          {missedItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Review Missed Questions in Interactive Lab
              </div>
              <div className="flex flex-wrap gap-2">
                {missedItems.map((item) => (
                  <TactileButton
                    key={item.id}
                    onClick={() => onOpenInWorkspace(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>{item.title}</span>
                  </TactileButton>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <TactileButton
              onClick={() => setShowSummary(false)}
              className="px-4 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Return to Question
            </TactileButton>
            <TactileButton
              onClick={handleRestartDeck}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Quiz</span>
            </TactileButton>
          </div>
        </motion.section>
      ) : (
        /* Two-Zone Split Stage */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Traditional College-Physics Diagram Stage */}
          <div className="lg:col-span-7">
            <PhysicsDiagram
              key={`quiz-diag-${activeQuestion.id}`}
              parameters={activeQuestion.parameters}
              calculation={activeQuestion.calculation}
              sigFigs={sigFigs}
              compact
              hideAnswerHud={
                activeQuestion.kind === 'numeric' && !revealed && !numericResult?.isCorrect
              }
            />
          </div>

          {/* Interactive Challenge Deck */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeQuestion.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-blue-700 dark:text-sky-400">
                      {activeQuestion.kind === 'numeric' ? 'Numerical Prediction' : 'Vector & Concept'} ·{' '}
                      {currentPosition + 1}/{deckLen}
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {activeQuestion.title}
                    </h2>
                  </div>

                  {activeQuestion.kind === 'numeric' && (
                    <TactileButton
                      onClick={handleNewNumbers}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-blue-500 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>New Values</span>
                    </TactileButton>
                  )}
                </div>

                {/* Symbolic Givens Row */}
                <div className="rounded-md bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800/80 px-3 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-slate-800 dark:text-slate-200">
                  {activeQuestion.givenChips.map((chip, idx) => (
                    <span key={chip} className="inline-flex items-center gap-2">
                      {idx > 0 && <span className="text-slate-400" aria-hidden="true">·</span>}
                      <span>{chip}</span>
                    </span>
                  ))}
                </div>

                {/* Prompt + Target Symbol */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {activeQuestion.questionPrompt}
                  </span>
                  <span className="font-mono text-sm font-bold text-violet-700 dark:text-violet-400 shrink-0">
                    {activeQuestion.symbolTarget}
                  </span>
                </div>

                {activeQuestion.kind === 'numeric' ? (
                  <form onSubmit={handleSubmitNumeric} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <label htmlFor="quiz-numeric-input" className="sr-only">
                        Enter numerical answer
                      </label>
                      <input
                        id="quiz-numeric-input"
                        type="number"
                        step="any"
                        value={numericAnswer}
                        onChange={(e) => setNumericAnswer(e.target.value)}
                        placeholder={`Enter ${activeQuestion.targetMetric?.unit || 'value'}`}
                        className="flex-1 min-w-0 px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0B111C] text-slate-900 dark:text-white focus:outline-none focus:border-violet-600"
                      />
                      <TactileButton
                        type="submit"
                        className="px-4 py-2 rounded-md text-xs sm:text-sm font-semibold bg-violet-600 hover:bg-violet-500 text-white whitespace-nowrap"
                      >
                        Check
                      </TactileButton>
                      <TactileButton
                        onClick={() => setRevealed(true)}
                        className="px-3 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        Reveal
                      </TactileButton>
                    </div>

                    {(numericResult || revealed) && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`rounded-md border p-3 text-xs space-y-1.5 ${
                          numericResult?.isCorrect
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            {numericResult?.isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <XCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                            )}
                            <span>
                              {numericResult
                                ? numericResult.feedbackTitle
                                : `Answer: ${activeQuestion.targetMetric?.formatted}`}
                            </span>
                          </span>
                          {revealed && (
                            <span className="font-mono font-bold">
                              {activeQuestion.targetMetric?.formatted}
                            </span>
                          )}
                        </div>
                        {numericResult && (
                          <p className="leading-snug text-slate-700 dark:text-slate-200">{numericResult.feedbackDetail}</p>
                        )}
                      </motion.div>
                    )}
                  </form>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      {activeQuestion.options?.map((opt, idx) => {
                        const chosen = selectedOption === idx;
                        const isRight = idx === activeQuestion.correctOptionIndex;
                        const showOutcome = selectedOption !== null;
                        let cls =
                          'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0D1524] text-slate-800 dark:text-slate-100 hover:border-blue-500';
                        if (showOutcome && isRight) {
                          cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold';
                        } else if (showOutcome && chosen && !isRight) {
                          cls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300';
                        }

                        return (
                          <TactileButton
                            key={opt}
                            onClick={() => handleSelectConceptOption(idx)}
                            className={`px-3 py-2.5 rounded-md border font-mono text-xs text-center transition-colors ${cls}`}
                          >
                            {opt}
                          </TactileButton>
                        );
                      })}
                    </div>

                    {selectedOption !== null && activeQuestion.conceptExplanation && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`rounded-md border p-3 text-xs ${
                          selectedOption === activeQuestion.correctOptionIndex
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                            : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        {activeQuestion.conceptExplanation}
                      </motion.div>
                    )}
                  </div>
                )}

                {/* Footer Controls */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  <TactileButton
                    onClick={() => onOpenInWorkspace(activeQuestion)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-blue-500 whitespace-nowrap"
                  >
                    <Compass className="w-3.5 h-3.5 text-blue-700 dark:text-sky-400" />
                    <span>Inspect in Lab</span>
                  </TactileButton>

                  <TactileButton
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 whitespace-nowrap"
                  >
                    <span>{currentPosition === deckLen - 1 && attempts > 0 ? 'Finish Round' : 'Next'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </TactileButton>
                </div>
              </InteractiveCard>
            </motion.div>
          </AnimatePresence>
        </div>
      )}
      </AnimatePresence>
    </div>
  );
}
