import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJsonSafely } from './geminiService';
import {
  validateErrorHunterPayload,
  validateInterpretationPayload,
  validateTutorPayload,
} from './validation';

test('validates well-formed inclined_plane AI payload', () => {
  const res = validateInterpretationPayload({
    problemType: 'inclined_plane',
    topic: 'Newtonian Mechanics',
    title: 'Block on Ramp',
    summary: 'Sliding block',
    knownVariables: [{ symbol: 'm', name: 'Mass', value: 5, unit: 'kg' }],
    unknownVariables: [{ symbol: 'a', name: 'Acceleration', unit: 'm/s^2' }],
    physicsModel: { type: 'inclined_plane', parameters: { mass: 5, angle: 30 } },
    needsClarification: false,
  });

  assert.equal(res.valid, true);
  assert.equal(res.data?.problemType, 'inclined_plane');
  assert.equal(res.data?.knownVariables.length, 1);
  assert.equal(res.data?.physicsModel.parameters.mass, 5);
});

test('marks unknown model types as unsupported with warning', () => {
  const res = validateInterpretationPayload({
    problemType: 'quantum_chromodynamics',
    topic: 'Quantum Field Theory',
    title: 'Quark Confinement',
    physicsModel: { type: 'quantum_chromodynamics' },
  });

  assert.equal(res.valid, true);
  assert.equal(res.data?.problemType, 'unsupported');
  assert.ok((res.data?.warnings.length ?? 0) > 0);
});

test('rejects non-object malformed AI payloads', () => {
  const res = validateInterpretationPayload(null);
  assert.equal(res.valid, false);
});

test('parseJsonSafely strips markdown fences and throws cleanly on invalid JSON', () => {
  const fenced = parseJsonSafely<{ reply: string }>(
    '```json\n{"reply": "Check sin(theta)"}\n```',
    'Tutor'
  );
  assert.equal(fenced.reply, 'Check sin(theta)');

  const wrapped = parseJsonSafely<{ ok: boolean }>('Here is the JSON:\n{"ok": true}\nThanks.', 'Test');
  assert.equal(wrapped.ok, true);

  assert.throws(() => parseJsonSafely('', 'Tutor'), /empty response/i);
  assert.throws(() => parseJsonSafely('not json at all', 'Tutor'), /malformed JSON/i);
});

test('validateInterpretationPayload caps oversized arrays and truncates excessive text', () => {
  const hugeTitle = 'A'.repeat(400);
  const res = validateInterpretationPayload({
    problemType: 'inclined_plane',
    title: hugeTitle,
    knownVariables: Array.from({ length: 35 }, (_, i) => ({
      symbol: `x${i}`,
      name: `Var ${i}`,
      value: i,
      unit: 'm',
    })),
    hints: Array.from({ length: 16 }, (_, i) => `Hint ${i}`),
    physicsModel: { type: 'inclined_plane', parameters: { mass: 5 } },
  });

  assert.equal(res.valid, true);
  assert.ok((res.data?.title.length ?? 0) <= 140);
  assert.ok((res.data?.knownVariables.length ?? 0) <= 20);
  assert.ok((res.data?.hints.length ?? 0) <= 8);
});

test('validateTutorPayload clamps hintStage 1..4 and sanitizes workedSolution steps', () => {
  const invalid = validateTutorPayload({ reply: '' });
  assert.equal(invalid.valid, false);

  const valid = validateTutorPayload({
    reply: 'Resolve weight parallel to the ramp: mg sin(theta).',
    followUpQuestion: 'What equals normal force N?',
    hintStage: 9,
    workedSolution: ['Step 1: W = mg = 49.05 N', 'Step 2: a = g sin(30) = 4.905 m/s^2'],
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data?.hintStage, 4);
  assert.equal(valid.data?.workedSolution?.length, 2);
});

test('validateErrorHunterPayload enforces valid category, consistency with issues, and resolvedIssues', () => {
  const res = validateErrorHunterPayload({
    overallAssessment: 'Trig component fixed cleanly.',
    isValidApproach: true,
    issues: [
      {
        category: 'trig',
        possibleMistake: 'Used cos instead of sin',
        whyIncorrect: 'Parallel force uses sin theta',
        relevantPrinciple: 'Vector projection',
        suggestedCorrection: 'mg sin theta',
        learningHint: 'Check theta -> 0 limit',
      },
    ],
    resolvedIssues: ['Replaced g cos(30) with g sin(30)'],
  });

  assert.equal(res.valid, true);
  // isValidApproach must be false when issues remain!
  assert.equal(res.data?.isValidApproach, false);
  assert.equal(res.data?.issues[0].category, 'trig');
  assert.equal(res.data?.resolvedIssues?.[0], 'Replaced g cos(30) with g sin(30)');
});
