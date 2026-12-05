export interface PointCharge {
  id: string;
  x: number; // meters, typically -4..4
  y: number; // meters, typically -2.5..2.5
  qMicroC: number; // microcoulombs (-10..+10)
}

export interface FieldVectorSample {
  x: number;
  y: number;
  ex: number;
  ey: number;
  magnitude: number;
  potentialV: number;
}

export interface StreamlinePoint {
  x: number;
  y: number;
}

export interface CyclotronPoint {
  t: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  speed: number;
}

const K_COULOMB = 8.98755e9; // N m^2 / C^2
const SOFTENING_M2 = 0.09; // avoids singularity right inside charge core

/**
 * Evaluates electrostatic field E (N/C) and electric potential V (V)
 * at spatial point (x, y) in meters for a set of point charges.
 */
export function evaluateElectrostaticAt(
  x: number,
  y: number,
  charges: PointCharge[]
): { ex: number; ey: number; magnitude: number; potentialV: number } {
  let ex = 0;
  let ey = 0;
  let potentialV = 0;

  for (const ch of charges) {
    const dx = x - ch.x;
    const dy = y - ch.y;
    const r2 = dx * dx + dy * dy + SOFTENING_M2;
    const r = Math.sqrt(r2);
    const qC = ch.qMicroC * 1e-6;
    const factor = (K_COULOMB * qC) / (r2 * r);
    ex += factor * dx;
    ey += factor * dy;
    potentialV += (K_COULOMB * qC) / r;
  }

  return {
    ex,
    ey,
    magnitude: Math.hypot(ex, ey),
    potentialV,
  };
}

export function sampleElectricFieldGrid(
  charges: PointCharge[],
  bounds = { minX: -4, maxX: 4, minY: -2.4, maxY: 2.4 },
  cols = 13,
  rows = 8
): FieldVectorSample[] {
  const samples: FieldVectorSample[] = [];
  for (let r = 0; r < rows; r++) {
    const y =
      bounds.minY + ((r + 0.5) / rows) * (bounds.maxY - bounds.minY);
    for (let c = 0; c < cols; c++) {
      const x =
        bounds.minX + ((c + 0.5) / cols) * (bounds.maxX - bounds.minX);
      const val = evaluateElectrostaticAt(x, y, charges);
      samples.push({ x, y, ...val });
    }
  }
  return samples;
}

/**
 * Integrates smooth electrostatic field streamlines via RK2 from positive charges
 * (or backward from negative charges if no positive charge exists).
 */
export function computeFieldStreamlines(
  charges: PointCharge[],
  bounds = { minX: -4.2, maxX: 4.2, minY: -2.6, maxY: 2.6 },
  raysPerCharge = 10
): StreamlinePoint[][] {
  if (charges.length === 0) return [];
  const hasPos = charges.some((c) => c.qMicroC > 0.05);
  const seeds = charges.filter((c) =>
    hasPos ? c.qMicroC > 0.05 : c.qMicroC < -0.05
  );
  const dirSign = hasPos ? 1 : -1;
  const lines: StreamlinePoint[][] = [];

  for (const seed of seeds) {
    for (let k = 0; k < raysPerCharge; k++) {
      const angle = (k / raysPerCharge) * Math.PI * 2;
      let x = seed.x + 0.24 * Math.cos(angle);
      let y = seed.y + 0.24 * Math.sin(angle);
      const pts: StreamlinePoint[] = [{ x, y }];

      const ds = 0.14;
      for (let step = 0; step < 65; step++) {
        const e1 = evaluateElectrostaticAt(x, y, charges);
        if (e1.magnitude < 1e-2) break;
        const ux1 = (dirSign * e1.ex) / e1.magnitude;
        const uy1 = (dirSign * e1.ey) / e1.magnitude;

        const mx = x + 0.5 * ds * ux1;
        const my = y + 0.5 * ds * uy1;
        const e2 = evaluateElectrostaticAt(mx, my, charges);
        if (e2.magnitude < 1e-2) break;
        const ux2 = (dirSign * e2.ex) / e2.magnitude;
        const uy2 = (dirSign * e2.ey) / e2.magnitude;

        x += ds * ux2;
        y += ds * uy2;
        pts.push({ x, y });

        if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) {
          break;
        }
        // Stop cleanly upon reaching a sink charge
        const hitSink = charges.some(
          (other) =>
            other.id !== seed.id &&
            other.qMicroC * dirSign < 0 &&
            Math.hypot(x - other.x, y - other.y) < 0.24
        );
        if (hitSink) break;
      }
      if (pts.length > 2) lines.push(pts);
    }
  }
  return lines;
}

/**
 * Integrates 3D Lorentz force trajectory F = q(E + v x B) for a test particle
 * using velocity-Verlet / RK4 with normalized charge-to-mass ratio qOverM (C/kg).
 */
export function simulateLorentzTrajectory(params: {
  charges: PointCharge[];
  bzTesla: number; // uniform magnetic field along +Z
  qOverM: number; // C/kg (scaled for lab visualization, e.g. +1.5 or -1.5)
  v0x: number;
  v0y: number;
  v0z?: number;
  startX?: number;
  startY?: number;
  durationSec?: number;
  steps?: number;
}): { points: CyclotronPoint[]; cyclotronRadius: number | null; cyclotronFreq: number } {
  const {
    charges,
    bzTesla,
    qOverM,
    v0x,
    v0y,
    v0z = 0,
    startX = -2.8,
    startY = 0,
    durationSec = 4.0,
    steps = 140,
  } = params;

  const dt = durationSec / steps;
  let x = startX;
  let y = startY;
  let z = 0;
  let vx = v0x;
  let vy = v0y;
  let vz = v0z;

  // Scale E down cleanly to lab-frame m/s^2 contribution when combined with charges
  const E_VIS_SCALE = 1e-4;

  const accelAt = (px: number, py: number, curVx: number, curVy: number) => {
    const eField = evaluateElectrostaticAt(px, py, charges);
    const ax = qOverM * (eField.ex * E_VIS_SCALE + curVy * bzTesla);
    const ay = qOverM * (eField.ey * E_VIS_SCALE - curVx * bzTesla);
    return { ax, ay, az: 0 };
  };

  const points: CyclotronPoint[] = [
    { t: 0, x, y, z, vx, vy, speed: Math.hypot(vx, vy, vz) },
  ];

  for (let i = 1; i <= steps; i++) {
    const k1a = accelAt(x, y, vx, vy);
    const k1x = vx;
    const k1y = vy;

    const k2vx = vx + 0.5 * dt * k1a.ax;
    const k2vy = vy + 0.5 * dt * k1a.ay;
    const k2a = accelAt(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y, k2vx, k2vy);

    const k3vx = vx + 0.5 * dt * k2a.ax;
    const k3vy = vy + 0.5 * dt * k2a.ay;
    const k3a = accelAt(x + 0.5 * dt * k2vx, y + 0.5 * dt * k2vy, k3vx, k3vy);

    const k4vx = vx + dt * k3a.ax;
    const k4vy = vy + dt * k3a.ay;
    const k4a = accelAt(x + dt * k3vx, y + dt * k3vy, k4vx, k4vy);

    x += (dt / 6) * (k1x + 2 * k2vx + 2 * k3vx + k4vx);
    y += (dt / 6) * (k1y + 2 * k2vy + 2 * k3vy + k4vy);
    z += vz * dt;
    vx += (dt / 6) * (k1a.ax + 2 * k2a.ax + 2 * k3a.ax + k4a.ax);
    vy += (dt / 6) * (k1a.ay + 2 * k2a.ay + 2 * k3a.ay + k4a.ay);

    points.push({
      t: Number((i * dt).toFixed(3)),
      x,
      y,
      z,
      vx,
      vy,
      speed: Math.hypot(vx, vy, vz),
    });
  }

  const vPerp = Math.hypot(v0x, v0y);
  const absQB = Math.abs(qOverM * bzTesla);
  const cyclotronRadius = absQB > 1e-4 ? vPerp / absQB : null;
  const cyclotronFreq = absQB / (2 * Math.PI);

  return { points, cyclotronRadius, cyclotronFreq };
}

export const DEFAULT_ELECTRIC_CHARGES: PointCharge[] = [
  { id: 'q1', x: -1.6, y: 0, qMicroC: 4 },
  { id: 'q2', x: 1.6, y: 0, qMicroC: -4 },
];
