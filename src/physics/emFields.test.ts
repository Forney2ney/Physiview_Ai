import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFieldStreamlines,
  DEFAULT_ELECTRIC_CHARGES,
  evaluateElectrostaticAt,
  sampleElectricFieldGrid,
  simulateLorentzTrajectory,
} from './emFields';

test('Dipole midpoint has strong rightward electric field and near-zero potential', () => {
  // q1 = +4 uC at (-1.6, 0), q2 = -4 uC at (+1.6, 0)
  const mid = evaluateElectrostaticAt(0, 0, DEFAULT_ELECTRIC_CHARGES);
  assert.ok(mid.ex > 1e4, 'Expected positive +x field between +q and -q');
  assert.ok(Math.abs(mid.ey) < 1e-6);
  assert.ok(Math.abs(mid.potentialV) < 1e-4, 'Symmetric dipole potential cancels at midpoint');
});

test('Field grid sampling and streamlines produce finite bounded geometry', () => {
  const grid = sampleElectricFieldGrid(DEFAULT_ELECTRIC_CHARGES);
  assert.equal(grid.length, 13 * 8);
  assert.ok(grid.every((s) => Number.isFinite(s.ex) && Number.isFinite(s.ey)));

  const lines = computeFieldStreamlines(DEFAULT_ELECTRIC_CHARGES);
  assert.ok(lines.length >= 6);
  assert.ok(lines.every((pts) => pts.length >= 3));
});

test('Lorentz trajectory executes circular cyclotron motion in uniform B field with zero charges', () => {
  const { points, cyclotronRadius, cyclotronFreq } = simulateLorentzTrajectory({
    charges: [],
    bzTesla: 1.5,
    qOverM: 1.0,
    v0x: 3.0,
    v0y: 0,
    durationSec: 2.0,
    steps: 80,
  });

  assert.equal(points.length, 81);
  assert.ok(cyclotronRadius !== null);
  assert.ok(Math.abs(cyclotronRadius! - 2.0) < 0.01);
  assert.ok(cyclotronFreq > 0);
  // Magnetic field does no work: speed stays constant
  const speedStart = points[0].speed;
  const speedEnd = points[points.length - 1].speed;
  assert.ok(Math.abs(speedStart - speedEnd) < 0.01);
});
