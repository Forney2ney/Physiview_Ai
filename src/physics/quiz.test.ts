import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePhysicsModel, getDefaultParameters } from './engine';
import { buildCsvExport, buildStudySummaryMarkdown, buildTrialsCsvExport } from './export';
import { BUILT_IN_EXAMPLES } from './examples';
import { computeMetricDelta, evaluateStudentAnswer } from './quiz';
import { buildQuizDeck } from './quizBank';

test('evaluateStudentAnswer confirms exact and near-tolerance SI answers', () => {
  const params = getDefaultParameters('inclined_plane');
  params.mass = 5;
  params.angle = 30;
  params.mu = 0;
  const calc = calculatePhysicsModel(params);
  const accMetric = calc.metrics.find((m) => m.id === 'acceleration')!;

  const ok = evaluateStudentAnswer(accMetric, 4.91, params, calc);
  assert.equal(ok.isCorrect, true);
  assert.equal(ok.feedbackTitle, 'Correct!');
});

test('evaluateStudentAnswer identifies sin/cos trig swap on inclined plane', () => {
  const params = getDefaultParameters('inclined_plane');
  params.mass = 5;
  params.angle = 30;
  params.mu = 0;
  const calc = calculatePhysicsModel(params);
  const accMetric = calc.metrics.find((m) => m.id === 'acceleration')!;

  const wrongCos = 9.81 * Math.cos((30 * Math.PI) / 180);
  const res = evaluateStudentAnswer(accMetric, wrongCos, params, calc);
  assert.equal(res.isCorrect, false);
  assert.match(res.feedbackDetail, /cos\(θ\)/);
  assert.ok(res.suggestedWorkForErrorHunter.includes('m/s²'));
});

test('evaluateStudentAnswer detects half-flight-time mistake on projectile motion', () => {
  const params = getDefaultParameters('projectile_motion');
  params.initialVelocity = 20;
  params.angle = 45;
  params.initialHeight = 0;
  const calc = calculatePhysicsModel(params);
  const timeMetric = calc.metrics.find((m) => m.id === 'flight_time')!;

  const halfTime = (20 * Math.sin(Math.PI / 4)) / 9.81;
  const res = evaluateStudentAnswer(timeMetric, halfTime, params, calc);
  assert.equal(res.isCorrect, false);
  assert.match(res.feedbackDetail, /double it/i);
});

test('evaluateStudentAnswer detects energy_work and momentum_impulse misconceptions', () => {
  const eParams = getDefaultParameters('energy_work');
  eParams.appliedForce = 40;
  eParams.distance = 6;
  eParams.forceAngle = 60;
  const eCalc = calculatePhysicsModel(eParams);
  const workMetric = eCalc.metrics.find((m) => m.id === 'work')!;
  const omittedCosRes = evaluateStudentAnswer(workMetric, 240, eParams, eCalc);
  assert.equal(omittedCosRes.isCorrect, false);
  assert.match(omittedCosRes.feedbackDetail, /cos\(60°\)/);

  const mParams = getDefaultParameters('momentum_impulse');
  mParams.mass = 3;
  mParams.initialVelocity = 6;
  mParams.mass2 = 3;
  mParams.velocity2 = 0;
  mParams.restitution = 1;
  mParams.time = 0.2;
  const mCalc = calculatePhysicsModel(mParams);
  const v2fMetric = mCalc.metrics.find((m) => m.id === 'v2f')!;
  const stuckRes = evaluateStudentAnswer(v2fMetric, 3, mParams, mCalc);
  assert.equal(stuckRes.isCorrect, false);
  assert.match(stuckRes.feedbackDetail, /inelastic/i);

  const impulseVal = mCalc.metrics.find((m) => m.id === 'impulse')!.value;
  const avgForceMetric = mCalc.metrics.find((m) => m.id === 'avg_force')!;
  const forgotDtRes = evaluateStudentAnswer(avgForceMetric, impulseVal, mParams, mCalc);
  assert.equal(forgotDtRes.isCorrect, false);
  assert.match(forgotDtRes.feedbackDetail, /Time division omitted/i);
});

test('buildQuizDeck includes both numeric and concept questions across all 7 models', () => {
  const deck = buildQuizDeck(4);
  const expectedModels = [
    'inclined_plane',
    'projectile_motion',
    'newtons_second_law',
    'constant_acceleration',
    'energy_work',
    'momentum_impulse',
    'circular_motion',
  ] as const;
  for (const model of expectedModels) {
    assert.ok(deck.some((q) => q.modelType === model && q.kind === 'numeric'), `Missing numeric quiz for ${model}`);
    assert.ok(deck.some((q) => q.modelType === model && q.kind === 'concept'), `Missing concept quiz for ${model}`);
  }
});

test('computeMetricDelta formats signed delta and percentage cleanly', () => {
  const baseParams = getDefaultParameters('inclined_plane');
  baseParams.angle = 30;
  const baseCalc = calculatePhysicsModel(baseParams);

  const curParams = getDefaultParameters('inclined_plane');
  curParams.angle = 45;
  const curCalc = calculatePhysicsModel(curParams);

  const curAcc = curCalc.metrics.find((m) => m.id === 'acceleration')!;
  const baseAcc = baseCalc.metrics.find((m) => m.id === 'acceleration')!;

  const delta = computeMetricDelta(curAcc, baseAcc)!;
  assert.ok(delta.delta > 2);
  assert.match(delta.formattedDelta, /^\+/);
  assert.match(delta.formattedDelta, /m\/s²/);
});

test('buildStudySummaryMarkdown, buildCsvExport, and buildTrialsCsvExport generate valid exports', () => {
  const ex = BUILT_IN_EXAMPLES[1]; // projectile_motion
  const params = {
    ...getDefaultParameters('projectile_motion'),
    ...ex.presetInterpretation.physicsModel.parameters,
  };
  const calc = calculatePhysicsModel(params);

  const md = buildStudySummaryMarkdown(ex.prompt, ex.presetInterpretation, params, calc);
  assert.match(md, /Angled Projectile Trajectory/);
  assert.match(md, /Maximum Height/);

  const csv = buildCsvExport(calc);
  assert.equal(csv.filename, 'physiview-projectile_motion-trajectory.csv');
  assert.ok(csv.csvContent.split('\n').length > 10);

  const trialsCsv = buildTrialsCsvExport([
    {
      runNumber: 1,
      modelType: 'inclined_plane',
      parameterSummary: 'm=5kg, θ=30°',
      primaryMetricLabel: 'Acceleration (a)',
      primaryMetricValue: '4.905 m/s²',
      secondaryMetricSummary: 'N=42.48 N',
    },
  ]);
  assert.equal(trialsCsv.filename, 'physiview-inclined_plane-trials.csv');
  assert.match(trialsCsv.csvContent, /"m=5kg, θ=30°"/);
});
