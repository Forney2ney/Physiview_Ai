export type CircuitComponentKind =
  | 'battery'
  | 'resistor'
  | 'rheostat'
  | 'bulb'
  | 'switch'
  | 'capacitor'
  | 'ammeter'
  | 'voltmeter'
  | 'wire';

export interface CircuitNode {
  id: string;
  x: number; // grid col 0..6
  y: number; // grid row 0..4
}

export interface CircuitComponent {
  id: string;
  kind: CircuitComponentKind;
  label: string;
  nodeA: string; // positive terminal for battery, left/top otherwise
  nodeB: string; // negative terminal for battery, right/bottom otherwise
  voltage?: number; // V (for battery)
  resistance?: number; // Ohm (for resistor, rheostat, bulb)
  capacitanceUf?: number; // microfarads (for capacitor)
  closed?: boolean; // for switch
}

export interface CircuitPreset {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  groundNodeId: string;
  nodes: CircuitNode[];
  components: CircuitComponent[];
}

export interface ComponentSolution {
  id: string;
  kind: CircuitComponentKind;
  voltageDrop: number; // V(nodeA) - V(nodeB)
  current: number; // A flowing from nodeA -> nodeB (positive = A to B)
  power: number; // W dissipated (or delivered if negative)
  brightness: number; // 0..1 normalized for bulbs
}

export interface RcTransientPoint {
  t: number; // seconds
  vc: number; // capacitor voltage V
  ic: number; // charging current A
  chargeMc: number; // mC
  energyMj: number; // mJ
}

export interface CircuitSolution {
  nodeVoltages: Record<string, number>;
  components: Record<string, ComponentSolution>;
  totalSourceCurrent: number;
  totalSourcePower: number;
  equivalentResistance: number | null;
  hasShortCircuit: boolean;
  warnings: string[];
  rcInfo: {
    capacitorId: string;
    rThevenin: number;
    capacitanceF: number;
    tauSec: number;
    vSteady: number;
    series: RcTransientPoint[];
  } | null;
}

const R_IDEAL_CONDUCTOR = 1e-4; // 0.1 mOhm for wires/closed switches/ammeters
const R_BATTERY_INTERNAL = 1e-3; // 1 mOhm internal impedance avoids singular matrices on dead shorts
const R_OPEN_SWITCH = 1e10;
const R_VOLTMETER = 1e9;

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  if (n === 0) return [];
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-14) continue;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    if (Math.abs(M[r][r]) < 1e-14) {
      x[r] = 0;
      continue;
    }
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    x[r] = sum / M[r][r];
  }
  return x;
}

function getEffectiveConductance(
  comp: CircuitComponent,
  treatCapacitorAsOpen: boolean
): number {
  switch (comp.kind) {
    case 'wire':
    case 'ammeter':
      return 1 / R_IDEAL_CONDUCTOR;
    case 'switch':
      return comp.closed ? 1 / R_IDEAL_CONDUCTOR : 1 / R_OPEN_SWITCH;
    case 'voltmeter':
      return 1 / R_VOLTMETER;
    case 'battery':
      return 1 / R_BATTERY_INTERNAL;
    case 'resistor':
    case 'rheostat':
    case 'bulb': {
      const r = Math.max(0.05, comp.resistance ?? 10);
      return 1 / r;
    }
    case 'capacitor':
      return treatCapacitorAsOpen ? 1 / 1e10 : 1 / R_BATTERY_INTERNAL;
    default:
      return 1 / R_OPEN_SWITCH;
  }
}

function solveNodalVoltages(
  nodes: CircuitNode[],
  groundNodeId: string,
  components: CircuitComponent[],
  capacitorVoltageOverride?: { id: string; vc: number } | null,
  zeroBatteries = false,
  injectCurrentAt?: { nodeA: string; nodeB: string; current: number }
): Record<string, number> {
  const activeNodes = nodes.filter((n) => n.id !== groundNodeId);
  const idxMap = new Map<string, number>();
  activeNodes.forEach((n, i) => idxMap.set(n.id, i));

  const n = activeNodes.length;
  const G: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const I: number[] = new Array(n).fill(0);

  // Tiny leakage to ground so floating islands don't produce NaN
  for (let i = 0; i < n; i++) {
    G[i][i] += 1e-11;
  }

  for (const comp of components) {
    const isCapOverride = capacitorVoltageOverride && comp.id === capacitorVoltageOverride.id;
    const g = getEffectiveConductance(comp, !isCapOverride);
    const ia = idxMap.get(comp.nodeA);
    const ib = idxMap.get(comp.nodeB);

    if (ia !== undefined) G[ia][ia] += g;
    if (ib !== undefined) G[ib][ib] += g;
    if (ia !== undefined && ib !== undefined) {
      G[ia][ib] -= g;
      G[ib][ia] -= g;
    }

    if (comp.kind === 'battery' && !zeroBatteries) {
      const vSrc = comp.voltage ?? 9;
      const iNorton = vSrc * g;
      if (ia !== undefined) I[ia] += iNorton;
      if (ib !== undefined) I[ib] -= iNorton;
    } else if (isCapOverride && capacitorVoltageOverride) {
      const iNorton = capacitorVoltageOverride.vc * g;
      if (ia !== undefined) I[ia] += iNorton;
      if (ib !== undefined) I[ib] -= iNorton;
    }
  }

  if (injectCurrentAt) {
    const ia = idxMap.get(injectCurrentAt.nodeA);
    const ib = idxMap.get(injectCurrentAt.nodeB);
    if (ia !== undefined) I[ia] += injectCurrentAt.current;
    if (ib !== undefined) I[ib] -= injectCurrentAt.current;
  }

  const sol = solveLinearSystem(G, I);
  const result: Record<string, number> = { [groundNodeId]: 0 };
  activeNodes.forEach((node, i) => {
    const val = sol[i];
    result[node.id] = Math.abs(val) < 1e-9 ? 0 : val;
  });
  return result;
}

export function solveCircuit(
  nodes: CircuitNode[],
  groundNodeId: string,
  components: CircuitComponent[],
  rcElapsedSec?: number
): CircuitSolution {
  // First check if there is a capacitor to compute RC Thevenin dynamics
  const capacitor = components.find((c) => c.kind === 'capacitor');
  let rcInfo: CircuitSolution['rcInfo'] = null;
  let capOverride: { id: string; vc: number } | null = null;

  if (capacitor) {
    const cF = Math.max(1e-9, (capacitor.capacitanceUf ?? 100) * 1e-6);
    const openCircuitV = solveNodalVoltages(nodes, groundNodeId, components, null, false);
    const vSteady = (openCircuitV[capacitor.nodeA] ?? 0) - (openCircuitV[capacitor.nodeB] ?? 0);

    // Thevenin resistance across capacitor terminals with independent sources zeroed
    const testVoltages = solveNodalVoltages(
      nodes,
      groundNodeId,
      components,
      null,
      true,
      { nodeA: capacitor.nodeA, nodeB: capacitor.nodeB, current: 1 }
    );
    const rawRth = Math.abs((testVoltages[capacitor.nodeA] ?? 0) - (testVoltages[capacitor.nodeB] ?? 0));
    const rThevenin = Math.min(1e6, Math.max(0.1, rawRth));
    const tauSec = rThevenin * cF;

    const series: RcTransientPoint[] = [];
    const totalWindow = Math.max(0.05, tauSec * 5);
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * totalWindow;
      const expFactor = Math.exp(-t / Math.max(1e-6, tauSec));
      const vc = vSteady * (1 - expFactor);
      const ic = (vSteady / rThevenin) * expFactor;
      series.push({
        t: Number(t.toFixed(4)),
        vc: Number(vc.toFixed(4)),
        ic: Number(ic.toFixed(5)),
        chargeMc: Number((cF * vc * 1000).toFixed(4)),
        energyMj: Number((0.5 * cF * vc * vc * 1000).toFixed(4)),
      });
    }

    if (rcElapsedSec !== undefined && Number.isFinite(rcElapsedSec) && rcElapsedSec >= 0) {
      const vcNow = vSteady * (1 - Math.exp(-rcElapsedSec / Math.max(1e-6, tauSec)));
      capOverride = { id: capacitor.id, vc: vcNow };
    }

    rcInfo = {
      capacitorId: capacitor.id,
      rThevenin,
      capacitanceF: cF,
      tauSec,
      vSteady,
      series,
    };
  }

  const nodeVoltages = solveNodalVoltages(nodes, groundNodeId, components, capOverride, false);
  const compSolutions: Record<string, ComponentSolution> = {};
  const warnings: string[] = [];

  let totalSourceCurrent = 0;
  let totalSourcePower = 0;
  let maxBatteryVoltage = 0;
  let hasShortCircuit = false;

  for (const comp of components) {
    const va = nodeVoltages[comp.nodeA] ?? 0;
    const vb = nodeVoltages[comp.nodeB] ?? 0;
    const vDrop = va - vb;
    const isCapActive = Boolean(capOverride && comp.id === capOverride.id);
    const g = getEffectiveConductance(comp, !isCapActive);

    let current = 0;
    let power = 0;

    if (comp.kind === 'battery') {
      const emf = comp.voltage ?? 9;
      maxBatteryVoltage = Math.max(maxBatteryVoltage, Math.abs(emf));
      // Current leaving + terminal (nodeA) into external circuit
      current = (emf - vDrop) * g;
      power = emf * current;
      totalSourceCurrent += current;
      totalSourcePower += power;
      if (Math.abs(current) > 25) {
        hasShortCircuit = true;
      }
    } else if (isCapActive && capOverride) {
      current = (vDrop - capOverride.vc) * g;
      power = vDrop * current;
    } else {
      current = vDrop * g;
      power = vDrop * current;
    }

    // Nominal 12V / 10Ohm bulb = 14.4 W for brightness scaling
    const rawBrightness =
      comp.kind === 'bulb' ? Math.max(0, Math.min(1, Math.abs(power) / 14.4)) : 0;
    const brightness = rawBrightness < 1e-4 ? 0 : rawBrightness;

    compSolutions[comp.id] = {
      id: comp.id,
      kind: comp.kind,
      voltageDrop: Math.abs(vDrop) < 1e-7 ? 0 : vDrop,
      current: Math.abs(current) < 1e-7 ? 0 : current,
      power: Math.abs(power) < 1e-7 ? 0 : power,
      brightness,
    };
  }

  if (hasShortCircuit) {
    warnings.push('Short circuit detected: source loop has near-zero load resistance.');
    const overloadedAmmeters = components.filter(
      (c) => c.kind === 'ammeter' && Math.abs(compSolutions[c.id]?.current ?? 0) > 25
    );
    if (overloadedAmmeters.length > 0) {
      warnings.push(
        `Excessive current through ammeter ${overloadedAmmeters.map((a) => a.label).join(', ')}: wire ammeters in series with a resistive load.`
      );
    }
  }

  const batteries = components.filter((c) => c.kind === 'battery');
  const openSwitches = components.filter((c) => c.kind === 'switch' && !c.closed);
  if (maxBatteryVoltage > 0 && Math.abs(totalSourceCurrent) < 1e-4 && openSwitches.length > 0) {
    warnings.push(
      `Open circuit: switch${openSwitches.length > 1 ? 'es' : ''} ${openSwitches.map((s) => s.label).join(', ')} open — click the switch on the schematic to close the loop.`
    );
  }

  // Topology checks: (1) voltmeter wired in series with no parallel conducting branch, (2) disconnected components
  const isPathReachable = (
    startId: string,
    targetId: string,
    includeComponent: (comp: CircuitComponent) => boolean
  ): boolean => {
    if (startId === targetId) return true;
    const adj = new Map<string, string[]>();
    for (const c of components) {
      if (!includeComponent(c)) continue;
      if (!adj.has(c.nodeA)) adj.set(c.nodeA, []);
      if (!adj.has(c.nodeB)) adj.set(c.nodeB, []);
      adj.get(c.nodeA)!.push(c.nodeB);
      adj.get(c.nodeB)!.push(c.nodeA);
    }
    const visited = new Set<string>([startId]);
    const queue = [startId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const next of adj.get(cur) ?? []) {
        if (next === targetId) return true;
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return false;
  };

  if (maxBatteryVoltage > 0 && openSwitches.length === 0) {
    const seriesVoltmeters = components.filter((c) => {
      if (c.kind !== 'voltmeter') return false;
      const vDrop = Math.abs(compSolutions[c.id]?.voltageDrop ?? 0);
      if (vDrop <= 0.5) return false;
      const hasParallelPath = isPathReachable(
        c.nodeA,
        c.nodeB,
        (other) => other.id !== c.id && other.kind !== 'voltmeter' && !(other.kind === 'switch' && !other.closed)
      );
      return !hasParallelPath;
    });
    if (seriesVoltmeters.length > 0) {
      warnings.push(
        `Voltmeter ${seriesVoltmeters.map((v) => v.label).join(', ')} is wired in series (1 GΩ impedance blocks loop current). Wire voltmeters in parallel across a load.`
      );
    }
  }

  if (batteries.length > 0) {
    const fullAdj = new Map<string, string[]>();
    for (const c of components) {
      if (!fullAdj.has(c.nodeA)) fullAdj.set(c.nodeA, []);
      if (!fullAdj.has(c.nodeB)) fullAdj.set(c.nodeB, []);
      fullAdj.get(c.nodeA)!.push(c.nodeB);
      fullAdj.get(c.nodeB)!.push(c.nodeA);
    }
    const reachableFromSource = new Set<string>();
    const q: string[] = [];
    for (const bat of batteries) {
      for (const nodeId of [bat.nodeA, bat.nodeB]) {
        if (!reachableFromSource.has(nodeId)) {
          reachableFromSource.add(nodeId);
          q.push(nodeId);
        }
      }
    }
    while (q.length > 0) {
      const cur = q.shift()!;
      for (const next of fullAdj.get(cur) ?? []) {
        if (!reachableFromSource.has(next)) {
          reachableFromSource.add(next);
          q.push(next);
        }
      }
    }
    const disconnected = components.filter(
      (c) => !reachableFromSource.has(c.nodeA) || !reachableFromSource.has(c.nodeB)
    );
    if (disconnected.length > 0) {
      warnings.push(
        `Disconnected component${disconnected.length > 1 ? 's' : ''}: ${disconnected.map((c) => c.label).join(', ')} not wired to a voltage source loop.`
      );
    }
  }

  const equivalentResistance =
    !hasShortCircuit && Math.abs(totalSourceCurrent) > 1e-6 && maxBatteryVoltage > 0
      ? maxBatteryVoltage / Math.abs(totalSourceCurrent)
      : null;

  return {
    nodeVoltages,
    components: compSolutions,
    totalSourceCurrent,
    totalSourcePower,
    equivalentResistance,
    hasShortCircuit,
    warnings,
    rcInfo,
  };
}

export const CIRCUIT_PRESETS: CircuitPreset[] = [
  {
    id: 'preset-series',
    name: 'Series Bulb & Resistor',
    subtitle: 'Single-loop KVL · Uniform current',
    description: 'Observe identical current before and after resistors while potential drops across each load.',
    groundNodeId: 'n_bl',
    nodes: [
      { id: 'n_tl', x: 1, y: 1 },
      { id: 'n_tm', x: 3, y: 1 },
      { id: 'n_tr', x: 5, y: 1 },
      { id: 'n_br', x: 5, y: 3 },
      { id: 'n_bm', x: 3, y: 3 },
      { id: 'n_bl', x: 1, y: 3 },
    ],
    components: [
      { id: 'bat1', kind: 'battery', label: 'V₁', nodeA: 'n_tl', nodeB: 'n_bl', voltage: 12 },
      { id: 'sw1', kind: 'switch', label: 'S₁', nodeA: 'n_tl', nodeB: 'n_tm', closed: true },
      { id: 'r1', kind: 'resistor', label: 'R₁', nodeA: 'n_tm', nodeB: 'n_tr', resistance: 12 },
      { id: 'b1', kind: 'bulb', label: 'L₁', nodeA: 'n_tr', nodeB: 'n_br', resistance: 12 },
      { id: 'a1', kind: 'ammeter', label: 'A₁', nodeA: 'n_br', nodeB: 'n_bm' },
      { id: 'w1', kind: 'wire', label: 'W₁', nodeA: 'n_bm', nodeB: 'n_bl' },
    ],
  },
  {
    id: 'preset-parallel',
    name: 'Parallel Branches',
    subtitle: 'Current division · Equal ΔV',
    description: 'Compare branch currents I₁ and I₂ across parallel loads sharing full source voltage.',
    groundNodeId: 'n_bl',
    nodes: [
      { id: 'n_tl', x: 1, y: 1 },
      { id: 'n_tm', x: 3, y: 1 },
      { id: 'n_tr', x: 5, y: 1 },
      { id: 'n_br', x: 5, y: 3 },
      { id: 'n_bm', x: 3, y: 3 },
      { id: 'n_bl', x: 1, y: 3 },
    ],
    components: [
      { id: 'bat1', kind: 'battery', label: 'V₁', nodeA: 'n_tl', nodeB: 'n_bl', voltage: 12 },
      { id: 'a_main', kind: 'ammeter', label: 'A₀', nodeA: 'n_tl', nodeB: 'n_tm' },
      { id: 'w_top', kind: 'wire', label: 'W₁', nodeA: 'n_tm', nodeB: 'n_tr' },
      { id: 'b1', kind: 'bulb', label: 'L₁', nodeA: 'n_tm', nodeB: 'n_bm', resistance: 12 },
      { id: 'r1', kind: 'resistor', label: 'R₂', nodeA: 'n_tr', nodeB: 'n_br', resistance: 24 },
      { id: 'w_bot1', kind: 'wire', label: 'W₂', nodeA: 'n_br', nodeB: 'n_bm' },
      { id: 'w_bot2', kind: 'wire', label: 'W₃', nodeA: 'n_bm', nodeB: 'n_bl' },
    ],
  },
  {
    id: 'preset-divider',
    name: 'Rheostat Voltage Divider',
    subtitle: 'Variable R · Continuous dimming',
    description: 'Sweep the variable rheostat resistance to observe bulb power P = I²R and voltage drop.',
    groundNodeId: 'n_bl',
    nodes: [
      { id: 'n_tl', x: 1, y: 1 },
      { id: 'n_tm', x: 3, y: 1 },
      { id: 'n_tr', x: 5, y: 1 },
      { id: 'n_br', x: 5, y: 3 },
      { id: 'n_bm', x: 3, y: 3 },
      { id: 'n_bl', x: 1, y: 3 },
    ],
    components: [
      { id: 'bat1', kind: 'battery', label: 'V₁', nodeA: 'n_tl', nodeB: 'n_bl', voltage: 15 },
      { id: 'rh1', kind: 'rheostat', label: 'R_var', nodeA: 'n_tl', nodeB: 'n_tm', resistance: 10 },
      { id: 'a1', kind: 'ammeter', label: 'A₁', nodeA: 'n_tm', nodeB: 'n_tr' },
      { id: 'b1', kind: 'bulb', label: 'L₁', nodeA: 'n_tr', nodeB: 'n_br', resistance: 10 },
      { id: 'vm1', kind: 'voltmeter', label: 'V_L', nodeA: 'n_tr', nodeB: 'n_br' },
      { id: 'w1', kind: 'wire', label: 'W₁', nodeA: 'n_br', nodeB: 'n_bm' },
      { id: 'w2', kind: 'wire', label: 'W₂', nodeA: 'n_bm', nodeB: 'n_bl' },
    ],
  },
  {
    id: 'preset-rc',
    name: 'RC Capacitor Charging',
    subtitle: 'Transient τ = R·C · Exponential curve',
    description: 'Inspect how resistance R and capacitance C govern time constant τ and steady-state voltage.',
    groundNodeId: 'n_bl',
    nodes: [
      { id: 'n_tl', x: 1, y: 1 },
      { id: 'n_tm', x: 3, y: 1 },
      { id: 'n_tr', x: 5, y: 1 },
      { id: 'n_br', x: 5, y: 3 },
      { id: 'n_bm', x: 3, y: 3 },
      { id: 'n_bl', x: 1, y: 3 },
    ],
    components: [
      { id: 'bat1', kind: 'battery', label: 'V₁', nodeA: 'n_tl', nodeB: 'n_bl', voltage: 12 },
      { id: 'sw1', kind: 'switch', label: 'S₁', nodeA: 'n_tl', nodeB: 'n_tm', closed: true },
      { id: 'r1', kind: 'resistor', label: 'R₁', nodeA: 'n_tm', nodeB: 'n_tr', resistance: 100 },
      { id: 'c1', kind: 'capacitor', label: 'C₁', nodeA: 'n_tr', nodeB: 'n_br', capacitanceUf: 2500 },
      { id: 'w1', kind: 'wire', label: 'W₁', nodeA: 'n_br', nodeB: 'n_bm' },
      { id: 'w2', kind: 'wire', label: 'W₂', nodeA: 'n_bm', nodeB: 'n_bl' },
    ],
  },
];
