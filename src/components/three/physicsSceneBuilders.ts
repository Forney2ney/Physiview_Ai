import * as THREE from 'three';
import type { PhysicsCalculationResult, PhysicsParameters } from '../../physics/types';
import { degToRad } from '../../physics/units';
import type { CyclotronPoint, PointCharge, StreamlinePoint } from '../../physics/emFields';

export interface BuiltPhysicsScene {
  root: THREE.Group;
  defaultCamPos: THREE.Vector3;
  defaultTarget: THREE.Vector3;
  updateProgress: (progress: number) => void;
  dispose: () => void;
}

function dedupeCurvePoints(points: THREE.Vector3[], minDist = 0.025): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const pt of points) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y) || !Number.isFinite(pt.z)) continue;
    if (out.length === 0 || out[out.length - 1].distanceTo(pt) >= minDist) {
      out.push(pt);
    }
  }
  return out;
}

function hasCurveSpan(points: THREE.Vector3[], minSpan = 0.08): boolean {
  if (points.length < 2) return false;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += points[i].distanceTo(points[i - 1]);
    if (total >= minSpan) return true;
  }
  return false;
}

function trackMaterial(
  mats: THREE.Material[],
  m: THREE.Material
): THREE.Material {
  mats.push(m);
  return m;
}

function trackGeo(
  geos: THREE.BufferGeometry[],
  g: THREE.BufferGeometry
): THREE.BufferGeometry {
  geos.push(g);
  return g;
}

/**
 * Composite 3-part 3D Vector Arrow: shaft + collar flange + conical tip.
 */
function createArrowGroup(
  colorHex: number,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[]
): THREE.Group {
  const g = new THREE.Group();
  const mat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.32,
      metalness: 0.2,
      emissive: colorHex,
      emissiveIntensity: 0.16,
    })
  );

  const shaftGeo = trackGeo(geos, new THREE.CylinderGeometry(0.045, 0.045, 1, 14));
  shaftGeo.translate(0, 0.5, 0);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.name = 'shaft';

  const collarGeo = trackGeo(geos, new THREE.CylinderGeometry(0.08, 0.08, 0.05, 14));
  const collar = new THREE.Mesh(collarGeo, mat);
  collar.name = 'collar';

  const coneGeo = trackGeo(geos, new THREE.ConeGeometry(0.125, 0.28, 16));
  coneGeo.translate(0, 0.14, 0);
  const cone = new THREE.Mesh(coneGeo, mat);
  cone.name = 'head';

  g.add(shaft, collar, cone);
  return g;
}

function orientArrowGroup(
  arrow: THREE.Group,
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  length: number
) {
  if (length < 0.08 || dir.lengthSq() < 1e-8) {
    arrow.visible = false;
    return;
  }
  arrow.visible = true;
  arrow.position.copy(origin);
  const unit = dir.clone().normalize();
  arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);

  const shaftLen = Math.max(0.08, length - 0.26);
  const shaft = arrow.getObjectByName('shaft');
  const collar = arrow.getObjectByName('collar');
  const head = arrow.getObjectByName('head');
  if (shaft) shaft.scale.set(1, shaftLen, 1);
  if (collar) collar.position.set(0, shaftLen, 0);
  if (head) head.position.set(0, shaftLen, 0);
}

/**
 * Composite 6-part Dynamics Cart / Physics Mass Block (chassis, bevel top, 4 guide wheels/skids, brass pin).
 */
function createCompositeMassCart(
  width: number,
  height: number,
  depth: number,
  bodyColor: number,
  accentColor: number,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  withWheels = false
): THREE.Group {
  const cart = new THREE.Group();

  const bodyMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.42,
      metalness: 0.35,
    })
  );
  const trimMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.22,
      metalness: 0.72,
    })
  );
  const brassMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.25,
      metalness: 0.85,
    })
  );

  // Main chassis
  const hull = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(width, height * 0.74, depth)),
    bodyMat
  );
  hull.position.y = height * 0.5;
  hull.castShadow = true;
  hull.receiveShadow = true;

  // Machined top load plate
  const topPlate = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(width * 0.86, height * 0.16, depth * 0.86)),
    trimMat
  );
  topPlate.position.y = height * 0.92;
  topPlate.castShadow = true;

  // Center-of-mass brass calibration pin
  const pin = new THREE.Mesh(
    trackGeo(geos, new THREE.CylinderGeometry(width * 0.08, width * 0.08, height * 0.22, 16)),
    brassMat
  );
  pin.position.y = height * 1.05;

  cart.add(hull, topPlate, pin);

  if (withWheels) {
    const wheelGeo = trackGeo(geos, new THREE.CylinderGeometry(height * 0.19, height * 0.19, 0.09, 18));
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = trackMaterial(
      mats,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.4 })
    );
    const dx = width * 0.34;
    const dz = depth * 0.52;
    const wy = height * 0.19;
    [
      [-dx, wy, -dz],
      [dx, wy, -dz],
      [-dx, wy, dz],
      [dx, wy, dz],
    ].forEach(([wx, y, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, y, wz);
      w.castShadow = true;
      cart.add(w);
    });
  } else {
    // Low-friction base skids
    const skidGeo = trackGeo(geos, new THREE.BoxGeometry(width * 0.96, height * 0.14, depth * 0.2));
    const skid1 = new THREE.Mesh(skidGeo, trimMat);
    skid1.position.set(0, height * 0.07, -depth * 0.34);
    const skid2 = new THREE.Mesh(skidGeo, trimMat);
    skid2.position.set(0, height * 0.07, depth * 0.34);
    cart.add(skid1, skid2);
  }

  return cart;
}

function addLabBaseplate(
  root: THREE.Group,
  benchTex: THREE.Texture,
  isDark: boolean,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[]
) {
  const floorMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      map: benchTex,
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const floor = new THREE.Mesh(trackGeo(geos, new THREE.PlaneGeometry(24, 24)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  root.add(floor);

  const rimMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x1e293b : 0xcbd5e1,
      roughness: 0.5,
      metalness: 0.4,
    })
  );
  const benchFrame = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(11.6, 0.14, 5.2)),
    rimMat
  );
  benchFrame.position.y = -0.09;
  benchFrame.receiveShadow = true;
  root.add(benchFrame);
}

export function buildMechanics3DScene(
  parameters: PhysicsParameters,
  calculation: PhysicsCalculationResult,
  benchTex: THREE.Texture,
  metalTex: THREE.Texture,
  isDark: boolean
): BuiltPhysicsScene {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const root = new THREE.Group();

  addLabBaseplate(root, benchTex, isDark, geos, mats);

  const brushedMetalMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x334155 : 0x94a3b8,
      bumpMap: metalTex,
      bumpScale: 0.015,
      roughness: 0.35,
      metalness: 0.72,
    })
  );

  const woodOrSlateMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x1e293b : 0xdbe4ef,
      roughness: 0.65,
      metalness: 0.15,
    })
  );

  // Build scene-specific composite apparatus
  if (parameters.modelType === 'inclined_plane') {
    const thetaRad = degToRad(Math.max(3, Math.min(78, parameters.angle)));
    const baseLen = 6.2;
    const height = Math.min(4.8, baseLen * Math.tan(thetaRad));
    const adjBase = height / Math.tan(thetaRad);
    const slopeLen = Math.hypot(adjBase, height);

    // Extruded beveled wedge
    const shape = new THREE.Shape();
    shape.moveTo(-adjBase / 2, 0);
    shape.lineTo(adjBase / 2, 0);
    shape.lineTo(-adjBase / 2, height);
    shape.closePath();

    const wedgeGeo = trackGeo(
      geos,
      new THREE.ExtrudeGeometry(shape, {
        depth: 2.0,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelThickness: 0.04,
        bevelSize: 0.04,
      })
    );
    wedgeGeo.translate(0, 0, -1.0);
    const wedge = new THREE.Mesh(wedgeGeo, woodOrSlateMat);
    wedge.castShadow = true;
    wedge.receiveShadow = true;
    root.add(wedge);

    // Machined top rail along hypotenuse
    const rail = new THREE.Mesh(
      trackGeo(geos, new THREE.BoxGeometry(slopeLen, 0.08, 2.08)),
      brushedMetalMat
    );
    rail.position.set(0, height / 2, 0);
    rail.rotation.z = -thetaRad;
    rail.castShadow = true;
    root.add(rail);

    // Protractor arc at base right corner
    const arcGeo = trackGeo(
      geos,
      new THREE.TorusGeometry(0.95, 0.025, 10, 28, thetaRad)
    );
    const arcMat = trackMaterial(
      mats,
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3, metalness: 0.4 })
    );
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.position.set(adjBase / 2, 0.04, 1.05);
    arc.rotation.y = Math.PI;
    arc.rotation.x = Math.PI;
    root.add(arc);

    // Sliding block
    const block = createCompositeMassCart(0.95, 0.72, 0.95, 0x2563eb, 0x38bdf8, geos, mats, false);
    root.add(block);

    // 3D Force Vectors
    const wArrow = createArrowGroup(0xf59e0b, geos, mats); // mg
    const nArrow = createArrowGroup(0x06b6d4, geos, mats); // N
    const pArrow = createArrowGroup(0x3b82f6, geos, mats); // mg sin theta
    const fArrow = createArrowGroup(0xef4444, geos, mats); // friction
    const appArrow = createArrowGroup(0x10b981, geos, mats); // applied
    root.add(wArrow, nArrow, pArrow, fArrow, appArrow);

    const accMetric = calculation.metrics.find((m) => m.id === 'acceleration');
    const signedAcc = accMetric?.signedValue ?? accMetric?.value ?? 0;
    const isMoving = Math.abs(signedAcc) > 0.01;
    const W = calculation.metrics.find((m) => m.id === 'weight')?.value ?? 49;
    const N = calculation.metrics.find((m) => m.id === 'normal')?.value ?? 42;
    const fPar = calculation.metrics.find((m) => m.id === 'parallel')?.value ?? 24;
    const fFric = calculation.metrics.find((m) => m.id === 'friction')?.value ?? 0;
    const fApp = parameters.appliedForce;
    const maxF = Math.max(W, N, Math.abs(fApp), 1);
    const fScale = 1.9 / maxF;

    const ux = Math.cos(thetaRad);
    const uy = -Math.sin(thetaRad);
    const nx = Math.sin(thetaRad);
    const ny = Math.cos(thetaRad);
    const downDir = new THREE.Vector3(ux, uy, 0);
    const normDir = new THREE.Vector3(nx, ny, 0);
    const gravDir = new THREE.Vector3(0, -1, 0);
    const frictionVec = calculation.forces.find((f) => f.id === 'friction');
    const fricDown = (frictionVec?.angleDeg ?? 0) > 90;

    const updateProgress = (progress: number) => {
      const frac = isMoving
        ? signedAcc >= 0
          ? 0.24 + progress * 0.52
          : 0.76 - progress * 0.52
        : 0.48;
      const sx = -adjBase / 2 + adjBase * frac;
      const sy = height * (1 - frac);
      block.position.set(sx + nx * 0.04, sy + ny * 0.04, 0);
      block.rotation.z = -thetaRad;

      const com = new THREE.Vector3(sx + nx * 0.42, sy + ny * 0.42, 0);
      orientArrowGroup(wArrow, com, gravDir, Math.max(0.7, W * fScale));
      orientArrowGroup(nArrow, com, normDir, Math.max(0.6, N * fScale));
      orientArrowGroup(pArrow, com, downDir, Math.max(0.45, fPar * fScale));
      orientArrowGroup(
        fArrow,
        com,
        fricDown ? downDir : downDir.clone().negate(),
        fFric > 0.05 ? Math.max(0.45, fFric * fScale) : 0
      );
      orientArrowGroup(
        appArrow,
        com,
        fApp >= 0 ? downDir.clone().negate() : downDir,
        Math.abs(fApp) > 0.1 ? Math.max(0.5, Math.abs(fApp) * fScale) : 0
      );
    };
    updateProgress(0.25);

    return {
      root,
      defaultCamPos: new THREE.Vector3(4.6, 4.2, 7.6),
      defaultTarget: new THREE.Vector3(0, Math.max(1.0, height * 0.4), 0),
      updateProgress,
      dispose: () => {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (parameters.modelType === 'projectile_motion') {
    const traj = calculation.trajectory;
    const maxX = Math.max(4, ...traj.map((p) => p.x));
    const maxY = Math.max(2, ...traj.map((p) => p.y));
    const scale = 7.6 / Math.max(maxX, maxY * 1.4, 1);
    const originX = -3.8;

    const toWorld = (x: number, y: number) =>
      new THREE.Vector3(originX + x * scale, Math.max(0.14, y * scale), 0);

    // Launcher pedestal + yoke + angled barrel
    const base = new THREE.Mesh(
      trackGeo(geos, new THREE.CylinderGeometry(0.42, 0.52, 0.24, 20)),
      brushedMetalMat
    );
    const h0World = parameters.initialHeight * scale;
    if (h0World > 0.1) {
      const cliff = new THREE.Mesh(
        trackGeo(geos, new THREE.BoxGeometry(1.1, h0World, 1.4)),
        woodOrSlateMat
      );
      cliff.position.set(originX - 0.15, h0World / 2, 0);
      cliff.receiveShadow = true;
      root.add(cliff);
    }
    base.position.set(originX, h0World + 0.12, 0);
    root.add(base);

    const barrelGroup = new THREE.Group();
    barrelGroup.position.set(originX, h0World + 0.26, 0);
    barrelGroup.rotation.z = degToRad(parameters.angle);
    const barrel = new THREE.Mesh(
      trackGeo(geos, new THREE.CylinderGeometry(0.11, 0.14, 0.9, 18)),
      trackMaterial(
        mats,
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.28, metalness: 0.65 })
      )
    );
    barrel.rotation.z = -Math.PI / 2;
    barrel.position.x = 0.35;
    barrelGroup.add(barrel);
    root.add(barrelGroup);

    // Smooth parabolic trajectory tube (guarded against degenerate 0°/0m curves)
    const rawCurvePts =
      traj.length >= 2
        ? traj.map((p) => toWorld(p.x, p.y))
        : [toWorld(0, 0), toWorld(5, 2), toWorld(10, 0)];
    const curvePts = dedupeCurvePoints(rawCurvePts, 0.025);
    if (hasCurveSpan(curvePts, 0.08)) {
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const tubeGeo = trackGeo(geos, new THREE.TubeGeometry(curve, 64, 0.038, 8, false));
      const tubeMat = trackMaterial(
        mats,
        new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
          roughness: 0.3,
        })
      );
      root.add(new THREE.Mesh(tubeGeo, tubeMat));
    }

    // Peak height caliper pole
    const peakPt = traj.reduce((a, b) => (b.y > a.y ? b : a), traj[0] ?? { x: 0, y: 0 });
    const peakWorld = toWorld(peakPt.x, peakPt.y);
    const poleH = Math.max(0.1, peakWorld.y);
    const apexPole = new THREE.Mesh(
      trackGeo(geos, new THREE.CylinderGeometry(0.022, 0.022, poleH, 10)),
      trackMaterial(
        mats,
        new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x6d28d9, emissiveIntensity: 0.2 })
      )
    );
    apexPole.position.set(peakWorld.x, poleH / 2, 0);
    root.add(apexPole);

    // Projectile orb + equatorial ring
    const orbGroup = new THREE.Group();
    const orbCore = new THREE.Mesh(
      trackGeo(geos, new THREE.SphereGeometry(0.2, 22, 18)),
      trackMaterial(
        mats,
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.4, emissive: 0x0284c7, emissiveIntensity: 0.25 })
      )
    );
    const orbRing = new THREE.Mesh(
      trackGeo(geos, new THREE.TorusGeometry(0.28, 0.025, 10, 24)),
      trackMaterial(
        mats,
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.6 })
      )
    );
    orbGroup.add(orbCore, orbRing);
    root.add(orbGroup);

    const vArrow = createArrowGroup(0x3b82f6, geos, mats);
    const gArrow = createArrowGroup(0xf59e0b, geos, mats);
    root.add(vArrow, gArrow);

    const updateProgress = (progress: number) => {
      if (traj.length === 0) return;
      const idx = Math.min(traj.length - 1, Math.max(0, Math.round(progress * (traj.length - 1))));
      const pt = traj[idx];
      const pos = toWorld(pt.x, pt.y);
      orbGroup.position.copy(pos);
      orbRing.rotation.y = progress * Math.PI * 4;

      const vScale = 1.4 / Math.max(parameters.initialVelocity, 1);
      const vVec = new THREE.Vector3(pt.vx, pt.vy, 0);
      orientArrowGroup(vArrow, pos, vVec, Math.max(0.45, pt.speed * vScale));
      orientArrowGroup(gArrow, pos, new THREE.Vector3(0, -1, 0), 0.95);
    };
    updateProgress(0.26);

    return {
      root,
      defaultCamPos: new THREE.Vector3(0.5, 4.2, 9.2),
      defaultTarget: new THREE.Vector3(0, 1.4, 0),
      updateProgress,
      dispose: () => {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (parameters.modelType === 'circular_motion') {
    const rVis = Math.max(1.4, Math.min(3.4, parameters.radius * 0.42));

    // Central spindle pedestal
    const pedestal = new THREE.Mesh(
      trackGeo(geos, new THREE.CylinderGeometry(0.42, 0.56, 0.55, 22)),
      brushedMetalMat
    );
    pedestal.position.y = 0.275;
    const cap = new THREE.Mesh(
      trackGeo(geos, new THREE.CylinderGeometry(0.18, 0.24, 0.25, 18)),
      trackMaterial(mats, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.8 }))
    );
    cap.position.y = 0.65;
    root.add(pedestal, cap);

    // Circular orbit guide ring
    const ring = new THREE.Mesh(
      trackGeo(geos, new THREE.TorusGeometry(rVis, 0.032, 12, 64)),
      trackMaterial(mats, new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35 }))
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.46;
    root.add(ring);

    // Rotating tether boom & puck
    const armGroup = new THREE.Group();
    armGroup.position.y = 0.46;
    const rod = new THREE.Mesh(
      trackGeo(geos, new THREE.CylinderGeometry(0.035, 0.035, rVis, 12)),
      brushedMetalMat
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.x = rVis / 2;
    const puck = createCompositeMassCart(0.75, 0.48, 0.75, 0x2563eb, 0x38bdf8, geos, mats, false);
    puck.position.set(rVis, -0.24, 0);
    armGroup.add(rod, puck);
    root.add(armGroup);

    const fcArrow = createArrowGroup(0xf59e0b, geos, mats);
    const vArrow = createArrowGroup(0x3b82f6, geos, mats);
    root.add(fcArrow, vArrow);

    const updateProgress = (progress: number) => {
      const ang = progress * Math.PI * 2;
      armGroup.rotation.y = ang;
      const px = Math.cos(ang) * rVis;
      const pz = -Math.sin(ang) * rVis;
      const pos = new THREE.Vector3(px, 0.56, pz);
      const inward = new THREE.Vector3(-px, 0, -pz).normalize();
      const tangent = new THREE.Vector3(-Math.sin(ang), 0, -Math.cos(ang)).normalize();
      orientArrowGroup(fcArrow, pos, inward, 1.35);
      orientArrowGroup(vArrow, pos, tangent, 1.45);
    };
    updateProgress(0.18);

    return {
      root,
      defaultCamPos: new THREE.Vector3(0, 6.2, 6.4),
      defaultTarget: new THREE.Vector3(0, 0.4, 0),
      updateProgress,
      dispose: () => {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  if (parameters.modelType === 'momentum_impulse') {
    // Twin-rail air track
    const rail = new THREE.Mesh(
      trackGeo(geos, new THREE.BoxGeometry(9.4, 0.22, 1.5)),
      brushedMetalMat
    );
    rail.position.y = 0.11;
    rail.receiveShadow = true;
    root.add(rail);

    const archMat = trackMaterial(
      mats,
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35, metalness: 0.4 })
    );
    const archLeft = new THREE.Mesh(trackGeo(geos, new THREE.BoxGeometry(0.1, 1.3, 0.1)), archMat);
    archLeft.position.set(0, 0.7, -0.82);
    const archRight = new THREE.Mesh(trackGeo(geos, new THREE.BoxGeometry(0.1, 1.3, 0.1)), archMat);
    archRight.position.set(0, 0.7, 0.82);
    const archTop = new THREE.Mesh(trackGeo(geos, new THREE.BoxGeometry(0.14, 0.12, 1.76)), archMat);
    archTop.position.set(0, 1.35, 0);
    root.add(archLeft, archRight, archTop);

    const cart1 = createCompositeMassCart(0.95, 0.65, 0.9, 0x2563eb, 0x38bdf8, geos, mats, true);
    const cart2 = createCompositeMassCart(0.95, 0.65, 0.9, 0x7c3aed, 0xa78bfa, geos, mats, true);
    root.add(cart1, cart2);

    const v1Arrow = createArrowGroup(0x3b82f6, geos, mats);
    const v2Arrow = createArrowGroup(0x8b5cf6, geos, mats);
    root.add(v1Arrow, v2Arrow);

    const v1i = parameters.initialVelocity;
    const v2i = parameters.velocity2;
    const mV1f = calculation.metrics.find((m) => m.id === 'v1f' || m.id === 'v1_final');
    const mV2f = calculation.metrics.find((m) => m.id === 'v2f' || m.id === 'v2_final');
    const v1f = mV1f ? (mV1f.signedValue ?? mV1f.value) : v1i;
    const v2f = mV2f ? (mV2f.signedValue ?? mV2f.value) : v2i;
    const vMax = Math.max(Math.abs(v1i), Math.abs(v2i), Math.abs(v1f), Math.abs(v2f), 1);

    const updateProgress = (progress: number) => {
      const tColl = 0.45;
      let x1: number;
      let x2: number;
      let cv1: number;
      let cv2: number;
      if (progress <= tColl) {
        const dt = progress - tColl;
        x1 = -0.52 + (v1i / vMax) * 3.8 * dt;
        x2 = 0.52 + (v2i / vMax) * 3.8 * dt;
        cv1 = v1i;
        cv2 = v2i;
      } else {
        const dt = progress - tColl;
        x1 = -0.52 + (v1f / vMax) * 3.8 * dt;
        x2 = 0.52 + (v2f / vMax) * 3.8 * dt;
        cv1 = v1f;
        cv2 = v2f;
      }
      x1 = THREE.MathUtils.clamp(x1, -3.9, 3.3);
      x2 = THREE.MathUtils.clamp(x2, x1 + 1.0, 4.1);
      cart1.position.set(x1, 0.22, 0);
      cart2.position.set(x2, 0.22, 0);

      orientArrowGroup(
        v1Arrow,
        new THREE.Vector3(x1, 1.05, 0),
        new THREE.Vector3(cv1 >= 0 ? 1 : -1, 0, 0),
        Math.abs(cv1) > 0.1 ? Math.max(0.45, (Math.abs(cv1) / vMax) * 1.4) : 0
      );
      orientArrowGroup(
        v2Arrow,
        new THREE.Vector3(x2, 1.05, 0),
        new THREE.Vector3(cv2 >= 0 ? 1 : -1, 0, 0),
        Math.abs(cv2) > 0.1 ? Math.max(0.45, (Math.abs(cv2) / vMax) * 1.4) : 0
      );
    };
    updateProgress(0.25);

    return {
      root,
      defaultCamPos: new THREE.Vector3(0, 3.8, 8.2),
      defaultTarget: new THREE.Vector3(0, 0.6, 0),
      updateProgress,
      dispose: () => {
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
      },
    };
  }

  // Shared Optical Bench Rail for Newton's 2nd Law, Constant Acceleration, and Energy & Work
  const track = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(9.2, 0.24, 1.7)),
    brushedMetalMat
  );
  track.position.y = 0.12;
  track.receiveShadow = true;
  root.add(track);

  const bumperMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45, metalness: 0.3 })
  );
  const stopL = new THREE.Mesh(trackGeo(geos, new THREE.BoxGeometry(0.18, 0.55, 1.5)), bumperMat);
  stopL.position.set(-4.5, 0.42, 0);
  const stopR = new THREE.Mesh(trackGeo(geos, new THREE.BoxGeometry(0.18, 0.55, 1.5)), bumperMat);
  stopR.position.set(4.5, 0.42, 0);
  root.add(stopL, stopR);

  const cart = createCompositeMassCart(1.15, 0.72, 1.05, 0x2563eb, 0x38bdf8, geos, mats, true);
  root.add(cart);

  const primaryArrow = createArrowGroup(0x10b981, geos, mats);
  const velArrow = createArrowGroup(0x3b82f6, geos, mats);
  const weightArrow = createArrowGroup(0xf59e0b, geos, mats);
  root.add(primaryArrow, velArrow, weightArrow);

  // If Energy & Work: add 3D Kinetic & Potential vertical bar columns in background!
  let keBar: THREE.Mesh | null = null;
  let peBar: THREE.Mesh | null = null;
  if (parameters.modelType === 'energy_work') {
    const colBase = new THREE.Mesh(
      trackGeo(geos, new THREE.BoxGeometry(1.7, 0.14, 0.8)),
      woodOrSlateMat
    );
    colBase.position.set(0, 0.07, -1.9);
    root.add(colBase);

    const keGeo = trackGeo(geos, new THREE.BoxGeometry(0.55, 1, 0.55));
    keGeo.translate(0, 0.5, 0);
    keBar = new THREE.Mesh(
      keGeo,
      trackMaterial(mats, new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3, emissive: 0x1d4ed8, emissiveIntensity: 0.2 }))
    );
    keBar.position.set(-0.42, 0.14, -1.9);

    const peGeo = trackGeo(geos, new THREE.BoxGeometry(0.55, 1, 0.55));
    peGeo.translate(0, 0.5, 0);
    peBar = new THREE.Mesh(
      peGeo,
      trackMaterial(mats, new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.3, emissive: 0x6d28d9, emissiveIntensity: 0.2 }))
    );
    peBar.position.set(0.42, 0.14, -1.9);
    root.add(keBar, peBar);
  }

  const ts = calculation.timeSeries;
  const maxAbsPos = Math.max(1, ...ts.map((p) => Math.abs(p.position)));
  const maxAbsVel = Math.max(1, ...ts.map((p) => Math.abs(p.velocity)));
  const maxE = Math.max(1, ...ts.map((p) => p.totalEnergy));

  const updateProgress = (progress: number) => {
    const idx = ts.length > 0 ? Math.min(ts.length - 1, Math.round(progress * (ts.length - 1))) : 0;
    const pt = ts[idx] ?? { position: 0, velocity: 0, acceleration: 0, kineticEnergy: 0, potentialEnergy: 0, totalEnergy: 1 };
    const xPos = THREE.MathUtils.clamp((pt.position / maxAbsPos) * 3.4 - 1.2, -3.5, 3.5);
    cart.position.set(xPos, 0.24, 0);

    const com = new THREE.Vector3(xPos, 0.68, 0);
    orientArrowGroup(
      velArrow,
      new THREE.Vector3(xPos, 1.15, 0),
      new THREE.Vector3(pt.velocity >= 0 ? 1 : -1, 0, 0),
      Math.abs(pt.velocity) > 0.05 ? Math.max(0.45, (Math.abs(pt.velocity) / maxAbsVel) * 1.5) : 0
    );
    const fApp = parameters.appliedForce;
    const phi = degToRad(parameters.forceAngle);
    const fDir =
      parameters.modelType === 'energy_work'
        ? new THREE.Vector3(Math.cos(phi), Math.sin(phi), 0)
        : new THREE.Vector3((fApp >= 0 ? 1 : -1) * Math.cos(phi), Math.sin(phi), 0);
    orientArrowGroup(
      primaryArrow,
      com,
      fDir,
      Math.abs(fApp) > 0.1 || Math.abs(pt.acceleration) > 0.05 ? 1.35 : 0
    );
    orientArrowGroup(weightArrow, com, new THREE.Vector3(0, -1, 0), 0.72);

    if (keBar && peBar) {
      keBar.scale.y = Math.max(0.08, (pt.kineticEnergy / maxE) * 2.4);
      peBar.scale.y = Math.max(0.08, (pt.potentialEnergy / maxE) * 2.4);
    }
  };
  updateProgress(0.25);

  return {
    root,
    defaultCamPos: new THREE.Vector3(3.2, 3.8, 7.6),
    defaultTarget: new THREE.Vector3(0, 0.7, 0),
    updateProgress,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function buildEmField3DScene(
  charges: PointCharge[],
  streamlines: StreamlinePoint[][],
  lorentzPoints: CyclotronPoint[],
  bzTesla: number,
  benchTex: THREE.Texture,
  isDark: boolean
): BuiltPhysicsScene {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const root = new THREE.Group();

  addLabBaseplate(root, benchTex, isDark, geos, mats);

  // Charges (composite glowing core + equator ring)
  const posMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.4, roughness: 0.25 })
  );
  const negMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.4, roughness: 0.25 })
  );
  const ringMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.7 })
  );

  for (const ch of charges) {
    const grp = new THREE.Group();
    const r = 0.2 + Math.min(0.18, Math.abs(ch.qMicroC) * 0.018);
    const core = new THREE.Mesh(trackGeo(geos, new THREE.SphereGeometry(r, 20, 16)), ch.qMicroC >= 0 ? posMat : negMat);
    const halo = new THREE.Mesh(trackGeo(geos, new THREE.TorusGeometry(r * 1.4, 0.02, 8, 24)), ringMat);
    halo.rotation.x = Math.PI / 2;
    grp.add(core, halo);
    grp.position.set(ch.x, 0.9, -ch.y);
    root.add(grp);
  }

  // Streamline tubes
  const lineMat = trackMaterial(
    mats,
    new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    })
  );
  for (const sl of streamlines.slice(0, 18)) {
    const pts = dedupeCurvePoints(
      sl.map((p) => new THREE.Vector3(p.x, 0.9, -p.y)),
      0.02
    );
    if (!hasCurveSpan(pts, 0.08)) continue;
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(trackGeo(geos, new THREE.TubeGeometry(curve, 24, 0.018, 6, false)), lineMat);
    root.add(tube);
  }

  // Magnetic field vertical indicator pillars when |Bz| > 0.05
  if (Math.abs(bzTesla) > 0.05) {
    const bArrow = createArrowGroup(0x10b981, geos, mats);
    orientArrowGroup(
      bArrow,
      new THREE.Vector3(-3.6, bzTesla >= 0 ? 0.2 : 2.0, 1.8),
      new THREE.Vector3(0, bzTesla >= 0 ? 1 : -1, 0),
      Math.min(1.8, 0.6 + Math.abs(bzTesla) * 0.6)
    );
    root.add(bArrow);
  }

  // Cyclotron / Lorentz trajectory tube + animated particle
  let tracer: THREE.Mesh | null = null;
  if (lorentzPoints.length >= 2) {
    const pts = dedupeCurvePoints(
      lorentzPoints.map(
        (p) =>
          new THREE.Vector3(
            THREE.MathUtils.clamp(p.x, -4.5, 4.5),
            0.9 + THREE.MathUtils.clamp(p.z, -0.7, 1.4),
            THREE.MathUtils.clamp(-p.y, -2.8, 2.8)
          )
      ),
      0.02
    );
    if (hasCurveSpan(pts, 0.08)) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const trajMat = trackMaterial(
        mats,
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45 })
      );
      root.add(new THREE.Mesh(trackGeo(geos, new THREE.TubeGeometry(curve, 72, 0.032, 8, false)), trajMat));
    }

    tracer = new THREE.Mesh(
      trackGeo(geos, new THREE.SphereGeometry(0.14, 16, 14)),
      trackMaterial(mats, new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.5 }))
    );
    root.add(tracer);
  }

  const updateProgress = (progress: number) => {
    if (!tracer || lorentzPoints.length === 0) return;
    const idx = Math.min(lorentzPoints.length - 1, Math.round(progress * (lorentzPoints.length - 1)));
    const p = lorentzPoints[idx];
    tracer.position.set(
      THREE.MathUtils.clamp(p.x, -4.5, 4.5),
      0.9 + THREE.MathUtils.clamp(p.z, -0.7, 1.4),
      THREE.MathUtils.clamp(-p.y, -2.8, 2.8)
    );
  };
  updateProgress(0.35);

  return {
    root,
    defaultCamPos: new THREE.Vector3(0, 6.4, 6.4),
    defaultTarget: new THREE.Vector3(0, 0.8, 0),
    updateProgress,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
