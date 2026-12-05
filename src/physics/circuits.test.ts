import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT_PRESETS, solveCircuit, type CircuitComponent, type CircuitNode } from './circuits';

function approx(actual: number, expected: number, tol = 0.01) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `Expected ${actual} within ${tol} of ${expected}`
  );
}

test('Series preset calculates exact uniform current across switch, resistor, bulb, and ammeter', () => {
  const series = CIRCUIT_PRESETS.find((p) => p.id === 'preset-series')!;
  const sol = solveCircuit(series.nodes, series.groundNodeId, series.components);

  // 12 V / (12 + 12) Ohm = 0.500 A everywhere in the closed series loop
  assert.equal(sol.hasShortCircuit, false);
  approx(sol.totalSourceCurrent, 0.5, 0.002);
  approx(sol.equivalentResistance ?? 0, 24, 0.05);

  const iResistor = Math.abs(sol.components['r1'].current);
  const iBulb = Math.abs(sol.components['b1'].current);
  const iAmmeter = Math.abs(sol.components['a1'].current);
  approx(iResistor, 0.5, 0.002);
  approx(iBulb, 0.5, 0.002);
  approx(iAmmeter, 0.5, 0.002);
  // Current is NOT consumed by resistors!
  approx(iResistor, iBulb, 1e-4);
  approx(Math.abs(sol.components['r1'].voltageDrop), 6.0, 0.02);
  approx(Math.abs(sol.components['b1'].voltageDrop), 6.0, 0.02);
});

test('Opening series switch drops circuit current to zero', () => {
  const series = CIRCUIT_PRESETS.find((p) => p.id === 'preset-series')!;
  const openComps = series.components.map((c) =>
    c.id === 'sw1' ? { ...c, closed: false } : c
  );
  const sol = solveCircuit(series.nodes, series.groundNodeId, openComps);

  approx(Math.abs(sol.components['b1'].current), 0, 1e-5);
  assert.equal(sol.components['b1'].brightness, 0);
});

test('Parallel preset splits branch currents inversely with resistance while sharing source voltage', () => {
  const parallel = CIRCUIT_PRESETS.find((p) => p.id === 'preset-parallel')!;
  const sol = solveCircuit(parallel.nodes, parallel.groundNodeId, parallel.components);

  // 12 V across 12 Ohm -> 1.0 A; 12 V across 24 Ohm -> 0.5 A; total = 1.5 A, R_eq = 8 Ohm
  approx(Math.abs(sol.components['b1'].current), 1.0, 0.005);
  approx(Math.abs(sol.components['r1'].current), 0.5, 0.005);
  approx(Math.abs(sol.components['a_main'].current), 1.5, 0.005);
  approx(sol.equivalentResistance ?? 0, 8.0, 0.05);
});

test('RC charging preset computes exact tau = RC and exponential voltage rise', () => {
  const rc = CIRCUIT_PRESETS.find((p) => p.id === 'preset-rc')!;
  // R = 100 Ohm, C = 2500 uF = 0.0025 F => tau = 0.25 s, V_steady = 12 V
  const solAtTau = solveCircuit(rc.nodes, rc.groundNodeId, rc.components, 0.25);
  assert.ok(solAtTau.rcInfo !== null);
  approx(solAtTau.rcInfo!.tauSec, 0.25, 0.005);
  approx(solAtTau.rcInfo!.vSteady, 12.0, 0.02);

  // At t = tau, V_c = 12 * (1 - 1/e) ≈ 7.585 V
  approx(solAtTau.components['c1'].voltageDrop, 12 * (1 - Math.exp(-1)), 0.05);
});

test('Short circuit across battery triggers safety warning without NaN', () => {
  const nodes: CircuitNode[] = [
    { id: 'a', x: 1, y: 1 },
    { id: 'b', x: 1, y: 3 },
  ];
  const comps: CircuitComponent[] = [
    { id: 'bat', kind: 'battery', label: 'V', nodeA: 'a', nodeB: 'b', voltage: 9 },
    { id: 'short', kind: 'wire', label: 'W', nodeA: 'a', nodeB: 'b' },
  ];
  const sol = solveCircuit(nodes, 'b', comps);
  assert.equal(sol.hasShortCircuit, true);
  assert.ok(sol.warnings.length > 0);
  assert.ok(Number.isFinite(sol.totalSourceCurrent));
});

test('12 V / 6 Ohm circuit benchmark yields I = 2.0 A and P = 24.0 W', () => {
  const nodes: CircuitNode[] = [
    { id: 'pos', x: 1, y: 1 },
    { id: 'neg', x: 1, y: 3 },
  ];
  const comps: CircuitComponent[] = [
    { id: 'bat', kind: 'battery', label: 'V₁', nodeA: 'pos', nodeB: 'neg', voltage: 12 },
    { id: 'r1', kind: 'resistor', label: 'R₁', nodeA: 'pos', nodeB: 'neg', resistance: 6 },
  ];
  const sol = solveCircuit(nodes, 'neg', comps);
  assert.equal(sol.hasShortCircuit, false);
  assert.equal(sol.warnings.length, 0);
  approx(sol.totalSourceCurrent, 2.0, 0.005);
  approx(sol.totalSourcePower, 24.0, 0.05);
  approx(sol.components['r1'].current, 2.0, 0.005);
  approx(sol.components['r1'].power, 24.0, 0.05);
});

test('Open switch, series voltmeter, and disconnected component emit clear educational warnings', () => {
  // 1. Open switch in series preset emits open-circuit warning
  const series = CIRCUIT_PRESETS.find((p) => p.id === 'preset-series')!;
  const openComps = series.components.map((c) =>
    c.id === 'sw1' ? { ...c, closed: false } : c
  );
  const openSol = solveCircuit(series.nodes, series.groundNodeId, openComps);
  assert.ok(openSol.warnings.some((w) => /open circuit/i.test(w)));

  // 2. Voltmeter wired in series blocks loop current and warns student
  const vmNodes: CircuitNode[] = [
    { id: 'a', x: 1, y: 1 },
    { id: 'b', x: 3, y: 1 },
    { id: 'c', x: 3, y: 3 },
  ];
  const vmSeriesComps: CircuitComponent[] = [
    { id: 'bat', kind: 'battery', label: 'V₁', nodeA: 'a', nodeB: 'c', voltage: 12 },
    { id: 'vm1', kind: 'voltmeter', label: 'VM₁', nodeA: 'a', nodeB: 'b' },
    { id: 'r1', kind: 'resistor', label: 'R₁', nodeA: 'b', nodeB: 'c', resistance: 10 },
  ];
  const vmSol = solveCircuit(vmNodes, 'c', vmSeriesComps);
  assert.ok(vmSol.warnings.some((w) => /wired in series/i.test(w)));

  // 3. Disconnected floating resistor warns student
  const floatNodes: CircuitNode[] = [
    { id: 'a', x: 1, y: 1 },
    { id: 'b', x: 1, y: 3 },
    { id: 'x', x: 5, y: 1 },
    { id: 'y', x: 5, y: 3 },
  ];
  const floatComps: CircuitComponent[] = [
    { id: 'bat', kind: 'battery', label: 'V₁', nodeA: 'a', nodeB: 'b', voltage: 12 },
    { id: 'r1', kind: 'resistor', label: 'R₁', nodeA: 'a', nodeB: 'b', resistance: 12 },
    { id: 'r2', kind: 'resistor', label: 'R_float', nodeA: 'x', nodeB: 'y', resistance: 10 },
  ];
  const floatSol = solveCircuit(floatNodes, 'b', floatComps);
  assert.ok(floatSol.warnings.some((w) => /disconnected/i.test(w)));
});
