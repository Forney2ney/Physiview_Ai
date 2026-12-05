import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSeriesExtrema, formatScientificAxisTick, sliceSeriesWindow } from './graphHelpers';

test('formatScientificAxisTick formats tiny, normal, and huge numbers cleanly', () => {
  assert.equal(formatScientificAxisTick(0), '0');
  assert.equal(formatScientificAxisTick(42.345), '42.3');
  assert.equal(formatScientificAxisTick(12500), '1.3×10^4');
  assert.equal(formatScientificAxisTick(0.0025), '2.5×10^-3');
});

test('sliceSeriesWindow slices valid sub-intervals and preserves minimum length', () => {
  const arr = Array.from({ length: 21 }, (_, i) => ({ x: i, y: i * i }));
  const sub = sliceSeriesWindow(arr, 0.25, 0.75);
  assert.equal(sub[0].x, 5);
  assert.equal(sub[sub.length - 1].x, 15);
  assert.ok(sub.length >= 2);
});

test('computeSeriesExtrema computes exact min, max, and span', () => {
  const data = [{ v: -4 }, { v: 12 }, { v: 3 }];
  const ex = computeSeriesExtrema(data, 'v');
  assert.equal(ex.min, -4);
  assert.equal(ex.max, 12);
  assert.equal(ex.span, 16);
});
