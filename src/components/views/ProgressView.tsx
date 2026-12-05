import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3, Compass, Sparkles, Trash2 } from 'lucide-react';
import { BUILT_IN_EXAMPLES, type BuiltInExample } from '../../physics/examples';
import type {
  ActivityStats,
  DiagnosticMistakeEntry,
  LessonProgressRecord,
  SavedProblem,
} from '../../physics/types';
import { DEFAULT_LESSON_PROGRESS } from '../../services/storage';
import { TactileButton } from '../TactileButton';
import { InteractiveCard, MetricCounter, SectionReveal } from '../ui/DesignPrimitives';

interface ProgressViewProps {
  stats: ActivityStats;
  savedProblems: SavedProblem[];
  lessonProgress?: LessonProgressRecord;
  mistakes?: DiagnosticMistakeEntry[];
  onClearMistakes?: () => void;
  onStartNewProblem: () => void;
  onSelectExample: (example: BuiltInExample) => void;
}

const SUGGESTED_EXAMPLES = [
  { topic: 'Newtonian Mechanics', example: BUILT_IN_EXAMPLES[0] },
  { topic: '2D Kinematics & Projectile Motion', example: BUILT_IN_EXAMPLES[1] },
  { topic: '1D Kinematics', example: BUILT_IN_EXAMPLES[3] },
  { topic: 'Work, Energy & Power', example: BUILT_IN_EXAMPLES[5] },
  { topic: 'Momentum & Collisions', example: BUILT_IN_EXAMPLES[6] },
  { topic: 'Uniform Circular Motion', example: BUILT_IN_EXAMPLES[7] },
];

export function ProgressView({
  stats,
  savedProblems,
  lessonProgress = DEFAULT_LESSON_PROGRESS,
  mistakes = [],
  onClearMistakes,
  onStartNewProblem,
  onSelectExample,
}: ProgressViewProps) {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const check = () => setIsDark(document.documentElement.classList.contains('dark'));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const topicEntries = Object.entries(stats.topicsExplored);
  const chartData = topicEntries.map(([topic, count]) => ({
    topic: topic.length > 18 ? `${topic.slice(0, 16)}…` : topic,
    fullTopic: topic,
    sessions: count,
  }));

  const unexploredSuggestions = SUGGESTED_EXAMPLES.filter(
    (s) => !(s.topic in stats.topicsExplored)
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-blue-700 dark:text-sky-400" aria-hidden="true" />
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              Progress
            </h1>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Session activity · Quiz mastery · Diagnostic history
            </p>
          </div>
        </div>
        <TactileButton
          onClick={onStartNewProblem}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs sm:text-sm font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors"
        >
          <Compass className="w-4 h-4" />
          <span>Open Workspace</span>
        </TactileButton>
      </div>

      {/* Real Activity Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <InteractiveCard className="sci-panel rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Problems Modeled</div>
          <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-slate-100">
            <MetricCounter value={stats.problemsAttempted} />
          </div>
        </InteractiveCard>
        <InteractiveCard className="sci-panel rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Quizzes Solved</div>
          <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-emerald-700 dark:text-emerald-400">
            <MetricCounter value={stats.problemsSolvedCorrectly} />
          </div>
        </InteractiveCard>
        <InteractiveCard className="sci-panel rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Guided Labs</div>
          <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-cyan-700 dark:text-cyan-400">
            {lessonProgress.completedLessonIds.length}/4
          </div>
        </InteractiveCard>
        <InteractiveCard className="sci-panel rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Saved</div>
          <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-blue-700 dark:text-sky-400">
            <MetricCounter value={savedProblems.length} />
          </div>
        </InteractiveCard>
        <InteractiveCard className="sci-panel rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Hints Used</div>
          <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-violet-700 dark:text-violet-400">
            <MetricCounter value={stats.hintsRequested} />
          </div>
        </InteractiveCard>
        <InteractiveCard className="sci-panel rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Error Checks</div>
          <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-slate-100">
            <MetricCounter value={stats.errorChecksRun} />
          </div>
        </InteractiveCard>
      </div>

      <SectionReveal className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Topics Explored & Distribution Chart */}
        <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Topics Explored
            </h2>
            <span className="font-mono text-xs text-blue-700 dark:text-sky-400">
              {topicEntries.length}/7 active
            </span>
          </div>

          {topicEntries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
              <Sparkles className="w-5 h-5 text-blue-700 dark:text-sky-400 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No sessions recorded yet. Open a preset or solve a question in Workspace to track your physics topics.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? 'rgba(148,163,184,0.14)' : 'rgba(30,64,175,0.08)'}
                    />
                    <XAxis dataKey="topic" stroke="#64748B" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} stroke="#64748B" tick={{ fontSize: 10 }} />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(29, 78, 216, 0.06)' }}
                      contentStyle={{
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: isDark ? '#1E293B' : '#CBD5E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: isDark ? '#F1F5F9' : '#0F172A',
                      }}
                    />
                    <Bar
                      dataKey="sessions"
                      name="Sessions"
                      fill={isDark ? '#38BDF8' : '#1D4ED8'}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={48}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <ul className="space-y-2.5">
                {topicEntries.map(([topic, count]) => {
                  const maxSessions = Math.max(1, ...topicEntries.map(([, c]) => c));
                  const pct = Math.round((count / maxSessions) * 100);
                  return (
                    <li
                      key={topic}
                      className="space-y-1 text-xs border-b border-slate-100 dark:border-slate-800/80 pb-2 last:border-0"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-800 dark:text-slate-200">{topic}</span>
                        <span className="font-mono text-blue-700 dark:text-sky-400 tabular-nums">
                          {count}×
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-slate-100 dark:bg-slate-800/90 overflow-hidden">
                        <div
                          className="h-full bg-blue-600/80 dark:bg-sky-400/80 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {unexploredSuggestions.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Recommended Next Topics
              </h3>
              <div className="flex flex-wrap gap-2">
                {unexploredSuggestions.map((item) => (
                  <TactileButton
                    key={item.topic}
                    onClick={() => onSelectExample(item.example)}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#070B12] text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500/60 hover:text-blue-700 dark:hover:text-sky-300 transition-colors"
                  >
                    {item.example.label}
                  </TactileButton>
                ))}
              </div>
            </div>
          )}
        </InteractiveCard>

        {/* Recent Activity Log */}
        <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Activity Feed
          </h2>
          {stats.recentEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recent quizzes, models, error checks, and hints will appear here chronologically.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {stats.recentEvents.slice(0, 10).map((ev) => (
                <li key={ev.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {ev.label}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 truncate">{ev.topic}</div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </InteractiveCard>
      </SectionReveal>

      {/* Diagnostic Mistake Review Log */}
      <InteractiveCard className="sci-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Diagnostic Review Log
            </h2>
          </div>
          {mistakes.length > 0 && onClearMistakes && (
            <button
              type="button"
              onClick={onClearMistakes}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-500 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Log</span>
            </button>
          )}
        </div>

        {mistakes.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Misconceptions flagged by Quiz checks or Error Hunter will appear here for targeted review.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {mistakes.slice(0, 8).map((m) => (
              <li key={m.id} className="py-3 first:pt-0 last:pb-0 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {m.title} · <span className="text-amber-700 dark:text-amber-300">{m.topic}</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    {m.source.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-rose-700 dark:text-rose-300 font-medium">{m.mistakeSummary}</p>
                <p className="text-slate-600 dark:text-slate-400">{m.correctionHint}</p>
              </li>
            ))}
          </ul>
        )}
      </InteractiveCard>
    </div>
  );
}
