import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Eye,
  EyeOff,
  Gauge,
  Hash,
  Move,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  StepForward,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { playSound } from '../../services/sound';
import {
  computeLabelBoxDimensions,
  resolveLabelCollisions,
  type LabelCandidate,
  type LayoutObstacle,
  type ResolvedLabel,
} from '../../physics/diagramLayout';
import type {
  ForceVector,
  PhysicsCalculationResult,
  PhysicsParameters,
} from '../../physics/types';
import { degToRad, formatNumber } from '../../physics/units';

interface PhysicsDiagramProps {
  parameters: PhysicsParameters;
  calculation: PhysicsCalculationResult;
  baselineCalculation?: PhysicsCalculationResult | null;
  showBaseline?: boolean;
  sigFigs?: number;
  onUpdateParameter?: (key: keyof PhysicsParameters, value: number) => void;
  compact?: boolean;
  hideAnswerHud?: boolean;
  hoveredForceId?: string | null;
  onHoverForce?: (forceId: string | null) => void;
}

interface VectorSpec {
  id: string;
  forceId?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  label: string;
  subLabel?: string;
  dashed?: boolean;
  labelOffset?: { dx?: number; dy?: number };
}

interface DiagramPalette {
  canvasBg: string;
  gridStroke: string;
  hatchStroke: string;
  ink: string;
  inkMuted: string;
  surfaceStroke: string;
  surfaceFill: string;
  blockFill: string;
  blockStroke: string;
  blockText: string;
  labelHalo: string;
  labelSubText: string;
  hudBg: string;
  hudBorder: string;
  hudMuted: string;
  hudAccent: string;
  hudText: string;
  weight: string;
  normal: string;
  parallel: string;
  perp: string;
  friction: string;
  applied: string;
  velocity: string;
  accel: string;
  heightMarker: string;
}

const LIGHT_PALETTE: DiagramPalette = {
  canvasBg: '#FCFDFE',
  gridStroke: 'rgba(30, 64, 175, 0.065)',
  hatchStroke: 'rgba(51, 65, 85, 0.28)',
  ink: '#0F172A',
  inkMuted: '#475569',
  surfaceStroke: '#1E293B',
  surfaceFill: 'rgba(226, 232, 240, 0.72)',
  blockFill: '#FFFFFF',
  blockStroke: '#0F172A',
  blockText: '#0F172A',
  labelHalo: 'rgba(252, 253, 254, 0.94)',
  labelSubText: '#334155',
  hudBg: 'rgba(255, 255, 255, 0.94)',
  hudBorder: '#CBD5E1',
  hudMuted: '#64748B',
  hudAccent: '#1D4ED8',
  hudText: '#0F172A',
  weight: '#B45309',
  normal: '#1D4ED8',
  parallel: '#0369A1',
  perp: '#6D28D9',
  friction: '#DC2626',
  applied: '#047857',
  velocity: '#0284C7',
  accel: '#7C3AED',
  heightMarker: '#6D28D9',
};

const DARK_PALETTE: DiagramPalette = {
  canvasBg: '#0B1220',
  gridStroke: 'rgba(148, 163, 184, 0.07)',
  hatchStroke: 'rgba(148, 163, 184, 0.24)',
  ink: '#E2E8F0',
  inkMuted: '#94A3B8',
  surfaceStroke: '#64748B',
  surfaceFill: 'rgba(30, 41, 59, 0.68)',
  blockFill: '#111C2D',
  blockStroke: '#7DD3FC',
  blockText: '#F8FAFC',
  labelHalo: 'rgba(11, 18, 32, 0.92)',
  labelSubText: '#CBD5E1',
  hudBg: 'rgba(15, 23, 42, 0.92)',
  hudBorder: 'rgba(148, 163, 184, 0.28)',
  hudMuted: '#94A3B8',
  hudAccent: '#38BDF8',
  hudText: '#F1F5F9',
  weight: '#FBBF24',
  normal: '#38BDF8',
  parallel: '#7DD3FC',
  perp: '#A78BFA',
  friction: '#FB7185',
  applied: '#34D399',
  velocity: '#38BDF8',
  accel: '#C084FC',
  heightMarker: '#A78BFA',
};

type DragHandleMode =
  | { kind: 'incline_angle'; rightX: number; groundY: number; baseW: number }
  | { kind: 'projectile_launch'; originX: number; originY: number; vScale: number }
  | { kind: 'applied_force'; originX: number; originY: number; fScale: number }
  | { kind: 'circular_radius'; cx: number; cy: number; pxPerMeter: number }
  | { kind: 'const_accel'; originX: number; originY: number; aScale: number }
  | { kind: 'momentum_v1'; originX: number; originY: number; vScale: number };

function useDocumentDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const check = () => setIsDark(document.documentElement.classList.contains('dark'));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  return isDark;
}

function renderVectorGeometry(
  vec: VectorSpec,
  isActive: boolean,
  onSelect: () => void,
  onHoverChange: (hovered: boolean) => void
) {
  const dx = vec.x2 - vec.x1;
  const dy = vec.y2 - vec.y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return null;

  const ux = dx / len;
  const uy = dy / len;
  const headLen = isActive ? 11 : 9.5;
  const headWidth = isActive ? 5.2 : 4.4;

  const tipX = vec.x2;
  const tipY = vec.y2;
  const baseLeftX = tipX - ux * headLen - uy * headWidth;
  const baseLeftY = tipY - uy * headLen + ux * headWidth;
  const baseRightX = tipX - ux * headLen + uy * headWidth;
  const baseRightY = tipY - uy * headLen - ux * headWidth;

  return (
    <g
      key={`vec-arrow-${vec.id}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerEnter={() => onHoverChange(true)}
      onPointerLeave={() => onHoverChange(false)}
      className="cursor-pointer"
      role="button"
      aria-label={`Inspect ${vec.label} vector`}
    >
      <line x1={vec.x1} y1={vec.y1} x2={vec.x2} y2={vec.y2} stroke="transparent" strokeWidth={16} />
      {isActive && (
        <>
          <circle cx={vec.x1} cy={vec.y1} r={4.5} fill={vec.color} fillOpacity={0.28} />
          <line
            x1={vec.x1}
            y1={vec.y1}
            x2={tipX - ux * (headLen - 2)}
            y2={tipY - uy * (headLen - 2)}
            stroke={vec.color}
            strokeOpacity={0.26}
            strokeWidth={8}
            strokeLinecap="round"
          />
          <line
            x1={vec.x1}
            y1={vec.y1}
            x2={tipX - ux * (headLen - 1.5)}
            y2={tipY - uy * (headLen - 1.5)}
            stroke={vec.color}
            strokeOpacity={0.85}
            strokeWidth={2}
            strokeDasharray="6 6"
            strokeLinecap="round"
            className="pv-vector-flow"
          />
        </>
      )}
      <line
        x1={vec.x1}
        y1={vec.y1}
        x2={tipX - ux * (headLen - 1.5)}
        y2={tipY - uy * (headLen - 1.5)}
        stroke={vec.color}
        strokeWidth={isActive ? 3.2 : 2.3}
        strokeDasharray={vec.dashed ? '5 4' : undefined}
        strokeLinecap="round"
      />
      <polygon
        points={`${tipX},${tipY} ${baseLeftX},${baseLeftY} ${baseRightX},${baseRightY}`}
        fill={vec.color}
      />
    </g>
  );
}

function renderResolvedLabels(
  vectors: VectorSpec[],
  obstacles: LayoutObstacle[],
  activeForceId: string | null,
  showValues: boolean,
  palette: DiagramPalette,
  onSelectVector: (id: string) => void,
  onHoverVector: (id: string | null) => void
) {
  const candidates: LabelCandidate[] = [];
  const vecMap = new Map<string, VectorSpec>();

  for (const vec of vectors) {
    const dx = vec.x2 - vec.x1;
    const dy = vec.y2 - vec.y1;
    const len = Math.hypot(dx, dy);
    if (len < 4) continue;
    const ux = dx / len;
    const uy = dy / len;
    const targetId = vec.forceId ?? vec.id;
    const isHighlighted = activeForceId === targetId;
    const visibleSub = showValues || isHighlighted ? vec.subLabel : undefined;
    const dims = computeLabelBoxDimensions(vec.label, visibleSub);
    const candidateX = vec.x2 + ux * 18 + (vec.labelOffset?.dx ?? 0);
    const candidateY = vec.y2 + uy * 18 + (vec.labelOffset?.dy ?? 0);
    vecMap.set(vec.id, vec);
    candidates.push({
      id: vec.id,
      anchorX: vec.x2,
      anchorY: vec.y2,
      x: candidateX,
      y: candidateY,
      width: dims.width,
      height: dims.height,
    });
  }

  const resolved: ResolvedLabel[] = resolveLabelCollisions(candidates, obstacles);

  return resolved.map((lbl) => {
    const vec = vecMap.get(lbl.id);
    if (!vec) return null;
    const targetId = vec.forceId ?? vec.id;
    const isHighlighted = activeForceId === targetId;
    const visibleSub = showValues || isHighlighted ? vec.subLabel : undefined;

    return (
      <g
        key={`vec-lbl-${lbl.id}`}
        onClick={(e) => {
          e.stopPropagation();
          onSelectVector(targetId);
        }}
        onPointerEnter={() => onHoverVector(targetId)}
        onPointerLeave={() => onHoverVector(null)}
        className="cursor-pointer"
      >
        {lbl.needsLeader && (
          <line
            x1={lbl.anchorX}
            y1={lbl.anchorY}
            x2={lbl.x}
            y2={lbl.y}
            stroke={vec.color}
            strokeOpacity={0.45}
            strokeWidth={1}
            strokeDasharray="2 2"
          />
        )}
        <g transform={`translate(${lbl.x}, ${lbl.y})`}>
          {isHighlighted && (
            <rect
              x={-lbl.width / 2 - 2}
              y={-lbl.height / 2 - 1}
              width={lbl.width + 4}
              height={lbl.height + 2}
              rx={4}
              fill={palette.hudBg}
              stroke={vec.color}
              strokeWidth={1.25}
            />
          )}
          <text
            x={0}
            y={visibleSub ? -2 : 4}
            textAnchor="middle"
            className="font-mono text-[11px] font-bold"
            fill={vec.color}
            stroke={palette.labelHalo}
            strokeWidth={3.5}
            style={{ paintOrder: 'stroke' }}
          >
            {vec.label}
          </text>
          {visibleSub && (
            <text
              x={0}
              y={10.5}
              textAnchor="middle"
              className="font-mono text-[9.5px] font-medium"
              fill={palette.labelSubText}
              stroke={palette.labelHalo}
              strokeWidth={3}
              style={{ paintOrder: 'stroke' }}
            >
              {visibleSub}
            </text>
          )}
        </g>
      </g>
    );
  });
}

export function PhysicsDiagram({
  parameters,
  calculation,
  baselineCalculation,
  showBaseline = false,
  sigFigs = 4,
  onUpdateParameter,
  compact = false,
  hideAnswerHud = false,
  hoveredForceId = null,
  onHoverForce,
}: PhysicsDiagramProps) {
  const isDark = useDocumentDarkTheme();
  const P = isDark ? DARK_PALETTE : LIGHT_PALETTE;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const [activeHandle, setActiveHandle] = useState<DragHandleMode | null>(null);
  const [dragReadout, setDragReadout] = useState<string | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);

  const [showForces, setShowForces] = useState(true);
  const [showComponents, setShowComponents] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [showBalance, setShowBalance] = useState(false);
  const [showValues, setShowValues] = useState(false);
  const [selectedForceId, setSelectedForceId] = useState<string | null>(null);
  const [localHoveredForceId, setLocalHoveredForceId] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<0.25 | 0.5 | 1 | 2>(1);
  const [simProgress, setSimProgress] = useState(0.26);

  const activeVectorId = hoveredForceId ?? localHoveredForceId ?? selectedForceId;

  const setHoveredForce = (id: string | null) => {
    setLocalHoveredForceId(id);
    onHoverForce?.(id);
  };

  const simDurationSec = useMemo(() => {
    if (parameters.modelType === 'projectile_motion') {
      return Math.max(0.1, calculation.metrics.find((m) => m.id === 'flight_time')?.value ?? 2.5);
    }
    return Math.max(0.1, parameters.time || 4);
  }, [calculation.metrics, parameters.modelType, parameters.time]);

  const cycleSpeed = () => {
    playSound('click');
    setSpeedMultiplier((s) =>
      s === 0.25 ? 0.5 : s === 0.5 ? 1 : s === 1 ? 2 : 0.25
    );
  };

  const handleTogglePlay = () => {
    setIsPlaying((prev) => {
      playSound(prev ? 'simPause' : 'simStart');
      return !prev;
    });
  };

  const handleResetSimulation = () => {
    setIsPlaying(false);
    setSimProgress(0);
    playSound('simReset');
  };

  const handleStepSimulation = () => {
    setIsPlaying(false);
    playSound('click');
    setSimProgress((prev) => {
      const next = prev + 0.05;
      return next > 1 ? 0 : Number(next.toFixed(2));
    });
  };

  useEffect(() => {
    setIsPlaying(false);
    setSimProgress(parameters.modelType === 'projectile_motion' ? 0.26 : 0.25);
    setSelectedForceId(null);
    setLocalHoveredForceId(null);
    setActiveHandle(null);
    setDragReadout(null);
  }, [parameters.modelType]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setSimProgress((prev) => {
        const next = prev + dt * 0.32 * speedMultiplier;
        return next > 1 ? 0 : next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speedMultiplier]);

  const inspectedForceId = hoveredForceId ?? localHoveredForceId ?? selectedForceId;
  const selectedForce: ForceVector | undefined = useMemo(
    () =>
      calculation.forces.find(
        (f) =>
          f.id === inspectedForceId ||
          (inspectedForceId === 'v0' && f.id === 'velocity') ||
          (inspectedForceId === 'vt' && f.id === 'velocity') ||
          (inspectedForceId === 'vf' && f.id === 'velocity')
      ),
    [calculation.forces, inspectedForceId]
  );

  const isForceModel =
    parameters.modelType === 'inclined_plane' ||
    parameters.modelType === 'newtons_second_law' ||
    parameters.modelType === 'circular_motion' ||
    parameters.modelType === 'energy_work' ||
    parameters.modelType === 'projectile_motion';

  const netVectorSummary = useMemo(() => {
    const primaryForces = calculation.forces.filter(
      (f) => f.category === 'primary' && !f.symbol.startsWith('v') && !f.symbol.startsWith('a')
    );
    let fx = 0;
    let fy = 0;
    for (const f of primaryForces) {
      const rad = degToRad(f.angleDeg);
      fx += f.magnitude * Math.cos(rad);
      fy += f.magnitude * Math.sin(rad);
    }
    return {
      fx: Math.abs(fx) < 1e-4 ? 0 : fx,
      fy: Math.abs(fy) < 1e-4 ? 0 : fy,
      mag: Math.hypot(fx, fy) < 1e-4 ? 0 : Math.hypot(fx, fy),
      count: primaryForces.length,
    };
  }, [calculation.forces]);

  const clientToSvgCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 360, y: 200 };
    const rect = svg.getBoundingClientRect();
    const viewX = ((clientX - rect.left) / Math.max(1, rect.width)) * 720;
    const viewY = ((clientY - rect.top) / Math.max(1, rect.height)) * 400;
    const x = (viewX - 360 - pan.x * zoom) / zoom + 360;
    const y = (viewY - 200 - pan.y * zoom) / zoom + 200;
    return { x, y };
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activeHandle) return;
    setIsPanning(true);
    panStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToSvgCoords(e.clientX, e.clientY);
    setCursorCoords({ x: Math.round(pt.x), y: Math.round(pt.y) });

    if (activeHandle && onUpdateParameter) {
      if (activeHandle.kind === 'incline_angle') {
        const dx = Math.max(40, activeHandle.rightX - pt.x);
        const dy = Math.max(10, activeHandle.groundY - pt.y);
        const angleDeg = Math.round(Math.max(5, Math.min(75, (Math.atan2(dy, dx) * 180) / Math.PI)));
        onUpdateParameter('angle', angleDeg);
        setDragReadout(`θ = ${angleDeg}°`);
      } else if (activeHandle.kind === 'projectile_launch') {
        const dx = Math.max(6, pt.x - activeHandle.originX);
        const dy = Math.max(0, activeHandle.originY - pt.y);
        const angleDeg = Math.round(Math.max(0, Math.min(85, (Math.atan2(dy, dx) * 180) / Math.PI)));
        const pxLen = Math.hypot(dx, dy);
        const speed = Math.round(Math.max(5, Math.min(60, pxLen / activeHandle.vScale)));
        onUpdateParameter('angle', angleDeg);
        onUpdateParameter('initialVelocity', speed);
        setDragReadout(`v₀ = ${speed} m/s · θ₀ = ${angleDeg}°`);
      } else if (activeHandle.kind === 'applied_force') {
        const dx = pt.x - activeHandle.originX;
        const dy = activeHandle.originY - pt.y;
        const mag = Math.round(Math.max(0, Math.min(300, Math.hypot(dx, dy) / activeHandle.fScale)));
        if (parameters.modelType === 'energy_work') {
          const angle = Math.round(
            Math.max(0, Math.min(180, (Math.atan2(Math.max(0, dy), dx) * 180) / Math.PI))
          );
          onUpdateParameter('appliedForce', mag);
          onUpdateParameter('forceAngle', angle);
          setDragReadout(`F = ${mag} N · θ = ${angle}°`);
        } else {
          const angle = Math.round(
            Math.max(0, Math.min(60, (Math.atan2(Math.max(0, dy), Math.max(4, Math.abs(dx))) * 180) / Math.PI))
          );
          onUpdateParameter('appliedForce', dx < 0 ? -mag : mag);
          onUpdateParameter('forceAngle', angle);
          setDragReadout(`F = ${dx < 0 ? -mag : mag} N · φ = ${angle}°`);
        }
      } else if (activeHandle.kind === 'circular_radius') {
        const distPx = Math.hypot(pt.x - activeHandle.cx, pt.y - activeHandle.cy);
        const rMeters = Number(Math.max(0.5, Math.min(15, distPx / activeHandle.pxPerMeter)).toFixed(1));
        onUpdateParameter('radius', rMeters);
        setDragReadout(`r = ${rMeters} m`);
      } else if (activeHandle.kind === 'const_accel') {
        const dx = pt.x - activeHandle.originX;
        const aVal = Number(Math.max(-15, Math.min(20, dx / activeHandle.aScale)).toFixed(1));
        onUpdateParameter('accelerationInput', aVal);
        setDragReadout(`a = ${aVal} m/s²`);
      } else if (activeHandle.kind === 'momentum_v1') {
        const dx = pt.x - activeHandle.originX;
        const v1 = Number(Math.max(-15, Math.min(25, dx / activeHandle.vScale)).toFixed(1));
        onUpdateParameter('initialVelocity', v1);
        setDragReadout(`v₁ = ${v1} m/s`);
      }
      return;
    }

    if (!isPanning) return;
    const dx = (e.clientX - panStart.current.x) / zoom;
    const dy = (e.clientY - panStart.current.y) / zoom;
    setPan({ x: panStart.current.panX + dx, y: panStart.current.panY + dy });
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setActiveHandle(null);
    setDragReadout(null);
  };

  const handlePointerLeave = () => {
    setCursorCoords(null);
    handlePointerUp();
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => Math.max(0.55, Math.min(2.4, Number((z + delta).toFixed(2)))));
  };

  const startHandleDrag = (
    e: React.PointerEvent,
    handle: DragHandleMode
  ) => {
    if (!onUpdateParameter) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setActiveHandle(handle);
    setIsPanning(false);
  };

  const renderScene = () => {
    switch (parameters.modelType) {
      case 'inclined_plane':
        return renderInclinedPlane();
      case 'projectile_motion':
        return renderProjectileMotion();
      case 'newtons_second_law':
        return renderNewtonsSecondLaw();
      case 'constant_acceleration':
        return renderConstantAcceleration();
      case 'circular_motion':
        return renderCircularMotion();
      case 'momentum_impulse':
        return renderMomentumImpulse();
      case 'energy_work':
        return renderEnergyWork();
      default:
        return (
          <text x={360} y={200} textAnchor="middle" fill={P.inkMuted} className="text-sm">
            No interactive diagram available for this model type.
          </text>
        );
    }
  };

  const renderInclinedPlane = () => {
    const thetaDeg = Math.max(1, Math.min(85, parameters.angle));
    const thetaRad = degToRad(thetaDeg);

    const groundY = 330;
    const rightX = 566;
    const maxBase = 385;
    const maxHeight = 225;
    const tanT = Math.tan(thetaRad);
    const baseW = tanT * maxBase <= maxHeight ? maxBase : maxHeight / tanT;
    const heightH = baseW * tanT;
    const leftX = rightX - baseW;
    const topY = groundY - heightH;

    const slopeLen = Math.hypot(baseW, heightH);
    const ux = baseW / slopeLen;
    const uy = heightH / slopeLen;
    const nx = uy;
    const ny = -ux;

    const accMetricObj = calculation.metrics.find((m) => m.id === 'acceleration');
    const accMetric = accMetricObj?.value ?? 0;
    const signedAcc = accMetricObj?.signedValue ?? accMetric;
    const isMoving = accMetric > 0.01;
    const tFrac = isMoving
      ? signedAcc >= 0
        ? 0.32 + simProgress * 0.34
        : 0.68 - simProgress * 0.34
      : 0.48;
    const blockCenterDist = slopeLen * tFrac;
    const blockSize = 44;

    const surfacePtX = leftX + ux * blockCenterDist;
    const surfacePtY = topY + uy * blockCenterDist;
    const cx = surfacePtX + nx * (blockSize / 2);
    const cy = surfacePtY + ny * (blockSize / 2);

    const W = calculation.metrics.find((m) => m.id === 'weight')?.value ?? 49.05;
    const N = calculation.metrics.find((m) => m.id === 'normal')?.value ?? 42.48;
    const fPar = calculation.metrics.find((m) => m.id === 'parallel')?.value ?? 24.53;
    const fFric = calculation.metrics.find((m) => m.id === 'friction')?.value ?? 0;
    const frictionVec = calculation.forces.find((f) => f.id === 'friction');
    const frictionDownSlope = (frictionVec?.angleDeg ?? 0) > 90;
    const fSign = frictionDownSlope ? 1 : -1;
    const fApp = parameters.appliedForce;

    const maxF = Math.max(W, N, fPar, Math.abs(fApp), 1);
    const scale = 108 / maxF;
    const wLen = Math.max(42, W * scale);
    const nLen = Math.max(36, N * scale);
    const pLen = Math.max(30, fPar * scale);
    const fLen = fFric > 0.01 ? Math.max(26, fFric * scale) : 0;

    const vectors: VectorSpec[] = [];
    if (showForces) {
      if (showComponents) {
        vectors.push(
          {
            id: 'w_parallel',
            x1: cx,
            y1: cy,
            x2: cx + ux * pLen,
            y2: cy + uy * pLen,
            color: P.parallel,
            label: 'mg sin θ',
            subLabel: `${formatNumber(fPar, sigFigs)} N`,
            dashed: true,
            labelOffset: { dx: 18, dy: -10 },
          },
          {
            id: 'w_perp',
            x1: cx,
            y1: cy,
            x2: cx - nx * nLen,
            y2: cy - ny * nLen,
            color: P.perp,
            label: 'mg cos θ',
            subLabel: `${formatNumber(N, sigFigs)} N`,
            dashed: true,
            labelOffset: { dx: -30, dy: 6 },
          }
        );
      }
      vectors.push(
        {
          id: 'weight',
          x1: cx,
          y1: cy,
          x2: cx,
          y2: cy + wLen,
          color: P.weight,
          label: 'mg',
          subLabel: `${formatNumber(W, sigFigs)} N`,
          labelOffset: { dx: 18, dy: 10 },
        },
        {
          id: 'normal',
          x1: cx,
          y1: cy,
          x2: cx + nx * nLen,
          y2: cy + ny * nLen,
          color: P.normal,
          label: 'N',
          subLabel: `${formatNumber(N, sigFigs)} N`,
          labelOffset: { dx: 8, dy: -8 },
        }
      );
      if (fLen > 0) {
        vectors.push({
          id: 'friction',
          x1: cx,
          y1: cy,
          x2: cx + fSign * ux * fLen,
          y2: cy + fSign * uy * fLen,
          color: P.friction,
          label: 'f_k',
          subLabel: `${formatNumber(fFric, sigFigs)} N`,
          labelOffset: { dx: fSign < 0 ? -12 : 12, dy: -16 },
        });
      }
      if (Math.abs(fApp) > 0.1) {
        vectors.push({
          id: 'applied',
          x1: cx,
          y1: cy,
          x2: cx + (fApp > 0 ? -ux : ux) * Math.max(30, Math.abs(fApp) * scale),
          y2: cy + (fApp > 0 ? -uy : uy) * Math.max(30, Math.abs(fApp) * scale),
          color: P.applied,
          label: 'F_app',
          subLabel: `${formatNumber(Math.abs(fApp), sigFigs)} N`,
          labelOffset: { dx: fApp > 0 ? -14 : 14, dy: -16 },
        });
      }
    }

    const obstacles: LayoutObstacle[] = [
      { x: 20, y: 18, width: 200, height: 48 },
      { x: cx - 28, y: cy - 28, width: 56, height: 56 },
      { x: rightX - 96, y: groundY - 28, width: 90, height: 28 },
      ...(showAxes
        ? [
            { x: cx + nx * 136 - 18, y: cy + ny * 136 - 14, width: 36, height: 22 },
            { x: cx + ux * 134 - 18, y: cy + uy * 134 - 14, width: 36, height: 22 },
          ]
        : []),
    ];

    const angleLabelInside = heightH >= 64;
    const rightAngleS = 11;

    // 3 strobe ghost blocks showing displacement along slope
    const ghostFractions = isMoving && simProgress > 0.06 ? [0.06, 0.18, 0.3].map((d) => Math.max(0.28, tFrac - (signedAcc >= 0 ? d : -d))) : [];

    return (
      <g>
        {/* Ground engineering hatch strip */}
        <rect x={60} y={groundY} width={600} height={14} fill="url(#pv-hatch)" />
        <line x1={60} y1={groundY} x2={660} y2={groundY} stroke={P.surfaceStroke} strokeWidth={2.2} />

        {/* Wedge with subtle cross-hatch & 90° right-angle symbol */}
        <polygon
          points={`${leftX},${groundY} ${rightX},${groundY} ${leftX},${topY}`}
          fill={P.surfaceFill}
          stroke={P.surfaceStroke}
          strokeWidth={1.8}
        />
        <polygon
          points={`${leftX},${groundY} ${rightX},${groundY} ${leftX},${topY}`}
          fill="url(#pv-hatch)"
          opacity={0.45}
        />
        <line x1={leftX} y1={topY} x2={rightX} y2={groundY} stroke={P.ink} strokeWidth={2.6} />

        {/* 90-degree corner marker at bottom-left of ramp */}
        {heightH > 22 && (
          <path
            d={`M ${leftX} ${groundY - rightAngleS} L ${leftX + rightAngleS} ${groundY - rightAngleS} L ${leftX + rightAngleS} ${groundY}`}
            fill="none"
            stroke={P.inkMuted}
            strokeWidth={1.25}
          />
        )}

        {/* Angle arc & θ label */}
        <path
          d={`M ${rightX - 48} ${groundY} A 48 48 0 0 1 ${rightX - 48 * ux} ${groundY - 48 * uy}`}
          fill="none"
          stroke={P.normal}
          strokeWidth={1.6}
        />
        <text
          x={angleLabelInside ? rightX - 72 : rightX - 46}
          y={angleLabelInside ? groundY - 12 : groundY + 26}
          textAnchor="middle"
          className="font-mono text-[11px] font-semibold"
          fill={P.normal}
        >
          θ = {formatNumber(thetaDeg, 3)}°
        </text>

        {/* Rotated x'-y' coordinate axes */}
        {showAxes && (
          <g opacity={0.68}>
            <line
              x1={cx - ux * 58}
              y1={cy - uy * 58}
              x2={cx + ux * 122}
              y2={cy + uy * 122}
              stroke={P.inkMuted}
              strokeDasharray="4 4"
              strokeWidth={1.2}
            />
            <text x={cx + ux * 134} y={cy + uy * 134} fill={P.inkMuted} className="font-mono text-[10px] font-semibold">
              +x
            </text>
            <line
              x1={cx - nx * 55}
              y1={cy - ny * 55}
              x2={cx + nx * 122}
              y2={cy + ny * 122}
              stroke={P.inkMuted}
              strokeDasharray="4 4"
              strokeWidth={1.2}
            />
            <text x={cx + nx * 136} y={cy + ny * 136} fill={P.inkMuted} className="font-mono text-[10px] font-semibold">
              +y
            </text>
          </g>
        )}

        {/* Kinematic strobe ghosts along slope */}
        {ghostFractions.map((gf, gi) => {
          const gDist = slopeLen * gf;
          const gx = leftX + ux * gDist + nx * (blockSize / 2);
          const gy = topY + uy * gDist + ny * (blockSize / 2);
          return (
            <g key={`ghost-${gi}`} transform={`translate(${gx}, ${gy}) rotate(${thetaDeg})`} opacity={0.18 + gi * 0.08}>
              <rect
                x={-blockSize / 2}
                y={-blockSize / 2}
                width={blockSize}
                height={blockSize}
                rx={2}
                fill="none"
                stroke={P.blockStroke}
                strokeWidth={1.2}
                strokeDasharray="3 2"
              />
            </g>
          );
        })}

        {/* Component projection closure lines (traditional textbook triangle) */}
        {showForces && showComponents && (
          <g stroke={P.perp} strokeOpacity={0.35} strokeWidth={1} strokeDasharray="2 3">
            <line x1={cx - nx * nLen} y1={cy - ny * nLen} x2={cx} y2={cy + wLen} />
            <line x1={cx + ux * pLen} y1={cy + uy * pLen} x2={cx} y2={cy + wLen} />
          </g>
        )}

        {/* Mass block with center-of-mass dot */}
        <g transform={`translate(${cx}, ${cy}) rotate(${thetaDeg})`}>
          <rect
            x={-blockSize / 2}
            y={-blockSize / 2}
            width={blockSize}
            height={blockSize}
            rx={3}
            fill={P.blockFill}
            stroke={P.blockStroke}
            strokeWidth={2}
          />
          {/* Surface-normal perpendicular 90° indicator */}
          <path d="M 0 13 L 9 13 L 9 22" fill="none" stroke={P.normal} strokeOpacity={0.5} strokeWidth={1} />
          <circle cx={0} cy={0} r={3} fill={P.ink} />
          <text x={0} y={-9} textAnchor="middle" fill={P.blockText} className="font-mono text-[10px] font-semibold">
            {formatNumber(parameters.mass, 3)} kg
          </text>
        </g>

        {vectors.map((v) =>
          renderVectorGeometry(
            v,
            activeVectorId === (v.forceId ?? v.id),
            () => setSelectedForceId(v.forceId ?? v.id),
            (h) => setHoveredForce(h ? (v.forceId ?? v.id) : null)
          )
        )}
        {renderResolvedLabels(
          vectors,
          obstacles,
          activeVectorId,
          showValues,
          P,
          (id) => setSelectedForceId(id),
          setHoveredForce
        )}

        {/* Interactive Drag Handle on Ramp Apex for Angle θ */}
        {onUpdateParameter && (
          <g
            data-testid="diagram-drag-handle"
            transform={`translate(${leftX}, ${topY})`}
            onPointerDown={(e) =>
              startHandleDrag(e, { kind: 'incline_angle', rightX, groundY, baseW })
            }
            className="cursor-ns-resize"
            role="slider"
            aria-label="Drag ramp apex to adjust incline angle"
            aria-valuenow={thetaDeg}
          >
            <circle r={16} fill="transparent" />
            <circle r={7.5} fill={P.normal} fillOpacity={0.18} stroke={P.normal} strokeWidth={1.75} />
            <circle r={3} fill={P.normal} />
          </g>
        )}

        {/* Minimal Academic Callout Card */}
        <g transform="translate(22, 18)">
          <rect
            x={0}
            y={0}
            width={196}
            height={42}
            rx={4}
            fill={P.hudBg}
            stroke={P.hudBorder}
            strokeWidth={1}
          />
          <text x={11} y={16} fill={P.hudMuted} className="font-mono text-[9.5px] uppercase tracking-wider">
            {calculation.equilibriumState === 'static_equilibrium'
              ? 'Static Equilibrium'
              : signedAcc >= 0
                ? 'Down-Slope Motion'
                : 'Up-Slope Motion'}
          </text>
          <text x={11} y={33} fill={P.hudAccent} className="font-mono text-[12.5px] font-bold">
            {hideAnswerHud ? 'a = ? m/s²' : `a = ${formatNumber(accMetric, sigFigs)} m/s²`}
          </text>
        </g>
      </g>
    );
  };

  const renderProjectileMotion = () => {
    const traj = calculation.trajectory;
    const R = calculation.metrics.find((m) => m.id === 'range')?.value ?? 40;
    const H = calculation.metrics.find((m) => m.id === 'max_height')?.value ?? 10;
    const T = calculation.metrics.find((m) => m.id === 'flight_time')?.value ?? 2.88;

    const marginL = 70;
    const marginR = 72;
    const marginT = 56;
    const groundY = 330;
    const plotW = 720 - marginL - marginR;
    const plotH = groundY - marginT;

    const baseTraj =
      showBaseline && baselineCalculation && baselineCalculation.trajectory.length > 1
        ? baselineCalculation.trajectory
        : null;
    const baseR = baseTraj
      ? (baselineCalculation?.metrics.find((m) => m.id === 'range')?.value ?? 0)
      : 0;
    const baseH = baseTraj
      ? (baselineCalculation?.metrics.find((m) => m.id === 'max_height')?.value ?? 0)
      : 0;

    const maxX = Math.max(R, baseR, 1);
    const maxY = Math.max(H, baseH, 1);
    const scaleX = plotW / maxX;
    const scaleY = (plotH * 0.78) / maxY;

    const toSvgX = (x: number) => marginL + x * scaleX;
    const toSvgY = (y: number) => groundY - y * scaleY;

    const pathD = traj
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(pt.x).toFixed(1)} ${toSvgY(pt.y).toFixed(1)}`)
      .join(' ');

    const basePathD = baseTraj
      ? baseTraj
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(pt.x).toFixed(1)} ${toSvgY(pt.y).toFixed(1)}`)
          .join(' ')
      : null;

    const idxNow = Math.min(traj.length - 1, Math.max(0, Math.round(simProgress * (traj.length - 1))));
    const traversedPathD =
      idxNow > 0
        ? traj
            .slice(0, idxNow + 1)
            .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(pt.x).toFixed(1)} ${toSvgY(pt.y).toFixed(1)}`)
            .join(' ')
        : null;
    const activePt = traj[idxNow] || { x: 0, y: parameters.initialHeight, vx: 10, vy: 10, speed: 14, t: 0 };
    const px = toSvgX(activePt.x);
    const py = toSvgY(activePt.y);

    const peakPt = traj.reduce((best, cur) => (cur.y > best.y ? cur : best), traj[0] || activePt);
    const peakSvgX = toSvgX(peakPt.x);
    const peakSvgY = toSvgY(peakPt.y);

    // Classic strobe exposure points (10 equal-Δt dots)
    const strobePts = [];
    if (traj.length > 2) {
      const count = 9;
      for (let i = 0; i <= count; i++) {
        const idx = Math.min(traj.length - 1, Math.round((i / count) * (traj.length - 1)));
        strobePts.push(traj[idx]);
      }
    }

    const vScale = 64 / Math.max(parameters.initialVelocity, 1);
    const launchX = toSvgX(0);
    const launchY = toSvgY(parameters.initialHeight);
    const launchScale = 1.65;
    const theta0Rad = degToRad(parameters.angle);
    const launchTipX = launchX + parameters.initialVelocity * Math.cos(theta0Rad) * launchScale;
    const launchTipY = launchY - parameters.initialVelocity * Math.sin(theta0Rad) * launchScale;

    const vectors: VectorSpec[] = [];
    if (showForces) {
      if (showComponents) {
        vectors.push({
          id: 'vx',
          x1: px,
          y1: py,
          x2: px + activePt.vx * vScale,
          y2: py,
          color: P.parallel,
          label: 'v_x',
          subLabel: `${formatNumber(activePt.vx, sigFigs)} m/s`,
          dashed: true,
          labelOffset: { dx: 12, dy: 18 },
        });
        if (Math.abs(activePt.vy) > 0.2) {
          vectors.push({
            id: 'vy0',
            x1: px,
            y1: py,
            x2: px,
            y2: py - activePt.vy * vScale,
            color: P.perp,
            label: 'v_y',
            subLabel: `${formatNumber(activePt.vy, sigFigs)} m/s`,
            dashed: true,
            labelOffset: { dx: -32, dy: activePt.vy >= 0 ? -8 : 10 },
          });
        }
      }
      vectors.push(
        {
          id: 'v0',
          x1: px,
          y1: py,
          x2: px + activePt.vx * vScale,
          y2: py - activePt.vy * vScale,
          color: P.velocity,
          label: 'v',
          subLabel: `${formatNumber(activePt.speed, sigFigs)} m/s`,
          labelOffset: { dx: 18, dy: activePt.vy >= 0 ? -18 : 6 },
        },
        {
          id: 'gravity',
          x1: px,
          y1: py,
          x2: px,
          y2: Math.min(groundY - 4, py + 42),
          color: P.weight,
          label: 'mg',
          subLabel: `${formatNumber(parameters.mass * parameters.gravity, sigFigs)} N`,
          labelOffset: { dx: -24, dy: 12 },
        }
      );
    }

    const obstacles: LayoutObstacle[] = [
      { x: 486, y: 18, width: 214, height: 60 },
      { x: peakSvgX - 44, y: peakSvgY - 26, width: 88, height: 22 },
      { x: toSvgX(R) - 48, y: groundY + 4, width: 96, height: 26 },
    ];

    const rangeSvgX = toSvgX(R);

    return (
      <g>
        {/* Hatched ground plane */}
        <rect x={marginL - 20} y={groundY} width={plotW + 46} height={14} fill="url(#pv-hatch)" />
        <line x1={marginL - 20} y1={groundY} x2={marginL + plotW + 26} y2={groundY} stroke={P.surfaceStroke} strokeWidth={2} />

        {showAxes && (
          <g>
            <line x1={marginL} y1={marginT} x2={marginL} y2={groundY} stroke={P.inkMuted} strokeWidth={1.4} />
            <text x={marginL - 10} y={marginT + 6} textAnchor="end" fill={P.inkMuted} className="font-mono text-[10px]">
              y (m)
            </text>
            <text x={marginL + plotW + 28} y={groundY + 4} textAnchor="start" fill={P.inkMuted} className="font-mono text-[10px]">
              x (m)
            </text>
          </g>
        )}

        {/* Elevated launch cliff with hatch */}
        {parameters.initialHeight > 0 && (
          <g>
            <rect
              x={marginL - 16}
              y={toSvgY(parameters.initialHeight)}
              width={18}
              height={groundY - toSvgY(parameters.initialHeight)}
              fill={P.surfaceFill}
              stroke={P.surfaceStroke}
            />
            <rect
              x={marginL - 16}
              y={toSvgY(parameters.initialHeight)}
              width={18}
              height={groundY - toSvgY(parameters.initialHeight)}
              fill="url(#pv-hatch)"
              opacity={0.5}
            />
          </g>
        )}

        {basePathD && (
          <path d={basePathD} fill="none" stroke={P.inkMuted} strokeWidth={1.6} strokeDasharray="4 4" opacity={0.55} />
        )}
        <path d={pathD} fill="none" stroke={P.velocity} strokeWidth={1.8} strokeOpacity={0.42} strokeDasharray="5 4" />
        {traversedPathD && (
          <path d={traversedPathD} fill="none" stroke={P.velocity} strokeWidth={2.5} strokeLinecap="round" />
        )}

        {/* Equal-Δt Strobe Motion Dots */}
        {strobePts.map((pt, i) => (
          <circle
            key={`strobe-${i}`}
            cx={toSvgX(pt.x)}
            cy={toSvgY(pt.y)}
            r={2.8}
            fill={P.canvasBg}
            stroke={P.velocity}
            strokeWidth={1.6}
            opacity={0.85}
          />
        ))}

        {/* Apex caliper & marker */}
        <line
          x1={peakSvgX}
          y1={peakSvgY}
          x2={peakSvgX}
          y2={groundY}
          stroke={P.heightMarker}
          strokeDasharray="3 3"
          strokeWidth={1.25}
        />
        <circle cx={peakSvgX} cy={peakSvgY} r={3.5} fill={P.heightMarker} />
        <text
          x={peakSvgX < marginL + 50 ? peakSvgX + 10 : peakSvgX}
          y={peakSvgY - 12}
          textAnchor={peakSvgX < marginL + 50 ? 'start' : 'middle'}
          fill={P.heightMarker}
          className="font-mono text-[10.5px] font-semibold"
        >
          {hideAnswerHud ? 'H = ? m' : `H = ${formatNumber(H, sigFigs)} m`}
        </text>

        {/* Range dimension caliper below ground */}
        {rangeSvgX > marginL + 12 && (
          <g>
            <line x1={marginL} y1={groundY + 24} x2={rangeSvgX} y2={groundY + 24} stroke={P.normal} strokeWidth={1.3} />
            <line x1={marginL} y1={groundY + 19} x2={marginL} y2={groundY + 29} stroke={P.normal} strokeWidth={1.3} />
            <line x1={rangeSvgX} y1={groundY + 19} x2={rangeSvgX} y2={groundY + 29} stroke={P.normal} strokeWidth={1.3} />
            <text
              x={(marginL + rangeSvgX) / 2}
              y={groundY + 38}
              textAnchor="middle"
              fill={P.normal}
              className="font-mono text-[10.5px] font-semibold"
            >
              {hideAnswerHud ? 'R = ? m' : `R = ${formatNumber(R, sigFigs)} m`}
            </text>
          </g>
        )}

        {/* Launch angle θ₀ arc */}
        {parameters.angle > 3 && (
          <path
            d={`M ${launchX + 30} ${launchY} A 30 30 0 0 0 ${launchX + 30 * Math.cos(theta0Rad)} ${launchY - 30 * Math.sin(theta0Rad)}`}
            fill="none"
            stroke={P.inkMuted}
            strokeWidth={1.2}
          />
        )}

        {/* Interactive Launch Aim Handle */}
        {onUpdateParameter && (
          <g>
            <line
              x1={launchX}
              y1={launchY}
              x2={launchTipX}
              y2={launchTipY}
              stroke={P.velocity}
              strokeOpacity={0.5}
              strokeWidth={1.6}
              strokeDasharray="3 3"
            />
            <g
              data-testid="diagram-drag-handle"
              transform={`translate(${launchTipX}, ${launchTipY})`}
              onPointerDown={(e) =>
                startHandleDrag(e, {
                  kind: 'projectile_launch',
                  originX: launchX,
                  originY: launchY,
                  vScale: launchScale,
                })
              }
              className="cursor-move"
              role="slider"
              aria-label="Drag launch vector tip to adjust launch speed and angle"
            >
              <circle r={15} fill="transparent" />
              <circle r={7} fill={P.velocity} fillOpacity={0.2} stroke={P.velocity} strokeWidth={1.75} />
              <circle r={2.8} fill={P.velocity} />
            </g>
          </g>
        )}

        {/* Projectile mass sphere with subtle tracer ring */}
        <circle cx={px} cy={py} r={12.5} fill={P.velocity} fillOpacity={0.14} />
        <circle cx={px} cy={py} r={7.5} fill={P.blockFill} stroke={P.blockStroke} strokeWidth={2} />
        <circle cx={px} cy={py} r={2.2} fill={P.ink} />

        {vectors.map((v) =>
          renderVectorGeometry(
            v,
            activeVectorId === (v.forceId ?? v.id),
            () => setSelectedForceId(v.forceId ?? v.id),
            (h) => setHoveredForce(h ? (v.forceId ?? v.id) : null)
          )
        )}
        {renderResolvedLabels(
          vectors,
          obstacles,
          activeVectorId,
          showValues,
          P,
          (id) => setSelectedForceId(id),
          setHoveredForce
        )}

        {/* Compact Trajectory Readout */}
        <g transform="translate(490, 18)">
          <rect x={0} y={0} width={206} height={52} rx={4} fill={P.hudBg} stroke={P.hudBorder} strokeWidth={1} />
          <text x={11} y={16} fill={P.hudMuted} className="font-mono text-[9.5px]">
            {hideAnswerHud ? 'PROJECTILE QUIZ' : `t = ${formatNumber(activePt.t, 3)} / ${formatNumber(T, 3)} s`}
          </text>
          <text x={11} y={32} fill={P.hudText} className="font-mono text-[10.5px] font-semibold">
            {hideAnswerHud
              ? 'x = ? · y = ?'
              : `x = ${formatNumber(activePt.x, 3)} m · y = ${formatNumber(activePt.y, 3)} m`}
          </text>
          <text x={11} y={45} fill={P.hudAccent} className="font-mono text-[10px]">
            θ₀ = {formatNumber(parameters.angle, 3)}° · v₀ = {formatNumber(parameters.initialVelocity, 3)} m/s
          </text>
        </g>
      </g>
    );
  };

  const renderNewtonsSecondLaw = () => {
    const floorY = 278;
    const accMetricObj = calculation.metrics.find((m) => m.id === 'acceleration');
    const acc = accMetricObj?.value ?? 0;
    const fApp = parameters.appliedForce;
    const signedAcc = accMetricObj?.signedValue ?? (fApp >= 0 ? acc : -acc);
    const phiDeg = Math.max(0, Math.min(89, parameters.forceAngle));
    const phiRad = degToRad(phiDeg);
    const dir = fApp >= 0 ? 1 : -1;

    const tTotal = Math.max(0.5, parameters.time || 5);
    const tNow = simProgress * tTotal;
    const v0 = parameters.initialVelocity;
    const vNow = v0 + signedAcc * tNow;
    const xNow = v0 * tNow + 0.5 * signedAcc * tNow * tNow;
    const xEnd = v0 * tTotal + 0.5 * signedAcc * tTotal * tTotal;
    const xTurn =
      Math.abs(signedAcc) > 1e-6 && v0 * signedAcc < 0 && -v0 / signedAcc > 0 && -v0 / signedAcc < tTotal
        ? -0.5 * (v0 * v0) / signedAcc
        : 0;
    const maxAbsX = Math.max(1, Math.abs(xEnd), Math.abs(xTurn));
    const offsetPx =
      Math.abs(signedAcc) > 0.01 || Math.abs(v0) > 0.01
        ? Math.max(-145, Math.min(145, (xNow / maxAbsX) * 145))
        : 0;
    const cx = 310 + offsetPx;
    const cy = floorY - 32;

    const W = calculation.metrics.find((m) => m.id === 'weight')?.value ?? 98.1;
    const N = calculation.metrics.find((m) => m.id === 'normal')?.value ?? 98.1;
    const fFric = calculation.metrics.find((m) => m.id === 'friction')?.value ?? 0;

    const maxF = Math.max(W, N, Math.abs(fApp), fFric, 1);
    const scale = 104 / maxF;
    const fAppLen = Math.max(46, Math.abs(fApp) * scale);

    const vectors: VectorSpec[] = [];
    if (showForces) {
      vectors.push(
        {
          id: 'weight',
          x1: cx,
          y1: cy,
          x2: cx,
          y2: cy + Math.max(44, W * scale),
          color: P.weight,
          label: 'mg',
          subLabel: `${formatNumber(W, sigFigs)} N`,
        },
        {
          id: 'normal',
          x1: cx - (phiDeg > 0 && Math.abs(fApp) > 0.1 ? 8 : 0),
          y1: cy,
          x2: cx - (phiDeg > 0 && Math.abs(fApp) > 0.1 ? 8 : 0),
          y2: cy - Math.max(44, N * scale),
          color: P.normal,
          label: 'N',
          subLabel: `${formatNumber(N, sigFigs)} N`,
          labelOffset: { dx: -22, dy: -6 },
        }
      );

      if (showComponents && phiDeg > 0 && Math.abs(fApp) > 0.1) {
        vectors.push(
          {
            id: 'f_app_x',
            x1: cx,
            y1: cy,
            x2: cx + dir * fAppLen * Math.cos(phiRad),
            y2: cy,
            color: P.applied,
            label: 'F cos φ',
            subLabel: `${formatNumber(Math.abs(fApp * Math.cos(phiRad)), sigFigs)} N`,
            dashed: true,
            labelOffset: { dx: dir * 14, dy: 20 },
          },
          {
            id: 'f_app_y',
            x1: cx + 10,
            y1: cy,
            x2: cx + 10,
            y2: cy - Math.max(26, fAppLen * Math.sin(phiRad)),
            color: P.perp,
            label: 'F sin φ',
            subLabel: `${formatNumber(Math.abs(fApp * Math.sin(phiRad)), sigFigs)} N`,
            dashed: true,
            labelOffset: { dx: 34, dy: -8 },
          }
        );
      }

      if (Math.abs(fApp) > 0.1) {
        vectors.push({
          id: 'applied',
          x1: cx,
          y1: cy,
          x2: cx + dir * fAppLen * Math.cos(phiRad),
          y2: cy - fAppLen * Math.sin(phiRad),
          color: P.applied,
          label: 'F_app',
          subLabel: `${formatNumber(Math.abs(fApp), sigFigs)} N`,
          labelOffset: { dx: dir * 16, dy: -16 },
        });
      }

      if (fFric > 0.05) {
        vectors.push({
          id: 'friction',
          x1: cx,
          y1: cy,
          x2: cx - dir * Math.max(38, fFric * scale),
          y2: cy,
          color: P.friction,
          label: 'f_k',
          subLabel: `${formatNumber(fFric, sigFigs)} N`,
          labelOffset: { dx: -dir * 16, dy: -16 },
        });
      }
    }

    const obstacles: LayoutObstacle[] = [
      { x: 20, y: 18, width: 235, height: 56 },
      { x: cx - 40, y: cy - 34, width: 80, height: 68 },
    ];

    const tipX = cx + dir * fAppLen * Math.cos(phiRad);
    const tipY = cy - fAppLen * Math.sin(phiRad);

    return (
      <g>
        <rect x={60} y={floorY} width={600} height={14} fill="url(#pv-hatch)" />
        <line x1={60} y1={floorY} x2={660} y2={floorY} stroke={P.surfaceStroke} strokeWidth={2.2} />

        {/* Angle φ arc */}
        {phiDeg > 4 && Math.abs(fApp) > 0.1 && (
          <g>
            <path
              d={`M ${cx + dir * 34} ${cy} A 34 34 0 0 ${dir > 0 ? 0 : 1} ${cx + dir * 34 * Math.cos(phiRad)} ${cy - 34 * Math.sin(phiRad)}`}
              fill="none"
              stroke={P.applied}
              strokeWidth={1.3}
            />
            <text
              x={cx + dir * 42}
              y={cy - 10}
              textAnchor={dir > 0 ? 'start' : 'end'}
              fill={P.applied}
              className="font-mono text-[10px]"
            >
              φ={formatNumber(phiDeg, 3)}°
            </text>
          </g>
        )}

        {showAxes && (
          <g opacity={0.65}>
            <line x1={cx - 90} y1={cy} x2={cx + 150} y2={cy} stroke={P.inkMuted} strokeDasharray="4 4" />
            <line x1={cx} y1={cy - 110} x2={cx} y2={cy + 110} stroke={P.inkMuted} strokeDasharray="4 4" />
          </g>
        )}

        <rect x={cx - 38} y={cy - 32} width={76} height={64} rx={3} fill={P.blockFill} stroke={P.blockStroke} strokeWidth={2} />
        <circle cx={cx} cy={cy} r={3} fill={P.ink} />
        <text x={cx} y={cy - 12} textAnchor="middle" fill={P.blockText} className="font-mono text-[11px] font-semibold">
          {formatNumber(parameters.mass, 3)} kg
        </text>

        {vectors.map((v) =>
          renderVectorGeometry(
            v,
            activeVectorId === (v.forceId ?? v.id),
            () => setSelectedForceId(v.forceId ?? v.id),
            (h) => setHoveredForce(h ? (v.forceId ?? v.id) : null)
          )
        )}
        {renderResolvedLabels(
          vectors,
          obstacles,
          activeVectorId,
          showValues,
          P,
          (id) => setSelectedForceId(id),
          setHoveredForce
        )}

        {onUpdateParameter && Math.abs(fApp) > 0.1 && (
          <g
            data-testid="diagram-drag-handle"
            transform={`translate(${tipX}, ${tipY})`}
            onPointerDown={(e) =>
              startHandleDrag(e, {
                kind: 'applied_force',
                originX: cx,
                originY: cy,
                fScale: scale,
              })
            }
            className="cursor-move"
            role="slider"
            aria-label="Drag applied force tip to change force and angle"
          >
            <circle r={15} fill="transparent" />
            <circle r={7} fill={P.applied} fillOpacity={0.2} stroke={P.applied} strokeWidth={1.75} />
            <circle r={2.6} fill={P.applied} />
          </g>
        )}

        <g transform="translate(22, 18)">
          <rect x={0} y={0} width={228} height={52} rx={4} fill={P.hudBg} stroke={P.hudBorder} />
          <text x={11} y={16} fill={P.hudMuted} className="font-mono text-[9.5px] uppercase tracking-wider">
            {calculation.equilibriumState === 'static_equilibrium'
              ? 'Static Equilibrium'
              : `t = ${formatNumber(tNow, 3)} / ${formatNumber(tTotal, 3)} s`}
          </text>
          <text x={11} y={32} fill={P.hudAccent} className="font-mono text-[12px] font-bold">
            {hideAnswerHud ? 'a = ? m/s²' : `a = ${formatNumber(signedAcc, sigFigs)} m/s²`}
          </text>
          <text x={11} y={46} fill={P.hudText} className="font-mono text-[10px]">
            {hideAnswerHud
              ? 'Solve ΣF = ma'
              : `v(t) = ${formatNumber(vNow, 3)} m/s · Δx = ${formatNumber(xNow, 3)} m`}
          </text>
        </g>
      </g>
    );
  };

  const renderConstantAcceleration = () => {
    const roadY = 278;
    const tTotal = Math.max(0.1, parameters.time);
    const tNow = simProgress * tTotal;
    const v0 = parameters.initialVelocity;
    const a = parameters.accelerationInput;
    const sNow = v0 * tNow + 0.5 * a * tNow * tNow;
    const sEnd = v0 * tTotal + 0.5 * a * tTotal * tTotal;
    const tStop = Math.abs(a) > 1e-6 ? -v0 / a : -1;
    const sTurn = tStop > 0 && tStop < tTotal ? v0 * tStop + 0.5 * a * tStop * tStop : 0;
    const sMin = Math.min(0, sEnd, sTurn);
    const sMax = Math.max(0, sEnd, sTurn);
    const sSpan = Math.max(1, sMax - sMin);
    const vNow = v0 + a * tNow;

    const startX = 105;
    const spanX = 500;
    const toTrackX = (s: number) => startX + Math.min(1, Math.max(0, (s - sMin) / sSpan)) * spanX;
    const cartX = toTrackX(sNow);
    const cartY = roadY - 22;

    // Knight-style equal-Δt strobe motion diagram dots along track
    const strobeCount = 8;
    const strobeMarkers = Array.from({ length: strobeCount + 1 }, (_, i) => {
      const ti = (i / strobeCount) * tNow;
      const si = v0 * ti + 0.5 * a * ti * ti;
      return { x: toTrackX(si), t: ti };
    });

    const vArrowLen = Math.max(28, Math.min(110, Math.abs(vNow) * 5));
    const aScale = 14;
    const aArrowLen =
      (parameters.accelerationInput >= 0 ? 1 : -1) *
      Math.max(28, Math.min(96, Math.abs(parameters.accelerationInput) * aScale));

    const vectors: VectorSpec[] = [];
    if (showForces) {
      vectors.push(
        {
          id: 'vf',
          x1: cartX,
          y1: cartY - 26,
          x2: cartX + (vNow >= 0 ? 1 : -1) * vArrowLen,
          y2: cartY - 26,
          color: P.velocity,
          label: 'v(t)',
          subLabel: `${formatNumber(vNow, sigFigs)} m/s`,
          labelOffset: { dx: 8, dy: 16 },
        },
        {
          id: 'accel',
          x1: cartX,
          y1: cartY - 72,
          x2: cartX + aArrowLen,
          y2: cartY - 72,
          color: P.accel,
          label: 'a',
          subLabel: `${formatNumber(parameters.accelerationInput, sigFigs)} m/s²`,
          labelOffset: { dx: 8, dy: -16 },
        }
      );
    }

    const obstacles: LayoutObstacle[] = [
      { x: 20, y: 18, width: 228, height: 48 },
      { x: cartX - 38, y: cartY - 22, width: 76, height: 48 },
    ];

    return (
      <g>
        {/* Linear Air-Track Metric Ruler */}
        <rect x={60} y={roadY} width={600} height={10} fill="url(#pv-hatch)" />
        <line x1={60} y1={roadY} x2={660} y2={roadY} stroke={P.surfaceStroke} strokeWidth={2.2} />
        {[0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((tick, idx) => {
          const tx = startX + tick * spanX;
          const isMajor = idx % 2 === 0;
          const tickMeters = sMin + tick * sSpan;
          return (
            <g key={tick}>
              <line
                x1={tx}
                y1={roadY}
                x2={tx}
                y2={roadY + (isMajor ? 10 : 5)}
                stroke={P.inkMuted}
                strokeWidth={isMajor ? 1.5 : 1}
              />
              {isMajor && (
                <text x={tx} y={roadY + 25} textAnchor="middle" fill={P.inkMuted} className="font-mono text-[10px]">
                  {formatNumber(tickMeters, 3)} m
                </text>
              )}
            </g>
          );
        })}

        {/* Knight-style Motion Diagram Strobe Dots */}
        {simProgress > 0.04 &&
          strobeMarkers.map((pt, idx) => (
            <circle
              key={`kdot-${idx}`}
              cx={pt.x}
              cy={roadY - 5}
              r={2.5}
              fill={P.velocity}
              opacity={0.25 + (idx / Math.max(1, strobeMarkers.length)) * 0.55}
            />
          ))}

        {/* Precision Air-Track Glider / Lab Cart (replaces toy circle-wheel car) */}
        <g transform={`translate(${cartX}, ${cartY})`}>
          {/* Air-track bearing pads */}
          <rect x={-26} y={14} width={14} height={6} fill={P.inkMuted} />
          <rect x={12} y={14} width={14} height={6} fill={P.inkMuted} />
          {/* Glider chassis */}
          <polygon
            points="-34,14 -34,-8 -24,-18 24,-18 34,-8 34,14"
            fill={P.blockFill}
            stroke={P.blockStroke}
            strokeWidth={2}
          />
          <circle cx={0} cy={-2} r={2.8} fill={P.ink} />
          <text x={0} y={10} textAnchor="middle" fill={P.inkMuted} className="font-mono text-[9.5px] font-semibold">
            glider
          </text>
        </g>

        {vectors.map((v) =>
          renderVectorGeometry(
            v,
            activeVectorId === (v.forceId ?? v.id),
            () => setSelectedForceId(v.forceId ?? v.id),
            (h) => setHoveredForce(h ? (v.forceId ?? v.id) : null)
          )
        )}
        {renderResolvedLabels(
          vectors,
          obstacles,
          activeVectorId,
          showValues,
          P,
          (id) => setSelectedForceId(id),
          setHoveredForce
        )}

        {onUpdateParameter && (
          <g
            data-testid="diagram-drag-handle"
            transform={`translate(${cartX + aArrowLen}, ${cartY - 72})`}
            onPointerDown={(e) =>
              startHandleDrag(e, {
                kind: 'const_accel',
                originX: cartX,
                originY: cartY - 72,
                aScale,
              })
            }
            className="cursor-ew-resize"
            role="slider"
            aria-label="Drag acceleration vector tip to adjust acceleration"
          >
            <circle r={14} fill="transparent" />
            <circle r={7} fill={P.accel} fillOpacity={0.2} stroke={P.accel} strokeWidth={1.75} />
            <circle r={2.5} fill={P.accel} />
          </g>
        )}

        <g transform="translate(22, 18)">
          <rect x={0} y={0} width={224} height={44} rx={4} fill={P.hudBg} stroke={P.hudBorder} />
          <text x={11} y={16} fill={P.hudMuted} className="font-mono text-[9.5px]">
            t = {formatNumber(tNow, 3)} / {formatNumber(tTotal, 3)} s
          </text>
          <text x={11} y={33} fill={P.hudAccent} className="font-mono text-[11.5px] font-bold">
            {hideAnswerHud
              ? 's = ? m · v = ? m/s'
              : `s = ${formatNumber(sNow, sigFigs)} m · v = ${formatNumber(vNow, sigFigs)} m/s`}
          </text>
        </g>
      </g>
    );
  };

  const renderCircularMotion = () => {
    const cx = 360;
    const cy = 205;
    const pxPerMeter = 16;
    const rPx = Math.max(58, Math.min(142, parameters.radius * pxPerMeter + 65));
    const theta = simProgress * Math.PI * 2;
    const ox = cx + rPx * Math.cos(theta);
    const oy = cy - rPx * Math.sin(theta);

    const fc = calculation.metrics.find((m) => m.id === 'fc')?.value ?? 10;
    const ac = calculation.metrics.find((m) => m.id === 'ac')?.value ?? 2;

    const inX = cx - ox;
    const inY = cy - oy;
    const inLen = Math.hypot(inX, inY) || 1;
    const uxIn = inX / inLen;
    const uyIn = inY / inLen;

    const tx = -Math.sin(theta);
    const ty = -Math.cos(theta);

    const midX = (cx + ox) / 2;
    const midY = (cy + oy) / 2;
    const rLabelX = midX - Math.sin(theta) * 18;
    const rLabelY = midY - Math.cos(theta) * 18;

    // 90-degree orthogonality corner between v (tangent) and Fc (radial inward)
    const sqSize = 11;
    const sq1x = ox + uxIn * sqSize;
    const sq1y = oy + uyIn * sqSize;
    const sq2x = sq1x + tx * sqSize;
    const sq2y = sq1y + ty * sqSize;
    const sq3x = ox + tx * sqSize;
    const sq3y = oy + ty * sqSize;

    const vectors: VectorSpec[] = [];
    if (showForces) {
      vectors.push(
        {
          id: 'fc',
          x1: ox,
          y1: oy,
          x2: ox + uxIn * 68,
          y2: oy + uyIn * 68,
          color: P.normal,
          label: 'F_c',
          subLabel: `${formatNumber(fc, sigFigs)} N`,
          labelOffset: { dx: uxIn * 8, dy: uyIn * 8 },
        },
        {
          id: 'vt',
          x1: ox,
          y1: oy,
          x2: ox + tx * 66,
          y2: oy + ty * 66,
          color: P.applied,
          label: 'v',
          subLabel: `${formatNumber(parameters.initialVelocity, sigFigs)} m/s`,
          labelOffset: { dx: tx * 8, dy: ty * 8 },
        }
      );
    }

    const obstacles: LayoutObstacle[] = [
      { x: 20, y: 18, width: 202, height: 48 },
      { x: rLabelX - 38, y: rLabelY - 10, width: 76, height: 20 },
    ];

    return (
      <g>
        {/* Reference crosshairs */}
        {showAxes && (
          <g opacity={0.4}>
            <line x1={cx - rPx - 24} y1={cy} x2={cx + rPx + 24} y2={cy} stroke={P.inkMuted} strokeDasharray="3 4" />
            <line x1={cx} y1={cy - rPx - 24} x2={cx} y2={cy + rPx + 24} stroke={P.inkMuted} strokeDasharray="3 4" />
          </g>
        )}

        <circle cx={cx} cy={cy} r={rPx} fill="none" stroke={P.surfaceStroke} strokeWidth={1.7} strokeDasharray="5 5" />
        {theta > 0.08 && theta < Math.PI * 1.98 && (
          <path
            d={`M ${cx + rPx} ${cy} A ${rPx} ${rPx} 0 ${theta > Math.PI ? 1 : 0} 0 ${ox} ${oy}`}
            fill="none"
            stroke={P.velocity}
            strokeWidth={2.2}
            strokeOpacity={0.55}
          />
        )}
        <line x1={cx} y1={cy} x2={ox} y2={oy} stroke={P.inkMuted} strokeWidth={1.6} />

        {/* Pivot crosshair + pin */}
        <circle cx={cx} cy={cy} r={4.5} fill={P.canvasBg} stroke={P.ink} strokeWidth={1.8} />

        {/* 90-degree marker between Fc and v */}
        {showForces && (
          <path
            d={`M ${sq1x} ${sq1y} L ${sq2x} ${sq2y} L ${sq3x} ${sq3y}`}
            fill="none"
            stroke={P.inkMuted}
            strokeWidth={1.1}
          />
        )}

        <text x={rLabelX} y={rLabelY} textAnchor="middle" fill={P.ink} className="font-mono text-[10.5px] font-semibold">
          r = {formatNumber(parameters.radius, 3)} m
        </text>
        <circle cx={ox} cy={oy} r={10} fill={P.blockFill} stroke={P.blockStroke} strokeWidth={2} />
        <circle cx={ox} cy={oy} r={2.5} fill={P.ink} />

        {vectors.map((v) =>
          renderVectorGeometry(
            v,
            activeVectorId === (v.forceId ?? v.id),
            () => setSelectedForceId(v.forceId ?? v.id),
            (h) => setHoveredForce(h ? (v.forceId ?? v.id) : null)
          )
        )}
        {renderResolvedLabels(
          vectors,
          obstacles,
          activeVectorId,
          showValues,
          P,
          (id) => setSelectedForceId(id),
          setHoveredForce
        )}

        {onUpdateParameter && (
          <g
            data-testid="diagram-drag-handle"
            transform={`translate(${cx + rPx}, ${cy})`}
            onPointerDown={(e) =>
              startHandleDrag(e, {
                kind: 'circular_radius',
                cx,
                cy,
                pxPerMeter: rPx / Math.max(0.5, parameters.radius),
              })
            }
            className="cursor-ew-resize"
            role="slider"
            aria-label="Drag orbit ring handle to adjust radius"
          >
            <circle r={14} fill="transparent" />
            <circle r={7} fill={P.normal} fillOpacity={0.2} stroke={P.normal} strokeWidth={1.75} />
            <circle r={2.5} fill={P.normal} />
          </g>
        )}

        <g transform="translate(22, 18)">
          <rect x={0} y={0} width={196} height={42} rx={4} fill={P.hudBg} stroke={P.hudBorder} />
          <text x={11} y={16} fill={P.hudMuted} className="font-mono text-[9.5px] uppercase tracking-wider">
            Centripetal Accel.
          </text>
          <text x={11} y={32} fill={P.hudAccent} className="font-mono text-[12.5px] font-bold">
            {hideAnswerHud ? 'a_c = ? m/s²' : `a_c = ${formatNumber(ac, sigFigs)} m/s²`}
          </text>
        </g>
      </g>
    );
  };

  const renderMomentumImpulse = () => {
    const trackY = 278;
    const collideX = 360;
    const isBefore = simProgress < 0.5;
    const isNearImpact = Math.abs(simProgress - 0.5) < 0.08;
    const v1f = calculation.metrics.find((m) => m.id === 'v1f')?.value ?? parameters.initialVelocity;
    const v2f = calculation.metrics.find((m) => m.id === 'v2f')?.value ?? parameters.velocity2;
    const pTotal = calculation.metrics.find((m) => m.id === 'p_total')?.value ?? 0;

    const v1Active = isBefore ? parameters.initialVelocity : v1f;
    const v2Active = isBefore ? parameters.velocity2 : v2f;

    const x1 = isBefore
      ? 150 + simProgress * 2 * 174
      : 324 + (simProgress - 0.5) * 2 * Math.max(-125, Math.min(135, v1f * 8));
    const x2 = isBefore
      ? 554 - simProgress * 2 * 158
      : 396 + (simProgress - 0.5) * 2 * Math.max(-125, Math.min(135, v2f * 8));

    const arrowLen = (v: number) => Math.max(28, Math.min(95, Math.abs(v) * 6));
    const vScale = 6;

    const vectors: VectorSpec[] = [];
    if (showForces) {
      if (Math.abs(v1Active) > 0.05) {
        vectors.push({
          id: 'p1',
          x1,
          y1: trackY - 64,
          x2: x1 + (v1Active >= 0 ? 1 : -1) * arrowLen(v1Active),
          y2: trackY - 64,
          color: P.normal,
          label: isBefore ? 'v₁' : 'v₁′',
          subLabel: `${formatNumber(v1Active, sigFigs)} m/s`,
          labelOffset: { dx: 0, dy: 16 },
        });
      }
      if (Math.abs(v2Active) > 0.05) {
        vectors.push({
          id: 'p2',
          x1: x2,
          y1: trackY - 108,
          x2: x2 + (v2Active >= 0 ? 1 : -1) * arrowLen(v2Active),
          y2: trackY - 108,
          color: P.perp,
          label: isBefore ? 'v₂' : 'v₂′',
          subLabel: `${formatNumber(v2Active, sigFigs)} m/s`,
          labelOffset: { dx: 0, dy: -18 },
        });
      }
    }

    const obstacles: LayoutObstacle[] = [
      { x: 20, y: 18, width: 238, height: 58 },
      { x: x1 - 34, y: trackY - 48, width: 68, height: 50 },
      { x: x2 - 34, y: trackY - 48, width: 68, height: 50 },
    ];

    return (
      <g>
        <rect x={60} y={trackY} width={600} height={12} fill="url(#pv-hatch)" />
        <line x1={60} y1={trackY} x2={660} y2={trackY} stroke={P.surfaceStroke} strokeWidth={2.2} />
        <line x1={collideX} y1={108} x2={collideX} y2={trackY} stroke={P.inkMuted} strokeDasharray="4 4" />
        <text x={collideX} y={98} textAnchor="middle" fill={P.inkMuted} className="font-mono text-[10px]">
          Collision Plane (e = {formatNumber(parameters.restitution, 2)})
        </text>

        {/* Impulse shock wave ring near impact */}
        {isNearImpact && (
          <circle
            cx={(x1 + x2) / 2}
            cy={trackY - 24}
            r={18}
            fill="none"
            stroke={P.weight}
            strokeWidth={2}
            strokeDasharray="3 3"
          />
        )}

        {/* Air-track glider 1 */}
        <g transform={`translate(${x1}, ${trackY - 22})`}>
          <rect x={-30} y={-20} width={60} height={38} rx={3} fill={P.blockFill} stroke={P.normal} strokeWidth={2} />
          <line x1={30} y1={-10} x2={34} y2={-10} stroke={P.normal} strokeWidth={2} />
          <line x1={30} y1={8} x2={34} y2={8} stroke={P.normal} strokeWidth={2} />
          <text x={0} y={-4} textAnchor="middle" fill={P.normal} className="font-mono text-[9.5px] font-bold">
            m₁
          </text>
          <text x={0} y={10} textAnchor="middle" fill={P.blockText} className="font-mono text-[10.5px] font-semibold">
            {formatNumber(parameters.mass, 3)} kg
          </text>
        </g>

        {/* Air-track glider 2 */}
        <g transform={`translate(${x2}, ${trackY - 22})`}>
          <rect x={-30} y={-20} width={60} height={38} rx={3} fill={P.blockFill} stroke={P.perp} strokeWidth={2} />
          <line x1={-34} y1={-10} x2={-30} y2={-10} stroke={P.perp} strokeWidth={2} />
          <line x1={-34} y1={8} x2={-30} y2={8} stroke={P.perp} strokeWidth={2} />
          <text x={0} y={-4} textAnchor="middle" fill={P.perp} className="font-mono text-[9.5px] font-bold">
            m₂
          </text>
          <text x={0} y={10} textAnchor="middle" fill={P.blockText} className="font-mono text-[10.5px] font-semibold">
            {formatNumber(parameters.mass2, 3)} kg
          </text>
        </g>

        {vectors.map((v) =>
          renderVectorGeometry(
            v,
            activeVectorId === (v.forceId ?? v.id),
            () => setSelectedForceId(v.forceId ?? v.id),
            (h) => setHoveredForce(h ? (v.forceId ?? v.id) : null)
          )
        )}
        {renderResolvedLabels(
          vectors,
          obstacles,
          activeVectorId,
          showValues,
          P,
          (id) => setSelectedForceId(id),
          setHoveredForce
        )}

        {onUpdateParameter && isBefore && (
          <g
            data-testid="diagram-drag-handle"
            transform={`translate(${x1 + (parameters.initialVelocity >= 0 ? 1 : -1) * arrowLen(parameters.initialVelocity)}, ${trackY - 64})`}
            onPointerDown={(e) =>
              startHandleDrag(e, {
                kind: 'momentum_v1',
                originX: x1,
                originY: trackY - 64,
                vScale,
              })
            }
            className="cursor-ew-resize"
            role="slider"
            aria-label="Drag cart 1 velocity tip"
          >
            <circle r={14} fill="transparent" />
            <circle r={7} fill={P.normal} fillOpacity={0.2} stroke={P.normal} strokeWidth={1.75} />
            <circle r={2.5} fill={P.normal} />
          </g>
        )}

        <g transform="translate(22, 18)">
          <rect x={0} y={0} width={228} height={52} rx={4} fill={P.hudBg} stroke={P.hudBorder} />
          <text x={11} y={16} fill={P.hudMuted} className="font-mono text-[9.5px] uppercase tracking-wider">
            {isBefore ? 'Before Collision' : 'After Collision'}
          </text>
          <text x={11} y={32} fill={P.hudAccent} className="font-mono text-[11.5px] font-bold">
            {hideAnswerHud ? 'p_tot = ? kg·m/s' : `p_tot = ${formatNumber(pTotal, sigFigs)} kg·m/s`}
          </text>
          <text x={11} y={45} fill={P.hudText} className="font-mono text-[10px]">
            {hideAnswerHud
              ? 'v₁′ = ? · v₂′ = ?'
              : `v₁′ = ${formatNumber(v1f, sigFigs)} m/s · v₂′ = ${formatNumber(v2f, sigFigs)} m/s`}
          </text>
        </g>
      </g>
    );
  };

  const renderEnergyWork = () => {
    const groundY = 325;
    const h = Math.max(0, parameters.initialHeight);
    const elevationPx = h > 0 ? Math.max(48, Math.min(155, h * 11)) : 0;
    const dispPx = parameters.distance > 0 ? Math.min(180, parameters.distance * 9) : 0;
    const bx = 185 + simProgress * dispPx;
    const by = groundY - elevationPx - 24;
    const fVal = parameters.appliedForce;
    const fAngleRad = degToRad(parameters.forceAngle);
    const keVal = calculation.metrics.find((m) => m.id === 'ke')?.value ?? 0;
    const peVal = calculation.metrics.find((m) => m.id === 'pe')?.value ?? 0;
    const workVal = calculation.metrics.find((m) => m.id === 'work')?.value ?? 0;
    const eTotalVal = Math.max(1, keVal + peVal, Math.abs(workVal));

    const fLen = 68;
    const vectors: VectorSpec[] = [];
    if (showForces) {
      vectors.push({
        id: 'weight',
        x1: bx,
        y1: by,
        x2: bx,
        y2: Math.min(groundY - 6, by + 54),
        color: P.weight,
        label: 'mg',
        subLabel: `${formatNumber(parameters.mass * parameters.gravity, sigFigs)} N`,
        labelOffset: { dx: 24, dy: 4 },
      });
      if (Math.abs(parameters.initialVelocity) > 0.05) {
        vectors.push({
          id: 'v0',
          x1: bx,
          y1: by - 34,
          x2: bx + (parameters.initialVelocity >= 0 ? 1 : -1) * Math.max(36, Math.min(90, Math.abs(parameters.initialVelocity) * 4)),
          y2: by - 34,
          color: P.velocity,
          label: 'v',
          subLabel: `${formatNumber(parameters.initialVelocity, sigFigs)} m/s`,
          labelOffset: { dx: 0, dy: -16 },
        });
      }
      if (fVal > 0.1) {
        vectors.push({
          id: 'applied',
          x1: bx,
          y1: by,
          x2: bx + fLen * Math.cos(fAngleRad),
          y2: by - fLen * Math.sin(fAngleRad),
          color: P.applied,
          label: 'F',
          subLabel: `${formatNumber(fVal, sigFigs)} N`,
          labelOffset: { dx: 18, dy: -10 },
        });
      }
    }

    const obstacles: LayoutObstacle[] = [
      { x: 20, y: 18, width: 226, height: 58 },
      { x: bx - 30, y: by - 26, width: 60, height: 52 },
      { x: 545, y: 30, width: 150, height: 150 },
    ];

    const tipX = bx + fLen * Math.cos(fAngleRad);
    const tipY = by - fLen * Math.sin(fAngleRad);

    // Classic PhET / Halliday-Resnick Energy Bar Gauge
    const barMaxH = 88;
    const keBarH = Math.min(barMaxH, (keVal / eTotalVal) * barMaxH);
    const peBarH = Math.min(barMaxH, (peVal / eTotalVal) * barMaxH);
    const eTotBarH = Math.min(barMaxH, ((keVal + peVal) / eTotalVal) * barMaxH);

    return (
      <g>
        <rect x={55} y={groundY} width={455} height={14} fill="url(#pv-hatch)" />
        <line x1={55} y1={groundY} x2={510} y2={groundY} stroke={P.surfaceStroke} strokeWidth={2.2} />
        <text x={58} y={groundY - 6} fill={P.inkMuted} className="font-mono text-[9.5px]">
          Datum (h = 0)
        </text>

        {elevationPx > 0 && (
          <>
            <line x1={bx} y1={by + 24} x2={bx} y2={groundY} stroke={P.heightMarker} strokeDasharray="4 4" strokeWidth={1.4} />
            <text x={bx - 16} y={(by + 24 + groundY) / 2 + 4} textAnchor="end" fill={P.heightMarker} className="font-mono text-[10.5px] font-semibold">
              h = {formatNumber(h, 3)} m
            </text>
          </>
        )}
        {parameters.distance > 0 && (
          <g>
            <line x1={185} y1={groundY + 24} x2={185 + dispPx} y2={groundY + 24} stroke={P.normal} strokeWidth={1.4} />
            <line x1={185} y1={groundY + 19} x2={185} y2={groundY + 29} stroke={P.normal} strokeWidth={1.4} />
            <line x1={185 + dispPx} y1={groundY + 19} x2={185 + dispPx} y2={groundY + 29} stroke={P.normal} strokeWidth={1.4} />
            <text x={185 + dispPx / 2} y={groundY + 38} textAnchor="middle" fill={P.normal} className="font-mono text-[10.5px] font-semibold">
              d = {formatNumber(parameters.distance, sigFigs)} m
            </text>
          </g>
        )}

        <rect x={bx - 28} y={by - 24} width={56} height={48} rx={3} fill={P.blockFill} stroke={P.blockStroke} strokeWidth={2} />
        <circle cx={bx} cy={by} r={2.8} fill={P.ink} />
        <text x={bx} y={by - 9} textAnchor="middle" fill={P.blockText} className="font-mono text-[10.5px] font-semibold">
          {formatNumber(parameters.mass, 3)} kg
        </text>

        {vectors.map((v) =>
          renderVectorGeometry(
            v,
            activeVectorId === (v.forceId ?? v.id),
            () => setSelectedForceId(v.forceId ?? v.id),
            (h) => setHoveredForce(h ? (v.forceId ?? v.id) : null)
          )
        )}
        {renderResolvedLabels(
          vectors,
          obstacles,
          activeVectorId,
          showValues,
          P,
          (id) => setSelectedForceId(id),
          setHoveredForce
        )}

        {onUpdateParameter && fVal > 0.1 && (
          <g
            data-testid="diagram-drag-handle"
            transform={`translate(${tipX}, ${tipY})`}
            onPointerDown={(e) =>
              startHandleDrag(e, {
                kind: 'applied_force',
                originX: bx,
                originY: by,
                fScale: fLen / Math.max(1, fVal),
              })
            }
            className="cursor-move"
            role="slider"
            aria-label="Drag force vector tip to change force and angle"
          >
            <circle r={14} fill="transparent" />
            <circle r={7} fill={P.applied} fillOpacity={0.2} stroke={P.applied} strokeWidth={1.75} />
            <circle r={2.5} fill={P.applied} />
          </g>
        )}

        {/* Mechanical Energy Bar Chart (K | U | E_tot) */}
        {!hideAnswerHud && (
          <g transform="translate(556, 36)">
            <rect x={0} y={0} width={136} height={134} rx={4} fill={P.hudBg} stroke={P.hudBorder} />
            <text x={68} y={16} textAnchor="middle" fill={P.hudMuted} className="font-mono text-[9.5px] uppercase tracking-wider">
              Energy Bars
            </text>
            <line x1={16} y1={112} x2={120} y2={112} stroke={P.inkMuted} strokeWidth={1} />
            <rect x={24} y={112 - keBarH} width={20} height={Math.max(2, keBarH)} rx={1.5} fill={P.velocity} />
            <text x={34} y={125} textAnchor="middle" fill={P.velocity} className="font-mono text-[9.5px] font-bold">
              K
            </text>
            <rect x={58} y={112 - peBarH} width={20} height={Math.max(2, peBarH)} rx={1.5} fill={P.perp} />
            <text x={68} y={125} textAnchor="middle" fill={P.perp} className="font-mono text-[9.5px] font-bold">
              U
            </text>
            <rect x={92} y={112 - eTotBarH} width={20} height={Math.max(2, eTotBarH)} rx={1.5} fill={P.applied} />
            <text x={102} y={125} textAnchor="middle" fill={P.applied} className="font-mono text-[9.5px] font-bold">
              E
            </text>
          </g>
        )}

        <g transform="translate(22, 18)">
          <rect x={0} y={0} width={224} height={52} rx={4} fill={P.hudBg} stroke={P.hudBorder} />
          <text x={11} y={16} fill={P.hudMuted} className="font-mono text-[9.5px] uppercase tracking-wider">
            Energy &amp; Work
          </text>
          <text x={11} y={32} fill={P.hudAccent} className="font-mono text-[11px] font-bold">
            {hideAnswerHud
              ? 'KE = ? J · PE = ? J'
              : `K = ${formatNumber(keVal, sigFigs)} J · U = ${formatNumber(peVal, sigFigs)} J`}
          </text>
          <text x={11} y={45} fill={P.applied} className="font-mono text-[10px]">
            {hideAnswerHud ? 'W = ? J' : `W = ${formatNumber(workVal, sigFigs)} J`}
          </text>
        </g>
      </g>
    );
  };

  return (
    <div className="flex flex-col border border-slate-200 dark:border-slate-800/90 rounded-xl bg-white dark:bg-[#0B1220] overflow-hidden shadow-sm">
      {/* Scientific Simulation & Diagram Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-[#0F172A]/95">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500/20 dark:hover:bg-sky-500/30 text-white dark:text-sky-300 dark:border dark:border-sky-500/40 whitespace-nowrap transition-colors"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={handleStepSimulation}
            aria-label="Step simulation forward"
            title="Step forward"
            className="p-1.5 rounded text-xs border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-blue-700 dark:hover:text-sky-300 transition-colors"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleResetSimulation}
            aria-label="Reset simulation to t=0"
            title="Reset simulation (t = 0)"
            className="p-1.5 rounded text-xs border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-blue-700 dark:hover:text-sky-300 transition-colors"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={cycleSpeed}
            aria-label="Cycle simulation playback speed"
            title="Cycle playback speed"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded font-mono text-[11px] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            <Gauge className="w-3 h-3 text-blue-600 dark:text-sky-400" />
            <span>{speedMultiplier}×</span>
          </button>

          {parameters.modelType !== 'unsupported' && (
            <label className="flex items-center gap-2 ml-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="sr-only">Simulation progress</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={simProgress}
                onChange={(e) => {
                  setIsPlaying(false);
                  setSimProgress(Number(e.target.value));
                }}
                aria-label="Scrub simulation time"
                className="w-16 sm:w-24 physiview-slider bg-slate-200 dark:bg-slate-800"
              />
              <span className="font-mono text-[11px] text-blue-700 dark:text-sky-400 tabular-nums whitespace-nowrap">
                t={formatNumber(simProgress * simDurationSec, 3)}s
              </span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowForces((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border whitespace-nowrap transition-colors ${
              showForces
                ? 'bg-blue-50 dark:bg-slate-800 text-blue-700 dark:text-sky-300 border-blue-200 dark:border-sky-500/40'
                : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {showForces ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Forces</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComponents((v) => !v)}
            className={`px-2 py-1 rounded text-xs font-medium border whitespace-nowrap transition-colors ${
              showComponents
                ? 'bg-violet-50 dark:bg-slate-800 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/40'
                : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Vec ∥⊥
          </button>

          <button
            type="button"
            onClick={() => setShowAxes((v) => !v)}
            className={`px-2 py-1 rounded text-xs font-medium border whitespace-nowrap transition-colors ${
              showAxes
                ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Axes
          </button>

          <button
            type="button"
            onClick={() => setShowValues((v) => !v)}
            aria-pressed={showValues}
            title="Show numeric vector magnitudes on diagram"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border whitespace-nowrap transition-colors ${
              showValues
                ? 'bg-amber-50 dark:bg-slate-800 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40'
                : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Hash className="w-3 h-3" />
            <span>Values</span>
          </button>

          {isForceModel && (
            <button
              type="button"
              onClick={() => setShowBalance((v) => !v)}
              aria-pressed={showBalance}
              title="Toggle resultant ΣF vector balance readout"
              className={`px-2 py-1 rounded font-mono text-xs font-medium border whitespace-nowrap transition-colors ${
                showBalance
                  ? 'bg-emerald-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40'
                  : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              ΣF
            </button>
          )}

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out diagram"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 w-9 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in diagram"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset diagram view"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showBalance && isForceModel && !hideAnswerHud && netVectorSummary.count > 0 && (
        <div
          data-testid="sigma-f-balance"
          className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080E18] font-mono text-[11px] text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2 tabular-nums"
        >
          <span className="text-slate-500 dark:text-slate-400">
            Resultant Force Balance ({netVectorSummary.count} vectors)
          </span>
          <span>
            ΣFₓ = {formatNumber(netVectorSummary.fx, sigFigs)} N · ΣFᵧ = {formatNumber(netVectorSummary.fy, sigFigs)} N · |ΣF| = {formatNumber(netVectorSummary.mag, sigFigs)} N
          </span>
        </div>
      )}

      {/* SVG Interactive Exam-Style Drafting Canvas */}
      <div
        className={`relative w-full ${
          compact ? 'aspect-[16/10] min-h-[260px] max-h-[380px]' : 'aspect-[16/9] min-h-[290px] max-h-[460px]'
        } select-none`}
        style={{ backgroundColor: P.canvasBg }}
      >
        <svg
          ref={svgRef}
          data-testid="physics-diagram-svg"
          viewBox="0 0 720 400"
          className={`w-full h-full ${activeHandle ? 'cursor-crosshair' : isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onWheel={handleWheel}
          onClick={() => setSelectedForceId(null)}
        >
          <defs>
            <pattern id="physiview-grid" width="36" height="36" patternUnits="userSpaceOnUse">
              <path
                d="M 36 0 L 0 0 0 36"
                fill="none"
                stroke={P.gridStroke}
                strokeWidth="1"
              />
            </pattern>
            <pattern
              id="pv-hatch"
              width="8"
              height="8"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="8" stroke={P.hatchStroke} strokeWidth="1.2" />
            </pattern>
          </defs>
          <rect width="720" height="400" fill="url(#physiview-grid)" />
          <g transform={`translate(${360 + pan.x * zoom}, ${200 + pan.y * zoom}) scale(${zoom}) translate(-360, -200)`}>
            {renderScene()}
            {cursorCoords && !activeHandle && (
              <g pointerEvents="none" opacity={0.22}>
                <line
                  x1={cursorCoords.x}
                  y1={0}
                  x2={cursorCoords.x}
                  y2={400}
                  stroke={P.hudAccent}
                  strokeWidth={0.85}
                  strokeDasharray="3 4"
                />
                <line
                  x1={0}
                  y1={cursorCoords.y}
                  x2={720}
                  y2={cursorCoords.y}
                  stroke={P.hudAccent}
                  strokeWidth={0.85}
                  strokeDasharray="3 4"
                />
              </g>
            )}
          </g>
        </svg>

        <AnimatePresence>
          {dragReadout && (
            <motion.div
              key="drag-readout"
              initial={{ opacity: 0, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              className="pointer-events-none absolute top-3 right-3 rounded border border-blue-500/40 dark:border-sky-500/50 bg-white/95 dark:bg-slate-950/92 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 dark:text-sky-300 shadow-sm"
            >
              {dragReadout}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {selectedForce ? (
            <motion.div
              key={`inspector-${selectedForce.id}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm rounded-md border border-slate-300 dark:border-sky-500/40 bg-white/95 dark:bg-slate-950/92 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 shadow-sm"
            >
              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold text-blue-700 dark:text-sky-300">
                  {selectedForce.symbol} · {selectedForce.label}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatNumber(selectedForce.magnitude, sigFigs)}{' '}
                  {selectedForce.symbol.startsWith('v') ? 'm/s' : selectedForce.symbol.startsWith('a') ? 'm/s²' : 'N'}
                </span>
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-400 leading-snug">{selectedForce.description}</p>
            </motion.div>
          ) : (
            <motion.div
              key="diagram-hint-footer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 font-mono text-[10.5px] text-slate-500 dark:text-slate-400"
            >
              <div className="flex items-center gap-1.5">
                <Move className="w-3 h-3" />
                <span>
                  {onUpdateParameter
                    ? 'Drag handles · Hover vectors · Scroll zoom'
                    : 'Drag pan · Hover vectors · Scroll zoom'}
                </span>
              </div>
              {cursorCoords && (
                <span className="hidden sm:inline tabular-nums opacity-80">
                  ({cursorCoords.x}, {cursorCoords.y})
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
