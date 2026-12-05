import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Box,
  Cpu,
  Magnet,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CIRCUIT_PRESETS,
  solveCircuit,
  type CircuitComponent,
  type CircuitComponentKind,
  type CircuitPreset,
} from '../../physics/circuits';
import {
  computeFieldStreamlines,
  DEFAULT_ELECTRIC_CHARGES,
  evaluateElectrostaticAt,
  sampleElectricFieldGrid,
  simulateLorentzTrajectory,
  type PointCharge,
} from '../../physics/emFields';
import { formatScientificAxisTick } from '../../physics/graphHelpers';
import { formatNumber } from '../../physics/units';
import { playSound } from '../../services/sound';
import { Physics3DViewport } from '../three/Physics3DViewport';
import { TactileButton } from '../TactileButton';
import { InteractiveCard } from '../ui/DesignPrimitives';

type LabSection = 'circuits' | 'em';
type ChargeFlowConvention = 'conventional' | 'electron';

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

const NODE_PX = (gx: number, gy: number) => ({
  x: 100 + gx * 98,
  y: 55 + gy * 80,
});

export function ElectricityLabView() {
  const isDark = useDocumentDarkTheme();
  const [section, setSection] = useState<LabSection>('circuits');

  // --- CIRCUIT BUILDER STATE ---
  const [activePresetId, setActivePresetId] = useState<string>(CIRCUIT_PRESETS[0].id);
  const [nodes, setNodes] = useState(() => CIRCUIT_PRESETS[0].nodes);
  const [groundNodeId, setGroundNodeId] = useState(() => CIRCUIT_PRESETS[0].groundNodeId);
  const [components, setComponents] = useState<CircuitComponent[]>(() =>
    CIRCUIT_PRESETS[0].components.map((c) => ({ ...c }))
  );
  const [selectedCompId, setSelectedCompId] = useState<string>(CIRCUIT_PRESETS[0].components[0].id);
  const [flowMode, setFlowMode] = useState<ChargeFlowConvention>('conventional');
  const [showNodeVoltages, setShowNodeVoltages] = useState(true);
  const [rcElapsedSec, setRcElapsedSec] = useState<number>(0.15);
  const [rcPlaying, setRcPlaying] = useState(false);

  const circuitSolution = useMemo(
    () => solveCircuit(nodes, groundNodeId, components, rcElapsedSec),
    [nodes, groundNodeId, components, rcElapsedSec]
  );

  // RC transient playback
  useEffect(() => {
    if (!rcPlaying || !circuitSolution.rcInfo) return;
    const maxWindow = Math.max(0.05, circuitSolution.rcInfo.tauSec * 5);
    const id = window.setInterval(() => {
      setRcElapsedSec((cur) => {
        const next = cur + maxWindow / 50;
        return next > maxWindow ? 0 : Number(next.toFixed(4));
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [rcPlaying, circuitSolution.rcInfo]);

  const loadPreset = (preset: CircuitPreset) => {
    playSound('click');
    setActivePresetId(preset.id);
    setNodes(preset.nodes.map((n) => ({ ...n })));
    setGroundNodeId(preset.groundNodeId);
    setComponents(preset.components.map((c) => ({ ...c })));
    setSelectedCompId(preset.components[0]?.id ?? '');
    setRcPlaying(false);
    setRcElapsedSec(0.15);
  };

  const selectedComp = components.find((c) => c.id === selectedCompId) ?? components[0] ?? null;

  const updateComponent = (id: string, patch: Partial<CircuitComponent>) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  // --- E&M FIELDS & LORENTZ STATE ---
  const [emSubView, setEmSubView] = useState<'2d' | '3d'>('2d');
  const [charges, setCharges] = useState<PointCharge[]>(() =>
    DEFAULT_ELECTRIC_CHARGES.map((c) => ({ ...c }))
  );
  const [selectedChargeId, setSelectedChargeId] = useState<string>('q1');
  const [draggingChargeId, setDraggingChargeId] = useState<string | null>(null);
  const [showVectors, setShowVectors] = useState(true);
  const [showStreamlines, setShowStreamlines] = useState(true);
  const [showLorentz, setShowLorentz] = useState(true);
  const [bzTesla, setBzTesla] = useState(1.2);
  const [qOverM, setQOverM] = useState(1.4);
  const [v0Speed, setV0Speed] = useState(2.2);
  const [lorentzProgress, setLorentzProgress] = useState(0.55);
  const [lorentzPlaying, setLorentzPlaying] = useState(false);
  const [cursorFieldReadout, setCursorFieldReadout] = useState<{
    x: number;
    y: number;
    mag: number;
    potentialV: number;
  } | null>(null);
  const emSvgRef = useRef<SVGSVGElement | null>(null);

  const vectorGrid = useMemo(() => sampleElectricFieldGrid(charges), [charges]);
  const streamlines = useMemo(() => computeFieldStreamlines(charges), [charges]);
  const lorentzResult = useMemo(
    () =>
      simulateLorentzTrajectory({
        charges,
        bzTesla,
        qOverM,
        v0x: v0Speed,
        v0y: 0.4,
        startX: -2.6,
        startY: -0.6,
        durationSec: 4.5,
      }),
    [charges, bzTesla, qOverM, v0Speed]
  );

  useEffect(() => {
    if (!lorentzPlaying) return;
    const id = window.setInterval(() => {
      setLorentzProgress((p) => (p + 0.015 > 1 ? 0 : Number((p + 0.015).toFixed(3))));
    }, 45);
    return () => window.clearInterval(id);
  }, [lorentzPlaying]);

  const emPropsFor3D = useMemo(
    () => ({
      charges,
      streamlines,
      lorentzPoints: lorentzResult.points,
      bzTesla,
    }),
    [charges, streamlines, lorentzResult.points, bzTesla]
  );

  const selectedCharge = charges.find((c) => c.id === selectedChargeId) ?? charges[0] ?? null;

  const worldToSvgEm = (wx: number, wy: number) => ({
    sx: ((wx + 4) / 8) * 760,
    sy: ((2.5 - wy) / 5) * 440,
  });

  const svgToWorldEm = (clientX: number, clientY: number) => {
    const svg = emSvgRef.current;
    if (!svg) return { wx: 0, wy: 0 };
    const rect = svg.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    const wx = Math.max(-3.8, Math.min(3.8, nx * 8 - 4));
    const wy = Math.max(-2.3, Math.min(2.3, 2.5 - ny * 5));
    return { wx: Number(wx.toFixed(2)), wy: Number(wy.toFixed(2)) };
  };

  const lorentzSampleIdx = Math.min(
    lorentzResult.points.length - 1,
    Math.floor(lorentzProgress * Math.max(1, lorentzResult.points.length - 1))
  );
  const lorentzParticle = lorentzResult.points[lorentzSampleIdx] ?? lorentzResult.points[0];

  const nodeMap = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    nodes.forEach((n) => m.set(n.id, NODE_PX(n.x, n.y)));
    return m;
  }, [nodes]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header & Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-6 h-6 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              Electricity &amp; Fields Lab
            </h1>
            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Kirchhoff DC/RC circuit solver · 2D &amp; 3D Coulomb + Lorentz fields
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Electricity and Magnetism Labs"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/80 dark:bg-[#0D1420] border border-slate-200 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'circuits'}
            onClick={() => {
              playSound('click');
              setSection('circuits');
            }}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold whitespace-nowrap ${
              section === 'circuits'
                ? 'text-blue-700 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {section === 'circuits' && (
              <motion.span
                layoutId="lab-section-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 35 }}
                className="absolute inset-0 rounded-md bg-white dark:bg-[#131C2E] shadow-xs"
              />
            )}
            <Zap className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Circuit Builder</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'em'}
            onClick={() => {
              playSound('click');
              setSection('em');
            }}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold whitespace-nowrap ${
              section === 'em'
                ? 'text-violet-700 dark:text-violet-300'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {section === 'em' && (
              <motion.span
                layoutId="lab-section-pill"
                transition={{ type: 'spring', stiffness: 460, damping: 35 }}
                className="absolute inset-0 rounded-md bg-white dark:bg-[#131C2E] shadow-xs"
              />
            )}
            <Magnet className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">E &amp; B Fields (2D/3D)</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: CIRCUIT BUILDER & ANALYZER */}
      {section === 'circuits' && (
        <div className="space-y-5">
          {/* Preset strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {CIRCUIT_PRESETS.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <TactileButton
                    key={preset.id}
                    onClick={() => loadPreset(preset)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap ${
                      active
                        ? 'border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] text-slate-700 dark:text-slate-300 hover:border-blue-400'
                    }`}
                  >
                    {preset.name}
                  </TactileButton>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <TactileButton
                onClick={() => {
                  const preset = CIRCUIT_PRESETS.find((p) => p.id === activePresetId) ?? CIRCUIT_PRESETS[0];
                  loadPreset(preset);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-slate-700 dark:text-slate-200"
                title="Reset current circuit preset"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Preset</span>
              </TactileButton>
              <TactileButton
                onClick={() =>
                  setFlowMode((m) => (m === 'conventional' ? 'electron' : 'conventional'))
                }
                className="px-2.5 py-1.5 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-slate-700 dark:text-slate-200"
              >
                {flowMode === 'conventional' ? 'I: Conventional (+ → −)' : 'Flow: Electron (e⁻)'}
              </TactileButton>
              <TactileButton
                onClick={() => setShowNodeVoltages((v) => !v)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono border ${
                  showNodeVoltages
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-slate-600 dark:text-slate-300'
                }`}
              >
                {showNodeVoltages ? 'Node V: ON' : 'Node V: OFF'}
              </TactileButton>
            </div>
          </div>

          {circuitSolution.warnings.length > 0 && (
            <div
              role="alert"
              data-testid="circuit-warnings"
              className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-xs font-medium ${
                circuitSolution.hasShortCircuit
                  ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-200'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                {circuitSolution.warnings.map((w, idx) => (
                  <div key={idx}>{w}</div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Interactive Schematic Canvas */}
            <div className="lg:col-span-8 space-y-4">
              <div className="sci-panel rounded-xl overflow-hidden bg-slate-50 dark:bg-[#070B12]">
                <svg
                  viewBox="0 0 700 360"
                  className="w-full h-auto block select-none"
                  role="img"
                  aria-label="Interactive circuit schematic"
                >
                  {/* Subtle drafting dots */}
                  <defs>
                    <pattern id="circuitGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                      <circle
                        cx="10"
                        cy="10"
                        r="0.8"
                        fill={isDark ? 'rgba(148,163,184,0.18)' : 'rgba(30,64,175,0.12)'}
                      />
                    </pattern>
                    <radialGradient id="bulbGlow">
                      <stop offset="0%" stopColor="#FDE047" stopOpacity="0.9" />
                      <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="700" height="360" fill="url(#circuitGrid)" />

                  {/* Draw components */}
                  {components.map((comp) => {
                    const pA = nodeMap.get(comp.nodeA);
                    const pB = nodeMap.get(comp.nodeB);
                    if (!pA || !pB) return null;

                    // Offset parallel voltmeter slightly so it sits visibly beside its target
                    const isParallelMeter = comp.kind === 'voltmeter';
                    const offsetX = isParallelMeter ? 44 : 0;
                    const ax = pA.x + offsetX;
                    const ay = pA.y;
                    const bx = pB.x + offsetX;
                    const by = pB.y;
                    const mx = (ax + bx) / 2;
                    const my = (ay + by) / 2;
                    const dx = bx - ax;
                    const dy = by - ay;
                    const len = Math.max(1, Math.hypot(dx, dy));
                    const ux = dx / len;
                    const uy = dy / len;
                    const nx = -uy;
                    const ny = ux;
                    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

                    const sol = circuitSolution.components[comp.id];
                    const current = sol?.current ?? 0;
                    const absI = Math.abs(current);
                    const selected = selectedCompId === comp.id;
                    const wireStroke = isDark ? '#475569' : '#64748B';
                    const accentStroke = selected
                      ? isDark
                        ? '#22D3EE'
                        : '#0284C7'
                      : isDark
                        ? '#CBD5E1'
                        : '#1E293B';

                    // Uniform charge dot speed across branches proportional to current
                    const signedFlow =
                      (flowMode === 'conventional' ? 1 : -1) *
                      (comp.kind === 'battery' ? -current : current);
                    const flowSpeed = Math.sign(signedFlow) * Math.min(2.6, Math.max(0.22, absI * 0.45));
                    const dotCount = absI > 0.005 ? 4 : 0;

                    return (
                      <g
                        key={comp.id}
                        className="cursor-pointer"
                        onClick={() => {
                          if (comp.kind === 'switch') {
                            updateComponent(comp.id, { closed: !comp.closed });
                            playSound('click');
                          }
                          setSelectedCompId(comp.id);
                        }}
                      >
                        {/* Hit box */}
                        <line
                          x1={ax}
                          y1={ay}
                          x2={bx}
                          y2={by}
                          stroke="transparent"
                          strokeWidth="26"
                        />

                        {/* Parallel meter leads if offset */}
                        {isParallelMeter && (
                          <g stroke={wireStroke} strokeWidth="1.5" strokeDasharray="3 3">
                            <line x1={pA.x} y1={pA.y} x2={ax} y2={ay} />
                            <line x1={pB.x} y1={pB.y} x2={bx} y2={by} />
                          </g>
                        )}

                        {/* Connecting leads */}
                        <line
                          x1={ax}
                          y1={ay}
                          x2={mx - ux * 24}
                          y2={my - uy * 24}
                          stroke={selected ? '#06B6D4' : wireStroke}
                          strokeWidth={selected ? 2.8 : 2.2}
                        />
                        <line
                          x1={mx + ux * 24}
                          y1={my + uy * 24}
                          x2={bx}
                          y2={by}
                          stroke={selected ? '#06B6D4' : wireStroke}
                          strokeWidth={selected ? 2.8 : 2.2}
                        />

                        {/* Wire middle bridge */}
                        {comp.kind === 'wire' && (
                          <line
                            x1={mx - ux * 25}
                            y1={my - uy * 25}
                            x2={mx + ux * 25}
                            y2={my + uy * 25}
                            stroke={selected ? '#06B6D4' : wireStroke}
                            strokeWidth={selected ? 2.8 : 2.2}
                          />
                        )}

                        {/* Battery symbol */}
                        {comp.kind === 'battery' && (
                          <g transform={`translate(${mx},${my}) rotate(${angleDeg})`}>
                            <line x1="-6" y1="-16" x2="-6" y2="16" stroke="#F59E0B" strokeWidth="3.2" />
                            <line x1="6" y1="-9" x2="6" y2="9" stroke={accentStroke} strokeWidth="2.4" />
                            <text x="-15" y="-12" fontSize="11" fontWeight="700" fill="#F59E0B">
                              +
                            </text>
                          </g>
                        )}

                        {/* Resistor / Rheostat zigzag */}
                        {(comp.kind === 'resistor' || comp.kind === 'rheostat') && (
                          <g transform={`translate(${mx},${my}) rotate(${angleDeg})`}>
                            <path
                              d="M -24 0 L -18 -9 L -11 9 L -4 -9 L 3 9 L 10 -9 L 17 9 L 24 0"
                              fill="none"
                              stroke={accentStroke}
                              strokeWidth="2.3"
                              strokeLinejoin="round"
                            />
                            {comp.kind === 'rheostat' && (
                              <path
                                d="M -12 14 L 12 -14 M 6 -14 L 12 -14 L 12 -8"
                                fill="none"
                                stroke="#06B6D4"
                                strokeWidth="2"
                              />
                            )}
                          </g>
                        )}

                        {/* Bulb with physical radial brightness */}
                        {comp.kind === 'bulb' && (
                          <g transform={`translate(${mx},${my})`}>
                            {(sol?.brightness ?? 0) > 0.01 && (
                              <circle
                                r={18 + (sol?.brightness ?? 0) * 26}
                                fill="url(#bulbGlow)"
                                opacity={0.35 + (sol?.brightness ?? 0) * 0.65}
                              />
                            )}
                            <circle
                              r="16"
                              fill={isDark ? '#0D1420' : '#FFFFFF'}
                              stroke={(sol?.brightness ?? 0) > 0.05 ? '#F59E0B' : accentStroke}
                              strokeWidth="2.2"
                            />
                            <path
                              d="M -8 4 Q -3 -8 0 0 Q 3 8 8 -4"
                              fill="none"
                              stroke={(sol?.brightness ?? 0) > 0.05 ? '#FBBF24' : accentStroke}
                              strokeWidth="2"
                            />
                          </g>
                        )}

                        {/* Switch (clickable blade) */}
                        {comp.kind === 'switch' && (
                          <g transform={`translate(${mx},${my}) rotate(${angleDeg})`}>
                            <circle cx="-18" cy="0" r="3.2" fill={accentStroke} />
                            <circle cx="18" cy="0" r="3.2" fill={accentStroke} />
                            <line
                              x1="-18"
                              y1="0"
                              x2={comp.closed ? 18 : 14}
                              y2={comp.closed ? 0 : -18}
                              stroke={comp.closed ? '#10B981' : '#EF4444'}
                              strokeWidth="2.6"
                              strokeLinecap="round"
                            />
                          </g>
                        )}

                        {/* Capacitor */}
                        {comp.kind === 'capacitor' && (
                          <g transform={`translate(${mx},${my}) rotate(${angleDeg})`}>
                            <line x1="-5" y1="-15" x2="-5" y2="15" stroke="#8B5CF6" strokeWidth="3" />
                            <line x1="5" y1="-15" x2="5" y2="15" stroke="#8B5CF6" strokeWidth="3" />
                          </g>
                        )}

                        {/* Ammeter & Voltmeter badges */}
                        {(comp.kind === 'ammeter' || comp.kind === 'voltmeter') && (
                          <g transform={`translate(${mx},${my})`}>
                            <circle
                              r="16"
                              fill={isDark ? '#0D1420' : '#FFFFFF'}
                              stroke={comp.kind === 'ammeter' ? '#06B6D4' : '#8B5CF6'}
                              strokeWidth="2.2"
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize="12"
                              fontWeight="700"
                              fontFamily="JetBrains Mono, monospace"
                              fill={comp.kind === 'ammeter' ? '#06B6D4' : '#8B5CF6'}
                            >
                              {comp.kind === 'ammeter' ? 'A' : 'V'}
                            </text>
                          </g>
                        )}

                        {/* Animated Uniform Charge Flow Dots (CSS compositor-driven, zero JS re-renders) */}
                        {dotCount > 0 && (
                          <line
                            x1={ax}
                            y1={ay}
                            x2={bx}
                            y2={by}
                            stroke={flowMode === 'conventional' ? '#F59E0B' : '#38BDF8'}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray="0.1 23.9"
                            pointerEvents="none"
                            style={{
                              animation: `pv-dash-flow ${(1.35 / Math.max(0.25, Math.abs(flowSpeed))).toFixed(2)}s linear infinite ${flowSpeed < 0 ? 'reverse' : 'normal'}`,
                            }}
                          />
                        )}

                        {/* Concise Component Label & Live Value (offset cleanly clear of vertical & horizontal symbols) */}
                        {comp.kind !== 'wire' && (() => {
                          const isVertical = Math.abs(dy) > Math.abs(dx);
                          const isLeftEdge = isVertical && ax <= 240;
                          const labelX = isVertical
                            ? ax + (isLeftEdge ? -26 : 26)
                            : mx;
                          const labelY = isVertical
                            ? my + 4
                            : my - 24;
                          const anchor = isVertical
                            ? isLeftEdge
                              ? 'end'
                              : 'start'
                            : 'middle';
                          return (
                            <text
                              x={labelX}
                              y={labelY}
                              textAnchor={anchor}
                              fontSize="11"
                              fontFamily="JetBrains Mono, monospace"
                              fill={isDark ? '#E2E8F0' : '#1E293B'}
                              fontWeight="600"
                            >
                              {comp.label}:{' '}
                              {comp.kind === 'battery'
                                ? `${comp.voltage ?? 12}V`
                                : comp.kind === 'resistor' || comp.kind === 'rheostat' || comp.kind === 'bulb'
                                  ? `${comp.resistance ?? 10}Ω`
                                  : comp.kind === 'capacitor'
                                    ? `${comp.capacitanceUf ?? 1000}μF`
                                    : comp.kind === 'switch'
                                      ? comp.closed
                                        ? 'CLOSED'
                                        : 'OPEN'
                                      : comp.kind === 'ammeter'
                                        ? `${formatNumber(absI, 3)}A`
                                        : `${formatNumber(Math.abs(sol?.voltageDrop ?? 0), 3)}V`}
                            </text>
                          );
                        })()}
                      </g>
                    );
                  })}

                  {/* Circuit Junction Nodes */}
                  {nodes.map((node) => {
                    const p = NODE_PX(node.x, node.y);
                    const rawV = circuitSolution.nodeVoltages[node.id] ?? 0;
                    const v = Math.abs(rawV) < 1e-3 ? 0 : rawV;
                    const isGnd = node.id === groundNodeId;
                    return (
                      <g key={node.id}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isGnd ? 5.5 : 4.5}
                          fill={isGnd ? '#10B981' : isDark ? '#38BDF8' : '#1D4ED8'}
                        />
                        {showNodeVoltages && (
                          <text
                            x={p.x}
                            y={p.y + (node.y === 1 ? -14 : 18)}
                            textAnchor="middle"
                            fontSize="10"
                            fontFamily="JetBrains Mono, monospace"
                            fill={isGnd ? '#10B981' : isDark ? '#7DD3FC' : '#1D4ED8'}
                          >
                            {isGnd ? '0V GND' : `${formatNumber(v, 3)}V`}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Instrument Telemetry Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <InteractiveCard className="sci-panel rounded-xl p-3">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Source Current I₀
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-cyan-700 dark:text-cyan-400">
                    {formatNumber(circuitSolution.totalSourceCurrent, 3)} A
                  </div>
                </InteractiveCard>
                <InteractiveCard className="sci-panel rounded-xl p-3">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Equivalent R_eq
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                    {circuitSolution.equivalentResistance !== null
                      ? `${formatNumber(circuitSolution.equivalentResistance, 3)} Ω`
                      : 'Open / ∞'}
                  </div>
                </InteractiveCard>
                <InteractiveCard className="sci-panel rounded-xl p-3">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Total Power P
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
                    {formatNumber(circuitSolution.totalSourcePower, 3)} W
                  </div>
                </InteractiveCard>
                <InteractiveCard className="sci-panel rounded-xl p-3">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Selected ΔV / I
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-violet-700 dark:text-violet-400 truncate">
                    {selectedComp && circuitSolution.components[selectedComp.id]
                      ? `${formatNumber(Math.abs(circuitSolution.components[selectedComp.id].voltageDrop), 3)}V · ${formatNumber(Math.abs(circuitSolution.components[selectedComp.id].current), 3)}A`
                      : '—'}
                  </div>
                </InteractiveCard>
              </div>

              {/* RC Capacitor Transient Chart when Capacitor Present */}
              {circuitSolution.rcInfo && (
                <div className="sci-panel rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                        RC Charging Transient Curve
                      </h2>
                      <div className="font-mono text-[11px] text-violet-600 dark:text-violet-400">
                        τ = R_th·C = {formatNumber(circuitSolution.rcInfo.tauSec, 3)} s · V_∞ ={' '}
                        {formatNumber(circuitSolution.rcInfo.vSteady, 3)} V
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <TactileButton
                        onClick={() => setRcPlaying((p) => !p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white"
                      >
                        {rcPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{rcPlaying ? 'Pause' : 'Charge'}</span>
                      </TactileButton>
                      <TactileButton
                        onClick={() => {
                          setRcPlaying(false);
                          setRcElapsedSec(0);
                        }}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </TactileButton>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      t = {formatNumber(rcElapsedSec, 3)} s
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.05, circuitSolution.rcInfo.tauSec * 5)}
                      step={Math.max(0.001, (circuitSolution.rcInfo.tauSec * 5) / 100)}
                      value={rcElapsedSec}
                      aria-label="RC elapsed time t"
                      onChange={(e) => {
                        setRcPlaying(false);
                        setRcElapsedSec(Number(e.target.value));
                      }}
                      className="w-full physiview-slider"
                      style={{
                        background: `linear-gradient(to right, var(--slider-accent) ${Math.min(100, (rcElapsedSec / Math.max(0.05, circuitSolution.rcInfo.tauSec * 5)) * 100)}%, var(--slider-track) ${Math.min(100, (rcElapsedSec / Math.max(0.05, circuitSolution.rcInfo.tauSec * 5)) * 100)}%)`,
                      }}
                    />
                  </div>

                  <div className="h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={circuitSolution.rcInfo.series}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={isDark ? 'rgba(148,163,184,0.14)' : 'rgba(30,64,175,0.08)'}
                        />
                        <XAxis
                          dataKey="t"
                          tickFormatter={(v) => `${formatScientificAxisTick(v)}s`}
                          tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#475569' }}
                        />
                        <YAxis
                          tickFormatter={(v) => `${formatScientificAxisTick(v)}V`}
                          tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#475569' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                            borderColor: isDark ? '#1E293B' : '#CBD5E1',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="vc"
                          name="Capacitor Vc (V)"
                          stroke="#8B5CF6"
                          fill="rgba(139, 92, 246, 0.18)"
                          strokeWidth={2.2}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

            {/* Right Circuit Component Inspector */}
            <aside className="lg:col-span-4 sci-panel rounded-xl p-4 space-y-4">
              <div className="pb-2.5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Component Inspector
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Click any schematic element or choose below to tune or swap
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {components
                  .filter((c) => c.kind !== 'wire')
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCompId(c.id)}
                      className={`px-2.5 py-1 rounded text-xs font-mono border ${
                        selectedComp?.id === c.id
                          ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 font-semibold'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
              </div>

              {selectedComp && (
                <div className="space-y-4 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {selectedComp.label} ({selectedComp.kind})
                    </span>
                    <span className="font-mono text-cyan-700 dark:text-cyan-400">
                      P = {formatNumber(Math.abs(circuitSolution.components[selectedComp.id]?.power ?? 0), 3)} W
                    </span>
                  </div>

                  {selectedComp.kind !== 'battery' && (
                    <div>
                      <label
                        htmlFor="circuit-swap-kind"
                        className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                      >
                        Slot Component Type
                      </label>
                      <select
                        id="circuit-swap-kind"
                        value={selectedComp.kind}
                        onChange={(e) => {
                          const nextKind = e.target.value as CircuitComponentKind;
                          updateComponent(selectedComp.id, {
                            kind: nextKind,
                            resistance:
                              nextKind === 'resistor' || nextKind === 'rheostat' || nextKind === 'bulb'
                                ? selectedComp.resistance ?? 12
                                : undefined,
                            capacitanceUf: nextKind === 'capacitor' ? selectedComp.capacitanceUf ?? 1500 : undefined,
                            closed: nextKind === 'switch' ? true : undefined,
                          });
                        }}
                        className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111C] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="resistor">Resistor (Ω)</option>
                        <option value="rheostat">Variable Rheostat (Ω)</option>
                        <option value="bulb">Incandescent Bulb (Ω)</option>
                        <option value="switch">Toggle Switch</option>
                        <option value="capacitor">Capacitor (μF)</option>
                        <option value="ammeter">Series Ammeter (A)</option>
                        <option value="wire">Ideal Wire</option>
                      </select>
                    </div>
                  )}

                  {selectedComp.kind === 'battery' && (() => {
                    const v = selectedComp.voltage ?? 12;
                    const pct = Math.max(0, Math.min(100, ((v - 1) / 23) * 100));
                    return (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span>EMF Voltage (V)</span>
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                            {v} V
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={24}
                          step={0.5}
                          value={v}
                          onChange={(e) => updateComponent(selectedComp.id, { voltage: Number(e.target.value) })}
                          className="w-full physiview-slider"
                          style={{
                            background: `linear-gradient(to right, var(--slider-accent) ${pct}%, var(--slider-track) ${pct}%)`,
                          }}
                        />
                      </div>
                    );
                  })()}

                  {(selectedComp.kind === 'resistor' ||
                    selectedComp.kind === 'rheostat' ||
                    selectedComp.kind === 'bulb') && (() => {
                    const r = selectedComp.resistance ?? 12;
                    const pct = Math.max(0, Math.min(100, ((r - 1) / 199) * 100));
                    return (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span>Resistance (R)</span>
                          <span className="font-mono font-bold text-blue-700 dark:text-sky-400">
                            {r} Ω
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={200}
                          step={1}
                          value={r}
                          onChange={(e) =>
                            updateComponent(selectedComp.id, { resistance: Number(e.target.value) })
                          }
                          className="w-full physiview-slider"
                          style={{
                            background: `linear-gradient(to right, var(--slider-accent) ${pct}%, var(--slider-track) ${pct}%)`,
                          }}
                        />
                      </div>
                    );
                  })()}

                  {selectedComp.kind === 'capacitor' && (() => {
                    const c = selectedComp.capacitanceUf ?? 1500;
                    const pct = Math.max(0, Math.min(100, ((c - 100) / 4900) * 100));
                    return (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span>Capacitance (C)</span>
                          <span className="font-mono font-bold text-violet-700 dark:text-violet-400">
                            {c} μF
                          </span>
                        </div>
                        <input
                          type="range"
                          min={100}
                          max={5000}
                          step={100}
                          value={c}
                          onChange={(e) =>
                            updateComponent(selectedComp.id, { capacitanceUf: Number(e.target.value) })
                          }
                          className="w-full physiview-slider"
                          style={{
                            background: `linear-gradient(to right, var(--slider-accent) ${pct}%, var(--slider-track) ${pct}%)`,
                          }}
                        />
                      </div>
                    );
                  })()}

                  {selectedComp.kind === 'switch' && (
                    <TactileButton
                      onClick={() => updateComponent(selectedComp.id, { closed: !selectedComp.closed })}
                      className={`w-full py-2 rounded-md text-xs font-semibold border ${
                        selectedComp.closed
                          ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'border-rose-500/50 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {selectedComp.closed ? 'Switch is CLOSED — Click to Open' : 'Switch is OPEN — Click to Close'}
                    </TactileButton>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 leading-relaxed">
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Power Balance</span>
                  <span>
                    ΣP_loads ={' '}
                    {formatNumber(
                      Object.values(circuitSolution.components)
                        .filter((c) => c.kind !== 'battery')
                        .reduce((acc, c) => acc + Math.max(0, c.power), 0),
                      3
                    )}{' '}
                    W
                  </span>
                </div>
                <p>
                  Notice: Current dots move at identical spacing &amp; speed before and after series loads—charge is conserved, only electric potential drops.
                </p>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* SECTION 2: ELECTRIC & MAGNETIC FIELDS (2D + 3D) */}
      {section === 'em' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <TactileButton
                onClick={() => setEmSubView('2d')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
                  emSubView === '2d'
                    ? 'border-violet-600 dark:border-violet-400 bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] text-slate-600 dark:text-slate-300'
                }`}
              >
                2D Interactive Canvas
              </TactileButton>
              <TactileButton
                onClick={() => setEmSubView('3d')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border ${
                  emSubView === '3d'
                    ? 'border-cyan-600 dark:border-cyan-400 bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] text-slate-600 dark:text-slate-300'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D Field &amp; Cyclotron Rig</span>
              </TactileButton>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <TactileButton
                onClick={() => {
                  const id = `q${Date.now().toString().slice(-3)}`;
                  setCharges((prev) => [
                    ...prev,
                    { id, x: 0, y: prev.length % 2 === 0 ? 1.1 : -1.1, qMicroC: prev.length % 2 === 0 ? 3 : -3 },
                  ]);
                  setSelectedChargeId(id);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-slate-700 dark:text-slate-200"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Charge</span>
              </TactileButton>
              <TactileButton
                onClick={() => {
                  setCharges(DEFAULT_ELECTRIC_CHARGES.map((c) => ({ ...c })));
                  setSelectedChargeId('q1');
                  setBzTesla(1.2);
                  setQOverM(1.4);
                  setV0Speed(2.2);
                  setLorentzProgress(0.55);
                  setLorentzPlaying(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Lab</span>
              </TactileButton>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-4">
              {emSubView === '3d' ? (
                <Physics3DViewport
                  mode="em"
                  emProps={emPropsFor3D}
                  heightClass="h-[440px]"
                />
              ) : (
                <div className="sci-panel rounded-xl overflow-hidden bg-slate-50 dark:bg-[#070B12] relative">
                  <svg
                    ref={emSvgRef}
                    viewBox="0 0 760 440"
                    className="w-full h-auto block select-none touch-none"
                    onPointerMove={(e) => {
                      const { wx, wy } = svgToWorldEm(e.clientX, e.clientY);
                      if (draggingChargeId) {
                        setCharges((prev) =>
                          prev.map((c) => (c.id === draggingChargeId ? { ...c, x: wx, y: wy } : c))
                        );
                      }
                      const sample = evaluateElectrostaticAt(wx, wy, charges);
                      setCursorFieldReadout({
                        x: wx,
                        y: wy,
                        mag: sample.magnitude,
                        potentialV: sample.potentialV,
                      });
                    }}
                    onPointerUp={() => setDraggingChargeId(null)}
                    onPointerLeave={() => {
                      setDraggingChargeId(null);
                      setCursorFieldReadout(null);
                    }}
                  >
                    <defs>
                      <marker
                        id="emVecArrow"
                        markerWidth="6"
                        markerHeight="6"
                        refX="5"
                        refY="3"
                        orient="auto"
                      >
                        <path d="M 0 1 L 6 3 L 0 5 z" fill={isDark ? '#38BDF8' : '#2563EB'} />
                      </marker>
                    </defs>

                    {/* Coordinate axes */}
                    <line
                      x1="0"
                      y1="220"
                      x2="760"
                      y2="220"
                      stroke={isDark ? 'rgba(148,163,184,0.18)' : 'rgba(30,64,175,0.12)'}
                      strokeDasharray="4 4"
                    />
                    <line
                      x1="380"
                      y1="0"
                      x2="380"
                      y2="440"
                      stroke={isDark ? 'rgba(148,163,184,0.18)' : 'rgba(30,64,175,0.12)'}
                      strokeDasharray="4 4"
                    />

                    {/* Uniform B_z field symbols */}
                    {showLorentz && Math.abs(bzTesla) > 0.05 && (
                      <g opacity="0.4" fontSize="11" fontFamily="JetBrains Mono, monospace">
                        {[-2.8, -1.4, 0, 1.4, 2.8].map((bx) =>
                          [-1.5, 0, 1.5].map((by) => {
                            const { sx, sy } = worldToSvgEm(bx, by);
                            return (
                              <text
                                key={`b-${bx}-${by}`}
                                x={sx}
                                y={sy}
                                textAnchor="middle"
                                fill="#06B6D4"
                              >
                                {bzTesla > 0 ? '⊙' : '⊗'}
                              </text>
                            );
                          })
                        )}
                      </g>
                    )}

                    {/* Streamlines */}
                    {showStreamlines &&
                      streamlines.map((pts, i) => {
                        const d = pts
                          .map((pt, j) => {
                            const { sx, sy } = worldToSvgEm(pt.x, pt.y);
                            return `${j === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
                          })
                          .join(' ');
                        return (
                          <path
                            key={`sl-${i}`}
                            d={d}
                            fill="none"
                            stroke={isDark ? 'rgba(167,139,250,0.55)' : 'rgba(109,40,217,0.45)'}
                            strokeWidth="1.4"
                          />
                        );
                      })}

                    {/* E-field grid vectors */}
                    {showVectors &&
                      vectorGrid.map((v, i) => {
                        if (v.magnitude < 1e-2) return null;
                        const { sx, sy } = worldToSvgEm(v.x, v.y);
                        const len = Math.min(24, Math.max(8, Math.log10(1 + v.magnitude) * 4));
                        const ux = v.ex / v.magnitude;
                        const uy = v.ey / v.magnitude;
                        return (
                          <line
                            key={`vec-${i}`}
                            x1={sx - ux * (len * 0.4)}
                            y1={sy + uy * (len * 0.4)}
                            x2={sx + ux * (len * 0.6)}
                            y2={sy - uy * (len * 0.6)}
                            stroke={isDark ? 'rgba(56,189,248,0.72)' : 'rgba(29,78,216,0.72)'}
                            strokeWidth="1.4"
                            markerEnd="url(#emVecArrow)"
                          />
                        );
                      })}

                    {/* Lorentz Force Trajectory + Live Particle */}
                    {showLorentz && lorentzResult.points.length > 1 && (
                      <g>
                        <path
                          d={lorentzResult.points
                            .map((pt, j) => {
                              const { sx, sy } = worldToSvgEm(pt.x, pt.y);
                              return `${j === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
                            })
                            .join(' ')}
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth="2.2"
                          strokeDasharray="5 3"
                        />
                        {(() => {
                          const { sx, sy } = worldToSvgEm(lorentzParticle.x, lorentzParticle.y);
                          return (
                            <g transform={`translate(${sx},${sy})`}>
                              <circle r="8" fill="rgba(245,158,11,0.28)" />
                              <circle r="4.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
                            </g>
                          );
                        })()}
                      </g>
                    )}

                    {/* Draggable Point Charges */}
                    {charges.map((ch) => {
                      const { sx, sy } = worldToSvgEm(ch.x, ch.y);
                      const isPos = ch.qMicroC >= 0;
                      const selected = selectedCharge?.id === ch.id;
                      return (
                        <g
                          key={ch.id}
                          transform={`translate(${sx},${sy})`}
                          className="cursor-grab active:cursor-grabbing"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedChargeId(ch.id);
                            setDraggingChargeId(ch.id);
                          }}
                        >
                          {selected && (
                            <circle
                              r="22"
                              fill="none"
                              stroke="#06B6D4"
                              strokeWidth="1.8"
                              strokeDasharray="3 2"
                            />
                          )}
                          <circle
                            r="15"
                            fill={isPos ? '#F97316' : '#0EA5E9'}
                            stroke="#FFFFFF"
                            strokeWidth="2"
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="12"
                            fontWeight="700"
                            fill="#FFFFFF"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {isPos ? '+' : '−'}
                          </text>
                          <text
                            y="26"
                            textAnchor="middle"
                            fontSize="10"
                            fontFamily="JetBrains Mono, monospace"
                            fill={isDark ? '#E2E8F0' : '#1E293B'}
                            fontWeight="600"
                          >
                            {ch.qMicroC > 0 ? `+${ch.qMicroC}` : ch.qMicroC} μC
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Cursor Probe HUD */}
                  <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    <span>
                      {cursorFieldReadout
                        ? `Probe (${cursorFieldReadout.x}, ${cursorFieldReadout.y}) m · |E| = ${formatScientificAxisTick(cursorFieldReadout.mag)} N/C · V = ${formatScientificAxisTick(cursorFieldReadout.potentialV)} V`
                        : 'Drag charges directly on the plane or hover to probe |E| and V'}
                    </span>
                    <span className="text-amber-600 dark:text-amber-400">
                      {lorentzResult.cyclotronRadius !== null
                        ? `r_c ≈ ${formatNumber(lorentzResult.cyclotronRadius, 3)} m · f_c = ${formatNumber(lorentzResult.cyclotronFreq, 3)} Hz`
                        : 'Linear E-drift (B_z ≈ 0)'}
                    </span>
                  </div>
                </div>
              )}

              {/* Layer toggles + Lorentz playback */}
              <div className="sci-panel rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: 'E-Vectors', state: showVectors, toggle: () => setShowVectors((v) => !v) },
                    { label: 'Streamlines', state: showStreamlines, toggle: () => setShowStreamlines((v) => !v) },
                    { label: 'Lorentz F = q(E+v×B)', state: showLorentz, toggle: () => setShowLorentz((v) => !v) },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.toggle}
                      className={`px-2.5 py-1 rounded text-xs font-mono border ${
                        item.state
                          ? 'border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-sky-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {emSubView === '2d' && showLorentz && (
                  <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs">
                    <TactileButton
                      onClick={() => setLorentzPlaying((p) => !p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white shrink-0"
                    >
                      {lorentzPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{lorentzPlaying ? 'Pause' : 'Fire q'}</span>
                    </TactileButton>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={lorentzProgress}
                      aria-label="Lorentz trajectory scrubber"
                      onChange={(e) => {
                        setLorentzPlaying(false);
                        setLorentzProgress(Number(e.target.value));
                      }}
                      className="w-full physiview-slider"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right E&M Controls */}
            <aside className="lg:col-span-4 sci-panel rounded-xl p-4 space-y-4">
              <div className="pb-2.5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Field Parameters
                </h2>
              </div>

              {selectedCharge && (
                <div className="space-y-2.5 p-3 rounded-lg bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                      Charge {selectedCharge.id.toUpperCase()}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-orange-600 dark:text-orange-400 font-bold">
                        {selectedCharge.qMicroC > 0 ? `+${selectedCharge.qMicroC}` : selectedCharge.qMicroC} μC
                      </span>
                      {charges.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = charges.filter((c) => c.id !== selectedCharge.id);
                            setCharges(next);
                            setSelectedChargeId(next[0]?.id ?? '');
                          }}
                          aria-label="Remove charge"
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={-10}
                    max={10}
                    step={0.5}
                    value={selectedCharge.qMicroC}
                    onChange={(e) =>
                      setCharges((prev) =>
                        prev.map((c) =>
                          c.id === selectedCharge.id ? { ...c, qMicroC: Number(e.target.value) } : c
                        )
                      )
                    }
                    className="w-full physiview-slider"
                  />
                </div>
              )}

              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Magnetic Field B_z</span>
                    <span className="font-mono font-bold text-cyan-700 dark:text-cyan-400">
                      {bzTesla.toFixed(2)} T
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-3}
                    max={3}
                    step={0.1}
                    value={bzTesla}
                    onChange={(e) => setBzTesla(Number(e.target.value))}
                    className="w-full physiview-slider"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Charge-to-Mass q/m</span>
                    <span className="font-mono font-bold text-violet-700 dark:text-violet-400">
                      {qOverM.toFixed(1)} C/kg
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-3}
                    max={3}
                    step={0.2}
                    value={qOverM}
                    onChange={(e) => setQOverM(Number(e.target.value))}
                    className="w-full physiview-slider"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Launch Speed v₀</span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      {v0Speed.toFixed(1)} m/s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5}
                    step={0.1}
                    value={v0Speed}
                    onChange={(e) => setV0Speed(Number(e.target.value))}
                    className="w-full physiview-slider"
                  />
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
