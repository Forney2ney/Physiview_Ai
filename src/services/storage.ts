import type {
  ActivityStats,
  AppSettings,
  DiagnosticMistakeEntry,
  LessonProgressRecord,
  SavedProblem,
  SolutionHistoryItem,
} from '../physics/types';

const KEYS = {
  SAVED: 'physiview_saved_problems_v1',
  HISTORY: 'physiview_solution_history_v1',
  STATS: 'physiview_activity_stats_v1',
  SETTINGS: 'physiview_settings_v1',
  LESSONS: 'physiview_lesson_progress_v1',
  MISTAKES: 'physiview_diagnostic_mistakes_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  modelId: 'gemini-4-hydrogen',
  explanationLevel: 'standard',
  unitPreference: 'si',
  defaultGravity: 9.81,
  theme: 'light',
  significantFigures: 4,
  soundEnabled: false,
  soundVolume: 0.35,
  animationIntensity: 'full',
  decorativeEffects: true,
};

export function normalizeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  const vol = Number(merged.soundVolume);
  const clampedVol = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : DEFAULT_SETTINGS.soundVolume;
  const anim =
    merged.animationIntensity === 'full' ||
    merged.animationIntensity === 'reduced' ||
    merged.animationIntensity === 'minimal'
      ? merged.animationIntensity
      : DEFAULT_SETTINGS.animationIntensity;

  return {
    ...merged,
    soundEnabled: Boolean(merged.soundEnabled),
    soundVolume: clampedVol,
    animationIntensity: anim,
    decorativeEffects: typeof merged.decorativeEffects === 'boolean' ? merged.decorativeEffects : true,
  };
}

export const DEFAULT_STATS: ActivityStats = {
  problemsAttempted: 0,
  problemsSolvedCorrectly: 0,
  hintsRequested: 0,
  errorChecksRun: 0,
  topicsExplored: {},
  recentEvents: [],
};

export const DEFAULT_LESSON_PROGRESS: LessonProgressRecord = {
  completedLessonIds: [],
  activeStepByLesson: {},
  quizAnswersByLesson: {},
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSetItem(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors safely
  }
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  return normalizeSettings(safeParse<Partial<AppSettings>>(localStorage.getItem(KEYS.SETTINGS), {}));
}

export function saveSettings(settings: AppSettings): void {
  safeSetItem(KEYS.SETTINGS, JSON.stringify(normalizeSettings(settings)));
}

export function loadSavedProblems(): SavedProblem[] {
  if (typeof window === 'undefined') return [];
  const parsed = safeParse<unknown>(localStorage.getItem(KEYS.SAVED), []);
  return Array.isArray(parsed) ? (parsed as SavedProblem[]) : [];
}

export function persistSavedProblems(items: SavedProblem[]): void {
  safeSetItem(KEYS.SAVED, JSON.stringify(items));
}

export function loadSolutionHistory(): SolutionHistoryItem[] {
  if (typeof window === 'undefined') return [];
  const parsed = safeParse<unknown>(localStorage.getItem(KEYS.HISTORY), []);
  return Array.isArray(parsed) ? (parsed as SolutionHistoryItem[]) : [];
}

export function persistSolutionHistory(items: SolutionHistoryItem[]): void {
  safeSetItem(KEYS.HISTORY, JSON.stringify(items));
}

export function loadActivityStats(): ActivityStats {
  if (typeof window === 'undefined') return DEFAULT_STATS;
  const parsed = safeParse<Partial<ActivityStats>>(localStorage.getItem(KEYS.STATS), {});
  return {
    problemsAttempted: parsed?.problemsAttempted ?? 0,
    problemsSolvedCorrectly: parsed?.problemsSolvedCorrectly ?? 0,
    hintsRequested: parsed?.hintsRequested ?? 0,
    errorChecksRun: parsed?.errorChecksRun ?? 0,
    topicsExplored:
      parsed?.topicsExplored && typeof parsed.topicsExplored === 'object' ? parsed.topicsExplored : {},
    recentEvents: Array.isArray(parsed?.recentEvents) ? parsed.recentEvents : [],
  };
}

export function persistActivityStats(stats: ActivityStats): void {
  safeSetItem(KEYS.STATS, JSON.stringify(stats));
}

export function loadLessonProgress(): LessonProgressRecord {
  if (typeof window === 'undefined') return DEFAULT_LESSON_PROGRESS;
  const parsed = safeParse<Partial<LessonProgressRecord>>(localStorage.getItem(KEYS.LESSONS), {});
  return {
    completedLessonIds: Array.isArray(parsed?.completedLessonIds) ? parsed.completedLessonIds : [],
    activeStepByLesson:
      parsed?.activeStepByLesson && typeof parsed.activeStepByLesson === 'object'
        ? parsed.activeStepByLesson
        : {},
    quizAnswersByLesson:
      parsed?.quizAnswersByLesson && typeof parsed.quizAnswersByLesson === 'object'
        ? parsed.quizAnswersByLesson
        : {},
  };
}

export function persistLessonProgress(progress: LessonProgressRecord): void {
  safeSetItem(KEYS.LESSONS, JSON.stringify(progress));
}

export function loadDiagnosticMistakes(): DiagnosticMistakeEntry[] {
  if (typeof window === 'undefined') return [];
  const parsed = safeParse<unknown>(localStorage.getItem(KEYS.MISTAKES), []);
  return Array.isArray(parsed) ? (parsed as DiagnosticMistakeEntry[]) : [];
}

export function persistDiagnosticMistakes(entries: DiagnosticMistakeEntry[]): void {
  safeSetItem(KEYS.MISTAKES, JSON.stringify(entries.slice(0, 25)));
}

export function clearAllPhysiViewData(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(KEYS.SAVED);
    localStorage.removeItem(KEYS.HISTORY);
    localStorage.removeItem(KEYS.STATS);
    localStorage.removeItem(KEYS.SETTINGS);
    localStorage.removeItem(KEYS.LESSONS);
    localStorage.removeItem(KEYS.MISTAKES);
  } catch {
    // Ignore storage removal errors
  }
}
