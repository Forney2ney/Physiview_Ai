import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLabelBoxDimensions,
  rectsOverlap,
  resolveLabelCollisions,
} from './diagramLayout';

test('computeLabelBoxDimensions grows dynamically to fit wide numbers and units', () => {
  const shortDim = computeLabelBoxDimensions('N', '42 N');
  const longDim = computeLabelBoxDimensions('p_tot', '1234.5 kg·m/s');
  assert.ok(longDim.width > shortDim.width);
  assert.ok(longDim.width >= 95);
  assert.equal(shortDim.height, 28);
  assert.equal(computeLabelBoxDimensions('a').height, 20);
});

test('resolveLabelCollisions separates identical overlapping vector label positions', () => {
  const dimA = computeLabelBoxDimensions('N', '98.1 N');
  const dimB = computeLabelBoxDimensions('F_app,y', '21.1 N');
  const resolved = resolveLabelCollisions([
    { id: 'normal', anchorX: 310, anchorY: 160, x: 310, y: 144, ...dimA },
    { id: 'f_app_y', anchorX: 310, anchorY: 160, x: 310, y: 144, ...dimB },
  ]);

  assert.equal(resolved.length, 2);
  const [a, b] = resolved;
  assert.equal(
    rectsOverlap(a.x, a.y, a.width, a.height, b.x, b.y, b.width, b.height, 1),
    false,
    'Resolved label bounding boxes must not overlap'
  );
});

test('resolveLabelCollisions avoids static HUD obstacle and stays inside bounds', () => {
  const dim = computeLabelBoxDimensions('v(t)', '15.0 m/s');
  const hudObstacle = { x: 24, y: 24, width: 220, height: 54 };
  const resolved = resolveLabelCollisions(
    [{ id: 'vt', anchorX: 110, anchorY: 70, x: 110, y: 50, ...dim }],
    [hudObstacle]
  );

  const label = resolved[0];
  assert.ok(label.x - label.width / 2 >= 12);
  assert.ok(label.y - label.height / 2 >= 12);
  assert.equal(
    rectsOverlap(
      label.x,
      label.y,
      label.width,
      label.height,
      hudObstacle.x + hudObstacle.width / 2,
      hudObstacle.y + hudObstacle.height / 2,
      hudObstacle.width,
      hudObstacle.height,
      0
    ),
    false
  );
});
