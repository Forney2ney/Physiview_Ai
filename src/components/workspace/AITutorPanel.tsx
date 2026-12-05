import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HelpCircle, Lightbulb, MessageSquare, RefreshCw, Send } from 'lucide-react';
import type {
  ExplanationLevel,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsParameters,
  TutorMessage,
} from '../../physics/types';
import { askTutorAPI } from '../../services/api';
import { playSound } from '../../services/sound';
import { StreamRevealText, TactileButton } from '../TactileButton';
import { InteractiveCard } from '../ui/DesignPrimitives';

interface AITutorPanelProps {
  problemPrompt: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  baselineParameters?: PhysicsParameters | null;
  calculation: PhysicsCalculationResult;
  explanationLevel: ExplanationLevel;
  modelId: string;
  activeTab?: string;
  recentMistakes?: string[];
  onHintRevealed: () => void;
}

const STAGE_LABELS: Record<number, string> = {
  1: 'Conceptual',
  2: 'Equation',
  3: 'Substitution',
  4: 'Full Solution',
};

function getSampleQuestions(modelType: PhysicsParameters['modelType']): string[] {
  switch (modelType) {
    case 'projectile_motion':
      return [
        'Why is horizontal speed constant?',
        'Is total velocity zero at the peak?',
        'Why does 45° maximize range on level ground?',
      ];
    case 'newtons_second_law':
      return [
        'How does an upward pull angle reduce friction?',
        'Why subtract friction before dividing by mass?',
        'When does static friction hold the block still?',
      ];
    case 'constant_acceleration':
      return [
        'Why is ½at² used instead of v_f · t?',
        'What does the area under the v-t graph represent?',
        'How does negative acceleration affect displacement?',
      ];
    case 'energy_work':
      return [
        'Why does only F cos(θ) perform mechanical work?',
        'When does total mechanical energy stay conserved?',
        'What happens when applied force exceeds 90°?',
      ];
    case 'momentum_impulse':
      return [
        'Why is momentum conserved even when ΔKE < 0?',
        'How does restitution e change rebound speeds?',
        'How are impulse J and average force related?',
      ];
    case 'circular_motion':
      return [
        'Why is there acceleration when speed is constant?',
        'Does centripetal force do work on the object?',
        'How does doubling v change required F_c?',
      ];
    default:
      return [
        'Why does mass cancel out without friction?',
        'Why sin(θ) instead of cos(θ) along the slope?',
        'How does μ change net acceleration?',
      ];
  }
}

export function AITutorPanel({
  problemPrompt,
  interpretation,
  parameters,
  baselineParameters,
  calculation,
  explanationLevel,
  modelId,
  activeTab,
  recentMistakes,
  onHintRevealed,
}: AITutorPanelProps) {
  const [hintsShown, setHintsShown] = useState(0);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedRequest, setLastFailedRequest] = useState<{
    question: string;
    revealFullSolution: boolean;
  } | null>(null);

  const availableHints =
    interpretation.hints.length > 0
      ? interpretation.hints
      : [
          'List all acting forces or kinematic variables first.',
          'Align orthogonal axes along the direction of motion.',
          'Apply F = ma or conservation equations to isolate the unknown.',
        ];
  const sampleQuestions = getSampleQuestions(parameters.modelType);
  const hasRevealedSolution = messages.some((m) => (m.workedSolution?.length ?? 0) > 0);

  const handleRevealHint = () => {
    if (hintsShown < availableHints.length) {
      setHintsShown((c) => c + 1);
      playSound('notify');
      onHintRevealed();
    }
  };

  const sendTutorQuestion = async (
    promptQuestion: string,
    appendStudentMsg: boolean,
    revealFullSolution = false
  ) => {
    const trimmed = promptQuestion.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLastFailedRequest(null);

    const conversationHistory = messages
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    if (appendStudentMsg) {
      const studentMsg: TutorMessage = {
        id: `msg-${Date.now()}-s`,
        role: 'student',
        content: trimmed,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, studentMsg]);
      setQuestion('');
    }
    setLoading(true);

    try {
      const res = await askTutorAPI({
        problemPrompt,
        interpretation,
        parameters,
        baselineParameters,
        calculation,
        question: trimmed,
        explanationLevel,
        modelId,
        activeTab,
        revealFullSolution,
        conversationHistory,
        recentMistakes: recentMistakes?.slice(0, 4),
      });
      const tutorMsg: TutorMessage = {
        id: `msg-${Date.now()}-t`,
        role: 'tutor',
        content: res.reply,
        followUpQuestion: res.followUpQuestion,
        hintStage: res.hintStage,
        workedSolution: res.workedSolution,
        aiMeta: res.aiMeta,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, tutorMsg]);
      playSound('notify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI tutor.');
      setLastFailedRequest({ question: trimmed, revealFullSolution });
    } finally {
      setLoading(false);
    }
  };

  const handleAskTutor = (e: React.FormEvent) => {
    e.preventDefault();
    void sendTutorQuestion(question, true, false);
  };

  const handleRevealFullSolution = () => {
    if (loading) return;
    onHintRevealed();
    void sendTutorQuestion(
      'Walk me through the complete step-by-step worked solution for this active scenario.',
      true,
      true
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Physical Insights & Progressive Hints */}
      <div className="space-y-4">
        <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-blue-700 dark:text-sky-400" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Physical Insights
              </h3>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {interpretation.insights.physicalSituation || interpretation.summary}
          </p>

          {interpretation.insights.whyEquationsApply.length > 0 && (
            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
              {interpretation.insights.whyEquationsApply.slice(0, 3).map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-blue-700 dark:text-sky-400 shrink-0" aria-hidden="true">→</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {interpretation.insights.commonMisconceptions.length > 0 && (
            <div className="rounded-md bg-amber-500/8 border border-amber-500/25 p-2.5">
              <div className="text-[11px] font-mono font-semibold text-amber-800 dark:text-amber-300 mb-1">
                Watch Out
              </div>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {interpretation.insights.commonMisconceptions.slice(0, 2).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="font-mono text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true">!</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </InteractiveCard>

        {/* Progressive Hints */}
        <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Guided Hints
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {hintsShown}/{availableHints.length}
            </span>
          </div>

          {hintsShown === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Step-by-step clues without revealing the final number.
            </p>
          ) : (
            <ol className="space-y-2">
              <AnimatePresence initial={false}>
                {availableHints.slice(0, hintsShown).map((hint, idx) => (
                  <motion.li
                    key={idx}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-md bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <span className="font-mono font-semibold text-violet-600 dark:text-violet-400 mr-2">
                      #{idx + 1}
                    </span>
                    {hint}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          )}

          <TactileButton
            onClick={handleRevealHint}
            disabled={hintsShown >= availableHints.length}
            className="w-full sm:w-auto px-3.5 py-2 rounded-md text-xs font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-45 disabled:cursor-not-allowed text-white transition-colors"
          >
            {hintsShown >= availableHints.length ? 'All Hints Shown' : 'Next Hint'}
          </TactileButton>
        </InteractiveCard>
      </div>

      {/* Socratic Follow-Up Tutor Chat */}
      <InteractiveCard className="sci-panel rounded-xl p-4 flex flex-col justify-between min-h-[340px]">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-700 dark:text-sky-400" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Socratic AI Tutor
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {!hasRevealedSolution && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRevealFullSolution}
                  className="text-[11px] font-mono px-2 py-0.5 rounded border border-violet-500/35 bg-violet-500/8 text-violet-700 dark:text-violet-300 hover:bg-violet-500/15 disabled:opacity-45 transition-colors"
                >
                  Show Full Solution
                </button>
              )}
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 capitalize">
                {explanationLevel}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
            {messages.length === 0 && !loading ? (
              <div className="rounded-md border border-dashed border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
                <p className="font-mono text-[11px]">Ask about a vector, angle, or equation:</p>
                <div className="flex flex-wrap gap-1.5">
                  {sampleQuestions.map((sample) => (
                    <TactileButton
                      key={sample}
                      onClick={() => setQuestion(sample)}
                      className="text-left px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#070B12] hover:border-blue-500/50 hover:bg-blue-50/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                    >
                      {sample}
                    </TactileButton>
                  ))}
                </div>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {messages.map((msg, idx) => {
                  const isNewestTutor =
                    msg.role === 'tutor' && idx === messages.length - 1;
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className={`rounded-md p-3 text-xs leading-relaxed ${
                        msg.role === 'student'
                          ? 'bg-blue-500/10 border border-blue-500/25 text-slate-900 dark:text-slate-100 ml-6'
                          : 'bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 mr-4'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {msg.role === 'student' ? 'You' : 'PhysiView Tutor'}
                          </span>
                          {msg.role === 'tutor' && msg.hintStage && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-sky-300">
                              Stage {msg.hintStage}/4 · {STAGE_LABELS[msg.hintStage] ?? 'Hint'}
                            </span>
                          )}
                        </div>
                        {msg.aiMeta?.rerouted && (
                          <span
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-700 dark:text-amber-300"
                            title={`Primary model ${msg.aiMeta.primaryModel} was busy (${msg.aiMeta.rerouteReason ?? 'fallback'})`}
                          >
                            <RefreshCw className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>↻ {msg.aiMeta.modelUsed}</span>
                          </span>
                        )}
                      </div>

                      <p>
                        {msg.role === 'tutor' ? (
                          <StreamRevealText text={msg.content} animate={isNewestTutor} />
                        ) : (
                          msg.content
                        )}
                      </p>

                      {msg.workedSolution && msg.workedSolution.length > 0 && (
                        <ol className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-300 list-decimal list-inside">
                          {msg.workedSolution.map((step, stepIdx) => (
                            <li key={stepIdx}>{step}</li>
                          ))}
                        </ol>
                      )}

                      {msg.followUpQuestion && (
                        <motion.p
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: isNewestTutor ? 0.35 : 0, duration: 0.22 }}
                          className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 font-medium text-blue-700 dark:text-sky-300"
                        >
                          ? {msg.followUpQuestion}
                        </motion.p>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}

            {loading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-md p-3 mr-4 bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400"
              >
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-sky-400"
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                      transition={{
                        duration: 0.8,
                        repeat: Infinity,
                        delay: dot * 0.14,
                      }}
                    />
                  ))}
                </div>
                <span className="font-mono text-[11px]">Routing &amp; reasoning...</span>
              </motion.div>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          {error && (
            <div role="alert" className="flex items-center justify-between gap-2 text-xs text-rose-600 dark:text-rose-400">
              <span>{error}</span>
              {lastFailedRequest && (
                <button
                  type="button"
                  onClick={() =>
                    void sendTutorQuestion(
                      lastFailedRequest.question,
                      false,
                      lastFailedRequest.revealFullSolution
                    )
                  }
                  className="font-semibold underline shrink-0 hover:text-rose-500"
                >
                  Retry
                </button>
              )}
            </div>
          )}
          <form onSubmit={handleAskTutor} className="flex items-center gap-2">
            <label htmlFor="tutor-question-input" className="sr-only">
              Ask the Socratic Physics tutor
            </label>
            <input
              id="tutor-question-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask why an equation applies..."
              className="flex-1 min-w-0 px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
            <TactileButton
              type="submit"
              disabled={loading || question.trim().length < 2}
              aria-label="Send question to AI tutor"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 transition-colors shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{loading ? '...' : 'Ask'}</span>
            </TactileButton>
          </form>
        </div>
      </InteractiveCard>
    </div>
  );
}
