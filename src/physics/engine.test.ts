import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePhysicsModel, extractParametersFromInterpretation, getDefaultParameters } from './engine';
import { BUILT_IN_EXAMPLES } from './examples';
import { convertBetweenUnits, convertToCanonicalSI } from './units';

function approxEqual(actual: number, expected: number, tolerance = 0.02) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

test('Example 1: Inclined plane (5 kg, 30 deg, frictionless)', () => {
  const ex = BUILT_IN_EXAMPLES[0];
  const { parameters } = extractParametersFromInterpretation(ex.presetInterpretation, 9.81);
  const res = calculatePhysicsModel(parameters, 4);

  const acc = res.metrics.find((m) => m.id === 'acceleration')!;
  const weight = res.metrics.find((m) => m.id === 'weight')!;
  const parallel = res.metrics.find((m) => m.id === 'parallel')!;
  const normal = res.metrics.find((m) => m.id === 'normal')!;

  approxEqual(acc.value, 4.905, 0.005);
  approxEqual(weight.value, 49.05, 0.01);
  approxEqual(parallel.value, 24.525, 0.01);
  approxEqual(normal.value, 42.478, 0.02);
});

test('Example 2: Projectile motion (20 m/s, 45 deg, level ground)', () => {
  const ex = BUILT_IN_EXAMPLES[1];
  const { parameters } = extractParametersFromInterpretation(ex.presetInterpretation, 9.81);
  const res = calculatePhysicsModel(parameters, 4);

  const vx = res.metrics.find((m) => m.id === 'vx')!;
  const vy0 = res.metrics.find((m) => m.id === 'vy0')!;
  const maxHeight = res.metrics.find((m) => m.id === 'max_height')!;
  const flightTime = res.metrics.find((m) => m.id === 'flight_time')!;
  const range = res.metrics.find((m) => m.id === 'range')!;

  approxEqual(vx.value, 14.142, 0.01);
  approxEqual(vy0.value, 14.142, 0.01);
  approxEqual(maxHeight.value, 10.194, 0.02);
  approxEqual(flightTime.value, 2.883, 0.02);
  approxEqual(range.value, 40.775, 0.05);
});

test("Example 3: Newton's Second Law (10 kg, 50 N)", () => {
  const ex = BUILT_IN_EXAMPLES[2];
  const { parameters } = extractParametersFromInterpretation(ex.presetInterpretation, 9.81);
  const res = calculatePhysicsModel(parameters, 4);

  const acc = res.metrics.find((m) => m.id === 'acceleration')!;
  approxEqual(acc.value, 5, 0.001);
});

test('Example 4: Constant acceleration (v0 = 0, a = 3 m/s^2, t = 5 s)', () => {
  const ex = BUILT_IN_EXAMPLES[3];
  const { parameters } = extractParametersFromInterpretation(ex.presetInterpretation, 9.81);
  const res = calculatePhysicsModel(parameters, 4);

  const vf = res.metrics.find((m) => m.id === 'final_velocity')!;
  const disp = res.metrics.find((m) => m.id === 'displacement')!;
  approxEqual(vf.value, 15, 0.001);
  approxEqual(disp.value, 37.5, 0.001);
});

test('Example 5: Horizontal block with kinetic friction (10 kg, 50 N, mu = 0.2)', () => {
  const ex = BUILT_IN_EXAMPLES[4];
  const { parameters } = extractParametersFromInterpretation(ex.presetInterpretation, 9.81);
  const res = calculatePhysicsModel(parameters, 4);

  const normal = res.metrics.find((m) => m.id === 'normal')!;
  const friction = res.metrics.find((m) => m.id === 'friction')!;
  const netForce = res.metrics.find((m) => m.id === 'net_force')!;
  const acc = res.metrics.find((m) => m.id === 'acceleration')!;

  approxEqual(normal.value, 98.1, 0.01);
  approxEqual(friction.value, 19.62, 0.01);
  approxEqual(netForce.value, 30.38, 0.01);
  approxEqual(acc.value, 3.038, 0.005);
});

test('Inclined plane enters static equilibrium when friction holds block', () => {
  const res = calculatePhysicsModel({
    modelType: 'inclined_plane',
    mass: 5,
    mass2: 5,
    angle: 15,
    mu: 0.6,
    appliedForce: 0,
    forceAngle: 0,
    initialVelocity: 0,
    velocity2: 0,
    accelerationInput: 0,
    initialHeight: 0,
    distance: 0,
    radius: 5,
    time: 5,
    gravity: 9.81,
    restitution: 1,
  });

  const acc = res.metrics.find((m) => m.id === 'acceleration')!;
  assert.equal(acc.value, 0);
  assert.equal(res.equilibriumState, 'static_equilibrium');
});

test('Unit converter handles SI conversions, expanded units, and rejects incompatible dimensions', () => {
  const grams = convertToCanonicalSI(500, 'g', 'mass');
  assert.equal(grams.ok, true);
  assert.equal(grams.value, 0.5);

  const kmh = convertToCanonicalSI(36, 'km/h', 'velocity');
  assert.equal(kmh.ok, true);
  approxEqual(kmh.value, 10, 0.001);

  const mph = convertToCanonicalSI(60, 'mph', 'velocity');
  assert.equal(mph.ok, true);
  approxEqual(mph.value, 26.8224, 0.001);

  const kwh = convertToCanonicalSI(1, 'kWh', 'energy');
  assert.equal(kwh.ok, true);
  assert.equal(kwh.value, 3_600_000);

  const rad = convertToCanonicalSI(Math.PI / 6, 'rad', 'angle');
  assert.equal(rad.ok, true);
  approxEqual(rad.value, 30, 0.001);

  const cross = convertBetweenUnits(10, 'm/s', 'km/h');
  assert.equal(cross.ok, true);
  approxEqual(cross.value, 36, 0.001);

  const bad = convertToCanonicalSI(10, 'kg', 'velocity');
  assert.equal(bad.ok, false);
});

test('Inclined plane conserves mechanical energy when frictionless and unforced', () => {
  const res = calculatePhysicsModel({
    modelType: 'inclined_plane',
    mass: 5,
    mass2: 5,
    angle: 45,
    mu: 0,
    appliedForce: 0,
    forceAngle: 0,
    initialVelocity: 0,
    velocity2: 0,
    accelerationInput: 0,
    initialHeight: 0,
    distance: 0,
    radius: 5,
    time: 5,
    gravity: 9.81,
    restitution: 1,
  });

  const firstTotal = res.timeSeries[0].totalEnergy;
  const lastTotal = res.timeSeries[res.timeSeries.length - 1].totalEnergy;
  approxEqual(firstTotal, lastTotal, 0.2);
  assert.ok(res.timeSeries[res.timeSeries.length - 1].potentialEnergy > 0);
});

test('Inclined plane pushed up-slope flips friction down-slope and reflects appliedForce in sweep', () => {
  const res = calculatePhysicsModel({
    modelType: 'inclined_plane',
    mass: 5,
    mass2: 5,
    angle: 30,
    mu: 0.2,
    appliedForce: 60,
    forceAngle: 0,
    initialVelocity: 0,
    velocity2: 0,
    accelerationInput: 0,
    initialHeight: 0,
    distance: 0,
    radius: 5,
    time: 5,
    gravity: 9.81,
    restitution: 1,
  });

  const acc = res.metrics.find((m) => m.id === 'acceleration')!;
  const frictionVec = res.forces.find((f) => f.id === 'friction')!;
  assert.ok((acc.signedValue ?? 0) < 0);
  approxEqual(acc.value, 5.396, 0.02);
  assert.ok(frictionVec.angleDeg > 90);
  const sweep30 = res.sweepData.points.find((pt) => pt.paramValue === 30)!;
  approxEqual(sweep30.primaryOutput, acc.value, 0.02);
});

test('Projectile motion handles horizontal launch (angle = 0, h0 = 20 m) and warns at ground level', () => {
  const cliffRes = calculatePhysicsModel({
    modelType: 'projectile_motion',
    mass: 1,
    mass2: 1,
    angle: 0,
    mu: 0,
    appliedForce: 0,
    forceAngle: 0,
    initialVelocity: 15,
    velocity2: 0,
    accelerationInput: 0,
    initialHeight: 20,
    distance: 0,
    radius: 5,
    time: 5,
    gravity: 9.81,
    restitution: 1,
  });

  const tFlight = cliffRes.metrics.find((m) => m.id === 'flight_time')!;
  const range = cliffRes.metrics.find((m) => m.id === 'range')!;
  approxEqual(tFlight.value, Math.sqrt((2 * 20) / 9.81), 0.01);
  approxEqual(range.value, 15 * tFlight.value, 0.05);

  const flatZero = calculatePhysicsModel({
    modelType: 'projectile_motion',
    mass: 1,
    mass2: 1,
    angle: 0,
    mu: 0,
    appliedForce: 0,
    forceAngle: 0,
    initialVelocity: 15,
    velocity2: 0,
    accelerationInput: 0,
    initialHeight: 0,
    distance: 0,
    radius: 5,
    time: 5,
    gravity: 9.81,
    restitution: 1,
  });
  assert.ok(flatZero.warnings.length > 0);
});

test('extractParametersFromInterpretation converts mixed units and derives SUVAT acceleration from vf', () => {
  const { parameters, unitWarnings } = extractParametersFromInterpretation(
    {
      problemType: 'newtons_second_law',
      topic: 'Mechanics',
      title: 'Mixed Unit Pull',
      summary: 'Block pulled on rough floor',
      objects: [{ id: 'b1', type: 'block', label: 'Block', mass: { value: 2000, unit: 'g' } }],
      knownVariables: [
        { symbol: 'u', name: 'Initial speed', value: 36, unit: 'km/h' },
        { symbol: 'F_f', name: 'Friction force', value: 12, unit: 'N' },
        { symbol: 'mu_k', name: 'Kinetic friction coefficient', value: 0.25, unit: '' },
      ],
      unknownVariables: [],
      relevantEquations: [],
      assumptions: [],
      coordinateSystem: { origin: 'O', xAxis: '+x', yAxis: '+y', angleConvention: 'deg' },
      physicsModel: { type: 'newtons_second_law', parameters: {} },
      visualization: { type: 'newtons_second_law' },
      warnings: [],
      needsClarification: false,
      hints: [],
      insights: {
        physicalSituation: '',
        whyEquationsApply: [],
        importantObservations: [],
        commonMisconceptions: [],
      },
    },
    9.81,
    'si'
  );

  approxEqual(parameters.mass, 2, 0.001);
  approxEqual(parameters.initialVelocity, 10, 0.001);
  approxEqual(parameters.mu, 0.25, 0.001);
  assert.equal(parameters.appliedForce, 0);
  assert.ok(unitWarnings.some((w) => w.includes('36 km/h')));

  const suvatInterp = extractParametersFromInterpretation(
    {
      problemType: 'constant_acceleration',
      topic: 'Kinematics',
      title: 'Braking Car',
      summary: 'Car slows from 20 m/s to 4 m/s in 4 s',
      objects: [],
      knownVariables: [
        { symbol: 'v_0', name: 'Initial velocity', value: 20, unit: 'm/s' },
        { symbol: 'v_f', name: 'Final velocity', value: 4, unit: 'm/s' },
        { symbol: 't', name: 'Time', value: 4, unit: 's' },
      ],
      unknownVariables: [],
      relevantEquations: [],
      assumptions: [],
      coordinateSystem: { origin: 'O', xAxis: '+x', yAxis: '+y', angleConvention: 'deg' },
      physicsModel: { type: 'constant_acceleration', parameters: {} },
      visualization: { type: 'constant_acceleration' },
      warnings: [],
      needsClarification: false,
      hints: [],
      insights: {
        physicalSituation: '',
        whyEquationsApply: [],
        importantObservations: [],
        commonMisconceptions: [],
      },
    },
    9.81
  );
  approxEqual(suvatInterp.parameters.accelerationInput, -4, 0.001);
});

test('Newtons Second Law handles negative appliedForce, lift-off warning, and accurate static-to-kinetic sweep', () => {
  const params = getDefaultParameters('newtons_second_law');
  params.mass = 10;
  params.appliedForce = -80;
  params.forceAngle = 30;
  params.mu = 0.2;
  const res = calculatePhysicsModel(params, 4);

  const normal = res.metrics.find((m) => m.id === 'normal')!;
  const acc = res.metrics.find((m) => m.id === 'acceleration')!;
  // Upward lift = |-80| * sin(30°) = 40 N -> N = 98.1 - 40 = 58.1 N
  approxEqual(normal.value, 58.1, 0.05);
  assert.ok((acc.signedValue ?? 0) < 0);
  // Sweep at f=0 has F_f = 0 (static regime), rather than constant outer kinetic friction
  assert.equal(res.sweepData.points[0].tertiaryOutput, 0);

  // Lift-off case: 2 kg (W = 19.62 N), 100 N at 60 deg -> F_up = 86.6 N > 19.62 N
  const liftParams = { ...params, mass: 2, appliedForce: 100, forceAngle: 60 };
  const liftRes = calculatePhysicsModel(liftParams, 4);
  assert.equal(liftRes.metrics.find((m) => m.id === 'normal')!.value, 0);
  assert.ok(liftRes.warnings.some((w) => w.includes('lifts off')));
});

test('Constant acceleration detects velocity reversal turning point and reports path length', () => {
  const params = getDefaultParameters('constant_acceleration');
  params.initialVelocity = 10;
  params.accelerationInput = -5;
  params.time = 4; // stops at t=2s (s=+10m), ends at t=4s (s=0m), path length = 20m
  const res = calculatePhysicsModel(params, 4);

  const disp = res.metrics.find((m) => m.id === 'displacement')!;
  approxEqual(disp.value, 0, 0.001);
  assert.ok(disp.note?.includes('20'));
  assert.ok(res.warnings.some((w) => w.includes('Reverses') || w.includes('reverses')));
});

test('Energy & Work computes negative work at >90 deg and updates KE_f via Work-Energy theorem', () => {
  const params = getDefaultParameters('energy_work');
  params.mass = 4;
  params.initialVelocity = 10; // KE_i = 200 J
  params.initialHeight = 0;
  params.appliedForce = 30;
  params.distance = 5;
  params.forceAngle = 180; // W = -150 J -> KE_f = 50 J -> v_f = 5 m/s
  const res = calculatePhysicsModel(params, 4);

  const work = res.metrics.find((m) => m.id === 'work')!;
  const vf = res.metrics.find((m) => m.id === 'v_after_work')!;
  approxEqual(work.value, -150, 0.01);
  approxEqual(vf.value, 5, 0.01);
  assert.ok(res.equations.some((e) => e.id === 'eq_work_energy' && e.resultLatex.includes('50')));
  approxEqual(res.timeSeries[res.timeSeries.length - 1].kineticEnergy, 50, 0.05);
  assert.ok(res.timeSeries[res.timeSeries.length - 1].kineticEnergy < res.timeSeries[0].kineticEnergy);
});

test('Example 6: Energy & Work preserves elevated PE while accumulating horizontal work W in timeSeries', () => {
  const ex = BUILT_IN_EXAMPLES[5];
  const { parameters } = extractParametersFromInterpretation(ex.presetInterpretation, 9.81);
  const res = calculatePhysicsModel(parameters, 4);

  const pe = res.metrics.find((m) => m.id === 'pe')!.value;
  const work = res.metrics.find((m) => m.id === 'work')!.value;
  const first = res.timeSeries[0];
  const last = res.timeSeries[res.timeSeries.length - 1];

  approxEqual(first.potentialEnergy, pe, 0.05);
  approxEqual(last.potentialEnergy, pe, 0.05);
  approxEqual(last.kineticEnergy, first.kineticEnergy + work, 0.2);
  approxEqual(last.position, 8, 0.01);
});

test('extractParametersFromInterpretation clamps non-positive mass inputs safely', () => {
  const { parameters, unitWarnings } = extractParametersFromInterpretation(
    {
      problemType: 'newtons_second_law',
      topic: 'Mechanics',
      title: 'Zero Mass Guard',
      summary: 'Test clamping',
      objects: [],
      knownVariables: [
        { symbol: 'm', name: 'Mass', value: -5, unit: 'kg' },
        { symbol: 'F', name: 'Applied Force', value: 20, unit: 'N' },
      ],
      unknownVariables: [],
      relevantEquations: [],
      assumptions: [],
      coordinateSystem: { origin: 'O', xAxis: '+x', yAxis: '+y', angleConvention: 'deg' },
      physicsModel: { type: 'newtons_second_law', parameters: {} },
      visualization: { type: 'newtons_second_law' },
      warnings: [],
      needsClarification: false,
      hints: [],
      insights: {
        physicalSituation: '',
        whyEquationsApply: [],
        importantObservations: [],
        commonMisconceptions: [],
      },
    },
    9.81
  );
  assert.ok(parameters.mass >= 0.01);
  assert.ok(unitWarnings.some((w) => w.toLowerCase().includes('clamped')));
});
