import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  Clock,
  Copy,
  Edit2,
  FlaskConical,
  GraduationCap,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BUILT_IN_EXAMPLES, type BuiltInExample } from '../../physics/examples';
import { STUDY_TOPIC_CATALOG } from '../../physics/studyCatalog';
import type {
  ActivityStats,
  DiagnosticMistakeEntry,
  LessonProgressRecord,
  PhysicsModelType,
  SavedProblem,
  SolutionHistoryItem,
} from '../../physics/types';
import { playSound } from '../../services/sound';
import { DEFAULT_LESSON_PROGRESS } from '../../services/storage';
import { MathTex } from '../MathTex';
import { GuidedLessonPlayer } from '../study/GuidedLessonPlayer';
import { TactileButton, VisualMediaFrame } from '../TactileButton';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { InteractiveCard } from '../ui/DesignPrimitives';
import { useToast } from '../ui/ToastContext';

interface StudyViewProps {
  stats: ActivityStats;
  savedProblems: SavedProblem[];
  recentSolutions: SolutionHistoryItem[];
  lessonProgress?: LessonProgressRecord;
  mistakes?: DiagnosticMistakeEntry[];
  onUpdateLessonProgress?: (next: LessonProgressRecord) => void;
  onSelectExample: (example: BuiltInExample) => void;
  onStartTopicQuiz: (modelType: Exclude<PhysicsModelType, 'unsupported'>) => void;
  onOpenSaved: (item: SavedProblem) => void;
  onRenameSaved: (id: string, newTitle: string) => void;
  onDeleteSaved: (id: string) => void;
  onOpenRecent: (item: SolutionHistoryItem) => void;
  onDeleteRecent: (id: string) => void;
}

type StudyTab = 'explore' | 'lessons' | 'review';

export function StudyView({
  stats,
  savedProblems,
  recentSolutions,
  lessonProgress = DEFAULT_LESSON_PROGRESS,
  mistakes = [],
  onUpdateLessonProgress,
  onSelectExample,
  onStartTopicQuiz,
  onOpenSaved,
  onRenameSaved,
  onDeleteSaved,
  onOpenRecent,
  onDeleteRecent,
}: StudyViewProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<StudyTab>('explore');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [copiedTopicId, setCopiedTopicId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: 'saved'; id: string; title: string }
    | { kind: 'recent'; id: string; title: string }
    | null
  >(null);

  const q = query.trim().toLowerCase();
  const filteredSaved = savedProblems.filter(
    (p) =>
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.topic.toLowerCase().includes(q)
  );
  const filteredRecent = recentSolutions.filter(
    (s) =>
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.topic.toLowerCase().includes(q)
  );

  const studiedTopicCount = Object.keys(stats.topicsExplored).length;
  const masteryPct = Math.min(100, Math.round((studiedTopicCount / 7) * 100));

  const commitRename = (id: string) => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      onRenameSaved(id, trimmed);
      showToast(`Renamed to "${trimmed}"`, 'success');
    }
    setEditingId(null);
  };

  const handleCopyFormula = async (id: string, title: string, latex: string) => {
    try {
      await navigator.clipboard.writeText(latex);
    } catch {
      // Clipboard fallback ignored
    }
    playSound('notify');
    setCopiedTopicId(id);
    showToast(`Copied ${title} formula`, 'info');
    setTimeout(() => setCopiedTopicId((cur) => (cur === id ? null : cur)), 1800);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Compact Visual Banner with Topic Progress Bar */}
      <section className="sci-panel rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-sky-400">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Study Mode · Formulas &amp; Past Review</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              Master Principles or Revisit Past Models
            </h1>
            <div className="space-y-1.5 max-w-md pt-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <span>Curriculum Coverage</span>
                <span className="text-blue-700 dark:text-sky-400">
                  {studiedTopicCount}/7 topics · {stats.problemsSolvedCorrectly} solved
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${masteryPct}%` }}
                  transition={{ type: 'spring', stiffness: 280, damping: 30 }}
                  className="h-full bg-blue-600 dark:bg-sky-400"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Study mode sections"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'explore'}
                onClick={() => {
                  playSound('click');
                  setTab('explore');
                }}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === 'explore'
                    ? 'text-blue-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab === 'explore' && (
                  <motion.span
                    layoutId="study-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-white dark:bg-[#152238] shadow-sm"
                  />
                )}
                <FlaskConical className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">Explore Topics (7)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'lessons'}
                onClick={() => {
                  playSound('click');
                  setTab('lessons');
                }}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === 'lessons'
                    ? 'text-blue-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab === 'lessons' && (
                  <motion.span
                    layoutId="study-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-white dark:bg-[#152238] shadow-sm"
                  />
                )}
                <Sparkles className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">
                  Guided Labs ({lessonProgress.completedLessonIds.length}/4)
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'review'}
                onClick={() => {
                  playSound('click');
                  setTab('review');
                }}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === 'review'
                    ? 'text-blue-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab === 'review' && (
                  <motion.span
                    layoutId="study-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-white dark:bg-[#152238] shadow-sm"
                  />
                )}
                <Clock className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">Review Past ({recentSolutions.length + savedProblems.length})</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[150px] lg:min-h-[175px] bg-slate-900">
          <VisualMediaFrame
            src="/src/assets/images/study_quiz_apparatus_1795881140200.jpg"
            alt="Precision brass calipers, protractor, and coordinate compass for physics study"
            className="w-full h-full object-cover"
            fallbackLabel="ΣF = ma · ΔE = W"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/10 dark:from-[#101826]/75 via-transparent to-transparent" />
        </div>
      </section>

      <AnimatePresence mode="wait">
        {tab === 'explore' ? (
          <motion.section
            key="study-explore"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
          >
            {STUDY_TOPIC_CATALOG.map((card, index) => {
              const linkedExample =
                BUILT_IN_EXAMPLES.find((e) => e.id === card.exampleId) ?? BUILT_IN_EXAMPLES[0];
              const sessions = stats.topicsExplored[linkedExample.presetInterpretation.topic] ?? 0;
              const topicMistakeCount = mistakes.filter((m) => {
                const t = m.topic.toLowerCase();
                return (
                  t === linkedExample.presetInterpretation.topic.toLowerCase() ||
                  t.includes(card.title.split(' ')[0].toLowerCase())
                );
              }).length;
              const isCopied = copiedTopicId === card.id;

              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(index * 0.03, 0.18) }}
                >
                  <InteractiveCard className="group h-full sci-panel rounded-xl hover:border-blue-500/45 overflow-hidden flex flex-col justify-between transition-colors">
                    <div>
                      {/* Visual Image Header */}
                      <div className="relative h-36 bg-slate-900 overflow-hidden">
                        <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-105">
                          <VisualMediaFrame
                            src={card.imageUrl}
                            alt={card.title}
                            className="w-full h-full object-cover"
                            fallbackLabel={card.symbolTag}
                          />
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                      <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2">
                        <div>
                          <div className="font-mono text-[11px] text-sky-300">
                            {card.symbolTag}
                          </div>
                          <h2 className="font-display text-base font-bold text-white">
                            {card.title}
                          </h2>
                        </div>
                        <div className="text-right space-y-0.5">
                          {topicMistakeCount > 0 && (
                            <div className="font-mono text-[10px] text-amber-300">
                              {topicMistakeCount} review note{topicMistakeCount > 1 ? 's' : ''}
                            </div>
                          )}
                          {sessions > 0 && (
                            <div className="font-mono text-[11px] text-emerald-300">
                              {sessions}× studied
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Streamlined: Single Primary Law + Key Rules + 1 Watch Out */}
                    <div className="p-4 space-y-3">
                      <div className="relative rounded-md bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 px-3 py-2 pr-9 text-slate-900 dark:text-slate-100 overflow-x-auto">
                        <MathTex latex={card.primaryLatex} />
                        <button
                          type="button"
                          onClick={() => handleCopyFormula(card.id, card.title, card.primaryLatex)}
                          aria-label={`Copy ${card.title} formula`}
                          title="Copy formula LaTeX"
                          className="absolute right-2 top-2 p-1 rounded text-slate-400 hover:text-blue-700 dark:hover:text-sky-300"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <ul className="space-y-1 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {card.keyRules.map((rule) => (
                          <li key={rule} className="flex items-center gap-2">
                            <span className="text-blue-700 dark:text-sky-400" aria-hidden="true">→</span>
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/8 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300 overflow-x-auto">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <MathTex latex={card.trapEquation} />
                      </div>
                    </div>
                  </div>

                  {/* Tactile Actions */}
                  <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <TactileButton
                      onClick={() => onStartTopicQuiz(card.modelType)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-violet-500/35 bg-violet-500/8 text-violet-700 dark:text-violet-300 hover:bg-violet-500/15 whitespace-nowrap"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Quiz Topic</span>
                    </TactileButton>

                    <TactileButton
                      onClick={() => onSelectExample(linkedExample)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 whitespace-nowrap"
                    >
                      <span>Open Lab</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </TactileButton>
                  </div>
                </InteractiveCard>
              </motion.div>
            );
          })}
          </motion.section>
        ) : tab === 'lessons' ? (
          <motion.section
            key="study-lessons"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <GuidedLessonPlayer
              lessonProgress={lessonProgress}
              onUpdateLessonProgress={onUpdateLessonProgress}
              onOpenModelTypeInWorkspace={(modelType) => {
                const match =
                  BUILT_IN_EXAMPLES.find(
                    (ex) => ex.presetInterpretation.problemType === modelType
                  ) ?? BUILT_IN_EXAMPLES[0];
                onSelectExample(match);
              }}
            />
          </motion.section>
        ) : (
          <motion.section
            key="study-review"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            {/* Search filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {filteredSaved.length} Saved · {filteredRecent.length} Recent Sessions
              </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="study-review-search" className="sr-only">
                Search past problems
              </label>
              <input
                id="study-review-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by title or topic..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Saved Bookmarks */}
            <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Bookmark className="w-4 h-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                <span>Saved Workspaces</span>
              </div>

              {filteredSaved.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  No saved problems yet. Bookmark any model from Workspace.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredSaved.map((item) => (
                    <li key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        {editingId === item.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              aria-label="Rename saved problem"
                              className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-blue-600 bg-slate-50 dark:bg-[#0B111C] text-slate-900 dark:text-slate-100 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitRename(item.id)}
                              aria-label="Confirm rename"
                              className="p-1 rounded bg-blue-700 text-white"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel rename"
                              className="p-1 rounded border border-slate-300 dark:border-slate-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              {item.topic} · {new Date(item.updatedAt).toLocaleDateString()}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditTitle(item.title);
                          }}
                          aria-label={`Rename ${item.title}`}
                          className="p-1.5 rounded text-slate-400 hover:text-blue-700 dark:hover:text-sky-300"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({ kind: 'saved', id: item.id, title: item.title })
                          }
                          aria-label={`Delete ${item.title}`}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <TactileButton
                          onClick={() => onOpenSaved(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950"
                        >
                          <span>Open</span>
                          <ArrowRight className="w-3 h-3" />
                        </TactileButton>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </InteractiveCard>

            {/* Past Session History */}
            <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Clock className="w-4 h-4 text-blue-700 dark:text-sky-400" aria-hidden="true" />
                <span>Past Sessions</span>
              </div>

              {filteredRecent.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  No past sessions yet. Open any topic to start recording.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredRecent.map((item) => (
                    <li key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] font-mono text-blue-700 dark:text-sky-400 truncate">
                          {item.primaryResultText}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({ kind: 'recent', id: item.id, title: item.title })
                          }
                          aria-label={`Remove ${item.title}`}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <TactileButton
                          onClick={() => onOpenRecent(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-slate-900 dark:bg-[#131C2E] hover:bg-slate-800 dark:hover:bg-slate-700 text-white"
                        >
                          <span>Review</span>
                          <ArrowRight className="w-3 h-3" />
                        </TactileButton>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </InteractiveCard>
          </div>
          </motion.section>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.kind === 'saved' ? 'Delete Saved Problem?' : 'Remove Session Entry?'}
        description={
          pendingDelete
            ? `Remove "${pendingDelete.title}" from your local library? This cannot be undone.`
            : ''
        }
        confirmLabel="Remove"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === 'saved') {
            onDeleteSaved(pendingDelete.id);
          } else {
            onDeleteRecent(pendingDelete.id);
          }
          showToast(`Removed "${pendingDelete.title}"`, 'info');
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
