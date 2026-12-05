import {
  CalculatedMetric,
  EquationCalculationBlock,
  ForceSweepPoint,
  ForceVector,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsModelType,
  PhysicsParameters,
  ProblemSolvingStep,
  TimeSeriesPoint,
  TrajectoryPoint,
  UnitSystemPreference,
  VariableControlConfig,
} from './types';
import { convertToCanonicalSI, degToRad, formatNumber, formatQuantity, normalizeUnitKey, radToDeg } from './units';

export function getDefaultParameters(modelType: PhysicsModelType, defaultGravity = 9.81): PhysicsParameters {
  return {
    modelType,
    mass: 5,
    mass2: 5,
    angle: modelType === 'projectile_motion' ? 45 : 30,
    mu: 0,
    appliedForce: 0,
    forceAngle: 0,
    initialVelocity: modelType === 'projectile_motion' ? 20 : 0,
    velocity2: 0,
    accelerationInput: 3,
    initialHeight: 0,
    distance: 10,
    radius: 5,
    time: 5,
    gravity: defaultGravity,
    restitution: 1,
  };
}

export function getVariableControls(modelType: PhysicsModelType): VariableControlConfig[] {
  switch (modelType) {
    case 'inclined_plane':
      return [
        { key: 'mass', symbol: 'm', label: 'Mass', unit: 'kg', min: 0.5, max: 100, step: 0.5 },
        { key: 'angle', symbol: 'θ', label: 'Incline Angle', unit: 'deg', min: 1, max: 85, step: 1 },
        { key: 'mu', symbol: 'μ', label: 'Friction Coeff.', unit: '', min: 0, max: 1.0, step: 0.02 },
        { key: 'appliedForce', symbol: 'F_app', label: 'Applied Force (+up slope)', unit: 'N', min: -200, max: 200, step: 1 },
        { key: 'gravity', symbol: 'g', label: 'Gravity', unit: 'm/s²', min: 1, max: 25, step: 0.01 },
      ];
    case 'projectile_motion':
      return [
        { key: 'initialVelocity', symbol: 'v₀', label: 'Launch Speed', unit: 'm/s', min: 1, max: 100, step: 0.5 },
        { key: 'angle', symbol: 'θ', label: 'Launch Angle', unit: 'deg', min: 0, max: 89, step: 1 },
        { key: 'initialHeight', symbol: 'h₀', label: 'Launch Height', unit: 'm', min: 0, max: 100, step: 0.5 },
        { key: 'mass', symbol: 'm', label: 'Projectile Mass', unit: 'kg', min: 0.1, max: 50, step: 0.1 },
        { key: 'gravity', symbol: 'g', label: 'Gravity', unit: 'm/s²', min: 1, max: 25, step: 0.01 },
      ];
    case 'newtons_second_law':
      return [
        { key: 'mass', symbol: 'm', label: 'Mass', unit: 'kg', min: 0.5, max: 100, step: 0.5 },
        { key: 'appliedForce', symbol: 'F_app', label: 'Applied Force', unit: 'N', min: -250, max: 500, step: 1 },
        { key: 'forceAngle', symbol: 'φ', label: 'Force Angle', unit: 'deg', min: 0, max: 60, step: 1 },
        { key: 'mu', symbol: 'μ', label: 'Kinetic Friction', unit: '', min: 0, max: 1.0, step: 0.02 },
        { key: 'time', symbol: 't', label: 'Duration', unit: 's', min: 0.5, max: 30, step: 0.5 },
        { key: 'gravity', symbol: 'g', label: 'Gravity', unit: 'm/s²', min: 1, max: 25, step: 0.01 },
      ];
    case 'constant_acceleration':
      return [
        { key: 'initialVelocity', symbol: 'v₀', label: 'Initial Velocity', unit: 'm/s', min: -50, max: 50, step: 0.5 },
        { key: 'accelerationInput', symbol: 'a', label: 'Acceleration', unit: 'm/s²', min: -20, max: 20, step: 0.25 },
        { key: 'time', symbol: 't', label: 'Time Interval', unit: 's', min: 0.5, max: 30, step: 0.5 },
        { key: 'mass', symbol: 'm', label: 'Object Mass', unit: 'kg', min: 0.5, max: 2000, step: 1 },
      ];
    case 'energy_work':
      return [
        { key: 'mass', symbol: 'm', label: 'Mass', unit: 'kg', min: 0.5, max: 100, step: 0.5 },
        { key: 'initialVelocity', symbol: 'v', label: 'Speed', unit: 'm/s', min: 0, max: 60, step: 0.5 },
        { key: 'initialHeight', symbol: 'h', label: 'Height', unit: 'm', min: 0, max: 100, step: 0.5 },
        { key: 'appliedForce', symbol: 'F', label: 'Applied Force', unit: 'N', min: 0, max: 300, step: 1 },
        { key: 'distance', symbol: 'd', label: 'Displacement', unit: 'm', min: 0, max: 100, step: 0.5 },
        { key: 'forceAngle', symbol: 'θ', label: 'Force Angle', unit: 'deg', min: 0, max: 180, step: 1 },
        { key: 'time', symbol: 't', label: 'Time', unit: 's', min: 0.5, max: 60, step: 0.5 },
      ];
    case 'momentum_impulse':
      return [
        { key: 'mass', symbol: 'm₁', label: 'Mass 1', unit: 'kg', min: 0.5, max: 100, step: 0.5 },
        { key: 'initialVelocity', symbol: 'v₁', label: 'Initial Velocity 1', unit: 'm/s', min: -30, max: 30, step: 0.5 },
        { key: 'mass2', symbol: 'm₂', label: 'Mass 2', unit: 'kg', min: 0.5, max: 100, step: 0.5 },
        { key: 'velocity2', symbol: 'v₂', label: 'Initial Velocity 2', unit: 'm/s', min: -30, max: 30, step: 0.5 },
        { key: 'restitution', symbol: 'e', label: 'Restitution (0=inelastic, 1=elastic)', unit: '', min: 0, max: 1, step: 0.1 },
        { key: 'time', symbol: 'Δt', label: 'Collision Duration', unit: 's', min: 0.05, max: 2, step: 0.05 },
      ];
    case 'circular_motion':
      return [
        { key: 'mass', symbol: 'm', label: 'Mass', unit: 'kg', min: 0.1, max: 50, step: 0.1 },
        { key: 'initialVelocity', symbol: 'v', label: 'Tangential Speed', unit: 'm/s', min: 0.5, max: 60, step: 0.5 },
        { key: 'radius', symbol: 'r', label: 'Path Radius', unit: 'm', min: 0.5, max: 100, step: 0.5 },
      ];
    default:
      return [];
  }
}

export function extractParametersFromInterpretation(
  interpretation: PhysicsInterpretation,
  defaultGravity = 9.81,
  unitPreference: UnitSystemPreference = 'si'
): { parameters: PhysicsParameters; unitWarnings: string[] } {
  const modelType = interpretation.physicsModel.type || interpretation.problemType;
  const params = getDefaultParameters(modelType, defaultGravity);
  const unitWarnings: string[] = [];

  // Apply explicit parameters provided by structured model first
  const POSITIVE_ONLY_KEYS = new Set(['mass', 'mass2', 'radius', 'time', 'gravity']);
  const rawParams = interpretation.physicsModel.parameters || {};
  Object.entries(rawParams).forEach(([k, val]) => {
    if (typeof val === 'number' && Number.isFinite(val) && k in params) {
      if (POSITIVE_ONLY_KEYS.has(k) && val <= 0) return;
      (params as unknown as Record<string, number>)[k] = val;
    }
  });

  // Fallback mass from identified primary object if not explicitly set
  let massSetFromVar = false;
  const primaryObjMass = interpretation.objects?.[0]?.mass;
  if (primaryObjMass && Number.isFinite(primaryObjMass.value) && !('mass' in rawParams)) {
    const conv = convertToCanonicalSI(primaryObjMass.value, primaryObjMass.unit || 'kg', 'mass');
    if (conv.ok && conv.value > 0) {
      params.mass = conv.value;
    }
  }

  const recordConversionIfStrictSI = (rawVal: number, rawUnit: string, siVal: number, siUnit: string) => {
    const normRaw = normalizeUnitKey(rawUnit);
    const normSI = normalizeUnitKey(siUnit);
    if (
      unitPreference === 'si' &&
      rawUnit &&
      normRaw !== normSI &&
      Math.abs(rawVal - siVal) > 1e-6 &&
      !(normSI === 'deg' && (normRaw === 'degree' || normRaw === 'degrees' || normRaw === '°'))
    ) {
      unitWarnings.push(
        `Converted non-SI input (${rawVal} ${rawUnit}) to ${formatNumber(siVal, 4)} ${siUnit} (Strict SI mode).`
      );
    }
  };

  // Validate and convert knownVariables in SI units
  for (const v of interpretation.knownVariables || []) {
    const sym = v.symbol.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const name = v.name.toLowerCase();
    const val = v.value;
    const unit = v.unit || '';

    if ((sym === 'm' || sym === 'm1' || name.includes('mass 1') || name === 'mass') && !massSetFromVar) {
      const conv = convertToCanonicalSI(val, unit || 'kg', 'mass');
      if (conv.ok) {
        if (conv.value <= 0) {
          unitWarnings.push('Mass must be positive; clamped to 0.01 kg minimum.');
        }
        params.mass = Math.max(0.01, conv.value);
        massSetFromVar = true;
        recordConversionIfStrictSI(val, unit, params.mass, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'm2' || name.includes('mass 2')) {
      const conv = convertToCanonicalSI(val, unit || 'kg', 'mass');
      if (conv.ok) {
        if (conv.value <= 0) {
          unitWarnings.push('Secondary mass must be positive; clamped to 0.01 kg minimum.');
        }
        params.mass2 = Math.max(0.01, conv.value);
        recordConversionIfStrictSI(val, unit, params.mass2, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (
      sym === 'theta' ||
      sym === 'theta_0' ||
      sym === 'theta0' ||
      sym === 'alpha' ||
      sym === 'angle' ||
      name.includes('incline') ||
      name.includes('launch angle') ||
      (name.includes('angle') && !name.includes('force'))
    ) {
      const conv = convertToCanonicalSI(val, unit || 'deg', 'angle');
      if (conv.ok) {
        params.angle = conv.value;
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'phi' || name.includes('force angle')) {
      const conv = convertToCanonicalSI(val, unit || 'deg', 'angle');
      if (conv.ok) {
        params.forceAngle = conv.value;
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (
      sym === 'mu' ||
      sym === 'mu_k' ||
      sym === 'mu_s' ||
      sym === 'muk' ||
      sym === 'mus' ||
      (name.includes('friction') && !name.includes('force'))
    ) {
      const normMuUnit = normalizeUnitKey(unit);
      if (
        normMuUnit === '' ||
        normMuUnit === 'dimensionless' ||
        normMuUnit === 'unitless' ||
        normMuUnit === 'none' ||
        normMuUnit === '-' ||
        normMuUnit === '1'
      ) {
        params.mu = Math.max(0, val);
      } else {
        unitWarnings.push(`Friction coefficient should be dimensionless (received "${unit}").`);
      }
    } else if (
      sym === 'v0' ||
      sym === 'v_0' ||
      sym === 'u' ||
      sym === 'u0' ||
      sym === 'vi' ||
      sym === 'v_i' ||
      sym === 'v1' ||
      (sym === 'v' && !name.includes('final')) ||
      name.includes('initial velocity') ||
      name.includes('initial speed') ||
      name.includes('launch speed') ||
      name === 'speed'
    ) {
      const conv = convertToCanonicalSI(val, unit || 'm/s', 'velocity');
      if (conv.ok) {
        params.initialVelocity = conv.value;
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'v2' || name.includes('velocity 2')) {
      const conv = convertToCanonicalSI(val, unit || 'm/s', 'velocity');
      if (conv.ok) {
        params.velocity2 = conv.value;
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'a' && modelType === 'constant_acceleration') {
      const conv = convertToCanonicalSI(val, unit || 'm/s^2', 'acceleration');
      if (conv.ok) {
        params.accelerationInput = conv.value;
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (
      sym === 'f' ||
      sym === 'f_net' ||
      sym === 'f_app' ||
      (name.includes('force') &&
        !name.includes('normal') &&
        !name.includes('weight') &&
        !name.includes('friction') &&
        !name.includes('gravitational'))
    ) {
      const conv = convertToCanonicalSI(val, unit || 'N', 'force');
      if (conv.ok) {
        params.appliedForce = conv.value;
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'h' || sym === 'h0' || sym === 'y0' || name.includes('height')) {
      const conv = convertToCanonicalSI(val, unit || 'm', 'length');
      if (conv.ok) {
        params.initialHeight = Math.max(0, conv.value);
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'd' || sym === 's' || sym === 'x' || name.includes('distance') || name.includes('displacement')) {
      const conv = convertToCanonicalSI(val, unit || 'm', 'length');
      if (conv.ok) {
        params.distance = Math.max(0, conv.value);
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'r' || name.includes('radius')) {
      const conv = convertToCanonicalSI(val, unit || 'm', 'length');
      if (conv.ok) {
        params.radius = Math.max(0.01, conv.value);
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 't' || sym === 'dt' || name.includes('time') || name.includes('duration')) {
      const conv = convertToCanonicalSI(val, unit || 's', 'time');
      if (conv.ok) {
        params.time = Math.max(0.01, conv.value);
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    } else if (sym === 'g' || name.includes('gravity')) {
      const conv = convertToCanonicalSI(val, unit || 'm/s^2', 'acceleration');
      if (conv.ok) {
        params.gravity = Math.max(0.1, conv.value);
        recordConversionIfStrictSI(val, unit, conv.value, conv.unit);
      } else unitWarnings.push(conv.error || '');
    }
  }

  // SUVAT fallback inference when AI gives final velocity v_f or displacement s instead of a or t
  if (modelType === 'constant_acceleration') {
    const hasExplicitA =
      'accelerationInput' in rawParams ||
      (interpretation.knownVariables || []).some((kv) => kv.symbol.toLowerCase().replace(/[^a-z0-9_]/g, '') === 'a');
    const hasExplicitT =
      'time' in rawParams ||
      (interpretation.knownVariables || []).some((kv) => {
        const s = kv.symbol.toLowerCase().replace(/[^a-z0-9_]/g, '');
        return s === 't' || s === 'dt';
      });
    const finalVelVar = (interpretation.knownVariables || []).find((kv) => {
      const s = kv.symbol.toLowerCase().replace(/[^a-z0-9_]/g, '');
      const n = kv.name.toLowerCase();
      return s === 'vf' || s === 'v_f' || n.includes('final velocity') || n.includes('final speed');
    });
    let finalVelSI: number | null = null;
    if (finalVelVar) {
      const convVf = convertToCanonicalSI(finalVelVar.value, finalVelVar.unit || 'm/s', 'velocity');
      if (convVf.ok) finalVelSI = convVf.value;
    }

    if (!hasExplicitA && finalVelSI !== null && hasExplicitT && params.time > 0) {
      params.accelerationInput = Number(((finalVelSI - params.initialVelocity) / params.time).toFixed(4));
    } else if (!hasExplicitT && params.distance > 0 && Math.abs(params.accelerationInput) > 1e-6) {
      const disc = params.initialVelocity * params.initialVelocity + 2 * params.accelerationInput * params.distance;
      if (disc >= 0) {
        const tPos = (-params.initialVelocity + Math.sqrt(disc)) / params.accelerationInput;
        if (tPos > 0.01) params.time = Number(tPos.toFixed(4));
      }
    }
  }

  return { parameters: params, unitWarnings: unitWarnings.filter(Boolean) };
}

export function calculatePhysicsModel(
  params: PhysicsParameters,
  sigFigs = 4
): PhysicsCalculationResult {
  switch (params.modelType) {
    case 'inclined_plane':
      return calculateInclinedPlane(params, sigFigs);
    case 'projectile_motion':
      return calculateProjectileMotion(params, sigFigs);
    case 'newtons_second_law':
      return calculateNewtonsSecondLaw(params, sigFigs);
    case 'constant_acceleration':
      return calculateConstantAcceleration(params, sigFigs);
    case 'energy_work':
      return calculateEnergyWork(params, sigFigs);
    case 'momentum_impulse':
      return calculateMomentumImpulse(params, sigFigs);
    case 'circular_motion':
      return calculateCircularMotion(params, sigFigs);
    default:
      return {
        modelType: 'unsupported',
        metrics: [],
        forces: [],
        equations: [],
        steps: [],
        timeSeries: [],
        trajectory: [],
        sweepData: {
          xLabel: 'Parameter',
          xUnit: '',
          primaryLabel: 'Output',
          secondaryLabel: 'Secondary',
          tertiaryLabel: 'Tertiary',
          points: [],
        },
        warnings: ['This physics model is not yet supported by the deterministic calculation engine.'],
      };
  }
}

function calculateInclinedPlane(p: PhysicsParameters, sigFigs: number): PhysicsCalculationResult {
  const m = Math.max(0.01, p.mass);
  const thetaDeg = Math.max(0, Math.min(89.9, p.angle));
  const thetaRad = degToRad(thetaDeg);
  const mu = Math.max(0, p.mu);
  const g = Math.max(0.1, p.gravity);
  const fApp = p.appliedForce; // positive = up the slope, negative = down the slope

  const W = m * g;
  const N = W * Math.cos(thetaRad);
  const fParallel = W * Math.sin(thetaRad); // down-slope gravity component
  const fFrictionMax = mu * N;

  // Driving force without friction (positive = down the slope)
  const fDriveDown = fParallel - fApp;
  let fFriction = 0;
  let fNetDown = 0;
  let equilibriumState: 'sliding' | 'static_equilibrium' = 'sliding';

  if (Math.abs(fDriveDown) <= fFrictionMax && mu > 0) {
    // Object stays stationary (static equilibrium)
    fFriction = -fDriveDown;
    fNetDown = 0;
    equilibriumState = 'static_equilibrium';
  } else if (fDriveDown > 0) {
    // Slides down the slope -> friction acts up the slope
    fFriction = fFrictionMax;
    fNetDown = fDriveDown - fFrictionMax;
  } else {
    // Pushed up the slope -> friction acts down the slope
    fFriction = -fFrictionMax;
    fNetDown = fDriveDown + fFrictionMax;
  }

  const a = fNetDown / m; // magnitude along slope; positive means down-slope

  const metrics: CalculatedMetric[] = [
    {
      id: 'acceleration',
      symbol: 'a',
      label: a >= 0 ? 'Acceleration (down slope)' : 'Acceleration (up slope)',
      value: Math.abs(a),
      signedValue: a,
      unit: 'm/s²',
      formatted: formatQuantity(Math.abs(a), 'm/s²', sigFigs),
      isPrimary: true,
      note: equilibriumState === 'static_equilibrium' ? 'Static equilibrium (friction holds block)' : undefined,
    },
    {
      id: 'weight',
      symbol: 'W',
      label: 'Weight',
      value: W,
      unit: 'N',
      formatted: formatQuantity(W, 'N', sigFigs),
    },
    {
      id: 'normal',
      symbol: 'N',
      label: 'Normal Force',
      value: N,
      unit: 'N',
      formatted: formatQuantity(N, 'N', sigFigs),
    },
    {
      id: 'parallel',
      symbol: 'F_∥',
      label: 'Parallel Gravity Component',
      value: fParallel,
      unit: 'N',
      formatted: formatQuantity(fParallel, 'N', sigFigs),
    },
    {
      id: 'friction',
      symbol: 'F_f',
      label: 'Friction Force',
      value: Math.abs(fFriction),
      unit: 'N',
      formatted: formatQuantity(Math.abs(fFriction), 'N', sigFigs),
    },
    {
      id: 'net_force',
      symbol: 'F_net',
      label: 'Net Force Along Slope',
      value: Math.abs(fNetDown),
      unit: 'N',
      formatted: formatQuantity(Math.abs(fNetDown), 'N', sigFigs),
    },
  ];

  const forces: ForceVector[] = [
    {
      id: 'weight',
      label: 'Weight',
      symbol: 'W',
      magnitude: W,
      angleDeg: 270,
      color: '#F59E0B',
      category: 'primary',
      description: 'Gravitational force acting vertically downward (mg).',
    },
    {
      id: 'normal',
      label: 'Normal Force',
      symbol: 'N',
      magnitude: N,
      angleDeg: 90 - thetaDeg,
      color: '#06B6D4',
      category: 'primary',
      description: 'Surface contact force perpendicular to the inclined plane.',
    },
    {
      id: 'w_parallel',
      label: 'Weight Parallel',
      symbol: 'W_∥',
      magnitude: fParallel,
      angleDeg: 180 + thetaDeg,
      color: '#38BDF8',
      category: 'component',
      description: 'Component of weight parallel to the incline (mg sin θ).',
    },
    {
      id: 'w_perp',
      label: 'Weight Perpendicular',
      symbol: 'W_⊥',
      magnitude: N,
      angleDeg: 270 - thetaDeg,
      color: '#818CF8',
      category: 'component',
      description: 'Component of weight perpendicular to the incline (mg cos θ).',
    },
  ];

  if (Math.abs(fFriction) > 1e-6) {
    forces.push({
      id: 'friction',
      label: 'Friction Force',
      symbol: 'F_f',
      magnitude: Math.abs(fFriction),
      angleDeg: fDriveDown >= 0 ? thetaDeg : 180 + thetaDeg,
      color: '#FB7185',
      category: 'primary',
      description: 'Resistive contact force opposing motion along the slope.',
    });
  }

  if (Math.abs(fApp) > 1e-6) {
    forces.push({
      id: 'applied',
      label: 'Applied Force',
      symbol: 'F_app',
      magnitude: Math.abs(fApp),
      angleDeg: fApp >= 0 ? thetaDeg : 180 + thetaDeg,
      color: '#34D399',
      category: 'primary',
      description: 'External force applied parallel to the inclined plane.',
    });
  }

  const equations: EquationCalculationBlock[] = [
    {
      id: 'eq_weight',
      title: '1. Gravitational Weight',
      symbolicLatex: 'W = m g',
      substitutionLatex: `W = (${formatNumber(m, sigFigs)}\\text{ kg})(${formatNumber(g, sigFigs)}\\text{ m/s}^2)`,
      resultLatex: `W = ${formatNumber(W, sigFigs)}\\text{ N}`,
      resultText: formatQuantity(W, 'N', sigFigs),
      explanation: 'Weight acts vertically downward toward Earth’s center.',
    },
    {
      id: 'eq_normal',
      title: '2. Normal Force (Perpendicular Axis)',
      symbolicLatex: 'N = m g \\cos\\theta',
      substitutionLatex: `N = (${formatNumber(W, sigFigs)}\\text{ N})\\cos(${formatNumber(thetaDeg, sigFigs)}^\\circ)`,
      resultLatex: `N = ${formatNumber(N, sigFigs)}\\text{ N}`,
      resultText: formatQuantity(N, 'N', sigFigs),
      explanation: 'Since there is no acceleration perpendicular to the slope, N balances the perpendicular component of weight.',
    },
    {
      id: 'eq_parallel',
      title: '3. Parallel Gravitational Component',
      symbolicLatex: 'F_{\\parallel} = m g \\sin\\theta',
      substitutionLatex: `F_{\\parallel} = (${formatNumber(W, sigFigs)}\\text{ N})\\sin(${formatNumber(thetaDeg, sigFigs)}^\\circ)`,
      resultLatex: `F_{\\parallel} = ${formatNumber(fParallel, sigFigs)}\\text{ N}`,
      resultText: formatQuantity(fParallel, 'N', sigFigs),
      explanation: 'This component pulls the block down along the incline.',
    },
    ...(mu > 0
      ? [
          {
            id: 'eq_friction',
            title: '4. Friction Force',
            symbolicLatex: 'F_f = \\mu N',
            substitutionLatex: `F_{f,\\max} = (${formatNumber(mu, sigFigs)})(${formatNumber(N, sigFigs)}\\text{ N})`,
            resultLatex: `F_f = ${formatNumber(Math.abs(fFriction), sigFigs)}\\text{ N}`,
            resultText: formatQuantity(Math.abs(fFriction), 'N', sigFigs),
            explanation:
              equilibriumState === 'static_equilibrium'
                ? 'Static friction matches the driving force, holding the block at rest.'
                : 'Kinetic friction opposes the direction of sliding along the slope.',
          },
        ]
      : []),
    {
      id: 'eq_net',
      title: mu > 0 ? '5. Newton’s Second Law Along Slope' : '4. Newton’s Second Law Along Slope',
      symbolicLatex:
        fDriveDown < 0
          ? mu > 0
            ? 'a = \\frac{F_{\\text{app}} - F_{\\parallel} - F_f}{m}'
            : 'a = \\frac{F_{\\text{app}} - F_{\\parallel}}{m}'
          : mu > 0
            ? 'a = \\frac{F_{\\parallel} - F_{\\text{app}} - F_f}{m}'
            : Math.abs(fApp) > 0
              ? 'a = \\frac{F_{\\parallel} - F_{\\text{app}}}{m}'
              : 'a = \\frac{F_{\\parallel}}{m} = g\\sin\\theta',
      substitutionLatex:
        mu > 0 || Math.abs(fApp) > 0
          ? `a = \\frac{${formatNumber(Math.abs(fNetDown), sigFigs)}\\text{ N}}{${formatNumber(m, sigFigs)}\\text{ kg}}`
          : `a = (${formatNumber(g, sigFigs)}\\text{ m/s}^2)\\sin(${formatNumber(thetaDeg, sigFigs)}^\\circ)`,
      resultLatex: `a = ${formatNumber(Math.abs(a), sigFigs)}\\text{ m/s}^2`,
      resultText: formatQuantity(Math.abs(a), 'm/s²', sigFigs),
      explanation: 'Dividing the net force magnitude along the slope by the mass yields the block’s acceleration.',
    },
  ];

  const steps: ProblemSolvingStep[] = [
    {
      stepNumber: 1,
      title: 'Identify the physical situation',
      summary: `A ${formatNumber(m, sigFigs)} kg block on a ${formatNumber(thetaDeg, sigFigs)}° incline${mu > 0 ? ` with friction μ = ${formatNumber(mu, sigFigs)}` : ' (frictionless)'}.`,
      detail: 'We align the coordinate system so the x-axis runs parallel to the slope (downward positive) and the y-axis runs perpendicular to the slope.',
    },
    {
      stepNumber: 2,
      title: 'List known variables',
      summary: `m = ${formatNumber(m, sigFigs)} kg, θ = ${formatNumber(thetaDeg, sigFigs)}°, μ = ${formatNumber(mu, sigFigs)}, g = ${formatNumber(g, sigFigs)} m/s².`,
      detail: 'All quantities are verified in SI units and degrees are converted to radians before trigonometric evaluation.',
    },
    {
      stepNumber: 3,
      title: 'Identify unknown variables',
      summary: 'Acceleration a along the incline, Normal force N, and force components.',
      detail: 'Because the block remains on the surface, perpendicular acceleration a_y = 0.',
    },
    {
      stepNumber: 4,
      title: 'Select the Physics principle',
      summary: 'Newton’s Second Law (ΣF = ma) resolved into slope-aligned axes.',
      detail: 'Decomposing weight mg into parallel (mg sin θ) and perpendicular (mg cos θ) components decouples the normal force from motion along the plane.',
    },
    {
      stepNumber: 5,
      title: 'Construct the equations',
      summary: 'N = mg cos θ, F_∥ = mg sin θ, and F_net = F_∥ - F_app - F_f.',
      detail: 'Check signs carefully: friction always opposes the direction of motion or impending motion.',
      latex: 'F_{\\text{net}} = m g \\sin\\theta - F_{\\text{app}} - F_f',
    },
    {
      stepNumber: 6,
      title: 'Substitute numerical values',
      summary: `W = ${formatNumber(W, sigFigs)} N, N = ${formatNumber(N, sigFigs)} N, F_∥ = ${formatNumber(fParallel, sigFigs)} N.`,
      detail: `Net force along slope is ${formatNumber(fNetDown, sigFigs)} N.`,
    },
    {
      stepNumber: 7,
      title: 'Calculate the result',
      summary: `a = ${formatQuantity(Math.abs(a), 'm/s²', sigFigs)}.`,
      detail:
        equilibriumState === 'static_equilibrium'
          ? 'The driving force does not exceed maximum static friction, so acceleration is zero.'
          : `The block accelerates ${a >= 0 ? 'down' : 'up'} the slope at ${formatNumber(Math.abs(a), sigFigs)} m/s².`,
    },
    {
      stepNumber: 8,
      title: 'Check units and physical meaning',
      summary: 'N / kg = (kg·m/s²) / kg = m/s². At θ → 0°, a → 0; at θ → 90°, a → g.',
      detail: `At θ = ${formatNumber(thetaDeg, sigFigs)}°, acceleration is ${(Math.abs(a) / g * 100).toFixed(1)}% of free-fall gravity.`,
    },
  ];

  // Time series over simulation duration (with physically consistent PE reference height)
  const tMax = Math.max(1, p.time || 5);
  const sMax = 0.5 * Math.abs(a) * tMax * tMax;
  const maxVerticalExcursion = sMax * Math.sin(thetaRad);
  const hStart = a >= 0 ? Math.max(10, maxVerticalExcursion * 1.05) : 0;

  const timeSeries: TimeSeriesPoint[] = [];
  const samples = 25;
  for (let i = 0; i <= samples; i++) {
    const t = (tMax * i) / samples;
    const v = Math.abs(a) * t;
    const s = 0.5 * Math.abs(a) * t * t;
    const verticalDelta = s * Math.sin(thetaRad);
    const height = a >= 0 ? Math.max(0, hStart - verticalDelta) : verticalDelta;
    const ke = 0.5 * m * v * v;
    const pe = m * g * height;
    timeSeries.push({
      t: Number(t.toFixed(2)),
      position: Number(s.toFixed(3)),
      velocity: Number(v.toFixed(3)),
      acceleration: Number(Math.abs(a).toFixed(3)),
      kineticEnergy: Number(ke.toFixed(2)),
      potentialEnergy: Number(pe.toFixed(2)),
      totalEnergy: Number((ke + pe).toFixed(2)),
    });
  }

  // Sweep angle from 5 to 85 deg using the exact same appliedForce & static friction logic
  const sweepPoints: ForceSweepPoint[] = [];
  for (let ang = 5; ang <= 85; ang += 5) {
    const r = degToRad(ang);
    const nVal = W * Math.cos(r);
    const pVal = W * Math.sin(r);
    const fMaxS = mu * nVal;
    const fDriveS = pVal - fApp;
    let netS = 0;
    if (Math.abs(fDriveS) <= fMaxS && mu > 0) {
      netS = 0;
    } else if (fDriveS > 0) {
      netS = fDriveS - fMaxS;
    } else {
      netS = fDriveS + fMaxS;
    }
    sweepPoints.push({
      paramValue: ang,
      primaryOutput: Number(Math.abs(netS / m).toFixed(3)),
      secondaryOutput: Number(nVal.toFixed(2)),
      tertiaryOutput: Number(pVal.toFixed(2)),
    });
  }

  return {
    modelType: 'inclined_plane',
    metrics,
    forces,
    equations,
    steps,
    timeSeries,
    trajectory: [],
    sweepData: {
      xLabel: 'Incline Angle θ',
      xUnit: 'deg',
      primaryLabel: 'Acceleration (m/s²)',
      secondaryLabel: 'Normal Force (N)',
      tertiaryLabel: 'Parallel Force (N)',
      points: sweepPoints,
    },
    equilibriumState,
    warnings: [],
  };
}

function calculateProjectileMotion(p: PhysicsParameters, sigFigs: number): PhysicsCalculationResult {
  const v0 = Math.max(0.01, p.initialVelocity);
  const thetaDeg = Math.max(0, Math.min(89.9, p.angle));
  const thetaRad = degToRad(thetaDeg);
  const h0 = Math.max(0, p.initialHeight);
  const g = Math.max(0.1, p.gravity);
  const m = Math.max(0.01, p.mass);

  const vx = v0 * Math.cos(thetaRad);
  const vy0 = v0 * Math.sin(thetaRad);
  const tPeak = vy0 / g;
  const maxHeight = h0 + (vy0 * vy0) / (2 * g);
  // Solve y(T) = h0 + vy0*T - 0.5*g*T^2 = 0
  const flightTime = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * h0)) / g;
  const range = vx * flightTime;
  const vyFinal = vy0 - g * flightTime;
  const impactSpeed = Math.sqrt(vx * vx + vyFinal * vyFinal);
  const impactAngle = radToDeg(Math.atan2(Math.abs(vyFinal), vx));

  const metrics: CalculatedMetric[] = [
    {
      id: 'max_height',
      symbol: 'H',
      label: 'Maximum Height',
      value: maxHeight,
      unit: 'm',
      formatted: formatQuantity(maxHeight, 'm', sigFigs),
      isPrimary: true,
    },
    {
      id: 'flight_time',
      symbol: 'T',
      label: 'Time of Flight',
      value: flightTime,
      unit: 's',
      formatted: formatQuantity(flightTime, 's', sigFigs),
      isPrimary: true,
    },
    {
      id: 'range',
      symbol: 'R',
      label: 'Horizontal Range',
      value: range,
      unit: 'm',
      formatted: formatQuantity(range, 'm', sigFigs),
      isPrimary: true,
    },
    {
      id: 'vx',
      symbol: 'v_x',
      label: 'Horizontal Velocity',
      value: vx,
      unit: 'm/s',
      formatted: formatQuantity(vx, 'm/s', sigFigs),
    },
    {
      id: 'vy0',
      symbol: 'v_{y0}',
      label: 'Initial Vertical Velocity',
      value: vy0,
      unit: 'm/s',
      formatted: formatQuantity(vy0, 'm/s', sigFigs),
    },
    {
      id: 'impact_speed',
      symbol: 'v_f',
      label: 'Impact Speed',
      value: impactSpeed,
      unit: 'm/s',
      formatted: formatQuantity(impactSpeed, 'm/s', sigFigs),
      note: `Impact angle: ${formatNumber(impactAngle, sigFigs)}° below horizontal`,
    },
  ];

  const forces: ForceVector[] = [
    {
      id: 'v0',
      label: 'Initial Velocity',
      symbol: 'v₀',
      magnitude: v0,
      angleDeg: thetaDeg,
      color: '#06B6D4',
      category: 'primary',
      description: 'Launch velocity vector at angle θ above horizontal.',
    },
    {
      id: 'vx',
      label: 'Horizontal Component',
      symbol: 'v_x',
      magnitude: vx,
      angleDeg: 0,
      color: '#38BDF8',
      category: 'component',
      description: 'Constant horizontal velocity (v₀ cos θ).',
    },
    {
      id: 'vy0',
      label: 'Vertical Component',
      symbol: 'v_{y0}',
      magnitude: vy0,
      angleDeg: 90,
      color: '#A78BFA',
      category: 'component',
      description: 'Initial vertical velocity (v₀ sin θ).',
    },
    {
      id: 'gravity',
      label: 'Weight',
      symbol: 'mg',
      magnitude: m * g,
      angleDeg: 270,
      color: '#F59E0B',
      category: 'primary',
      description: 'Constant downward gravitational force during flight.',
    },
  ];

  const equations: EquationCalculationBlock[] = [
    {
      id: 'eq_components',
      title: '1. Velocity Components',
      symbolicLatex: 'v_x = v_0\\cos\\theta, \\quad v_{y0} = v_0\\sin\\theta',
      substitutionLatex: `v_x = ${formatNumber(v0, sigFigs)}\\cos(${formatNumber(thetaDeg, sigFigs)}^\\circ), \\quad v_{y0} = ${formatNumber(v0, sigFigs)}\\sin(${formatNumber(thetaDeg, sigFigs)}^\\circ)`,
      resultLatex: `v_x = ${formatNumber(vx, sigFigs)}\\text{ m/s}, \\quad v_{y0} = ${formatNumber(vy0, sigFigs)}\\text{ m/s}`,
      resultText: `vx = ${formatQuantity(vx, 'm/s', sigFigs)}, vy₀ = ${formatQuantity(vy0, 'm/s', sigFigs)}`,
      explanation: 'Horizontal and vertical motion are independent; gravity affects only the vertical component.',
    },
    {
      id: 'eq_height',
      title: '2. Maximum Height',
      symbolicLatex: 'H = h_0 + \\frac{v_0^2 \\sin^2\\theta}{2g}',
      substitutionLatex: `H = ${formatNumber(h0, sigFigs)} + \\frac{(${formatNumber(vy0, sigFigs)})^2}{2(${formatNumber(g, sigFigs)})}`,
      resultLatex: `H = ${formatNumber(maxHeight, sigFigs)}\\text{ m}`,
      resultText: formatQuantity(maxHeight, 'm', sigFigs),
      explanation: `At peak height (t = ${formatNumber(tPeak, sigFigs)} s), vertical velocity reaches zero.`,
    },
    {
      id: 'eq_time',
      title: '3. Total Time of Flight',
      symbolicLatex: h0 > 0 ? 'T = \\frac{v_{y0} + \\sqrt{v_{y0}^2 + 2gh_0}}{g}' : 'T = \\frac{2 v_0 \\sin\\theta}{g}',
      substitutionLatex:
        h0 > 0
          ? `T = \\frac{${formatNumber(vy0, sigFigs)} + \\sqrt{(${formatNumber(vy0, sigFigs)})^2 + 2(${formatNumber(g, sigFigs)})(${formatNumber(h0, sigFigs)})}}{${formatNumber(g, sigFigs)}}`
          : `T = \\frac{2(${formatNumber(vy0, sigFigs)})}{${formatNumber(g, sigFigs)}}`,
      resultLatex: `T = ${formatNumber(flightTime, sigFigs)}\\text{ s}`,
      resultText: formatQuantity(flightTime, 's', sigFigs),
      explanation: 'Time elapsed from launch until the projectile reaches y = 0 m.',
    },
    {
      id: 'eq_range',
      title: '4. Horizontal Range',
      symbolicLatex: h0 > 0 ? 'R = v_x \\cdot T' : 'R = \\frac{v_0^2 \\sin(2\\theta)}{g}',
      substitutionLatex: `R = (${formatNumber(vx, sigFigs)}\\text{ m/s})(${formatNumber(flightTime, sigFigs)}\\text{ s})`,
      resultLatex: `R = ${formatNumber(range, sigFigs)}\\text{ m}`,
      resultText: formatQuantity(range, 'm', sigFigs),
      explanation: 'With zero air resistance, horizontal velocity remains constant throughout the flight.',
    },
  ];

  const steps: ProblemSolvingStep[] = [
    {
      stepNumber: 1,
      title: 'Identify the physical situation',
      summary: `Projectile launched at ${formatNumber(v0, sigFigs)} m/s at ${formatNumber(thetaDeg, sigFigs)}° from height ${formatNumber(h0, sigFigs)} m.`,
      detail: 'Neglecting air resistance, the only force acting during flight is gravity downward (a_y = -g, a_x = 0).',
    },
    {
      stepNumber: 2,
      title: 'List known variables',
      summary: `v₀ = ${formatNumber(v0, sigFigs)} m/s, θ = ${formatNumber(thetaDeg, sigFigs)}°, h₀ = ${formatNumber(h0, sigFigs)} m, g = ${formatNumber(g, sigFigs)} m/s².`,
      detail: 'Origin (0, 0) is set on the ground directly beneath the launch point.',
    },
    {
      stepNumber: 3,
      title: 'Identify unknown variables',
      summary: 'Maximum height H, time of flight T, and horizontal range R.',
      detail: 'We also determine velocity components v_x and v_{y0}.',
    },
    {
      stepNumber: 4,
      title: 'Select the Physics principle',
      summary: 'Independence of orthogonal 2D kinematics under constant vertical acceleration.',
      detail: 'Horizontal motion uses constant velocity; vertical motion uses constant acceleration -g.',
    },
    {
      stepNumber: 5,
      title: 'Construct equations',
      summary: 'x(t) = v_x t and y(t) = h₀ + v_{y0} t - ½ g t².',
      detail: 'Set v_y(t_peak) = 0 to find H, and y(T) = 0 to find flight time T.',
      latex: 'y(t) = h_0 + v_0\\sin\\theta\\,t - \\frac{1}{2}gt^2',
    },
    {
      stepNumber: 6,
      title: 'Substitute values',
      summary: `v_x = ${formatNumber(vx, sigFigs)} m/s, v_{y0} = ${formatNumber(vy0, sigFigs)} m/s.`,
      detail: `Time to reach peak is ${formatNumber(tPeak, sigFigs)} s.`,
    },
    {
      stepNumber: 7,
      title: 'Calculate the results',
      summary: `H = ${formatQuantity(maxHeight, 'm', sigFigs)}, T = ${formatQuantity(flightTime, 's', sigFigs)}, R = ${formatQuantity(range, 'm', sigFigs)}.`,
      detail: `Impact speed is ${formatQuantity(impactSpeed, 'm/s', sigFigs)}.`,
    },
    {
      stepNumber: 8,
      title: 'Check units and physical meaning',
      summary: 'Maximum range on level ground occurs at θ = 45°.',
      detail: `At θ = ${formatNumber(thetaDeg, sigFigs)}°, parabolic symmetry holds when h₀ = 0.`,
    },
  ];

  const samples = 40;
  const trajectory: TrajectoryPoint[] = [];
  const timeSeries: TimeSeriesPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = (flightTime * i) / samples;
    const x = vx * t;
    const y = Math.max(0, h0 + vy0 * t - 0.5 * g * t * t);
    const vy = vy0 - g * t;
    const speed = Math.sqrt(vx * vx + vy * vy);
    const ke = 0.5 * m * speed * speed;
    const pe = m * g * y;
    trajectory.push({
      t: Number(t.toFixed(3)),
      x: Number(x.toFixed(3)),
      y: Number(y.toFixed(3)),
      vx: Number(vx.toFixed(3)),
      vy: Number(vy.toFixed(3)),
      speed: Number(speed.toFixed(3)),
    });
    timeSeries.push({
      t: Number(t.toFixed(2)),
      position: Number(y.toFixed(3)),
      velocity: Number(vy.toFixed(3)),
      acceleration: Number((-g).toFixed(3)),
      kineticEnergy: Number(ke.toFixed(2)),
      potentialEnergy: Number(pe.toFixed(2)),
      totalEnergy: Number((ke + pe).toFixed(2)),
    });
  }

  const sweepPoints: ForceSweepPoint[] = [];
  for (let ang = 5; ang <= 85; ang += 5) {
    const r = degToRad(ang);
    const vxS = v0 * Math.cos(r);
    const vyS = v0 * Math.sin(r);
    const tS = (vyS + Math.sqrt(vyS * vyS + 2 * g * h0)) / g;
    const hS = h0 + (vyS * vyS) / (2 * g);
    sweepPoints.push({
      paramValue: ang,
      primaryOutput: Number((vxS * tS).toFixed(2)),
      secondaryOutput: Number(hS.toFixed(2)),
      tertiaryOutput: Number(tS.toFixed(2)),
    });
  }

  const projectileWarnings: string[] = [];
  if (thetaDeg === 0 && h0 === 0) {
    projectileWarnings.push(
      'Launch angle is 0° at ground height (h₀ = 0 m), so the projectile remains on the ground (T = 0 s, R = 0 m). Increase launch angle or launch height.'
    );
  }

  return {
    modelType: 'projectile_motion',
    metrics,
    forces,
    equations,
    steps,
    timeSeries,
    trajectory,
    sweepData: {
      xLabel: 'Launch Angle θ',
      xUnit: 'deg',
      primaryLabel: 'Range R (m)',
      secondaryLabel: 'Max Height H (m)',
      tertiaryLabel: 'Flight Time T (s)',
      points: sweepPoints,
    },
    equilibriumState: 'projectile',
    warnings: projectileWarnings,
  };
}

function calculateNewtonsSecondLaw(p: PhysicsParameters, sigFigs: number): PhysicsCalculationResult {
  const m = Math.max(0.01, p.mass);
  const fApp = p.appliedForce;
  const phiDeg = Math.max(0, Math.min(89, p.forceAngle));
  const phiRad = degToRad(phiDeg);
  const mu = Math.max(0, p.mu);
  const g = Math.max(0.1, p.gravity);

  const W = m * g;
  const fAppX = fApp * Math.cos(phiRad);
  // Applied force vector acts at angle phi above horizontal (rightward when fApp >= 0, leftward when fApp < 0)
  const fAppUp = Math.abs(fApp) * Math.sin(phiRad);
  const N = Math.max(0, W - fAppUp);
  const fFrictionMax = mu * N;

  const dir = fAppX >= 0 ? 1 : -1;
  let fFriction = 0;
  let fNet = 0;
  let equilibriumState: 'accelerating' | 'static_equilibrium' = 'accelerating';

  if (Math.abs(fAppX) <= fFrictionMax && mu > 0) {
    fFriction = Math.abs(fAppX);
    fNet = 0;
    equilibriumState = 'static_equilibrium';
  } else {
    fFriction = fFrictionMax;
    fNet = Math.max(0, Math.abs(fAppX) - fFriction);
  }

  const signedFNet = equilibriumState === 'static_equilibrium' ? 0 : dir * fNet;
  const signedA = signedFNet / m;
  const aMag = Math.abs(signedA);
  const t = Math.max(0.5, p.time || 5);
  const vFinal = p.initialVelocity + signedA * t;
  const displacement = p.initialVelocity * t + 0.5 * signedA * t * t;

  const warnings: string[] = [];
  if (fAppUp > W) {
    warnings.push(
      `Upward vertical component (${formatQuantity(fAppUp, 'N', sigFigs)}) exceeds weight mg (${formatQuantity(W, 'N', sigFigs)}); block lifts off surface (N = 0 N).`
    );
  }

  const metrics: CalculatedMetric[] = [
    {
      id: 'acceleration',
      symbol: 'a',
      label: signedA < 0 ? 'Horizontal Acceleration (-x)' : 'Horizontal Acceleration',
      value: aMag,
      signedValue: signedA,
      unit: 'm/s²',
      formatted: formatQuantity(signedA < 0 ? signedA : aMag, 'm/s²', sigFigs),
      isPrimary: true,
      note:
        equilibriumState === 'static_equilibrium'
          ? 'Static equilibrium (friction balances applied horizontal force)'
          : undefined,
    },
    {
      id: 'net_force',
      symbol: 'F_net',
      label: 'Net Horizontal Force',
      value: fNet,
      signedValue: signedFNet,
      unit: 'N',
      formatted: formatQuantity(signedFNet < 0 ? signedFNet : fNet, 'N', sigFigs),
      isPrimary: true,
    },
    {
      id: 'normal',
      symbol: 'N',
      label: 'Normal Force',
      value: N,
      unit: 'N',
      formatted: formatQuantity(N, 'N', sigFigs),
    },
    {
      id: 'friction',
      symbol: 'F_f',
      label: 'Friction Force',
      value: fFriction,
      unit: 'N',
      formatted: formatQuantity(fFriction, 'N', sigFigs),
    },
    {
      id: 'weight',
      symbol: 'W',
      label: 'Weight',
      value: W,
      unit: 'N',
      formatted: formatQuantity(W, 'N', sigFigs),
    },
    {
      id: 'displacement',
      symbol: 's',
      label: `Displacement (t = ${formatNumber(t, sigFigs)} s)`,
      value: displacement,
      signedValue: displacement,
      unit: 'm',
      formatted: formatQuantity(displacement, 'm', sigFigs),
    },
  ];

  const forces: ForceVector[] = [
    {
      id: 'applied',
      label: 'Applied Force',
      symbol: 'F_app',
      magnitude: Math.abs(fApp),
      angleDeg: fApp >= 0 ? phiDeg : 180 - phiDeg,
      color: '#34D399',
      category: 'primary',
      description: 'External pulling/pushing force acting on the body.',
    },
    {
      id: 'weight',
      label: 'Weight',
      symbol: 'W',
      magnitude: W,
      angleDeg: 270,
      color: '#F59E0B',
      category: 'primary',
      description: 'Downward gravitational force (mg).',
    },
    {
      id: 'normal',
      label: 'Normal Force',
      symbol: 'N',
      magnitude: N,
      angleDeg: 90,
      color: '#06B6D4',
      category: 'primary',
      description: 'Upward support force exerted by the horizontal surface.',
    },
  ];

  if (phiDeg > 0 && Math.abs(fApp) > 1e-6) {
    forces.push(
      {
        id: 'f_app_x',
        label: 'Applied Force (Horizontal)',
        symbol: 'F_{app,x}',
        magnitude: Math.abs(fAppX),
        angleDeg: fAppX >= 0 ? 0 : 180,
        color: '#6EE7B7',
        category: 'component',
        description: 'Horizontal driving component (F_app cos φ).',
      },
      {
        id: 'f_app_y',
        label: 'Applied Force (Vertical)',
        symbol: 'F_{app,y}',
        magnitude: fAppUp,
        angleDeg: 90,
        color: '#A7F3D0',
        category: 'component',
        description: 'Vertical lifting component reducing normal force (|F_app| sin φ).',
      }
    );
  }

  if (fFriction > 1e-6) {
    forces.push({
      id: 'friction',
      label: equilibriumState === 'static_equilibrium' ? 'Static Friction' : 'Kinetic Friction',
      symbol: 'F_f',
      magnitude: fFriction,
      angleDeg: fAppX >= 0 ? 180 : 0,
      color: '#FB7185',
      category: 'primary',
      description: 'Opposing friction force along the horizontal surface (μN).',
    });
  }

  const equations: EquationCalculationBlock[] = [
    ...(mu > 0 || phiDeg > 0
      ? [
          {
            id: 'eq_normal',
            title: '1. Vertical Force Balance (Normal Force)',
            symbolicLatex: phiDeg > 0 ? 'N = \\max(0, mg - |F_{\\text{app}}|\\sin\\phi)' : 'N = mg',
            substitutionLatex:
              phiDeg > 0
                ? `N = (${formatNumber(m, sigFigs)})(${formatNumber(g, sigFigs)}) - (${formatNumber(Math.abs(fApp), sigFigs)})\\sin(${formatNumber(phiDeg, sigFigs)}^\\circ)`
                : `N = (${formatNumber(m, sigFigs)}\\text{ kg})(${formatNumber(g, sigFigs)}\\text{ m/s}^2)`,
            resultLatex: `N = ${formatNumber(N, sigFigs)}\\text{ N}`,
            resultText: formatQuantity(N, 'N', sigFigs),
            explanation:
              fAppUp > W
                ? 'The upward applied force component exceeds weight, lifting the block off the surface (N = 0).'
                : 'Vertical forces balance because the block remains in contact with the surface.',
          },
        ]
      : []),
    ...(mu > 0
      ? [
          {
            id: 'eq_friction',
            title: equilibriumState === 'static_equilibrium' ? '2. Static Friction Force' : '2. Kinetic Friction Force',
            symbolicLatex:
              equilibriumState === 'static_equilibrium'
                ? 'F_f = |F_{\\text{app}}\\cos\\phi| \\le \\mu N'
                : 'F_f = \\mu N',
            substitutionLatex:
              equilibriumState === 'static_equilibrium'
                ? `F_f = ${formatNumber(Math.abs(fAppX), sigFigs)}\\text{ N} \\le (${formatNumber(mu, sigFigs)})(${formatNumber(N, sigFigs)}\\text{ N})`
                : `F_f = (${formatNumber(mu, sigFigs)})(${formatNumber(N, sigFigs)}\\text{ N})`,
            resultLatex: `F_f = ${formatNumber(fFriction, sigFigs)}\\text{ N}`,
            resultText: formatQuantity(fFriction, 'N', sigFigs),
            explanation:
              equilibriumState === 'static_equilibrium'
                ? 'Static friction matches the horizontal pull up to μN, preventing motion.'
                : 'Kinetic friction equals μN and opposes the direction of sliding.',
          },
        ]
      : []),
    {
      id: 'eq_net',
      title: mu > 0 ? '3. Net Horizontal Force' : phiDeg > 0 ? '2. Net Horizontal Force' : '1. Net Horizontal Force',
      symbolicLatex: phiDeg > 0 ? 'F_{\\text{net}} = F_{\\text{app}}\\cos\\phi + F_{f,x}' : 'F_{\\text{net}} = F_{\\text{app}} + F_{f,x}',
      substitutionLatex: `F_{\\text{net}} = ${formatNumber(fAppX, sigFigs)} ${fAppX >= 0 ? '-' : '+'} ${formatNumber(fFriction, sigFigs)}`,
      resultLatex: `F_{\\text{net}} = ${formatNumber(signedFNet, sigFigs)}\\text{ N}`,
      resultText: formatQuantity(signedFNet, 'N', sigFigs),
      explanation: 'Signed sum of horizontal force components along the x-axis.',
    },
    {
      id: 'eq_accel',
      title: mu > 0 ? '4. Newton’s Second Law' : phiDeg > 0 ? '3. Newton’s Second Law' : '2. Newton’s Second Law',
      symbolicLatex: 'a = \\frac{F_{\\text{net}}}{m}',
      substitutionLatex: `a = \\frac{${formatNumber(signedFNet, sigFigs)}\\text{ N}}{${formatNumber(m, sigFigs)}\\text{ kg}}`,
      resultLatex: `a = ${formatNumber(signedA, sigFigs)}\\text{ m/s}^2`,
      resultText: formatQuantity(signedA, 'm/s²', sigFigs),
      explanation: 'Acceleration is directly proportional to net force and points along the net force direction.',
    },
  ];

  const steps: ProblemSolvingStep[] = [
    {
      stepNumber: 1,
      title: 'Identify the physical situation',
      summary: `A ${formatNumber(m, sigFigs)} kg object pulled with ${formatNumber(fApp, sigFigs)} N${mu > 0 ? ` across a surface with μ = ${formatNumber(mu, sigFigs)}` : ''}.`,
      detail: 'We resolve forces along the horizontal (motion) and vertical (normal) axes.',
    },
    {
      stepNumber: 2,
      title: 'List known variables',
      summary: `m = ${formatNumber(m, sigFigs)} kg, F_app = ${formatNumber(fApp, sigFigs)} N, φ = ${formatNumber(phiDeg, sigFigs)}°, μ = ${formatNumber(mu, sigFigs)}, g = ${formatNumber(g, sigFigs)} m/s².`,
      detail: 'All quantities are verified in SI units.',
    },
    {
      stepNumber: 3,
      title: 'Identify unknown variables',
      summary: 'Normal force N, friction force F_f, net force F_net, and acceleration a.',
      detail: 'Vertical equilibrium yields N before computing horizontal friction.',
    },
    {
      stepNumber: 4,
      title: 'Select the Physics principle',
      summary: 'Newton’s Second Law: ΣF_x = ma and ΣF_y = 0.',
      detail: 'Only unbalanced horizontal force causes acceleration.',
    },
    {
      stepNumber: 5,
      title: 'Construct equations',
      summary: 'N = max(0, mg - |F_app| sin φ), F_f ≤ μN, F_net = F_app cos φ + F_f,x, a = F_net / m.',
      detail: 'When friction is zero, F_net = F_app cos φ.',
      latex: 'a = \\frac{F_{\\text{net}}}{m}',
    },
    {
      stepNumber: 6,
      title: 'Substitute values',
      summary: `N = ${formatQuantity(N, 'N', sigFigs)}, F_f = ${formatQuantity(fFriction, 'N', sigFigs)}, F_net = ${formatQuantity(signedFNet, 'N', sigFigs)}.`,
      detail: `Final velocity after ${formatNumber(t, sigFigs)} s starting from v₀ = ${formatNumber(p.initialVelocity, sigFigs)} m/s is ${formatQuantity(vFinal, 'm/s', sigFigs)}.`,
    },
    {
      stepNumber: 7,
      title: 'Calculate the result',
      summary: `a = ${formatQuantity(signedA, 'm/s²', sigFigs)}.`,
      detail:
        equilibriumState === 'static_equilibrium'
          ? 'Applied horizontal force does not exceed μN, so the object stays at rest.'
          : 'Acceleration points in the direction of the net horizontal force.',
    },
    {
      stepNumber: 8,
      title: 'Check units and physical meaning',
      summary: 'N / kg = m/s². Increasing friction reduces net force and acceleration.',
      detail: 'If |F_app cos φ| ≤ μN, static friction prevents motion.',
    },
  ];

  const samples = 25;
  const timeSeries: TimeSeriesPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const ti = (t * i) / samples;
    const vi = p.initialVelocity + signedA * ti;
    const xi = p.initialVelocity * ti + 0.5 * signedA * ti * ti;
    const ke = 0.5 * m * vi * vi;
    timeSeries.push({
      t: Number(ti.toFixed(2)),
      position: Number(xi.toFixed(3)),
      velocity: Number(vi.toFixed(3)),
      acceleration: Number(signedA.toFixed(3)),
      kineticEnergy: Number(ke.toFixed(2)),
      potentialEnergy: 0,
      totalEnergy: Number(ke.toFixed(2)),
    });
  }

  const sweepPoints: ForceSweepPoint[] = [];
  const fMag = Math.abs(fApp);
  const fSweepMax = Math.max(100, fMag * 2);
  const fStep = Math.max(10, Math.round(fSweepMax / 10));
  for (let f = 0; f <= fSweepMax; f += fStep) {
    const fxS = f * Math.cos(phiRad);
    const nS = Math.max(0, W - f * Math.sin(phiRad));
    const fMaxS = mu * nS;
    const isStaticS = mu > 0 && fxS <= fMaxS;
    const fFricS = isStaticS ? fxS : fMaxS;
    const fNetS = isStaticS ? 0 : Math.max(0, fxS - fMaxS);
    sweepPoints.push({
      paramValue: f,
      primaryOutput: Number((fNetS / m).toFixed(3)),
      secondaryOutput: Number(fNetS.toFixed(2)),
      tertiaryOutput: Number(fFricS.toFixed(2)),
    });
  }

  return {
    modelType: 'newtons_second_law',
    metrics,
    forces,
    equations,
    steps,
    timeSeries,
    trajectory: [],
    sweepData: {
      xLabel: 'Applied Force |F_app|',
      xUnit: 'N',
      primaryLabel: 'Acceleration (m/s²)',
      secondaryLabel: 'Net Force (N)',
      tertiaryLabel: 'Friction (N)',
      points: sweepPoints,
    },
    equilibriumState,
    warnings,
  };
}

function calculateConstantAcceleration(p: PhysicsParameters, sigFigs: number): PhysicsCalculationResult {
  const v0 = p.initialVelocity;
  const a = p.accelerationInput;
  const t = Math.max(0.01, p.time);
  const m = Math.max(0.01, p.mass);

  const vFinal = v0 + a * t;
  const displacement = v0 * t + 0.5 * a * t * t;
  const vAvg = (v0 + vFinal) / 2;
  const fNet = m * a;

  const warnings: string[] = [];
  let turningTime: number | null = null;
  let totalDistance = Math.abs(displacement);
  if (Math.abs(a) > 1e-6 && v0 * a < 0) {
    const tStop = -v0 / a;
    if (tStop > 0 && tStop < t) {
      turningTime = tStop;
      const sTurn = v0 * tStop + 0.5 * a * tStop * tStop;
      totalDistance = Math.abs(sTurn) + Math.abs(displacement - sTurn);
      warnings.push(
        `Velocity reverses at t = ${formatQuantity(tStop, 's', sigFigs)} (total path length ${formatQuantity(totalDistance, 'm', sigFigs)} vs. net displacement ${formatQuantity(displacement, 'm', sigFigs)}).`
      );
    }
  }

  const metrics: CalculatedMetric[] = [
    {
      id: 'final_velocity',
      symbol: 'v',
      label: 'Final Velocity',
      value: vFinal,
      signedValue: vFinal,
      unit: 'm/s',
      formatted: formatQuantity(vFinal, 'm/s', sigFigs),
      isPrimary: true,
    },
    {
      id: 'displacement',
      symbol: 's',
      label: 'Net Displacement',
      value: displacement,
      signedValue: displacement,
      unit: 'm',
      formatted: formatQuantity(displacement, 'm', sigFigs),
      isPrimary: true,
      note: turningTime !== null ? `Path length: ${formatQuantity(totalDistance, 'm', sigFigs)}` : undefined,
    },
    {
      id: 'avg_velocity',
      symbol: 'v_avg',
      label: 'Average Velocity',
      value: vAvg,
      signedValue: vAvg,
      unit: 'm/s',
      formatted: formatQuantity(vAvg, 'm/s', sigFigs),
    },
    {
      id: 'acceleration',
      symbol: 'a',
      label: 'Acceleration',
      value: a,
      signedValue: a,
      unit: 'm/s²',
      formatted: formatQuantity(a, 'm/s²', sigFigs),
    },
  ];

  const forces: ForceVector[] = [
    {
      id: 'v0',
      label: 'Initial Velocity',
      symbol: 'v₀',
      magnitude: Math.abs(v0),
      angleDeg: v0 >= 0 ? 0 : 180,
      color: '#38BDF8',
      category: 'component',
      description: 'Velocity at t = 0 s.',
    },
    {
      id: 'vf',
      label: 'Final Velocity',
      symbol: 'v',
      magnitude: Math.abs(vFinal),
      angleDeg: vFinal >= 0 ? 0 : 180,
      color: '#06B6D4',
      category: 'primary',
      description: 'Velocity at time t.',
    },
    {
      id: 'accel',
      label: 'Acceleration',
      symbol: 'a',
      magnitude: Math.abs(a),
      angleDeg: a >= 0 ? 0 : 180,
      color: '#A78BFA',
      category: 'primary',
      description: 'Constant rate of change of velocity.',
    },
  ];

  const equations: EquationCalculationBlock[] = [
    {
      id: 'eq_vel',
      title: '1. Velocity-Time Equation',
      symbolicLatex: 'v = v_0 + a t',
      substitutionLatex: `v = ${formatNumber(v0, sigFigs)} + (${formatNumber(a, sigFigs)})(${formatNumber(t, sigFigs)})`,
      resultLatex: `v = ${formatNumber(vFinal, sigFigs)}\\text{ m/s}`,
      resultText: formatQuantity(vFinal, 'm/s', sigFigs),
      explanation: 'Velocity varies linearly with time under constant acceleration.',
    },
    {
      id: 'eq_disp',
      title: '2. Displacement-Time Equation',
      symbolicLatex: 's = v_0 t + \\frac{1}{2} a t^2',
      substitutionLatex: `s = (${formatNumber(v0, sigFigs)})(${formatNumber(t, sigFigs)}) + \\frac{1}{2}(${formatNumber(a, sigFigs)})(${formatNumber(t, sigFigs)})^2`,
      resultLatex: `s = ${formatNumber(displacement, sigFigs)}\\text{ m}`,
      resultText: formatQuantity(displacement, 'm', sigFigs),
      explanation: 'Net displacement equals the signed area under the velocity-time graph.',
    },
    {
      id: 'eq_vavg',
      title: '3. Average Velocity & Time-Independent SUVAT Check',
      symbolicLatex: 'v^2 = v_0^2 + 2 a s, \\quad s = \\frac{v_0 + v}{2} t',
      substitutionLatex: `v^2 = (${formatNumber(v0, sigFigs)})^2 + 2(${formatNumber(a, sigFigs)})(${formatNumber(displacement, sigFigs)})`,
      resultLatex: `v^2 = ${formatNumber(vFinal * vFinal, sigFigs)}\\text{ m}^2/\\text{s}^2, \\quad s = ${formatNumber(displacement, sigFigs)}\\text{ m}`,
      resultText: formatQuantity(displacement, 'm', sigFigs),
      explanation: 'Verifies kinematic consistency without explicit time.',
    },
  ];

  const steps: ProblemSolvingStep[] = [
    {
      stepNumber: 1,
      title: 'Identify the physical situation',
      summary: `1D rectilinear motion with constant acceleration a = ${formatNumber(a, sigFigs)} m/s² over ${formatNumber(t, sigFigs)} s.`,
      detail: 'Motion takes place along a single straight axis (+x forward).',
    },
    {
      stepNumber: 2,
      title: 'List known variables',
      summary: `v₀ = ${formatNumber(v0, sigFigs)} m/s, a = ${formatNumber(a, sigFigs)} m/s², t = ${formatNumber(t, sigFigs)} s.`,
      detail: 'Starting from rest implies v₀ = 0 m/s.',
    },
    {
      stepNumber: 3,
      title: 'Identify unknown variables',
      summary: 'Final velocity v and net displacement s.',
      detail: 'Both unknowns depend directly on t.',
    },
    {
      stepNumber: 4,
      title: 'Select the Physics principle',
      summary: 'SUVAT / Constant-acceleration kinematic equations.',
      detail: 'Valid whenever acceleration does not vary with time.',
    },
    {
      stepNumber: 5,
      title: 'Construct equations',
      summary: 'v = v₀ + at and s = v₀t + ½at².',
      detail: 'Use v = v₀ + at first to obtain final speed.',
      latex: 'v = v_0 + at, \\quad s = v_0 t + \\frac{1}{2}at^2',
    },
    {
      stepNumber: 6,
      title: 'Substitute values',
      summary: `v = ${formatNumber(v0, sigFigs)} + (${formatNumber(a, sigFigs)})(${formatNumber(t, sigFigs)}), s = ${formatNumber(v0, sigFigs)}(${formatNumber(t, sigFigs)}) + 0.5(${formatNumber(a, sigFigs)})(${formatNumber(t, sigFigs)})².`,
      detail: `Average velocity is ${formatQuantity(vAvg, 'm/s', sigFigs)}.`,
    },
    {
      stepNumber: 7,
      title: 'Calculate the results',
      summary: `v = ${formatQuantity(vFinal, 'm/s', sigFigs)}, s = ${formatQuantity(displacement, 'm', sigFigs)}.`,
      detail: `Required net force for m = ${formatNumber(m, sigFigs)} kg would be ${formatQuantity(fNet, 'N', sigFigs)}.`,
    },
    {
      stepNumber: 8,
      title: 'Check units and physical meaning',
      summary: '(m/s²)·s = m/s and (m/s²)·s² = m.',
      detail: 'The displacement-time curve is parabolic while velocity-time is linear.',
    },
  ];

  const samples = 25;
  const timeSeries: TimeSeriesPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const ti = (t * i) / samples;
    const vi = v0 + a * ti;
    const si = v0 * ti + 0.5 * a * ti * ti;
    const ke = 0.5 * m * vi * vi;
    timeSeries.push({
      t: Number(ti.toFixed(2)),
      position: Number(si.toFixed(3)),
      velocity: Number(vi.toFixed(3)),
      acceleration: Number(a.toFixed(3)),
      kineticEnergy: Number(ke.toFixed(2)),
      potentialEnergy: 0,
      totalEnergy: Number(ke.toFixed(2)),
    });
  }

  const sweepPoints: ForceSweepPoint[] = [];
  const maxT = Math.max(5, Math.ceil(t * 2));
  for (let ti = 0; ti <= maxT; ti += Math.max(1, Math.round(maxT / 10))) {
    sweepPoints.push({
      paramValue: ti,
      primaryOutput: Number((v0 * ti + 0.5 * a * ti * ti).toFixed(2)),
      secondaryOutput: Number((v0 + a * ti).toFixed(2)),
      tertiaryOutput: Number(a.toFixed(2)),
    });
  }

  return {
    modelType: 'constant_acceleration',
    metrics,
    forces,
    equations,
    steps,
    timeSeries,
    trajectory: [],
    sweepData: {
      xLabel: 'Time t',
      xUnit: 's',
      primaryLabel: 'Displacement s (m)',
      secondaryLabel: 'Velocity v (m/s)',
      tertiaryLabel: 'Acceleration a (m/s²)',
      points: sweepPoints,
    },
    equilibriumState: 'accelerating',
    warnings,
  };
}

function calculateEnergyWork(p: PhysicsParameters, sigFigs: number): PhysicsCalculationResult {
  const m = Math.max(0.01, p.mass);
  const v = p.initialVelocity;
  const h = Math.max(0, p.initialHeight);
  const g = Math.max(0.1, p.gravity);
  const F = p.appliedForce;
  const d = Math.max(0, p.distance);
  const forceAngleDeg = Math.max(0, Math.min(180, p.forceAngle));
  const thetaRad = degToRad(forceAngleDeg);
  const t = Math.max(0.01, p.time);

  const ke = 0.5 * m * v * v;
  const pe = m * g * h;
  const totalMech = ke + pe;
  const work = F * d * Math.cos(thetaRad);
  const power = work / t;
  const vFromDrop = Math.sqrt(2 * g * h);
  const keAfterWork = Math.max(0, ke + work);
  const vAfterWork = Math.sqrt((2 * keAfterWork) / m);

  const warnings: string[] = [];
  if (work < 0 && ke + work < 0) {
    warnings.push(
      `Negative work (${formatQuantity(work, 'J', sigFigs)}) exceeds initial KE (${formatQuantity(ke, 'J', sigFigs)}); the object stops before reaching d = ${formatQuantity(d, 'm', sigFigs)}.`
    );
  }

  const metrics: CalculatedMetric[] = [
    { id: 'ke', symbol: 'KE', label: 'Kinetic Energy', value: ke, unit: 'J', formatted: formatQuantity(ke, 'J', sigFigs), isPrimary: true },
    { id: 'pe', symbol: 'PE', label: 'Gravitational Potential Energy', value: pe, unit: 'J', formatted: formatQuantity(pe, 'J', sigFigs), isPrimary: true },
    { id: 'me', symbol: 'E_mech', label: 'Total Mechanical Energy', value: totalMech, unit: 'J', formatted: formatQuantity(totalMech, 'J', sigFigs) },
    {
      id: 'work',
      symbol: 'W',
      label: 'Mechanical Work',
      value: work,
      signedValue: work,
      unit: 'J',
      formatted: formatQuantity(work, 'J', sigFigs),
      note: forceAngleDeg > 90 && F > 0 && d > 0 ? 'Negative work (force opposes displacement)' : undefined,
    },
    { id: 'power', symbol: 'P', label: 'Average Power', value: power, signedValue: power, unit: 'W', formatted: formatQuantity(power, 'W', sigFigs) },
    ...(F > 0 && d > 0
      ? [{ id: 'v_after_work', symbol: 'v_f', label: 'Speed After Work W', value: vAfterWork, unit: 'm/s', formatted: formatQuantity(vAfterWork, 'm/s', sigFigs) }]
      : [{ id: 'v_drop', symbol: 'v_drop', label: 'Free-Fall Speed from Height h', value: vFromDrop, unit: 'm/s', formatted: formatQuantity(vFromDrop, 'm/s', sigFigs) }]),
  ];

  const equations: EquationCalculationBlock[] = [
    {
      id: 'eq_ke',
      title: '1. Kinetic Energy',
      symbolicLatex: 'KE = \\frac{1}{2} m v^2',
      substitutionLatex: `KE = \\frac{1}{2}(${formatNumber(m, sigFigs)})(${formatNumber(v, sigFigs)})^2`,
      resultLatex: `KE = ${formatNumber(ke, sigFigs)}\\text{ J}`,
      resultText: formatQuantity(ke, 'J', sigFigs),
      explanation: 'Translational kinetic energy depends on mass and the square of speed.',
    },
    {
      id: 'eq_pe',
      title: '2. Gravitational Potential Energy',
      symbolicLatex: 'PE = m g h',
      substitutionLatex: `PE = (${formatNumber(m, sigFigs)})(${formatNumber(g, sigFigs)})(${formatNumber(h, sigFigs)})`,
      resultLatex: `PE = ${formatNumber(pe, sigFigs)}\\text{ J}`,
      resultText: formatQuantity(pe, 'J', sigFigs),
      explanation: 'Stored gravitational energy relative to h = 0 m.',
    },
    {
      id: 'eq_work',
      title: '3. Mechanical Work & Power',
      symbolicLatex: 'W = F d \\cos\\theta, \\quad P = \\frac{W}{t}',
      substitutionLatex: `W = (${formatNumber(F, sigFigs)})(${formatNumber(d, sigFigs)})\\cos(${formatNumber(forceAngleDeg, sigFigs)}^\\circ)`,
      resultLatex: `W = ${formatNumber(work, sigFigs)}\\text{ J}, \\quad P = ${formatNumber(power, sigFigs)}\\text{ W}`,
      resultText: `${formatQuantity(work, 'J', sigFigs)} (${formatQuantity(power, 'W', sigFigs)})`,
      explanation: 'Only the component of force along the displacement performs mechanical work; angles > 90° produce negative work.',
    },
    ...(F > 0 && d > 0
      ? [
          {
            id: 'eq_work_energy',
            title: '4. Work-Energy Theorem',
            symbolicLatex: 'KE_f = \\max(0, KE_i + W), \\quad v_f = \\sqrt{\\frac{2 KE_f}{m}}',
            substitutionLatex: `KE_f = ${formatNumber(ke, sigFigs)} + (${formatNumber(work, sigFigs)})`,
            resultLatex: `KE_f = ${formatNumber(keAfterWork, sigFigs)}\\text{ J}, \\quad v_f = ${formatNumber(vAfterWork, sigFigs)}\\text{ m/s}`,
            resultText: formatQuantity(vAfterWork, 'm/s', sigFigs),
            explanation: 'Net work done on an unconstrained object changes its kinetic energy.',
          },
        ]
      : []),
  ];

  const steps: ProblemSolvingStep[] = [
    { stepNumber: 1, title: 'Identify the energy system', summary: `Mass ${formatNumber(m, sigFigs)} kg at height ${formatNumber(h, sigFigs)} m and speed ${formatNumber(v, sigFigs)} m/s.`, detail: 'Track kinetic, potential, and work contributions.' },
    { stepNumber: 2, title: 'List known variables', summary: `m = ${formatNumber(m, sigFigs)} kg, v = ${formatNumber(v, sigFigs)} m/s, h = ${formatNumber(h, sigFigs)} m.`, detail: 'All units converted to Joules and Watts.' },
    { stepNumber: 3, title: 'Calculate mechanical energy', summary: `KE = ${formatQuantity(ke, 'J', sigFigs)}, PE = ${formatQuantity(pe, 'J', sigFigs)}.`, detail: `Total mechanical energy = ${formatQuantity(totalMech, 'J', sigFigs)}.` },
    { stepNumber: 4, title: 'Evaluate work and power', summary: `W = ${formatQuantity(work, 'J', sigFigs)}, P = ${formatQuantity(power, 'W', sigFigs)}.`, detail: 'Power measures the rate of energy transfer.' },
  ];

  const timeSeries: TimeSeriesPoint[] = [];
  const workDriven = d > 0 && Math.abs(F) > 1e-6;
  for (let i = 0; i <= 20; i++) {
    const frac = i / 20;
    if (workDriven) {
      const keNow = Math.max(0, ke + work * frac);
      const vNow = Math.sqrt((2 * keNow) / m);
      timeSeries.push({
        t: Number((t * frac).toFixed(2)),
        position: Number((d * frac).toFixed(2)),
        velocity: Number(vNow.toFixed(2)),
        acceleration: Number(((F * Math.cos(thetaRad)) / m).toFixed(2)),
        kineticEnergy: Number(keNow.toFixed(2)),
        potentialEnergy: Number(pe.toFixed(2)),
        totalEnergy: Number((keNow + pe).toFixed(2)),
      });
    } else {
      const hNow = h * (1 - frac);
      const peNow = m * g * hNow;
      const keNow = totalMech - peNow;
      const vNow = Math.sqrt(Math.max(0, (2 * keNow) / m));
      timeSeries.push({
        t: Number((t * frac).toFixed(2)),
        position: Number(hNow.toFixed(2)),
        velocity: Number(vNow.toFixed(2)),
        acceleration: Number(g.toFixed(2)),
        kineticEnergy: Number(keNow.toFixed(2)),
        potentialEnergy: Number(peNow.toFixed(2)),
        totalEnergy: Number(totalMech.toFixed(2)),
      });
    }
  }

  return {
    modelType: 'energy_work',
    metrics,
    forces: [
      { id: 'weight', label: 'Weight', symbol: 'mg', magnitude: m * g, angleDeg: 270, color: '#F59E0B', category: 'primary', description: 'Gravitational force.' },
      ...(F > 0 ? [{ id: 'applied', label: 'Applied Force', symbol: 'F', magnitude: F, angleDeg: forceAngleDeg, color: '#34D399', category: 'primary' as const, description: 'External force doing work.' }] : []),
    ],
    equations,
    steps,
    timeSeries,
    trajectory: [],
    sweepData: {
      xLabel: 'Speed v',
      xUnit: 'm/s',
      primaryLabel: 'Kinetic Energy (J)',
      secondaryLabel: 'Potential Energy (J)',
      tertiaryLabel: 'Total Energy (J)',
      points: Array.from({ length: 11 }, (_, i) => {
        const vi = i * 5;
        return { paramValue: vi, primaryOutput: Number((0.5 * m * vi * vi).toFixed(2)), secondaryOutput: Number(pe.toFixed(2)), tertiaryOutput: Number((0.5 * m * vi * vi + pe).toFixed(2)) };
      }),
    },
    warnings,
  };
}

function calculateMomentumImpulse(p: PhysicsParameters, sigFigs: number): PhysicsCalculationResult {
  const m1 = Math.max(0.01, p.mass);
  const m2 = Math.max(0.01, p.mass2);
  const v1 = p.initialVelocity;
  const v2 = p.velocity2;
  const e = Math.max(0, Math.min(1, p.restitution));
  const dt = Math.max(0.01, p.time);

  const pTotal = m1 * v1 + m2 * v2;
  const v1Final = (m1 * v1 + m2 * v2 + m2 * e * (v2 - v1)) / (m1 + m2);
  const v2Final = (m1 * v1 + m2 * v2 + m1 * e * (v1 - v2)) / (m1 + m2);
  const impulseOn1 = m1 * (v1Final - v1);
  const avgForce = Math.abs(impulseOn1) / dt;
  const keBefore = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
  const keAfter = 0.5 * m1 * v1Final * v1Final + 0.5 * m2 * v2Final * v2Final;

  const metrics: CalculatedMetric[] = [
    { id: 'p_total', symbol: 'p_tot', label: 'Total System Momentum', value: pTotal, unit: 'kg·m/s', formatted: formatQuantity(pTotal, 'kg·m/s', sigFigs), isPrimary: true },
    { id: 'v1f', symbol: 'v₁′', label: 'Body 1 Final Velocity', value: v1Final, unit: 'm/s', formatted: formatQuantity(v1Final, 'm/s', sigFigs), isPrimary: true },
    { id: 'v2f', symbol: 'v₂′', label: 'Body 2 Final Velocity', value: v2Final, unit: 'm/s', formatted: formatQuantity(v2Final, 'm/s', sigFigs), isPrimary: true },
    { id: 'impulse', symbol: 'J', label: 'Impulse Magnitude', value: Math.abs(impulseOn1), unit: 'N·s', formatted: formatQuantity(Math.abs(impulseOn1), 'N·s', sigFigs) },
    { id: 'avg_force', symbol: 'F_avg', label: 'Average Collision Force', value: avgForce, unit: 'N', formatted: formatQuantity(avgForce, 'N', sigFigs) },
    { id: 'ke_loss', symbol: 'ΔKE', label: 'Kinetic Energy Change', value: keAfter - keBefore, unit: 'J', formatted: formatQuantity(keAfter - keBefore, 'J', sigFigs) },
  ];

  const equations: EquationCalculationBlock[] = [
    {
      id: 'eq_cons_p',
      title: '1. Conservation of Linear Momentum',
      symbolicLatex: 'm_1 v_1 + m_2 v_2 = m_1 v_1\' + m_2 v_2\'',
      substitutionLatex: `p_{\\text{tot}} = (${formatNumber(m1, sigFigs)})(${formatNumber(v1, sigFigs)}) + (${formatNumber(m2, sigFigs)})(${formatNumber(v2, sigFigs)})`,
      resultLatex: `p_{\\text{tot}} = ${formatNumber(pTotal, sigFigs)}\\text{ kg}\\cdot\\text{m/s}`,
      resultText: formatQuantity(pTotal, 'kg·m/s', sigFigs),
      explanation: 'In an isolated collision with zero external net impulse, total linear momentum is conserved.',
    },
    {
      id: 'eq_impulse',
      title: '2. Impulse-Momentum Theorem',
      symbolicLatex: 'J = F_{\\text{avg}}\\Delta t = m_1(v_1\' - v_1)',
      substitutionLatex: `J = (${formatNumber(m1, sigFigs)})(${formatNumber(v1Final, sigFigs)} - ${formatNumber(v1, sigFigs)})`,
      resultLatex: `|J| = ${formatNumber(Math.abs(impulseOn1), sigFigs)}\\text{ N}\\cdot\\text{s}, \\quad F_{\\text{avg}} = ${formatNumber(avgForce, sigFigs)}\\text{ N}`,
      resultText: `${formatQuantity(Math.abs(impulseOn1), 'N·s', sigFigs)}`,
      explanation: 'Impulse equals the change in momentum of Body 1 (equal and opposite on Body 2).',
    },
  ];

  const steps: ProblemSolvingStep[] = [
    { stepNumber: 1, title: 'Identify collision system', summary: `Masses ${formatNumber(m1, sigFigs)} kg and ${formatNumber(m2, sigFigs)} kg with restitution e = ${formatNumber(e, sigFigs)}.`, detail: 'Conserve total linear momentum along the collision axis.' },
    { stepNumber: 2, title: 'Compute total momentum', summary: `p_tot = ${formatQuantity(pTotal, 'kg·m/s', sigFigs)}.`, detail: 'Direction is encoded by velocity sign.' },
    { stepNumber: 3, title: 'Solve post-collision velocities', summary: `v₁′ = ${formatQuantity(v1Final, 'm/s', sigFigs)}, v₂′ = ${formatQuantity(v2Final, 'm/s', sigFigs)}.`, detail: 'At e = 1 kinetic energy is conserved; at e = 0 the bodies stick together.' },
    { stepNumber: 4, title: 'Compute impulse & average force', summary: `|J| = ${formatQuantity(Math.abs(impulseOn1), 'N·s', sigFigs)}, F_avg = ${formatQuantity(avgForce, 'N', sigFigs)}.`, detail: 'Shorter collision duration produces higher peak/average force.' },
  ];

  return {
    modelType: 'momentum_impulse',
    metrics,
    forces: [
      { id: 'p1', label: 'Momentum 1', symbol: 'p₁', magnitude: Math.abs(m1 * v1), angleDeg: v1 >= 0 ? 0 : 180, color: '#06B6D4', category: 'primary', description: 'Initial momentum of mass 1.' },
      { id: 'p2', label: 'Momentum 2', symbol: 'p₂', magnitude: Math.abs(m2 * v2), angleDeg: v2 >= 0 ? 0 : 180, color: '#A78BFA', category: 'primary', description: 'Initial momentum of mass 2.' },
    ],
    equations,
    steps,
    timeSeries: [
      { t: 0, position: 0, velocity: v1, acceleration: 0, kineticEnergy: keBefore, potentialEnergy: 0, totalEnergy: keBefore },
      { t: dt, position: v1Final * dt, velocity: v1Final, acceleration: (v1Final - v1) / dt, kineticEnergy: keAfter, potentialEnergy: 0, totalEnergy: keAfter },
    ],
    trajectory: [],
    sweepData: {
      xLabel: 'Restitution e',
      xUnit: '',
      primaryLabel: 'v₁′ (m/s)',
      secondaryLabel: 'v₂′ (m/s)',
      tertiaryLabel: 'KE After (J)',
      points: Array.from({ length: 11 }, (_, i) => {
        const ei = i / 10;
        const v1f = (m1 * v1 + m2 * v2 + m2 * ei * (v2 - v1)) / (m1 + m2);
        const v2f = (m1 * v1 + m2 * v2 + m1 * ei * (v1 - v2)) / (m1 + m2);
        const keA = 0.5 * m1 * v1f * v1f + 0.5 * m2 * v2f * v2f;
        return { paramValue: ei, primaryOutput: Number(v1f.toFixed(2)), secondaryOutput: Number(v2f.toFixed(2)), tertiaryOutput: Number(keA.toFixed(1)) };
      }),
    },
    warnings: [],
  };
}

function calculateCircularMotion(p: PhysicsParameters, sigFigs: number): PhysicsCalculationResult {
  const m = Math.max(0.01, p.mass);
  const v = Math.max(0.01, Math.abs(p.initialVelocity));
  const r = Math.max(0.05, p.radius);

  const ac = (v * v) / r;
  const fc = m * ac;
  const omega = v / r;
  const period = (2 * Math.PI * r) / v;
  const freq = 1 / period;

  const metrics: CalculatedMetric[] = [
    { id: 'ac', symbol: 'a_c', label: 'Centripetal Acceleration', value: ac, unit: 'm/s²', formatted: formatQuantity(ac, 'm/s²', sigFigs), isPrimary: true },
    { id: 'fc', symbol: 'F_c', label: 'Centripetal Force', value: fc, unit: 'N', formatted: formatQuantity(fc, 'N', sigFigs), isPrimary: true },
    { id: 'omega', symbol: 'ω', label: 'Angular Velocity', value: omega, unit: 'rad/s', formatted: formatQuantity(omega, 'rad/s', sigFigs) },
    { id: 'period', symbol: 'T', label: 'Orbital Period', value: period, unit: 's', formatted: formatQuantity(period, 's', sigFigs) },
    { id: 'freq', symbol: 'f', label: 'Frequency', value: freq, unit: 'Hz', formatted: formatQuantity(freq, 'Hz', sigFigs) },
  ];

  const equations: EquationCalculationBlock[] = [
    {
      id: 'eq_ac',
      title: '1. Centripetal Acceleration',
      symbolicLatex: 'a_c = \\frac{v^2}{r}',
      substitutionLatex: `a_c = \\frac{(${formatNumber(v, sigFigs)})^2}{${formatNumber(r, sigFigs)}}`,
      resultLatex: `a_c = ${formatNumber(ac, sigFigs)}\\text{ m/s}^2`,
      resultText: formatQuantity(ac, 'm/s²', sigFigs),
      explanation: 'Always points radially inward toward the center of rotation.',
    },
    {
      id: 'eq_fc',
      title: '2. Centripetal Force',
      symbolicLatex: 'F_c = \\frac{m v^2}{r}',
      substitutionLatex: `F_c = (${formatNumber(m, sigFigs)})(${formatNumber(ac, sigFigs)})`,
      resultLatex: `F_c = ${formatNumber(fc, sigFigs)}\\text{ N}`,
      resultText: formatQuantity(fc, 'N', sigFigs),
      explanation: 'Net inward radial force keeping the object on the circular path.',
    },
  ];

  const steps: ProblemSolvingStep[] = [
    { stepNumber: 1, title: 'Identify uniform circular motion', summary: `Mass ${formatNumber(m, sigFigs)} kg moving at ${formatNumber(v, sigFigs)} m/s in radius ${formatNumber(r, sigFigs)} m.`, detail: 'Speed is constant while velocity direction continuously turns inward.' },
    { stepNumber: 2, title: 'Calculate centripetal acceleration', summary: `a_c = v²/r = ${formatQuantity(ac, 'm/s²', sigFigs)}.`, detail: 'Directed toward the center of the circle.' },
    { stepNumber: 3, title: 'Calculate centripetal force', summary: `F_c = m a_c = ${formatQuantity(fc, 'N', sigFigs)}.`, detail: 'Provided by tension, gravity, or static friction depending on the physical setup.' },
    { stepNumber: 4, title: 'Compute period and angular velocity', summary: `ω = ${formatQuantity(omega, 'rad/s', sigFigs)}, T = ${formatQuantity(period, 's', sigFigs)}.`, detail: 'One full revolution spans 2πr meters.' },
  ];

  const timeSeries: TimeSeriesPoint[] = [];
  for (let i = 0; i <= 24; i++) {
    const ti = (period * i) / 24;
    const angle = omega * ti;
    timeSeries.push({
      t: Number(ti.toFixed(2)),
      position: Number((r * Math.cos(angle)).toFixed(3)),
      velocity: Number(v.toFixed(3)),
      acceleration: Number(ac.toFixed(3)),
      kineticEnergy: Number((0.5 * m * v * v).toFixed(2)),
      potentialEnergy: 0,
      totalEnergy: Number((0.5 * m * v * v).toFixed(2)),
    });
  }

  return {
    modelType: 'circular_motion',
    metrics,
    forces: [
      { id: 'fc', label: 'Centripetal Force', symbol: 'F_c', magnitude: fc, angleDeg: 180, color: '#06B6D4', category: 'primary', description: 'Net inward radial force.' },
      { id: 'vt', label: 'Tangential Velocity', symbol: 'v', magnitude: v, angleDeg: 90, color: '#34D399', category: 'component', description: 'Instantaneous velocity tangent to circle.' },
    ],
    equations,
    steps,
    timeSeries,
    trajectory: [],
    sweepData: {
      xLabel: 'Speed v',
      xUnit: 'm/s',
      primaryLabel: 'Centripetal Force (N)',
      secondaryLabel: 'Centripetal Accel. (m/s²)',
      tertiaryLabel: 'Angular Vel. (rad/s)',
      points: Array.from({ length: 10 }, (_, i) => {
        const vi = (i + 1) * 3;
        return { paramValue: vi, primaryOutput: Number(((m * vi * vi) / r).toFixed(2)), secondaryOutput: Number(((vi * vi) / r).toFixed(2)), tertiaryOutput: Number((vi / r).toFixed(2)) };
      }),
    },
    equilibriumState: 'uniform_circular',
    warnings: [],
  };
}
