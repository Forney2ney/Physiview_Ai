import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePhysicsModel } from './engine';
import { GUIDED_LESSONS } from './lessons';

test('GUIDED_LESSONS entries have valid options, baseline physics calculations, and goal checks', () => {
  assert.ok(GUIDED_LESSONS.length >= 4);
  for (const lesson of GUIDED_LESSONS) {
    assert.ok(lesson.predictOptions.length >= 2);
    assert.ok(lesson.correctPredictIndex < lesson.predictOptions.length);
    assert.ok(lesson.followUpOptions.length >= 2);
    assert.ok(lesson.correctFollowUpIndex < lesson.followUpOptions.length);
    const calc = calculatePhysicsModel(lesson.baselineParameters, 4);
    assert.ok(calc.metrics.length > 0);
    assert.equal(typeof lesson.targetGoal.check(lesson.baselineParameters), 'boolean');
  }
});
