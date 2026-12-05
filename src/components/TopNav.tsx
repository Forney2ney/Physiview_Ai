import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Compass,
  Cpu,
  GraduationCap,
  Home,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { TactileButton } from './TactileButton';
import { playSound } from '../services/sound';

export type AppView =
  | 'home'
  | 'study'
  | 'labs'
  | 'quiz'
  | 'workspace'
  | 'progress'
  | 'settings';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewProblem: () => void;
}

const NAV_LINKS: { id: AppView; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'study', label: 'Study', Icon: BookOpen },
  { id: 'labs', label: 'Labs', Icon: Cpu },
  { id: 'quiz', label: 'Quiz', Icon: GraduationCap },
  { id: 'progress', label: 'Progress', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export function TopNav({ activeView, onNavigate, onNewProblem }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    playSound('click');
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 dark:border-slate-800/90 bg-white/92 dark:bg-[#070B12]/92 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line editorial wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 dark:focus-visible:outline-sky-400 rounded-md group"
        >
          <Logo className="w-6 h-6 shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            PhysiView AI
          </span>
        </button>

        {/* Zone 2: Clean typographic nav links with spring underline */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
          {NAV_LINKS.map((item) => {
            const isActive = activeView === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 dark:focus-visible:outline-sky-400 group ${
                  isActive
                    ? 'text-blue-700 dark:text-sky-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-transform duration-150 group-hover:-translate-y-0.5 ${
                    isActive ? 'text-blue-700 dark:text-sky-400' : 'opacity-70 group-hover:opacity-100'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                    className="absolute inset-x-0 -bottom-[11px] h-[2px] bg-blue-700 dark:bg-sky-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Drawer Button */}
        <div className="flex items-center gap-2 shrink-0">
          <TactileButton
            onClick={() => {
              setMobileOpen(false);
              onNewProblem();
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
              activeView === 'workspace'
                ? 'bg-slate-900 dark:bg-sky-400 text-white dark:text-slate-950 shadow-sm'
                : 'bg-blue-700 hover:bg-blue-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 shadow-sm'
            }`}
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Workspace</span>
          </TactileButton>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Navigation Drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Mobile navigation"
            className="lg:hidden overflow-hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] px-4 py-3 flex flex-col gap-1"
          >
            <button
              type="button"
              onClick={() => handleSelect('workspace')}
              className={`w-full flex items-center gap-2 text-left px-3 py-2.5 rounded-md text-sm font-medium ${
                activeView === 'workspace'
                  ? 'bg-blue-50 dark:bg-sky-500/10 text-blue-700 dark:text-sky-300'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Workspace</span>
            </button>
            {NAV_LINKS.map((item) => {
              const isActive = activeView === item.id;
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center gap-2 text-left px-3 py-2.5 rounded-md text-sm font-medium ${
                    isActive
                      ? 'bg-blue-50 dark:bg-sky-500/10 text-blue-700 dark:text-sky-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
