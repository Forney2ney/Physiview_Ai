export type PhysicsModelType =
  | 'inclined_plane'
  | 'projectile_motion'
  | 'newtons_second_law'
  | 'constant_acceleration'
  | 'energy_work'
  | 'momentum_impulse'
  | 'circular_motion'
  | 'unsupported';

export type ExplanationLevel = 'simple' | 'standard' | 'advanced';
export type UnitSystemPreference = 'si' | 'mixed';
export type ThemePreference = 'dark' | 'light';
export type AnimationIntensity = 'full' | 'reduced' | 'minimal';

export interface PhysicsQuantity {
  value: number;
  unit: string;
}

export interface PhysicsObject {
  id: string;
  type: string;
  label: string;
  mass?: PhysicsQuantity;
}

export interface KnownVariable {
  symbol: string;
  name: string;
  value: number;
  unit: string;
}

export interface UnknownVariable {
  symbol: string;
  name: string;
  unit: string;
}

export interface EquationFormula {
  label: string;
  latex: string;
  description: string;
}

export interface CoordinateSystemSpec {
  origin: string;
  xAxis: string;
  yAxis: string;
  angleConvention: string;
}

export interface AIInsights {
  physicalSituation: string;
  whyEquationsApply: string[];
  importantObservations: string[];
  commonMisconceptions: string[];
}

export interface PhysicsInterpretation {
  problemType: PhysicsModelType;
  topic: string;
  title: string;
  summary: string;
  objects: PhysicsObject[];
  knownVariables: KnownVariable[];
  unknownVariables: UnknownVariable[];
  relevantEquations: EquationFormula[];
  assumptions: string[];
  coordinateSystem: CoordinateSystemSpec;
  physicsModel: {
    type: PhysicsModelType;
    parameters: Partial<PhysicsParameters>;
  };
  visualization: {
    type: PhysicsModelType;
  };
  warnings: string[];
  needsClarification: boolean;
  clarificationQuestion?: string;
  hints: string[];
  insights: AIInsights;
}

export interface PhysicsParameters {
  modelType: PhysicsModelType;
  mass: number;          // kg
  mass2: number;         // kg (for two-body collisions)
  angle: number;         // degrees
  mu: number;            // friction coefficient (dimensionless)
  appliedForce: number;  // N
  forceAngle: number;    // deg relative to horizontal/slope
  initialVelocity: number; // m/s
  velocity2: number;     // m/s (for collisions)
  accelerationInput: number; // m/s^2 (for kinematics)
  initialHeight: number; // m
  distance: number;      // m
  radius: number;        // m (for circular motion)
  time: number;          // s
  gravity: number;       // m/s^2
  restitution: number;   // 0..1 (0 = perfectly inelastic, 1 = elastic)
}

export interface VariableControlConfig {
  key: keyof PhysicsParameters;
  symbol: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}

export interface ForceVector {
  id: string;
  label: string;
  symbol: string;
  magnitude: number;
  angleDeg: number; // standard screen/math convention or model-relative
  color: string;
  category: 'primary' | 'component' | 'resultant';
  description: string;
}

export interface CalculatedMetric {
  id: string;
  symbol: string;
  label: string;
  value: number;
  signedValue?: number;
  unit: string;
  formatted: string;
  isPrimary?: boolean;
  note?: string;
}

export interface EquationCalculationBlock {
  id: string;
  title: string;
  symbolicLatex: string;
  substitutionLatex: string;
  resultLatex: string;
  resultText: string;
  explanation: string;
}

export interface ProblemSolvingStep {
  stepNumber: number;
  title: string;
  summary: string;
  detail: string;
  latex?: string;
}

export interface TimeSeriesPoint {
  t: number;
  position: number;
  velocity: number;
  acceleration: number;
  kineticEnergy: number;
  potentialEnergy: number;
  totalEnergy: number;
}

export interface TrajectoryPoint {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}

export interface ForceSweepPoint {
  paramValue: number;
  primaryOutput: number;
  secondaryOutput: number;
  tertiaryOutput: number;
}

export interface PhysicsCalculationResult {
  modelType: PhysicsModelType;
  metrics: CalculatedMetric[];
  forces: ForceVector[];
  equations: EquationCalculationBlock[];
  steps: ProblemSolvingStep[];
  timeSeries: TimeSeriesPoint[];
  trajectory: TrajectoryPoint[];
  sweepData: {
    xLabel: string;
    xUnit: string;
    primaryLabel: string;
    secondaryLabel: string;
    tertiaryLabel: string;
    points: ForceSweepPoint[];
  };
  equilibriumState?: 'sliding' | 'static_equilibrium' | 'accelerating' | 'projectile' | 'uniform_circular';
  warnings: string[];
}

export type ErrorHunterCategory =
  | 'sign'
  | 'trig'
  | 'unit'
  | 'formula'
  | 'algebra'
  | 'concept'
  | 'other';

export interface ErrorHunterIssue {
  category?: ErrorHunterCategory;
  possibleMistake: string;
  whyIncorrect: string;
  relevantPrinciple: string;
  suggestedCorrection: string;
  learningHint: string;
}

export interface AIRouteInfo {
  primaryModel: string;
  modelUsed: string;
  rerouted: boolean;
  rerouteReason: string | null;
  attempts: number;
  latencyMs: number;
}

export interface ErrorHunterResponse {
  overallAssessment: string;
  isValidApproach: boolean;
  issues: ErrorHunterIssue[];
  resolvedIssues?: string[];
  verifiedResultSummary?: string;
  attemptNumber?: number;
  aiMeta?: AIRouteInfo;
}

export interface TutorMessage {
  id: string;
  role: 'student' | 'tutor';
  content: string;
  followUpQuestion?: string;
  hintStage?: number;
  workedSolution?: string[];
  aiMeta?: AIRouteInfo;
  timestamp: number;
}

export interface TutorTurnResponse {
  reply: string;
  followUpQuestion: string;
  hintStage: number;
  workedSolution?: string[];
  aiMeta?: AIRouteInfo;
}

export interface SavedProblem {
  id: string;
  title: string;
  prompt: string;
  topic: string;
  modelType: PhysicsModelType;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  createdAt: number;
  updatedAt: number;
  notes?: string;
}

export interface SolutionHistoryItem {
  id: string;
  title: string;
  prompt: string;
  topic: string;
  modelType: PhysicsModelType;
  primaryResultText: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  openedAt: number;
  hintsUsed: number;
  errorChecksRun: number;
}

export interface ActivityStats {
  problemsAttempted: number;
  problemsSolvedCorrectly: number;
  hintsRequested: number;
  errorChecksRun: number;
  topicsExplored: Record<string, number>;
  recentEvents: {
    id: string;
    type: 'interpreted' | 'saved' | 'hint' | 'error_check' | 'manipulated' | 'quiz_correct';
    label: string;
    topic: string;
    timestamp: number;
  }[];
}

export interface AppSettings {
  modelId: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  explanationLevel: ExplanationLevel;
  unitPreference: UnitSystemPreference;
  defaultGravity: number;
  theme: ThemePreference;
  significantFigures: number;
  soundEnabled: boolean;
  soundVolume: number;
  animationIntensity: AnimationIntensity;
  decorativeEffects: boolean;
}

export interface ExperimentTrial {
  id: string;
  runNumber: number;
  modelType: PhysicsModelType;
  recordedAt: number;
  parameterSummary: string;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  secondaryMetricSummary: string;
  csvRow: {
    inputs: Record<string, number>;
    outputs: Record<string, string>;
  };
}

export interface LessonProgressRecord {
  completedLessonIds: string[];
  activeStepByLesson: Record<string, number>;
  quizAnswersByLesson: Record<string, Record<string, number>>;
}

export interface DiagnosticMistakeEntry {
  id: string;
  source: 'quiz' | 'error_hunter' | 'workspace_check';
  topic: string;
  title: string;
  mistakeSummary: string;
  correctionHint: string;
  timestamp: number;
}
