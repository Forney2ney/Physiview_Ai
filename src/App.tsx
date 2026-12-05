import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  calculatePhysicsModel,
  extractParametersFromInterpretation,
} from './physics/engine';
import { BUILT_IN_EXAMPLES, type BuiltInExample } from './physics/examples';
import type { QuizQuestionItem } from './physics/quizBank';
import type {
  ActivityStats,
  AIRouteInfo,
  AppSettings,
  DiagnosticMistakeEntry,
  LessonProgressRecord,
  PhysicsInterpretation,
  PhysicsModelType,
  PhysicsParameters,
  SavedProblem,
  SolutionHistoryItem,
} from './physics/types';
import {
  checkApiHealth,
  interpretProblemAPI,
  type ApiHealthResponse,
} from './services/api';
import { configureAudio, playSound } from './services/sound';
import {
  clearAllPhysiViewData,
  DEFAULT_LESSON_PROGRESS,
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  loadActivityStats,
  loadDiagnosticMistakes,
  loadLessonProgress,
  loadSavedProblems,
  loadSettings,
  loadSolutionHistory,
  persistActivityStats,
  persistDiagnosticMistakes,
  persistLessonProgress,
  persistSavedProblems,
  persistSolutionHistory,
  saveSettings,
} from './services/storage';
import { TopNav, type AppView } from './components/TopNav';
import { HomeView } from './components/views/HomeView';
import { StudyView } from './components/views/StudyView';
import { ElectricityLabView } from './components/labs/ElectricityLabView';
import { QuizView } from './components/views/QuizView';
import { WorkspaceView } from './components/views/WorkspaceView';
import { ProgressView } from './components/views/ProgressView';
import { SettingsView } from './components/views/SettingsView';
import { AmbientBackground } from './components/ui/AmbientBackground';
import { ScrollProgressHairline } from './components/ui/DesignPrimitives';
import { ToastProvider } from './components/ui/ToastContext';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [savedProblems, setSavedProblems] = useState<SavedProblem[]>(() => loadSavedProblems());
  const [solutionHistory, setSolutionHistory] = useState<SolutionHistoryItem[]>(() =>
    loadSolutionHistory()
  );
  const [stats, setStats] = useState<ActivityStats>(() => loadActivityStats());
  const [lessonProgress, setLessonProgress] = useState<LessonProgressRecord>(() =>
    loadLessonProgress()
  );
  const [mistakes, setMistakes] = useState<DiagnosticMistakeEntry[]>(() =>
    loadDiagnosticMistakes()
  );

  const [activeView, setActiveView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'workspace';
    }
    return 'home';
  });

  const [quizTopicFilter, setQuizTopicFilter] = useState<
    Exclude<PhysicsModelType, 'unsupported'> | 'all'
  >('all');

  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [aiRouterHealth, setAiRouterHealth] = useState<ApiHealthResponse['aiRouter'] | null>(null);

  // Active workspace state
  const [promptText, setPromptText] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return BUILT_IN_EXAMPLES[0].prompt;
    }
    return '';
  });

  const [interpretation, setInterpretation] = useState<PhysicsInterpretation | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return BUILT_IN_EXAMPLES[0].presetInterpretation;
    }
    return null;
  });

  const [interpretMeta, setInterpretMeta] = useState<AIRouteInfo | null>(null);

  const [parameters, setParameters] = useState<PhysicsParameters | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return extractParametersFromInterpretation(
          BUILT_IN_EXAMPLES[0].presetInterpretation,
          loadSettings().defaultGravity
        ).parameters;
      }
    }
    return null;
  });

  const [baseParameters, setBaseParameters] = useState<PhysicsParameters | null>(() => parameters);
  const [unitWarnings, setUnitWarnings] = useState<string[]>([]);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [interpretError, setInterpretError] = useState<string | null>(null);
  const [problemSessionId, setProblemSessionId] = useState<number>(1);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);

  // Sync theme, animation intensity, and Web Audio configuration
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dataset.animation = settings.animationIntensity;
  }, [settings.theme, settings.animationIntensity]);

  useEffect(() => {
    configureAudio({
      enabled: settings.soundEnabled,
      volume: settings.soundVolume,
    });
  }, [settings.soundEnabled, settings.soundVolume]);

  const refreshApiHealth = useCallback(() => {
    checkApiHealth()
      .then((res) => {
        setGeminiConfigured(res.geminiConfigured);
        setAiRouterHealth(res.aiRouter ?? null);
      })
      .catch(() => setGeminiConfigured(false));
  }, []);

  useEffect(() => {
    refreshApiHealth();
  }, [refreshApiHealth]);

  const calculation = useMemo(() => {
    if (!parameters) return null;
    return calculatePhysicsModel(parameters, settings.significantFigures);
  }, [parameters, settings.significantFigures]);

  const baseCalculation = useMemo(() => {
    if (!baseParameters) return null;
    return calculatePhysicsModel(baseParameters, settings.significantFigures);
  }, [baseParameters, settings.significantFigures]);

  const recordEvent = useCallback(
    (
      type: ActivityStats['recentEvents'][number]['type'],
      label: string,
      topic: string,
      incrementAttempt = false
    ) => {
      setStats((prev) => {
        const nextTopics = { ...prev.topicsExplored };
        if (incrementAttempt && topic) {
          nextTopics[topic] = (nextTopics[topic] || 0) + 1;
        }
        const next: ActivityStats = {
          problemsAttempted: prev.problemsAttempted + (incrementAttempt ? 1 : 0),
          problemsSolvedCorrectly:
            prev.problemsSolvedCorrectly + (type === 'quiz_correct' ? 1 : 0),
          hintsRequested: prev.hintsRequested + (type === 'hint' ? 1 : 0),
          errorChecksRun: prev.errorChecksRun + (type === 'error_check' ? 1 : 0),
          topicsExplored: nextTopics,
          recentEvents: [
            {
              id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type,
              label,
              topic,
              timestamp: Date.now(),
            },
            ...prev.recentEvents,
          ].slice(0, 30),
        };
        persistActivityStats(next);
        return next;
      });
    },
    []
  );

  const handleUpdateLessonProgress = useCallback((next: LessonProgressRecord) => {
    setLessonProgress(next);
    persistLessonProgress(next);
  }, []);

  const handleLogMistake = useCallback(
    (entry: Omit<DiagnosticMistakeEntry, 'id' | 'timestamp'>) => {
      setMistakes((prev) => {
        const next: DiagnosticMistakeEntry[] = [
          {
            ...entry,
            id: `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: Date.now(),
          },
          ...prev.filter((m) => m.mistakeSummary !== entry.mistakeSummary),
        ].slice(0, 25);
        persistDiagnosticMistakes(next);
        return next;
      });
    },
    []
  );

  const handleClearMistakes = useCallback(() => {
    setMistakes([]);
    persistDiagnosticMistakes([]);
  }, []);

  const pushToHistory = useCallback(
    (
      prompt: string,
      interp: PhysicsInterpretation,
      params: PhysicsParameters
    ) => {
      const calc = calculatePhysicsModel(params, settings.significantFigures);
      const primary =
        calc.metrics
          .filter((m) => m.isPrimary)
          .slice(0, 2)
          .map((m) => `${m.symbol} = ${m.formatted}`)
          .join(' · ') || 'Model ready';

      const id = `sol-${Date.now()}`;
      const entry: SolutionHistoryItem = {
        id,
        title: interp.title,
        prompt,
        topic: interp.topic,
        modelType: interp.problemType,
        primaryResultText: primary,
        interpretation: interp,
        parameters: params,
        openedAt: Date.now(),
        hintsUsed: 0,
        errorChecksRun: 0,
      };

      setActiveHistoryId(id);
      setSolutionHistory((prev) => {
        const filtered = prev.filter((item) => item.prompt !== prompt);
        const next = [entry, ...filtered].slice(0, 25);
        persistSolutionHistory(next);
        return next;
      });
    },
    [settings.significantFigures]
  );

  const incrementActiveHistoryCounter = useCallback(
    (field: 'hintsUsed' | 'errorChecksRun') => {
      if (!activeHistoryId) return;
      setSolutionHistory((prev) => {
        const next = prev.map((item) =>
          item.id === activeHistoryId ? { ...item, [field]: item[field] + 1 } : item
        );
        persistSolutionHistory(next);
        return next;
      });
    },
    [activeHistoryId]
  );

  const applyInterpretation = useCallback(
    (prompt: string, interp: PhysicsInterpretation, meta: AIRouteInfo | null = null) => {
      const { parameters: extracted, unitWarnings: warnings } =
        extractParametersFromInterpretation(interp, settings.defaultGravity, settings.unitPreference);
      setInterpretation(interp);
      setInterpretMeta(meta);
      setParameters(extracted);
      setBaseParameters(extracted);
      setUnitWarnings(warnings);
      setInterpretError(null);
      setProblemSessionId((c) => c + 1);
      recordEvent('interpreted', interp.title, interp.topic, true);
      pushToHistory(prompt, interp, extracted);
      playSound('calculate');
    },
    [pushToHistory, recordEvent, settings.defaultGravity, settings.unitPreference]
  );

  const recentMistakeSummaries = useMemo(
    () => mistakes.slice(0, 5).map((m) => `${m.topic}: ${m.mistakeSummary}`),
    [mistakes]
  );

  const handleGenerateModel = async (overridePrompt?: string) => {
    const trimmed = (overridePrompt ?? promptText).trim();
    if (!trimmed) return;
    setIsInterpreting(true);
    setInterpretError(null);

    try {
      const { interpretation: interp, aiMeta } = await interpretProblemAPI({
        prompt: trimmed,
        modelId: settings.modelId,
        explanationLevel: settings.explanationLevel,
        defaultGravity: settings.defaultGravity,
      });
      applyInterpretation(trimmed, interp, aiMeta ?? null);
      refreshApiHealth();
    } catch (err) {
      setInterpretError(
        err instanceof Error ? err.message : 'Unable to interpret physics problem.'
      );
    } finally {
      setIsInterpreting(false);
    }
  };

  const handleLoadExamplePreset = (example: BuiltInExample) => {
    setPromptText(example.prompt);
    applyInterpretation(example.prompt, example.presetInterpretation, null);
    setActiveView('workspace');
  };

  const handleOpenQuizItemInWorkspace = (item: QuizQuestionItem) => {
    const prompt = `${item.title}: ${item.givenChips.join(', ')}. ${item.questionPrompt}`;
    setPromptText(prompt);
    setInterpretation(item.interpretation);
    setInterpretMeta(null);
    setParameters(item.parameters);
    setBaseParameters(item.parameters);
    setUnitWarnings([]);
    setInterpretError(null);
    setProblemSessionId((c) => c + 1);
    recordEvent('interpreted', item.title, item.topic, true);
    pushToHistory(prompt, item.interpretation, item.parameters);
    setActiveView('workspace');
  };

  const handleStartTopicQuiz = (modelType: Exclude<PhysicsModelType, 'unsupported'>) => {
    setQuizTopicFilter(modelType);
    setActiveView('quiz');
  };

  const handleStartNewProblem = () => {
    setActiveView('workspace');
  };

  const handleClearProblem = () => {
    setPromptText('');
    setInterpretation(null);
    setInterpretMeta(null);
    setParameters(null);
    setBaseParameters(null);
    setUnitWarnings([]);
    setInterpretError(null);
    setActiveHistoryId(null);
    setProblemSessionId((c) => c + 1);
  };

  const handleUpdateParameter = (key: keyof PhysicsParameters, value: number) => {
    setParameters((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleResetParameters = () => {
    if (baseParameters) {
      setParameters({ ...baseParameters });
    }
  };

  const handlePinBaseline = () => {
    if (parameters) {
      setBaseParameters({ ...parameters });
    }
  };

  const handleSaveProblem = (customTitle: string) => {
    if (!interpretation || !parameters) return;
    const now = Date.now();
    const item: SavedProblem = {
      id: `saved-${now}`,
      title: customTitle,
      prompt: promptText,
      topic: interpretation.topic,
      modelType: interpretation.problemType,
      interpretation,
      parameters,
      createdAt: now,
      updatedAt: now,
    };
    setSavedProblems((prev) => {
      const next = [item, ...prev];
      persistSavedProblems(next);
      return next;
    });
    recordEvent('saved', `Saved "${customTitle}"`, interpretation.topic, false);
  };

  const handleOpenSaved = (item: SavedProblem) => {
    setPromptText(item.prompt);
    setInterpretation(item.interpretation);
    setInterpretMeta(null);
    setParameters(item.parameters);
    setBaseParameters(item.parameters);
    setUnitWarnings([]);
    setInterpretError(null);
    setActiveHistoryId(null);
    setProblemSessionId((c) => c + 1);
    setActiveView('workspace');
  };

  const handleOpenRecent = (item: SolutionHistoryItem) => {
    setPromptText(item.prompt);
    setInterpretation(item.interpretation);
    setInterpretMeta(null);
    setParameters(item.parameters);
    setBaseParameters(item.parameters);
    setUnitWarnings([]);
    setInterpretError(null);
    setActiveHistoryId(item.id);
    setProblemSessionId((c) => c + 1);
    setActiveView('workspace');
  };

  const handleRenameSaved = (id: string, newTitle: string) => {
    setSavedProblems((prev) => {
      const next = prev.map((p) =>
        p.id === id ? { ...p, title: newTitle, updatedAt: Date.now() } : p
      );
      persistSavedProblems(next);
      return next;
    });
  };

  const handleDeleteSaved = (id: string) => {
    setSavedProblems((prev) => {
      const next = prev.filter((p) => p.id !== id);
      persistSavedProblems(next);
      return next;
    });
  };

  const handleDeleteSolution = (id: string) => {
    setSolutionHistory((prev) => {
      const next = prev.filter((s) => s.id !== id);
      persistSolutionHistory(next);
      return next;
    });
  };

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    if (next.defaultGravity !== settings.defaultGravity) {
      setParameters((prev) => (prev ? { ...prev, gravity: next.defaultGravity } : prev));
      setBaseParameters((prev) => (prev ? { ...prev, gravity: next.defaultGravity } : prev));
    }
    if (next.unitPreference !== settings.unitPreference && interpretation) {
      const { unitWarnings: refreshedWarnings } = extractParametersFromInterpretation(
        interpretation,
        next.defaultGravity,
        next.unitPreference
      );
      setUnitWarnings(refreshedWarnings);
    }
  };

  const handleResetAllData = () => {
    clearAllPhysiViewData();
    setSettings(DEFAULT_SETTINGS);
    setSavedProblems([]);
    setSolutionHistory([]);
    setStats(DEFAULT_STATS);
    setLessonProgress(DEFAULT_LESSON_PROGRESS);
    setMistakes([]);
    handleClearProblem();
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'quiz') {
      setQuizTopicFilter('all');
    }
    if (view === 'settings') {
      refreshApiHealth();
    }
    setActiveView(view);
  };

  return (
    <MotionConfig
      reducedMotion={settings.animationIntensity === 'minimal' ? 'always' : 'user'}
    >
      <ToastProvider>
        <div className="relative min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#070B12] text-slate-900 dark:text-slate-100">
          <AmbientBackground
            enabled={settings.decorativeEffects}
            animationIntensity={settings.animationIntensity}
            theme={settings.theme}
          />

          <div className="relative z-10 min-h-screen flex flex-col">
            <TopNav
              activeView={activeView}
              onNavigate={handleNavigate}
              onNewProblem={handleStartNewProblem}
            />
            <ScrollProgressHairline />

            <main className="flex-1">
              <AnimatePresence mode="wait">
                {activeView === 'home' && (
                  <motion.div
                    key="view-home"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <HomeView
                      savedProblems={savedProblems}
                      recentSolutions={solutionHistory}
                      stats={stats}
                      onStartNewProblem={handleStartNewProblem}
                      onSelectExample={handleLoadExamplePreset}
                      onOpenSaved={handleOpenSaved}
                      onOpenRecent={handleOpenRecent}
                      onNavigate={handleNavigate}
                    />
                  </motion.div>
                )}

                {activeView === 'study' && (
                  <motion.div
                    key="view-study"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <StudyView
                      stats={stats}
                      savedProblems={savedProblems}
                      recentSolutions={solutionHistory}
                      lessonProgress={lessonProgress}
                      mistakes={mistakes}
                      onUpdateLessonProgress={handleUpdateLessonProgress}
                      onSelectExample={handleLoadExamplePreset}
                      onStartTopicQuiz={handleStartTopicQuiz}
                      onOpenSaved={handleOpenSaved}
                      onRenameSaved={handleRenameSaved}
                      onDeleteSaved={handleDeleteSaved}
                      onOpenRecent={handleOpenRecent}
                      onDeleteRecent={handleDeleteSolution}
                    />
                  </motion.div>
                )}

                {activeView === 'labs' && (
                  <motion.div
                    key="view-labs"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <ElectricityLabView />
                  </motion.div>
                )}

                {activeView === 'quiz' && (
                  <motion.div
                    key="view-quiz"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <QuizView
                      key={`quiz-${quizTopicFilter}`}
                      initialTopicFilter={quizTopicFilter}
                      sigFigs={settings.significantFigures}
                      onQuizSolvedCorrectly={(label, topic) => {
                        recordEvent('quiz_correct', `Quiz: ${label}`, topic);
                      }}
                      onMistakeLogged={handleLogMistake}
                      onOpenInWorkspace={handleOpenQuizItemInWorkspace}
                    />
                  </motion.div>
                )}

                {activeView === 'workspace' && (
                  <motion.div
                    key="view-workspace"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <WorkspaceView
                      problemSessionId={problemSessionId}
                      promptText={promptText}
                      onPromptTextChange={setPromptText}
                      interpretation={interpretation}
                      interpretMeta={interpretMeta}
                      parameters={parameters}
                      baseParameters={baseParameters}
                      calculation={calculation}
                      baseCalculation={baseCalculation}
                      unitWarnings={unitWarnings}
                      settings={settings}
                      isInterpreting={isInterpreting}
                      interpretError={interpretError}
                      recentMistakes={recentMistakeSummaries}
                      onOpenLabs={() => setActiveView('labs')}
                      onGenerateModel={handleGenerateModel}
                      onClearProblem={handleClearProblem}
                      onLoadExamplePreset={handleLoadExamplePreset}
                      onUpdateParameter={handleUpdateParameter}
                      onResetParameters={handleResetParameters}
                      onPinBaseline={handlePinBaseline}
                      onSaveProblem={handleSaveProblem}
                      onQuizSolvedCorrectly={(metricLabel: string) => {
                        recordEvent(
                          'quiz_correct',
                          `Solved ${metricLabel} in "${interpretation?.title || 'Problem'}"`,
                          interpretation?.topic || 'Physics'
                        );
                      }}
                      onMistakeLogged={handleLogMistake}
                      onHintRevealed={() => {
                        incrementActiveHistoryCounter('hintsUsed');
                        recordEvent(
                          'hint',
                          `Hint for "${interpretation?.title || 'Problem'}"`,
                          interpretation?.topic || 'Physics'
                        );
                      }}
                      onErrorCheckCompleted={() => {
                        incrementActiveHistoryCounter('errorChecksRun');
                        recordEvent(
                          'error_check',
                          `Error Hunter on "${interpretation?.title || 'Problem'}"`,
                          interpretation?.topic || 'Physics'
                        );
                      }}
                    />
                  </motion.div>
                )}

                {activeView === 'progress' && (
                  <motion.div
                    key="view-progress"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <ProgressView
                      stats={stats}
                      savedProblems={savedProblems}
                      lessonProgress={lessonProgress}
                      mistakes={mistakes}
                      onClearMistakes={handleClearMistakes}
                      onStartNewProblem={handleStartNewProblem}
                      onSelectExample={handleLoadExamplePreset}
                    />
                  </motion.div>
                )}

                {activeView === 'settings' && (
                  <motion.div
                    key="view-settings"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <SettingsView
                      settings={settings}
                      geminiConfigured={geminiConfigured}
                      aiRouterHealth={aiRouterHealth}
                      onUpdateSettings={handleUpdateSettings}
                      onResetAllData={handleResetAllData}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </main>

            <footer className="mt-6">
              <div className="sci-rule-divider" aria-hidden="true" />
              <div className="max-w-[1440px] mx-auto py-4 px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                <span>PhysiView AI · Scientific Modeling Studio</span>
                <span>SI Deterministic Physics · Gemini Socratic Lab</span>
              </div>
            </footer>
          </div>
        </div>
      </ToastProvider>
    </MotionConfig>
  );
}
