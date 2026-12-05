import type {
  CalculatedMetric,
  PhysicsCalculationResult,
  PhysicsParameters,
} from './types';
import { degToRad, formatNumber } from './units';

export interface QuizCheckResult {
  isCorrect: boolean;
  submittedValue: number;
  expectedValue: number;
  relativeErrorPct: number;
  feedbackTitle: string;
  feedbackDetail: string;
  suggestedWorkForErrorHunter: string;
}

export interface MetricDelta {
  delta: number;
  pct: number | null;
  formattedDelta: string;
}

function approxEqual(a: number, b: number, relTol = 0.025, absTol = 0.03): boolean {
  const diff = Math.abs(a - b);
  if (diff <= absTol) return true;
  const denom = Math.max(Math.abs(a), Math.abs(b), 1e-9);
  return diff / denom <= relTol;
}

export function evaluateStudentAnswer(
  metric: CalculatedMetric,
  userValue: number,
  parameters: PhysicsParameters,
  _calculation: PhysicsCalculationResult
): QuizCheckResult {
  const expected = metric.value;
  const diff = Math.abs(userValue - expected);
  const relPct =
    Math.abs(expected) > 1e-9 ? (diff / Math.abs(expected)) * 100 : diff === 0 ? 0 : 100;

  if (approxEqual(userValue, expected)) {
    return {
      isCorrect: true,
      submittedValue: userValue,
      expectedValue: expected,
      relativeErrorPct: relPct,
      feedbackTitle: 'Correct!',
      feedbackDetail: `Matches deterministic SI result (${metric.formatted}).`,
      suggestedWorkForErrorHunter: '',
    };
  }

  // Deterministic misconception detection tailored by model & metric
  const g = parameters.gravity;
  const thetaRad = degToRad(parameters.angle);
  let hint = `Your answer (${formatNumber(userValue, 4)} ${metric.unit}) differs from ${metric.formatted}. Check your governing equation and SI units.`;

  if (parameters.modelType === 'inclined_plane' && metric.id === 'acceleration') {
    const cosVal = g * Math.cos(thetaRad);
    const fullG = g;
    const frictionlessDown = g * Math.sin(thetaRad);
    if (approxEqual(userValue, cosVal)) {
      hint = `Trigonometric swap detected: ${formatNumber(cosVal, 4)} m/s² equals g cos(θ), which is the perpendicular (normal) component rather than the parallel component along the ramp.`;
    } else if (approxEqual(userValue, fullG)) {
      hint = `You entered full gravitational acceleration g (${formatNumber(fullG, 4)} m/s²) instead of projecting gravity onto the ${parameters.angle}° incline.`;
    } else if (parameters.mu > 0 && approxEqual(userValue, frictionlessDown)) {
      hint = `Friction omitted: ${formatNumber(frictionlessDown, 4)} m/s² is the frictionless acceleration g sin(θ). Remember to subtract kinetic friction μN/m = μg cos(θ).`;
    }
  } else if (parameters.modelType === 'projectile_motion') {
    const v0 = parameters.initialVelocity;
    const vy0 = v0 * Math.sin(thetaRad);
    const vx = v0 * Math.cos(thetaRad);
    const tPeak = vy0 / g;
    if (metric.id === 'flight_time' && approxEqual(userValue, tPeak)) {
      hint = `Half-flight time detected: ${formatNumber(tPeak, 4)} s is only the time to reach peak height. On level ground, double it for full flight time.`;
    } else if (metric.id === 'max_height') {
      const forgotTwo = (vy0 * vy0) / g;
      const usedV0Sq = (v0 * v0) / (2 * g);
      if (approxEqual(userValue, forgotTwo)) {
        hint = `Missing factor of 2 in denominator: check H = v_y0² / (2g) rather than v_y0² / g.`;
      } else if (approxEqual(userValue, usedV0Sq)) {
        hint = `Launch angle omitted: use the vertical component v_y0 = v₀ sin(θ) rather than total speed v₀.`;
      }
    } else if (metric.id === 'range') {
      const halfRange = vx * tPeak;
      if (approxEqual(userValue, halfRange)) {
        hint = `Half-range detected: you multiplied v_x by peak time t_peak instead of total flight time T.`;
      }
    }
  } else if (parameters.modelType === 'newtons_second_law' && metric.id === 'acceleration') {
    const noFrictionAcc = Math.abs(parameters.appliedForce) / Math.max(0.001, parameters.mass);
    if (parameters.mu > 0 && approxEqual(userValue, noFrictionAcc)) {
      hint = `Friction omitted: ${formatNumber(noFrictionAcc, 4)} m/s² ignores kinetic friction μN resisting motion.`;
    } else if (approxEqual(userValue, g)) {
      hint = `Check horizontal vs vertical axes: g applies to vertical free-fall, whereas horizontal acceleration is F_net / m.`;
    }
  } else if (parameters.modelType === 'constant_acceleration' && metric.id === 'displacement') {
    const vFinal = parameters.initialVelocity + parameters.accelerationInput * parameters.time;
    const wrongRect = vFinal * parameters.time;
    if (approxEqual(userValue, wrongRect)) {
      hint = `Constant-velocity assumption detected: ${formatNumber(wrongRect, 4)} m multiplies final speed by time (v_f · t) instead of using s = v₀t + ½at².`;
    }
  } else if (parameters.modelType === 'circular_motion') {
    const v = parameters.initialVelocity;
    const r = parameters.radius;
    if (metric.id === 'ac' && approxEqual(userValue, v / r)) {
      hint = `Missing square on velocity: centripetal acceleration is a_c = v² / r, not v / r.`;
    } else if (metric.id === 'fc' && approxEqual(userValue, (v * v) / r)) {
      hint = `Mass omitted: centripetal force F_c = m v² / r requires multiplying centripetal acceleration by mass m.`;
    }
  } else if (parameters.modelType === 'energy_work') {
    const m = parameters.mass;
    const v = parameters.initialVelocity;
    const h = parameters.initialHeight;
    const F = parameters.appliedForce;
    const d = parameters.distance;
    const fThetaRad = degToRad(parameters.forceAngle);
    if (metric.id === 'work') {
      const usedSin = F * d * Math.sin(fThetaRad);
      const omittedCos = F * d;
      if (Math.abs(parameters.forceAngle) > 5 && approxEqual(userValue, omittedCos)) {
        hint = `Force angle omitted: multiply by cos(${parameters.forceAngle}°) because only the component parallel to displacement performs work (W = Fd cos θ).`;
      } else if (Math.abs(parameters.forceAngle - 45) > 5 && approxEqual(userValue, usedSin)) {
        hint = `Trigonometric swap detected: ${formatNumber(usedSin, 4)} J uses sin(θ) instead of cos(θ) in W = Fd cos θ.`;
      }
    } else if (metric.id === 'ke') {
      if (approxEqual(userValue, m * v * v)) {
        hint = `Missing factor of ½: kinetic energy is KE = ½ m v², not m v².`;
      } else if (Math.abs(v - 2) > 0.2 && approxEqual(userValue, 0.5 * m * v)) {
        hint = `Missing square on speed: check KE = ½ m v² rather than ½ m v.`;
      }
    } else if (metric.id === 'pe' && approxEqual(userValue, m * h)) {
      hint = `Gravity g omitted: gravitational potential energy is PE = m g h, not m h.`;
    }
  } else if (parameters.modelType === 'momentum_impulse') {
    const m1 = parameters.mass;
    const v1 = parameters.initialVelocity;
    const m2 = parameters.mass2;
    const v2 = parameters.velocity2;
    const pTot = m1 * v1 + m2 * v2;
    const vStuck = pTot / Math.max(0.001, m1 + m2);
    if ((metric.id === 'v1f' || metric.id === 'v2f') && parameters.restitution > 0.2 && approxEqual(userValue, vStuck)) {
      hint = `Elasticity mismatch: ${formatNumber(vStuck, 4)} m/s is the perfectly inelastic (e = 0) sticking velocity, whereas here e = ${parameters.restitution}.`;
    } else if (metric.id === 'v2f' && v2 < 0) {
      const wrongSignV2 = (m1 * v1 + m2 * Math.abs(v2) + parameters.restitution * m1 * (v1 - Math.abs(v2))) / Math.max(0.001, m1 + m2);
      if (approxEqual(userValue, wrongSignV2)) {
        hint = `Direction sign error on v₂: velocity v₂ = ${v2} m/s is negative (moving opposite to +x). Preserve its minus sign in total momentum.`;
      }
    } else if (metric.id === 'avg_force') {
      const impulse = Math.abs(
        (_calculation.metrics.find((m) => m.id === 'impulse' || m.id === 'impulse_1')?.value ?? 0)
      );
      if (impulse > 0.01 && Math.abs(parameters.time - 1) > 0.05 && approxEqual(userValue, impulse)) {
        hint = `Time division omitted: ${formatNumber(impulse, 4)} N·s is impulse J = Δp. Divide by Δt = ${parameters.time} s to get average force F_avg = Δp / Δt.`;
      }
    }
  }

  return {
    isCorrect: false,
    submittedValue: userValue,
    expectedValue: expected,
    relativeErrorPct: relPct,
    feedbackTitle: 'Not quite — check your Physics model',
    feedbackDetail: hint,
    suggestedWorkForErrorHunter: `For ${metric.label} (${metric.symbol}), I calculated ${formatNumber(userValue, 4)} ${metric.unit}.`,
  };
}

export function computeMetricDelta(
  current: CalculatedMetric,
  baseline: CalculatedMetric | undefined
): MetricDelta | null {
  if (!baseline) return null;
  const curVal = current.signedValue ?? current.value;
  const baseVal = baseline.signedValue ?? baseline.value;
  const delta = curVal - baseVal;

  if (Math.abs(delta) < 1e-6) {
    return {
      delta: 0,
      pct: 0,
      formattedDelta: `0 ${current.unit}`.trim(),
    };
  }

  const sign = delta > 0 ? '+' : '';
  const pct = Math.abs(baseVal) > 1e-6 ? (delta / Math.abs(baseVal)) * 100 : null;
  const pctStr = pct !== null ? ` (${pct > 0 ? '+' : ''}${formatNumber(pct, 3)}%)` : '';
  return {
    delta,
    pct,
    formattedDelta: `${sign}${formatNumber(delta, 3)} ${current.unit}${pctStr}`.trim(),
  };
}
