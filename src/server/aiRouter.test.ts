import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIModelRouter,
  extractShortErrorReason,
  isBusyOrTransientError,
  normalizeModelId,
} from './aiRouter';

test('normalizeModelId defaults safely to gemini-4-hydrogen', () => {
  assert.equal(normalizeModelId(undefined), 'gemini-4-hydrogen');
  assert.equal(normalizeModelId('unknown-model'), 'gemini-4-hydrogen');
  assert.equal(normalizeModelId('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
});

test('isBusyOrTransientError identifies 429, 503, high demand, and timeout errors', () => {
  assert.equal(isBusyOrTransientError(new Error('503 UNAVAILABLE: high demand')), true);
  assert.equal(isBusyOrTransientError(new Error('429 RESOURCE_EXHAUSTED')), true);
  assert.equal(isBusyOrTransientError(new Error('Gemini (gemini-4-hydrogen) timed out after 20000ms')), true);
  assert.equal(isBusyOrTransientError(new Error('400 Invalid argument')), false);
});

test('AIModelRouter pre-reroutes when primary model is cooling down after failure', () => {
  const router = new AIModelRouter();
  const t0 = 1_000_000;

  // Healthy state: primary first
  const plan1 = router.buildRoutingPlan('gemini-4-hydrogen', t0);
  assert.equal(plan1.preRerouted, false);
  assert.equal(plan1.orderedModels[0], 'gemini-4-hydrogen');
  assert.equal(plan1.orderedModels[1], 'gemini-3.1-flash-lite');

  // Record 503 busy failure on primary
  router.recordFailure('gemini-4-hydrogen', extractShortErrorReason('503 UNAVAILABLE'), t0);
  assert.equal(router.isCoolingDown('gemini-4-hydrogen', t0 + 5_000), true);

  // Subsequent request immediately routes to alternate without waiting
  const plan2 = router.buildRoutingPlan('gemini-4-hydrogen', t0 + 5_000);
  assert.equal(plan2.preRerouted, true);
  assert.equal(plan2.orderedModels[0], 'gemini-3.1-flash-lite');
  assert.match(plan2.preRerouteReason ?? '', /503/);

  // After cooldown expires, primary returns to front
  const plan3 = router.buildRoutingPlan('gemini-4-hydrogen', t0 + 30_000);
  assert.equal(plan3.preRerouted, false);
  assert.equal(plan3.orderedModels[0], 'gemini-4-hydrogen');
});

test('AIModelRouter recordSuccess clears cooldown and consecutiveFailures', () => {
  const router = new AIModelRouter();
  const t0 = 500_000;
  router.recordFailure('gemini-3.1-flash-lite', '429', t0);
  assert.equal(router.isCoolingDown('gemini-3.1-flash-lite', t0 + 1000), true);
  router.recordSuccess('gemini-3.1-flash-lite');
  assert.equal(router.isCoolingDown('gemini-3.1-flash-lite', t0 + 1000), false);
});
