import { calculatePhysicsModel, extractParametersFromInterpretation } from './engine';
import { BUILT_IN_EXAMPLES } from './examples';
import type {
  CalculatedMetric,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsModelType,
  PhysicsParameters,
} from './types';

export interface QuizQuestionItem {
  id: string;
  modelType: Exclude<PhysicsModelType, 'unsupported'>;
  topic: string;
  kind: 'numeric' | 'concept';
  title: string;
  givenChips: string[];
  questionPrompt: string;
  symbolTarget: string;
  targetMetricId?: string;
  options?: string[];
  correctOptionIndex?: number;
  conceptExplanation?: string;
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  calculation: PhysicsCalculationResult;
  targetMetric?: CalculatedMetric;
}

const CONCEPT_QUESTIONS: Array<{
  id: string;
  modelType: Exclude<PhysicsModelType, 'unsupported'>;
  exampleIndex: number;
  title: string;
  givenChips: string[];
  questionPrompt: string;
  symbolTarget: string;
  options: string[];
  correctOptionIndex: number;
  conceptExplanation: string;
}> = [
  {
    id: 'cq-incline-trig',
    modelType: 'inclined_plane',
    exampleIndex: 0,
    title: 'Ramp Force Decomposition',
    givenChips: ['m = 5 kg', 'θ = 30°', 'μ = 0'],
    questionPrompt: 'Which expression gives Normal force N on a θ slope?',
    symbolTarget: 'N = ?',
    options: ['mg cos θ', 'mg sin θ', 'mg tan θ', 'mg'],
    correctOptionIndex: 0,
    conceptExplanation: 'Perpendicular to the slope, N balances the orthogonal gravity component mg cos(θ).',
  },
  {
    id: 'cq-proj-peak',
    modelType: 'projectile_motion',
    exampleIndex: 1,
    title: 'Apex Velocity Vector',
    givenChips: ['v₀ = 20 m/s', 'θ = 45°'],
    questionPrompt: 'At peak height H, which quantity equals zero?',
    symbolTarget: 'Apex = 0',
    options: ['v_y', 'v_x', '|v|', 'a_y'],
    correctOptionIndex: 0,
    conceptExplanation: 'Vertical velocity v_y crosses 0 at peak height, while v_x = v₀ cos θ and a_y = -g remain nonzero.',
  },
  {
    id: 'cq-energy-perp',
    modelType: 'energy_work',
    exampleIndex: 5,
    title: 'Orthogonal Work',
    givenChips: ['F = 30 N', 'd = 8 m', 'θ = 90°'],
    questionPrompt: 'Work done by Normal force N during horizontal sliding?',
    symbolTarget: 'W_N = ?',
    options: ['0 J', 'N · d', '-N · d', '½ m v²'],
    correctOptionIndex: 0,
    conceptExplanation: 'Since N ⊥ d (cos 90° = 0), Normal force performs zero mechanical work.',
  },
  {
    id: 'cq-circ-dir',
    modelType: 'circular_motion',
    exampleIndex: 7,
    title: 'Circular Net Force',
    givenChips: ['v = const', 'r = 2.5 m'],
    questionPrompt: 'Direction of net force F_c in uniform circular motion?',
    symbolTarget: 'F_c dir',
    options: ['Radially inward', 'Tangent forward', 'Radially outward', 'Zero net force'],
    correctOptionIndex: 0,
    conceptExplanation: 'Centripetal force always points radially inward toward the orbit center, perpendicular to v.',
  },
  {
    id: 'cq-nsl-friction',
    modelType: 'newtons_second_law',
    exampleIndex: 4,
    title: 'Angled Pull Normal Force',
    givenChips: ['m = 10 kg', 'F_app = 50 N', 'φ = 30° upward'],
    questionPrompt: 'How does an upward pull at φ > 0 affect floor normal force N?',
    symbolTarget: 'N = ?',
    options: ['mg − F_app sin φ', 'mg + F_app sin φ', 'mg cos φ', 'mg'],
    correctOptionIndex: 0,
    conceptExplanation: 'An upward pulling component F_app sin φ supports part of the weight, reducing normal force to N = mg − F_app sin φ.',
  },
  {
    id: 'cq-kinematics-sign',
    modelType: 'constant_acceleration',
    exampleIndex: 3,
    title: 'Turning Point Condition',
    givenChips: ['v₀ = +12 m/s', 'a = −4 m/s²'],
    questionPrompt: 'When an object slows down with v₀ > 0 and a < 0, what is true at its turning point?',
    symbolTarget: 'Turn = ?',
    options: ['v = 0, a ≠ 0', 'v = 0, a = 0', 's = 0, v = v₀', 'v = −v₀, a = 0'],
    correctOptionIndex: 0,
    conceptExplanation: 'Instantaneous velocity crosses zero at the turning point, while constant acceleration a continues acting smoothly.',
  },
  {
    id: 'cq-momentum-cons',
    modelType: 'momentum_impulse',
    exampleIndex: 6,
    title: 'Collision Conservation Laws',
    givenChips: ['e = 0 (inelastic)', 'isolated system'],
    questionPrompt: 'In a perfectly inelastic collision (e = 0), which quantity is still conserved?',
    symbolTarget: 'Conserved = ?',
    options: ['Total momentum Σp', 'Total kinetic energy ΣKE', 'Individual speeds |v|', 'Impulse on one cart'],
    correctOptionIndex: 0,
    conceptExplanation: 'Without external horizontal impulses, total linear momentum Σp is conserved even when mechanical kinetic energy is lost.',
  },
];

export function buildQuizDeck(sigFigs = 4): QuizQuestionItem[] {
  const deck: QuizQuestionItem[] = [];

  // 1. Numeric prediction challenges from all 7 physics models
  const modelIndices: Array<{ idx: number; metricId: string; customLabel?: string }> = [
    { idx: 0, metricId: 'acceleration' },
    { idx: 1, metricId: 'range' },
    { idx: 1, metricId: 'max_height' },
    { idx: 4, metricId: 'acceleration' },
    { idx: 3, metricId: 'displacement' },
    { idx: 5, metricId: 'work' },
    { idx: 6, metricId: 'v2f' },
    { idx: 7, metricId: 'ac' },
  ];

  modelIndices.forEach(({ idx, metricId }, order) => {
    const ex = BUILT_IN_EXAMPLES[idx];
    if (!ex) return;
    const interp = ex.presetInterpretation;
    const { parameters } = extractParametersFromInterpretation(interp, 9.81);
    const calc = calculatePhysicsModel(parameters, sigFigs);
    const metric = calc.metrics.find((m) => m.id === metricId) ?? calc.metrics[0];
    if (!metric || interp.problemType === 'unsupported') return;

    const givenChips = interp.knownVariables.map(
      (kv) => `${kv.symbol} = ${kv.value}${kv.unit ? ` ${kv.unit}` : ''}`
    );

    deck.push({
      id: `nq-${ex.id}-${metric.id}-${order}`,
      modelType: interp.problemType,
      topic: interp.topic,
      kind: 'numeric',
      title: ex.label,
      givenChips,
      questionPrompt: `Calculate ${metric.label}`,
      symbolTarget: `${metric.symbol} (${metric.unit})`,
      targetMetricId: metric.id,
      interpretation: interp,
      parameters,
      calculation: calc,
      targetMetric: metric,
    });
  });

  // 2. Interleave conceptual symbol checks
  CONCEPT_QUESTIONS.forEach((cq) => {
    const ex = BUILT_IN_EXAMPLES[cq.exampleIndex];
    if (!ex) return;
    const interp = ex.presetInterpretation;
    const { parameters } = extractParametersFromInterpretation(interp, 9.81);
    const calc = calculatePhysicsModel(parameters, sigFigs);
    deck.push({
      id: cq.id,
      modelType: cq.modelType,
      topic: interp.topic,
      kind: 'concept',
      title: cq.title,
      givenChips: cq.givenChips,
      questionPrompt: cq.questionPrompt,
      symbolTarget: cq.symbolTarget,
      options: cq.options,
      correctOptionIndex: cq.correctOptionIndex,
      conceptExplanation: cq.conceptExplanation,
      interpretation: interp,
      parameters,
      calculation: calc,
    });
  });

  return deck;
}

export function createParametricVariation(
  item: QuizQuestionItem,
  seed: number,
  sigFigs = 4
): QuizQuestionItem {
  if (item.kind !== 'numeric') return item;
  const p = { ...item.parameters };
  const s = ((seed % 5) + 1);

  if (p.modelType === 'inclined_plane') {
    p.angle = 20 + s * 6;
    p.mass = 3 + s * 2;
  } else if (p.modelType === 'projectile_motion') {
    p.initialVelocity = 15 + s * 4;
    p.angle = 25 + s * 8;
  } else if (p.modelType === 'newtons_second_law') {
    p.appliedForce = 40 + s * 12;
    p.mass = 6 + s * 2;
  } else if (p.modelType === 'constant_acceleration') {
    p.accelerationInput = 2 + s;
    p.time = 3 + s;
  } else if (p.modelType === 'energy_work') {
    p.appliedForce = 25 + s * 8;
    p.distance = 5 + s * 2;
  } else if (p.modelType === 'momentum_impulse') {
    p.initialVelocity = 4 + s * 2;
    p.mass = 2 + s;
  } else if (p.modelType === 'circular_motion') {
    p.initialVelocity = 5 + s * 2;
    p.radius = 1.5 + s * 0.5;
  }

  const calc = calculatePhysicsModel(p, sigFigs);
  const metric = calc.metrics.find((m) => m.id === item.targetMetricId) ?? calc.metrics[0];
  const givenChips: string[] = [];
  if (p.modelType === 'inclined_plane') {
    givenChips.push(`m = ${p.mass} kg`, `θ = ${p.angle}°`, `μ = ${p.mu}`);
  } else if (p.modelType === 'projectile_motion') {
    givenChips.push(`v₀ = ${p.initialVelocity} m/s`, `θ = ${p.angle}°`, `h₀ = ${p.initialHeight} m`);
  } else if (p.modelType === 'newtons_second_law') {
    givenChips.push(`m = ${p.mass} kg`, `F = ${p.appliedForce} N`, `μ = ${p.mu}`);
  } else if (p.modelType === 'constant_acceleration') {
    givenChips.push(`v₀ = ${p.initialVelocity} m/s`, `a = ${p.accelerationInput} m/s²`, `t = ${p.time} s`);
  } else if (p.modelType === 'energy_work') {
    givenChips.push(`F = ${p.appliedForce} N`, `d = ${p.distance} m`, `θ = ${p.forceAngle}°`);
  } else if (p.modelType === 'momentum_impulse') {
    givenChips.push(`m₁ = ${p.mass} kg`, `v₁ = ${p.initialVelocity} m/s`, `m₂ = ${p.mass2} kg`, `e = ${p.restitution}`);
  } else if (p.modelType === 'circular_motion') {
    givenChips.push(`m = ${p.mass} kg`, `v = ${p.initialVelocity} m/s`, `r = ${p.radius} m`);
  }

  return {
    ...item,
    id: `${item.id}-v${seed}`,
    givenChips,
    parameters: p,
    calculation: calc,
    targetMetric: metric,
  };
}
