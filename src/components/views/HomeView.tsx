import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  Compass,
  Cpu,
  GraduationCap,
} from 'lucide-react';
import { BUILT_IN_EXAMPLES, type BuiltInExample } from '../../physics/examples';
import type {
  ActivityStats,
  PhysicsModelType,
  SavedProblem,
  SolutionHistoryItem,
} from '../../physics/types';
import { TactileButton, VisualMediaFrame } from '../TactileButton';
import { InteractiveCard, MetricCounter, SectionReveal } from '../ui/DesignPrimitives';
import type { AppView } from '../TopNav';

interface HomeViewProps {
  savedProblems: SavedProblem[];
  recentSolutions: SolutionHistoryItem[];
  stats: ActivityStats;
  onStartNewProblem: () => void;
  onSelectExample: (example: BuiltInExample) => void;
  onOpenSaved: (item: SavedProblem) => void;
  onOpenRecent: (item: SolutionHistoryItem) => void;
  onNavigate: (view: AppView) => void;
}

function MiniSchematic({ modelType }: { modelType: PhysicsModelType }) {
  switch (modelType) {
    case 'inclined_plane':
      return (
        <svg viewBox="0 0 80 46" className="w-16 h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" aria-hidden="true">
          <polygon points="10,38 70,38 10,12" className="fill-slate-200/70 dark:fill-slate-800/80 stroke-slate-600 dark:stroke-slate-400" strokeWidth="1.5" />
          <g className="transition-transform duration-300 ease-out group-hover:translate-x-1.5 group-hover:translate-y-0.5">
            <rect x="28" y="13" width="12" height="12" rx="1.5" transform="rotate(23 34 19)" className="fill-white dark:fill-[#0D1420] stroke-blue-700 dark:stroke-sky-400" strokeWidth="1.5" />
            <line x1="34" y1="19" x2="34" y2="36" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.5" />
          </g>
        </svg>
      );
    case 'projectile_motion':
      return (
        <svg viewBox="0 0 80 46" className="w-16 h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" aria-hidden="true">
          <line x1="8" y1="38" x2="72" y2="38" className="stroke-slate-500 dark:stroke-slate-400" strokeWidth="1.5" />
          <path d="M 12 38 Q 40 4 68 38" fill="none" className="stroke-blue-700 dark:stroke-sky-400" strokeWidth="1.75" strokeDasharray="3 2" />
          <circle cx="40" cy="21" r="3.5" className="fill-blue-700 dark:fill-sky-400 transition-transform duration-300 ease-out group-hover:translate-x-2.5 group-hover:translate-y-1.5" />
        </svg>
      );
    case 'circular_motion':
      return (
        <svg viewBox="0 0 80 46" className="w-16 h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" aria-hidden="true">
          <circle cx="40" cy="23" r="15" fill="none" className="stroke-slate-500 dark:stroke-slate-400" strokeWidth="1.5" strokeDasharray="3 2" />
          <g className="origin-[40px_23px] transition-transform duration-500 ease-out group-hover:-rotate-45">
            <line x1="40" y1="23" x2="55" y2="23" className="stroke-blue-700 dark:stroke-sky-400" strokeWidth="1.5" />
            <circle cx="55" cy="23" r="3.5" className="fill-blue-700 dark:fill-sky-400" />
          </g>
        </svg>
      );
    case 'momentum_impulse':
      return (
        <svg viewBox="0 0 80 46" className="w-16 h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" aria-hidden="true">
          <line x1="8" y1="36" x2="72" y2="36" className="stroke-slate-500 dark:stroke-slate-400" strokeWidth="1.5" />
          <rect x="16" y="20" width="14" height="14" rx="1.5" className="fill-white dark:fill-[#0D1420] stroke-blue-700 dark:stroke-sky-400 transition-transform duration-300 group-hover:translate-x-1.5" strokeWidth="1.5" />
          <rect x="48" y="20" width="14" height="14" rx="1.5" className="fill-white dark:fill-[#0D1420] stroke-violet-600 dark:stroke-violet-400 transition-transform duration-300 group-hover:translate-x-1.5" strokeWidth="1.5" />
          <line x1="30" y1="27" x2="43" y2="27" className="stroke-blue-700 dark:stroke-sky-400" strokeWidth="1.5" />
        </svg>
      );
    case 'energy_work':
      return (
        <svg viewBox="0 0 80 46" className="w-16 h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" aria-hidden="true">
          <line x1="8" y1="38" x2="72" y2="38" className="stroke-slate-500 dark:stroke-slate-400" strokeWidth="1.5" />
          <rect x="24" y="14" width="14" height="14" rx="1.5" className="fill-white dark:fill-[#0D1420] stroke-emerald-700 dark:stroke-emerald-400 transition-transform duration-300 group-hover:translate-x-1.5" strokeWidth="1.5" />
          <line x1="38" y1="21" x2="62" y2="12" className="stroke-emerald-700 dark:stroke-emerald-400" strokeWidth="1.75" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 46" className="w-16 h-10 shrink-0 transition-transform duration-200 group-hover:scale-105" aria-hidden="true">
          <line x1="8" y1="36" x2="72" y2="36" className="stroke-slate-500 dark:stroke-slate-400" strokeWidth="1.5" />
          <rect x="26" y="20" width="18" height="14" rx="1.5" className="fill-white dark:fill-[#0D1420] stroke-blue-700 dark:stroke-sky-400 transition-transform duration-300 group-hover:translate-x-2" strokeWidth="1.5" />
          <line x1="44" y1="27" x2="66" y2="27" className="stroke-emerald-700 dark:stroke-emerald-400" strokeWidth="1.75" />
        </svg>
      );
  }
}

export function HomeView({
  savedProblems,
  recentSolutions,
  stats,
  onStartNewProblem,
  onSelectExample,
  onOpenSaved,
  onOpenRecent,
  onNavigate,
}: HomeViewProps) {
  const topicCount = Object.keys(stats.topicsExplored).length;
  const [heroTilt, setHeroTilt] = useState({ rx: 0, ry: 0, hovered: false });

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-7 space-y-8">
      {/* Visual Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-5 py-2">
          <div className="space-y-3.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-blue-700 dark:text-sky-400">
              Classical Mechanics · 3D Optical Bench · E&amp;M Circuits · Socratic AI
            </div>
            <h1
              className="font-display text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.06]"
              style={{ textWrap: 'balance' }}
            >
              See Physics <em className="italic font-semibold text-blue-700 dark:text-sky-400">in Motion</em>.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Turn written physics problems into interactive 2D/3D force rigs, synchronized curves, live circuits, and guided derivations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <TactileButton
              onClick={onStartNewProblem}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 shadow-sm"
            >
              <Compass className="w-4 h-4" />
              <span>Open Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </TactileButton>
            <TactileButton
              onClick={() => onNavigate('labs')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-cyan-500/45 bg-cyan-500/10 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-500/18"
            >
              <Cpu className="w-4 h-4" />
              <span>Circuit &amp; E&amp;M Labs</span>
            </TactileButton>
            <TactileButton
              onClick={() => onNavigate('study')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#0D1420] text-slate-800 dark:text-slate-100 hover:border-blue-500/60"
            >
              <BookOpen className="w-4 h-4 text-blue-700 dark:text-sky-400" />
              <span>Study Labs</span>
            </TactileButton>
            <TactileButton
              onClick={() => onNavigate('quiz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-violet-500/35 bg-violet-500/8 text-violet-700 dark:text-violet-300 hover:bg-violet-500/15"
            >
              <GraduationCap className="w-4 h-4" />
              <span>Quiz</span>
            </TactileButton>
          </div>

          {/* Animated Real-Data Stats */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800/80">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Attempted
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                <MetricCounter value={stats.problemsAttempted} />
              </div>
            </div>
            <div className="sm:border-l sm:border-slate-200/80 sm:dark:border-slate-800/80 sm:pl-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Solved
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                <MetricCounter value={stats.problemsSolvedCorrectly} />
              </div>
            </div>
            <div className="sm:border-l sm:border-slate-200/80 sm:dark:border-slate-800/80 sm:pl-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Topics Mastered
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-blue-700 dark:text-sky-400 mt-0.5">
                <MetricCounter value={topicCount} suffix="/7" />
              </div>
            </div>
          </div>
        </div>

        {/* Preserved Visual Lab Showcase Image with Optical Parallax & Trajectory Reticle */}
        <div
          className="lg:col-span-6"
          style={{ perspective: 900 }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width - 0.5;
            const ny = (e.clientY - rect.top) / rect.height - 0.5;
            setHeroTilt({ rx: -ny * 4, ry: nx * 4, hovered: true });
          }}
          onMouseLeave={() => setHeroTilt({ rx: 0, ry: 0, hovered: false })}
        >
          <motion.div
            animate={{
              rotateX: heroTilt.rx,
              rotateY: heroTilt.ry,
            }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="h-full rounded-xl border border-slate-200 dark:border-slate-800/90 bg-slate-900 overflow-hidden relative min-h-[250px] shadow-sm"
          >
            <div
              className={`w-full h-full transition-transform duration-500 ease-out ${
                heroTilt.hovered ? 'scale-[1.03]' : 'scale-100'
              }`}
            >
              <VisualMediaFrame
                src="/src/assets/images/hero_physics_lab_1795881138250.jpg"
                alt="Interactive physics apparatus with parabolic trajectory and inclined plane force vectors"
                className="w-full h-full object-cover lg:h-full"
                fallbackLabel="F_net = m a"
              />
            </div>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-slate-950/20" />

            {/* Subtle Instrument Calibration Corner Reticles */}
            <svg
              viewBox="0 0 400 220"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
              aria-hidden="true"
            >
              <path d="M 16 28 L 16 16 L 28 16" fill="none" stroke="rgba(56,189,248,0.6)" strokeWidth="1.2" />
              <path d="M 372 16 L 384 16 L 384 28" fill="none" stroke="rgba(56,189,248,0.6)" strokeWidth="1.2" />
              <path d="M 16 192 L 16 204 L 28 204" fill="none" stroke="rgba(56,189,248,0.6)" strokeWidth="1.2" />
              <path d="M 372 204 L 384 204 L 384 192" fill="none" stroke="rgba(56,189,248,0.6)" strokeWidth="1.2" />
            </svg>

            <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-3 text-xs font-mono text-slate-200">
              <span>SI Deterministic Physics Engine</span>
              <span className="text-sky-300">2D Vectors · 3D Lab · Circuits</span>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="sci-rule-divider" aria-hidden="true" />

      {/* 8 Compact Cursor-Interactive Model Cards */}
      <SectionReveal className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Interactive Models
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            8 Presets · 7 Physics Engines
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {BUILT_IN_EXAMPLES.map((ex, i) => {
            const givens = ex.presetInterpretation.knownVariables
              .slice(0, 2)
              .map((kv) => `${kv.symbol}=${kv.value}${kv.unit ? kv.unit : ''}`)
              .join(' · ');
            return (
              <motion.button
                key={ex.id}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.985 }}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28, delay: Math.min(i * 0.02, 0.14) }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                }}
                onClick={() => onSelectExample(ex)}
                className="sci-panel interactive-spotlight text-left rounded-xl hover:border-blue-500/60 dark:hover:border-sky-400/60 hover:shadow-md p-3.5 flex flex-col justify-between gap-3 group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-blue-700 dark:text-sky-400 truncate">
                      {ex.topicBadge}
                    </div>
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {ex.label}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                      {givens}
                    </div>
                  </div>
                  <MiniSchematic modelType={ex.presetInterpretation.problemType} />
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-slate-800 dark:text-sky-300 truncate">
                    → {ex.expectedSummary}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 dark:group-hover:text-sky-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </SectionReveal>

      <div className="sci-rule-divider" aria-hidden="true" />

      {/* Compact Recent & Saved Quick Access */}
      <SectionReveal delay={0.05} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Clock className="w-4 h-4 text-blue-700 dark:text-sky-400" aria-hidden="true" />
              <span>Recent</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="text-xs font-medium text-blue-700 dark:text-sky-400 hover:underline"
            >
              Review All
            </button>
          </div>

          {recentSolutions.length === 0 ? (
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 py-2">
              Select any model above to begin.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentSolutions.slice(0, 3).map((item) => (
                <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onOpenRecent(item)}
                    className="w-full text-left flex items-center justify-between gap-3 hover:text-blue-700 dark:hover:text-sky-300 group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.primaryResultText}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 dark:group-hover:text-sky-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </InteractiveCard>

        <InteractiveCard className="sci-panel rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Bookmark className="w-4 h-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
              <span>Saved</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="text-xs font-medium text-blue-700 dark:text-sky-400 hover:underline"
            >
              Manage
            </button>
          </div>

          {savedProblems.length === 0 ? (
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 py-2">
              Bookmark models inside Workspace.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {savedProblems.slice(0, 3).map((item) => (
                <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onOpenSaved(item)}
                    className="w-full text-left flex items-center justify-between gap-3 hover:text-blue-700 dark:hover:text-sky-300 group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.topic}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 dark:group-hover:text-sky-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </InteractiveCard>
      </SectionReveal>
    </div>
  );
}

