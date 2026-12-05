import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Play, RotateCcw, ZoomIn } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatScientificAxisTick,
  sliceSeriesWindow,
} from '../../physics/graphHelpers';
import type { PhysicsCalculationResult } from '../../physics/types';
import { formatNumber } from '../../physics/units';
import { playSound } from '../../services/sound';

interface GraphTabProps {
  calculation: PhysicsCalculationResult;
  baselineCalculation?: PhysicsCalculationResult | null;
  compareBaseline?: boolean;
}

type GraphMode = 'motion' | 'trajectory' | 'energy' | 'phase' | 'sweep';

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

export function GraphTab({
  calculation,
  baselineCalculation,
  compareBaseline = false,
}: GraphTabProps) {
  const isDark = useDocumentDarkTheme();
  const hasTrajectory = calculation.trajectory.length > 0;
  const [mode, setMode] = useState<GraphMode>(hasTrajectory ? 'trajectory' : 'motion');

  const activeMode: GraphMode =
    mode === 'trajectory' && !hasTrajectory ? 'motion' : mode;

  // Series visibility toggles (Motion & Energy)
  const [visibleMotion, setVisibleMotion] = useState({
    position: true,
    velocity: true,
    acceleration: true,
  });
  const [visibleEnergy, setVisibleEnergy] = useState({
    kinetic: true,
    potential: true,
    total: true,
  });

  // Domain zoom window fractions [0..1]
  const [zoomStart, setZoomStart] = useState(0);
  const [zoomEnd, setZoomEnd] = useState(1);

  // Progressive curve trace replay (1 = full curve immediately on slider drags)
  const [traceFraction, setTraceFraction] = useState(1);
  const [isTracing, setIsTracing] = useState(false);

  useEffect(() => {
    if (!isTracing) return;
    const id = window.setInterval(() => {
      setTraceFraction((f) => {
        if (f + 0.05 >= 1) {
          setIsTracing(false);
          return 1;
        }
        return Number((f + 0.05).toFixed(2));
      });
    }, 38);
    return () => window.clearInterval(id);
  }, [isTracing]);

  const startTraceReplay = () => {
    playSound('simStart');
    setTraceFraction(0.08);
    setIsTracing(true);
  };

  const zoomedTrajectory = useMemo(() => {
    const windowed = sliceSeriesWindow(calculation.trajectory, zoomStart, zoomEnd);
    if (traceFraction >= 1) return windowed;
    return windowed.slice(0, Math.max(2, Math.ceil(windowed.length * traceFraction)));
  }, [calculation.trajectory, zoomStart, zoomEnd, traceFraction]);

  const zoomedTimeSeries = useMemo(() => {
    const windowed = sliceSeriesWindow(calculation.timeSeries, zoomStart, zoomEnd);
    if (traceFraction >= 1) return windowed;
    return windowed.slice(0, Math.max(2, Math.ceil(windowed.length * traceFraction)));
  }, [calculation.timeSeries, zoomStart, zoomEnd, traceFraction]);

  const zoomedSweep = useMemo(() => {
    const windowed = sliceSeriesWindow(calculation.sweepData.points, zoomStart, zoomEnd);
    if (traceFraction >= 1) return windowed;
    return windowed.slice(0, Math.max(2, Math.ceil(windowed.length * traceFraction)));
  }, [calculation.sweepData.points, zoomStart, zoomEnd, traceFraction]);

  const hasBaselineTrajectory =
    compareBaseline &&
    Boolean(baselineCalculation && baselineCalculation.trajectory.length > 0);
  const hasBaselineMotion =
    compareBaseline &&
    Boolean(baselineCalculation && baselineCalculation.timeSeries.length > 0);

  const zoomedBaselineTraj = useMemo(
    () =>
      hasBaselineTrajectory && baselineCalculation
        ? sliceSeriesWindow(baselineCalculation.trajectory, zoomStart, zoomEnd)
        : [],
    [hasBaselineTrajectory, baselineCalculation, zoomStart, zoomEnd]
  );

  const zoomedBaselineMotion = useMemo(
    () =>
      hasBaselineMotion && baselineCalculation
        ? sliceSeriesWindow(baselineCalculation.timeSeries, zoomStart, zoomEnd)
        : [],
    [hasBaselineMotion, baselineCalculation, zoomStart, zoomEnd]
  );

  const tooltipStyle = useMemo(
    () => ({
      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
      borderColor: isDark ? '#1E293B' : '#CBD5E1',
      borderRadius: '8px',
      fontSize: '12px',
      color: isDark ? '#F1F5F9' : '#0F172A',
      boxShadow: isDark
        ? '0 8px 24px rgba(0, 0, 0, 0.35)'
        : '0 8px 20px rgba(15, 23, 42, 0.08)',
    }),
    [isDark]
  );

  const gridStroke = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(30,64,175,0.08)';
  const axisStroke = '#64748B';
  const axisLabelFill = isDark ? '#94A3B8' : '#475569';
  const primaryColor = isDark ? '#38BDF8' : '#1D4ED8';
  const secondaryColor = isDark ? '#A78BFA' : '#6D28D9';
  const tertiaryColor = isDark ? '#FBBF24' : '#B45309';
  const emeraldColor = isDark ? '#34D399' : '#047857';

  const summaryReadout = useMemo(() => {
    if (activeMode === 'trajectory' && zoomedTrajectory.length > 0) {
      const maxY = Math.max(...zoomedTrajectory.map((p) => p.y));
      const maxX = zoomedTrajectory[zoomedTrajectory.length - 1]?.x ?? 0;
      return `Peak y = ${formatNumber(maxY, 3)} m · Span x = ${formatNumber(maxX, 3)} m`;
    }
    if (activeMode === 'energy' && zoomedTimeSeries.length > 0) {
      const maxE = Math.max(...zoomedTimeSeries.map((p) => p.totalEnergy));
      const maxK = Math.max(...zoomedTimeSeries.map((p) => p.kineticEnergy));
      return `Max K = ${formatNumber(maxK, 3)} J · Peak E = ${formatNumber(maxE, 3)} J`;
    }
    if (activeMode === 'sweep') {
      return `Varying ${calculation.sweepData.xLabel}`;
    }
    const last = zoomedTimeSeries[zoomedTimeSeries.length - 1];
    if (last) {
      return `End t = ${formatNumber(last.t, 3)} s · v = ${formatNumber(last.velocity, 3)} m/s`;
    }
    return 'Synchronized SI curves';
  }, [activeMode, calculation.sweepData.xLabel, zoomedTrajectory, zoomedTimeSeries]);

  const modeOptions: Array<{ id: GraphMode; label: string }> = [
    ...(hasTrajectory ? [{ id: 'trajectory' as GraphMode, label: 'Trajectory y(x)' }] : []),
    { id: 'motion', label: 'Kinematics (x, v, a vs t)' },
    { id: 'energy', label: 'Energy vs Time' },
    { id: 'phase', label: 'Phase v(x)' },
    { id: 'sweep', label: 'Parameter Sensitivity' },
  ];

  const isZoomed = zoomStart > 0.001 || zoomEnd < 0.999;

  return (
    <div className="space-y-3.5">
      {/* Graph Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1420] border border-slate-200 dark:border-slate-800">
          {modeOptions.map((opt) => {
            const selected = activeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playSound('click');
                  setMode(opt.id);
                }}
                className={`relative px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'text-blue-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {selected && (
                  <motion.span
                    layoutId="graph-mode-pill"
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-white dark:bg-[#142034] shadow-sm"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
            {summaryReadout}
          </span>
          <button
            type="button"
            onClick={startTraceReplay}
            title="Animate curve trace"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-slate-700 dark:text-slate-200 hover:border-blue-500"
          >
            <Play className="w-3 h-3 text-blue-700 dark:text-sky-400" />
            <span>{isTracing ? `${Math.round(traceFraction * 100)}%` : 'Trace'}</span>
          </button>
        </div>
      </div>

      {/* Series Visibility Toggles + Domain Zoom Bar */}
      <div className="sci-panel rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {activeMode === 'motion' && (
            <>
              {(
                [
                  { key: 'position', label: 'Position x', color: primaryColor },
                  { key: 'velocity', label: 'Velocity v', color: secondaryColor },
                  { key: 'acceleration', label: 'Accel a', color: tertiaryColor },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() =>
                    setVisibleMotion((prev) => ({ ...prev, [s.key]: !prev[s.key] }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono text-[11px] ${
                    visibleMotion[s.key]
                      ? 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#131C2E] text-slate-800 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 text-slate-400 opacity-60'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  <span>{s.label}</span>
                </button>
              ))}
            </>
          )}

          {activeMode === 'energy' && (
            <>
              {(
                [
                  { key: 'kinetic', label: 'Kinetic K', color: primaryColor },
                  { key: 'potential', label: 'Potential U', color: secondaryColor },
                  { key: 'total', label: 'Total E', color: emeraldColor },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() =>
                    setVisibleEnergy((prev) => ({ ...prev, [s.key]: !prev[s.key] }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono text-[11px] ${
                    visibleEnergy[s.key]
                      ? 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#131C2E] text-slate-800 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-800 text-slate-400 opacity-60'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  <span>{s.label}</span>
                </button>
              ))}
            </>
          )}

          {activeMode !== 'motion' && activeMode !== 'energy' && (
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              Hover chart to inspect coordinates
            </span>
          )}
        </div>

        {/* Domain Window Zoom */}
        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
          <ZoomIn className="w-3.5 h-3.5 text-blue-700 dark:text-sky-400" aria-hidden="true" />
          <span>Window</span>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.05}
            value={zoomStart}
            aria-label="Graph domain start"
            onChange={(e) => setZoomStart(Math.min(Number(e.target.value), zoomEnd - 0.1))}
            className="w-16 physiview-slider"
          />
          <span>–</span>
          <input
            type="range"
            min={0.15}
            max={1}
            step={0.05}
            value={zoomEnd}
            aria-label="Graph domain end"
            onChange={(e) => setZoomEnd(Math.max(Number(e.target.value), zoomStart + 0.1))}
            className="w-16 physiview-slider"
          />
          <span className="tabular-nums w-16 text-right">
            {Math.round(zoomStart * 100)}–{Math.round(zoomEnd * 100)}%
          </span>
          {isZoomed && (
            <button
              type="button"
              onClick={() => {
                setZoomStart(0);
                setZoomEnd(1);
              }}
              aria-label="Reset zoom"
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-blue-700 dark:text-sky-400"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Scientific Chart Viewport with Calibrated Oscilloscope Scan Sweep */}
      <div className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0B1220] p-4 shadow-sm">
        <div
          key={`sweep-${activeMode}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-blue-500/8 dark:via-sky-400/10 to-transparent sci-chart-sweep"
        />
        <div className="h-[340px] w-full">
          {activeMode === 'trajectory' && hasTrajectory && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart margin={{ top: 16, right: 24, left: 8, bottom: 20 }}>
                <defs>
                  <linearGradient id="pvTrajFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryColor} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={primaryColor} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  allowDuplicatedCategory={false}
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Horizontal Distance x (m)',
                    position: 'insideBottom',
                    offset: -12,
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <YAxis
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Height y (m)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: primaryColor, strokeDasharray: '3 3' }} />
                <Legend verticalAlign="top" height={30} />
                {hasBaselineTrajectory && zoomedBaselineTraj.length > 0 && (
                  <Area
                    data={zoomedBaselineTraj}
                    type="monotone"
                    dataKey="y"
                    name="Baseline y₀ (m)"
                    stroke="#64748B"
                    fill="transparent"
                    strokeWidth={1.75}
                    strokeDasharray="5 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                <Area
                  data={zoomedTrajectory}
                  type="monotone"
                  dataKey="y"
                  name="Height y (m)"
                  stroke={primaryColor}
                  fill="url(#pvTrajFill)"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}

          {activeMode === 'motion' && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart margin={{ top: 16, right: 24, left: 8, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  allowDuplicatedCategory={false}
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Time t (s)',
                    position: 'insideBottom',
                    offset: -12,
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <YAxis
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Magnitude (SI)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: axisStroke, strokeDasharray: '3 3' }} />
                <Legend verticalAlign="top" height={30} />
                {hasBaselineMotion && zoomedBaselineMotion.length > 0 && (
                  <Line
                    data={zoomedBaselineMotion}
                    type="monotone"
                    dataKey="velocity"
                    name="Baseline v₀ (m/s)"
                    stroke="#64748B"
                    strokeWidth={1.75}
                    strokeDasharray="5 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                {visibleMotion.position && (
                  <Line
                    data={zoomedTimeSeries}
                    type="monotone"
                    dataKey="position"
                    name="Position (m)"
                    stroke={primaryColor}
                    strokeWidth={2.3}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                {visibleMotion.velocity && (
                  <Line
                    data={zoomedTimeSeries}
                    type="monotone"
                    dataKey="velocity"
                    name="Velocity (m/s)"
                    stroke={secondaryColor}
                    strokeWidth={2.3}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                {visibleMotion.acceleration && (
                  <Line
                    data={zoomedTimeSeries}
                    type="monotone"
                    dataKey="acceleration"
                    name="Acceleration (m/s²)"
                    stroke={tertiaryColor}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          )}

          {activeMode === 'energy' && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={zoomedTimeSeries} margin={{ top: 16, right: 24, left: 8, bottom: 20 }}>
                <defs>
                  <linearGradient id="pvKeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryColor} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={primaryColor} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="pvPeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={secondaryColor} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={secondaryColor} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  allowDuplicatedCategory={false}
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Time t (s)',
                    position: 'insideBottom',
                    offset: -12,
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <YAxis
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Energy (J)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: axisStroke, strokeDasharray: '3 3' }} />
                <Legend verticalAlign="top" height={30} />
                {visibleEnergy.kinetic && (
                  <Area
                    type="monotone"
                    dataKey="kineticEnergy"
                    name="Kinetic K (J)"
                    stroke={primaryColor}
                    fill="url(#pvKeFill)"
                    strokeWidth={2.25}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                {visibleEnergy.potential && (
                  <Area
                    type="monotone"
                    dataKey="potentialEnergy"
                    name="Potential U (J)"
                    stroke={secondaryColor}
                    fill="url(#pvPeFill)"
                    strokeWidth={2.25}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                {visibleEnergy.total && (
                  <Area
                    type="monotone"
                    dataKey="totalEnergy"
                    name="Total E (J)"
                    stroke={emeraldColor}
                    fill="transparent"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          )}

          {activeMode === 'phase' && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart margin={{ top: 16, right: 24, left: 8, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="position"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  allowDuplicatedCategory={false}
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Position s / y (m)',
                    position: 'insideBottom',
                    offset: -12,
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <YAxis
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: 'Velocity v (m/s)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: emeraldColor, strokeDasharray: '3 3' }} />
                <Legend verticalAlign="top" height={30} />
                {hasBaselineMotion && zoomedBaselineMotion.length > 0 && (
                  <Line
                    data={zoomedBaselineMotion}
                    type="monotone"
                    dataKey="velocity"
                    name="Baseline v(x)"
                    stroke="#64748B"
                    strokeWidth={1.75}
                    strokeDasharray="5 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}
                <Line
                  data={zoomedTimeSeries}
                  type="monotone"
                  dataKey="velocity"
                  name="Phase v(x) (m/s)"
                  stroke={emeraldColor}
                  strokeWidth={2.4}
                  dot={{ r: 2 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}

          {activeMode === 'sweep' && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={zoomedSweep} margin={{ top: 16, right: 24, left: 8, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="paramValue"
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                  label={{
                    value: `${calculation.sweepData.xLabel}${calculation.sweepData.xUnit ? ` (${calculation.sweepData.xUnit})` : ''}`,
                    position: 'insideBottom',
                    offset: -12,
                    fill: axisLabelFill,
                    fontSize: 12,
                  }}
                />
                <YAxis
                  stroke={axisStroke}
                  tickFormatter={formatScientificAxisTick}
                  tick={{ fontSize: 11, fill: axisLabelFill }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: axisStroke, strokeDasharray: '3 3' }} />
                <Legend verticalAlign="top" height={30} />
                <Line
                  type="monotone"
                  dataKey="primaryOutput"
                  name={calculation.sweepData.primaryLabel}
                  stroke={primaryColor}
                  strokeWidth={2.3}
                  dot={{ r: 2.5 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="secondaryOutput"
                  name={calculation.sweepData.secondaryLabel}
                  stroke={secondaryColor}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="tertiaryOutput"
                  name={calculation.sweepData.tertiaryLabel}
                  stroke={tertiaryColor}
                  strokeWidth={1.75}
                  strokeDasharray="4 3"
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
