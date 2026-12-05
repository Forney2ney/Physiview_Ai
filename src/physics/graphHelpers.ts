/**
 * Precision scientific graph formatting & domain windowing utilities.
 */

export function formatScientificAxisTick(val: number): string {
  if (!Number.isFinite(val)) return '0';
  if (Math.abs(val) < 1e-12) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e4 || (abs > 0 && abs < 1e-2)) {
    const expStr = val.toExponential(1);
    const [mantissa, exp] = expStr.split('e');
    const cleanExp = Number(exp);
    return `${mantissa}×10^${cleanExp}`;
  }
  if (abs >= 100) return String(Math.round(val));
  if (abs >= 10) return Number(val.toFixed(1)).toString();
  return Number(val.toFixed(2)).toString();
}

export function sliceSeriesWindow<T>(
  data: T[],
  startFraction: number,
  endFraction: number
): T[] {
  if (data.length <= 2) return data;
  const lo = Math.max(0, Math.min(0.95, Math.min(startFraction, endFraction)));
  const hi = Math.max(lo + 0.05, Math.min(1, Math.max(startFraction, endFraction)));
  const startIdx = Math.floor(lo * (data.length - 1));
  const endIdx = Math.max(startIdx + 1, Math.ceil(hi * (data.length - 1)));
  return data.slice(startIdx, endIdx + 1);
}

export function computeSeriesExtrema<T extends Record<string, number>>(
  data: T[],
  key: keyof T
): { min: number; max: number; span: number } {
  if (data.length === 0) return { min: 0, max: 0, span: 0 };
  let min = Infinity;
  let max = -Infinity;
  for (const row of data) {
    const v = Number(row[key]);
    if (Number.isFinite(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (!Number.isFinite(min)) return { min: 0, max: 0, span: 0 };
  return { min, max, span: max - min };
}
