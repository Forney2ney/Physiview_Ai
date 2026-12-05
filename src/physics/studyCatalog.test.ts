import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_EXAMPLES } from './examples';
import { buildQuizDeck, createParametricVariation } from './quizBank';
import { STUDY_TOPIC_CATALOG } from './studyCatalog';

test('STUDY_TOPIC_CATALOG covers all 7 active physics model types and links valid examples', () => {
  const models = new Set(STUDY_TOPIC_CATALOG.map((c) => c.modelType));
  assert.equal(models.size, 7);
  const exampleIds = new Set(BUILT_IN_EXAMPLES.map((e) => e.id));
  for (const card of STUDY_TOPIC_CATALOG) {
    assert.ok(exampleIds.has(card.exampleId), `Missing example ${card.exampleId}`);
    assert.ok(card.keyRules.length >= 3);
  }
});

test('buildQuizDeck builds deterministic numeric & concept challenges with valid target metrics', () => {
  const deck = buildQuizDeck(4);
  assert.ok(deck.length >= 10);
  for (const item of deck) {
    if (item.kind === 'numeric') {
      assert.ok(item.targetMetric, `Missing targetMetric on ${item.id}`);
      assert.ok(Number.isFinite(item.targetMetric.value));
    } else {
      assert.ok(item.options && item.options.length === 4);
      assert.ok(typeof item.correctOptionIndex === 'number');
    }
  }
});

test('createParametricVariation updates parameters and recalculates targetMetric deterministically', () => {
  const deck = buildQuizDeck(4);
  const inclineNumeric = deck.find(
    (q) => q.kind === 'numeric' && q.modelType === 'inclined_plane'
  )!;
  const varied = createParametricVariation(inclineNumeric, 2, 4);
  assert.notEqual(varied.parameters.angle, inclineNumeric.parameters.angle);
  assert.notEqual(varied.targetMetric?.value, inclineNumeric.targetMetric?.value);
});
