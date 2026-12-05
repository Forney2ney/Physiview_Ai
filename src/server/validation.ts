import {
  ErrorHunterCategory,
  ErrorHunterResponse,
  PhysicsInterpretation,
  PhysicsModelType,
  TutorTurnResponse,
} from '../physics/types';

const ALLOWED_MODEL_TYPES: Set<PhysicsModelType> = new Set([
  'inclined_plane',
  'projectile_motion',
  'newtons_second_law',
  'constant_acceleration',
  'energy_work',
  'momentum_impulse',
  'circular_motion',
  'unsupported',
]);

const ALLOWED_ERROR_CATEGORIES: Set<ErrorHunterCategory> = new Set([
  'sign',
  'trig',
  'unit',
  'formula',
  'algebra',
  'concept',
  'other',
]);

function clampText(v: unknown, max = 500): string {
  return String(v ?? '').trim().slice(0, max);
}

export function sanitizeModelType(raw: unknown): PhysicsModelType {
  if (typeof raw !== 'string') return 'unsupported';
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[\s-]+/g, '_');

  if (ALLOWED_MODEL_TYPES.has(normalized as PhysicsModelType)) {
    return normalized as PhysicsModelType;
  }
  if (normalized.includes('incline') || normalized.includes('ramp') || normalized.includes('slope')) {
    return 'inclined_plane';
  }
  if (normalized.includes('projectile') || normalized.includes('trajectory')) {
    return 'projectile_motion';
  }
  if (normalized.includes('newton') || normalized.includes('second_law') || normalized.includes('friction')) {
    return 'newtons_second_law';
  }
  if (normalized.includes('constant_accel') || normalized.includes('kinematic') || normalized.includes('suvat')) {
    return 'constant_acceleration';
  }
  if (normalized.includes('energy') || normalized.includes('work') || normalized.includes('power')) {
    return 'energy_work';
  }
  if (normalized.includes('momentum') || normalized.includes('impulse') || normalized.includes('collision')) {
    return 'momentum_impulse';
  }
  if (normalized.includes('circular') || normalized.includes('centripetal')) {
    return 'circular_motion';
  }
  return 'unsupported';
}

export function validateInterpretationPayload(raw: unknown): {
  valid: boolean;
  data?: PhysicsInterpretation;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'AI returned a non-object interpretation payload.' };
  }

  const obj = raw as Record<string, unknown>;
  const problemType = sanitizeModelType(obj.problemType);
  const physicsModelRaw = (obj.physicsModel && typeof obj.physicsModel === 'object'
    ? obj.physicsModel
    : {}) as Record<string, unknown>;
  const modelType = sanitizeModelType(physicsModelRaw.type ?? problemType);

  const knownVariables = Array.isArray(obj.knownVariables)
    ? obj.knownVariables
        .slice(0, 20)
        .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
        .map((v) => ({
          symbol: clampText(v.symbol, 32),
          name: clampText(v.name, 80),
          value: Number(v.value),
          unit: clampText(v.unit, 32),
        }))
        .filter((v) => v.symbol.length > 0 && Number.isFinite(v.value))
    : [];

  const unknownVariables = Array.isArray(obj.unknownVariables)
    ? obj.unknownVariables
        .slice(0, 12)
        .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
        .map((v) => ({
          symbol: clampText(v.symbol, 32),
          name: clampText(v.name, 80),
          unit: clampText(v.unit, 32),
        }))
        .filter((v) => v.symbol.length > 0 || v.name.length > 0)
    : [];

  const objects = Array.isArray(obj.objects)
    ? obj.objects
        .slice(0, 10)
        .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
        .map((o, idx) => {
          const massRaw = o.mass && typeof o.mass === 'object' ? (o.mass as Record<string, unknown>) : null;
          return {
            id: clampText(o.id ?? `obj_${idx + 1}`, 48) || `obj_${idx + 1}`,
            type: clampText(o.type ?? 'object', 48) || 'object',
            label: clampText(o.label ?? o.type ?? `Object ${idx + 1}`, 80) || `Object ${idx + 1}`,
            ...(massRaw && Number.isFinite(Number(massRaw.value))
              ? { mass: { value: Number(massRaw.value), unit: clampText(massRaw.unit ?? 'kg', 24) || 'kg' } }
              : {}),
          };
        })
    : [];

  const relevantEquations = Array.isArray(obj.relevantEquations)
    ? obj.relevantEquations
        .slice(0, 12)
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e) => ({
          label: clampText(e.label ?? 'Equation', 80) || 'Equation',
          latex: clampText(e.latex, 240),
          description: clampText(e.description, 240),
        }))
        .filter((e) => e.latex.length > 0)
    : [];

  const coordRaw = (obj.coordinateSystem && typeof obj.coordinateSystem === 'object'
    ? obj.coordinateSystem
    : {}) as Record<string, unknown>;

  const insightsRaw = (obj.insights && typeof obj.insights === 'object'
    ? obj.insights
    : {}) as Record<string, unknown>;

  const rawParams = (physicsModelRaw.parameters && typeof physicsModelRaw.parameters === 'object'
    ? physicsModelRaw.parameters
    : {}) as Record<string, unknown>;

  const cleanParams: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawParams)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      cleanParams[k] = v;
    }
  }

  const sanitized: PhysicsInterpretation = {
    problemType,
    topic: clampText(obj.topic ?? 'Physics', 80) || 'Physics',
    title: clampText(obj.title ?? 'Physics Problem', 140) || 'Physics Problem',
    summary: clampText(obj.summary, 600),
    objects,
    knownVariables,
    unknownVariables,
    relevantEquations,
    assumptions: Array.isArray(obj.assumptions)
      ? obj.assumptions.slice(0, 12).map((s) => clampText(s, 300)).filter(Boolean)
      : [],
    coordinateSystem: {
      origin: clampText(coordRaw.origin ?? 'Center of mass of primary object', 140),
      xAxis: clampText(coordRaw.xAxis ?? 'Horizontal (+x right)', 140),
      yAxis: clampText(coordRaw.yAxis ?? 'Vertical (+y upward)', 140),
      angleConvention: clampText(coordRaw.angleConvention ?? 'Degrees from horizontal', 140),
    },
    physicsModel: {
      type: modelType,
      parameters: cleanParams,
    },
    visualization: {
      type: modelType,
    },
    warnings: Array.isArray(obj.warnings)
      ? obj.warnings.slice(0, 10).map((s) => clampText(s, 300)).filter(Boolean)
      : [],
    needsClarification: Boolean(obj.needsClarification),
    clarificationQuestion: obj.clarificationQuestion ? clampText(obj.clarificationQuestion, 400) : undefined,
    hints: Array.isArray(obj.hints)
      ? obj.hints.slice(0, 8).map((s) => clampText(s, 400)).filter(Boolean)
      : [],
    insights: {
      physicalSituation: clampText(insightsRaw.physicalSituation, 800),
      whyEquationsApply: Array.isArray(insightsRaw.whyEquationsApply)
        ? insightsRaw.whyEquationsApply.slice(0, 8).map((s) => clampText(s, 350)).filter(Boolean)
        : [],
      importantObservations: Array.isArray(insightsRaw.importantObservations)
        ? insightsRaw.importantObservations.slice(0, 8).map((s) => clampText(s, 350)).filter(Boolean)
        : [],
      commonMisconceptions: Array.isArray(insightsRaw.commonMisconceptions)
        ? insightsRaw.commonMisconceptions.slice(0, 8).map((s) => clampText(s, 350)).filter(Boolean)
        : [],
    },
  };

  if (sanitized.problemType === 'unsupported' && sanitized.warnings.length === 0) {
    sanitized.warnings.push(
      'This problem falls outside the currently supported deterministic mechanics/kinematics models (inclined plane, projectile motion, Newton’s 2nd law, constant acceleration, energy/work, momentum/impulse, circular motion).'
    );
  }

  return { valid: true, data: sanitized };
}

export function validateTutorPayload(raw: unknown): {
  valid: boolean;
  data?: Omit<TutorTurnResponse, 'aiMeta'>;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Tutor AI returned a non-object payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const reply = clampText(obj.reply, 1800);
  if (!reply) {
    return { valid: false, error: 'Tutor AI returned an empty reply.' };
  }
  const followUpQuestion =
    clampText(obj.followUpQuestion, 400) ||
    'Which acting force or conservation law governs the next step?';
  const rawStage = Number(obj.hintStage);
  const hintStage = Number.isFinite(rawStage)
    ? Math.max(1, Math.min(4, Math.round(rawStage)))
    : 1;
  const workedSolution = Array.isArray(obj.workedSolution)
    ? obj.workedSolution.slice(0, 8).map((s) => clampText(s, 400)).filter(Boolean)
    : undefined;

  return {
    valid: true,
    data: {
      reply,
      followUpQuestion,
      hintStage,
      ...(workedSolution && workedSolution.length > 0 ? { workedSolution } : {}),
    },
  };
}

export function validateErrorHunterPayload(raw: unknown): {
  valid: boolean;
  data?: Omit<ErrorHunterResponse, 'aiMeta'>;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Error Hunter AI returned a non-object payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const overallAssessment = clampText(obj.overallAssessment, 1200) || 'Analysis complete.';

  const issues = Array.isArray(obj.issues)
    ? obj.issues
        .slice(0, 8)
        .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
        .map((i) => {
          const rawCat = String(i.category ?? 'other').trim().toLowerCase() as ErrorHunterCategory;
          const category: ErrorHunterCategory = ALLOWED_ERROR_CATEGORIES.has(rawCat)
            ? rawCat
            : 'other';
          return {
            category,
            possibleMistake: clampText(i.possibleMistake, 300),
            whyIncorrect: clampText(i.whyIncorrect, 500),
            relevantPrinciple: clampText(i.relevantPrinciple, 300),
            suggestedCorrection: clampText(i.suggestedCorrection, 400),
            learningHint: clampText(i.learningHint, 400),
          };
        })
        .filter((i) => i.possibleMistake.length > 0 || i.whyIncorrect.length > 0)
    : [];

  const resolvedIssues = Array.isArray(obj.resolvedIssues)
    ? obj.resolvedIssues.slice(0, 8).map((s) => clampText(s, 300)).filter(Boolean)
    : undefined;

  const verifiedResultSummary = obj.verifiedResultSummary
    ? clampText(obj.verifiedResultSummary, 400)
    : undefined;

  return {
    valid: true,
    data: {
      overallAssessment,
      isValidApproach: Boolean(obj.isValidApproach) && issues.length === 0,
      issues,
      ...(resolvedIssues && resolvedIssues.length > 0 ? { resolvedIssues } : {}),
      ...(verifiedResultSummary ? { verifiedResultSummary } : {}),
    },
  };
}
