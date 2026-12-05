export type PhysicalDimension =
  | 'mass'
  | 'length'
  | 'time'
  | 'velocity'
  | 'acceleration'
  | 'force'
  | 'angle'
  | 'energy'
  | 'power'
  | 'momentum'
  | 'dimensionless';

interface UnitRule {
  dimension: PhysicalDimension;
  factorToSI: number; // value_SI = value * factorToSI
  siUnit: string;
}

const UNIT_TABLE: Record<string, UnitRule> = {
  // Mass -> kg
  kg: { dimension: 'mass', factorToSI: 1, siUnit: 'kg' },
  kilogram: { dimension: 'mass', factorToSI: 1, siUnit: 'kg' },
  kilograms: { dimension: 'mass', factorToSI: 1, siUnit: 'kg' },
  g: { dimension: 'mass', factorToSI: 0.001, siUnit: 'kg' },
  gram: { dimension: 'mass', factorToSI: 0.001, siUnit: 'kg' },
  grams: { dimension: 'mass', factorToSI: 0.001, siUnit: 'kg' },
  mg: { dimension: 'mass', factorToSI: 1e-6, siUnit: 'kg' },
  t: { dimension: 'mass', factorToSI: 1000, siUnit: 'kg' },
  tonne: { dimension: 'mass', factorToSI: 1000, siUnit: 'kg' },
  tonnes: { dimension: 'mass', factorToSI: 1000, siUnit: 'kg' },
  lb: { dimension: 'mass', factorToSI: 0.45359237, siUnit: 'kg' },
  lbs: { dimension: 'mass', factorToSI: 0.45359237, siUnit: 'kg' },
  oz: { dimension: 'mass', factorToSI: 0.028349523125, siUnit: 'kg' },

  // Length -> m
  m: { dimension: 'length', factorToSI: 1, siUnit: 'm' },
  meter: { dimension: 'length', factorToSI: 1, siUnit: 'm' },
  meters: { dimension: 'length', factorToSI: 1, siUnit: 'm' },
  metre: { dimension: 'length', factorToSI: 1, siUnit: 'm' },
  metres: { dimension: 'length', factorToSI: 1, siUnit: 'm' },
  cm: { dimension: 'length', factorToSI: 0.01, siUnit: 'm' },
  mm: { dimension: 'length', factorToSI: 0.001, siUnit: 'm' },
  um: { dimension: 'length', factorToSI: 1e-6, siUnit: 'm' },
  'µm': { dimension: 'length', factorToSI: 1e-6, siUnit: 'm' },
  km: { dimension: 'length', factorToSI: 1000, siUnit: 'm' },
  ft: { dimension: 'length', factorToSI: 0.3048, siUnit: 'm' },
  foot: { dimension: 'length', factorToSI: 0.3048, siUnit: 'm' },
  feet: { dimension: 'length', factorToSI: 0.3048, siUnit: 'm' },
  in: { dimension: 'length', factorToSI: 0.0254, siUnit: 'm' },
  inch: { dimension: 'length', factorToSI: 0.0254, siUnit: 'm' },
  inches: { dimension: 'length', factorToSI: 0.0254, siUnit: 'm' },
  mi: { dimension: 'length', factorToSI: 1609.344, siUnit: 'm' },
  mile: { dimension: 'length', factorToSI: 1609.344, siUnit: 'm' },
  miles: { dimension: 'length', factorToSI: 1609.344, siUnit: 'm' },

  // Time -> s
  s: { dimension: 'time', factorToSI: 1, siUnit: 's' },
  sec: { dimension: 'time', factorToSI: 1, siUnit: 's' },
  second: { dimension: 'time', factorToSI: 1, siUnit: 's' },
  seconds: { dimension: 'time', factorToSI: 1, siUnit: 's' },
  ms: { dimension: 'time', factorToSI: 0.001, siUnit: 's' },
  min: { dimension: 'time', factorToSI: 60, siUnit: 's' },
  minute: { dimension: 'time', factorToSI: 60, siUnit: 's' },
  minutes: { dimension: 'time', factorToSI: 60, siUnit: 's' },
  h: { dimension: 'time', factorToSI: 3600, siUnit: 's' },
  hr: { dimension: 'time', factorToSI: 3600, siUnit: 's' },
  hour: { dimension: 'time', factorToSI: 3600, siUnit: 's' },
  hours: { dimension: 'time', factorToSI: 3600, siUnit: 's' },

  // Velocity -> m/s
  'm/s': { dimension: 'velocity', factorToSI: 1, siUnit: 'm/s' },
  'm s^-1': { dimension: 'velocity', factorToSI: 1, siUnit: 'm/s' },
  'ms^-1': { dimension: 'velocity', factorToSI: 1, siUnit: 'm/s' },
  'km/h': { dimension: 'velocity', factorToSI: 1 / 3.6, siUnit: 'm/s' },
  'km/hr': { dimension: 'velocity', factorToSI: 1 / 3.6, siUnit: 'm/s' },
  kph: { dimension: 'velocity', factorToSI: 1 / 3.6, siUnit: 'm/s' },
  mph: { dimension: 'velocity', factorToSI: 0.44704, siUnit: 'm/s' },
  'mi/h': { dimension: 'velocity', factorToSI: 0.44704, siUnit: 'm/s' },
  'ft/s': { dimension: 'velocity', factorToSI: 0.3048, siUnit: 'm/s' },
  'cm/s': { dimension: 'velocity', factorToSI: 0.01, siUnit: 'm/s' },
  'mm/s': { dimension: 'velocity', factorToSI: 0.001, siUnit: 'm/s' },
  'm/min': { dimension: 'velocity', factorToSI: 1 / 60, siUnit: 'm/s' },

  // Acceleration -> m/s^2
  'm/s^2': { dimension: 'acceleration', factorToSI: 1, siUnit: 'm/s^2' },
  'm/s²': { dimension: 'acceleration', factorToSI: 1, siUnit: 'm/s^2' },
  'ms^-2': { dimension: 'acceleration', factorToSI: 1, siUnit: 'm/s^2' },
  'm s^-2': { dimension: 'acceleration', factorToSI: 1, siUnit: 'm/s^2' },
  'cm/s^2': { dimension: 'acceleration', factorToSI: 0.01, siUnit: 'm/s^2' },
  'ft/s^2': { dimension: 'acceleration', factorToSI: 0.3048, siUnit: 'm/s^2' },

  // Force -> N
  n: { dimension: 'force', factorToSI: 1, siUnit: 'N' },
  newton: { dimension: 'force', factorToSI: 1, siUnit: 'N' },
  newtons: { dimension: 'force', factorToSI: 1, siUnit: 'N' },
  kn: { dimension: 'force', factorToSI: 1000, siUnit: 'N' },
  mn: { dimension: 'force', factorToSI: 0.001, siUnit: 'N' },
  lbf: { dimension: 'force', factorToSI: 4.4482216152605, siUnit: 'N' },

  // Angle -> deg (internal parameter convention is degrees for UI clarity, converted via degToRad in math)
  deg: { dimension: 'angle', factorToSI: 1, siUnit: 'deg' },
  degree: { dimension: 'angle', factorToSI: 1, siUnit: 'deg' },
  degrees: { dimension: 'angle', factorToSI: 1, siUnit: 'deg' },
  '°': { dimension: 'angle', factorToSI: 1, siUnit: 'deg' },
  rad: { dimension: 'angle', factorToSI: 180 / Math.PI, siUnit: 'deg' },
  radian: { dimension: 'angle', factorToSI: 180 / Math.PI, siUnit: 'deg' },
  radians: { dimension: 'angle', factorToSI: 180 / Math.PI, siUnit: 'deg' },

  // Energy -> J
  j: { dimension: 'energy', factorToSI: 1, siUnit: 'J' },
  joule: { dimension: 'energy', factorToSI: 1, siUnit: 'J' },
  joules: { dimension: 'energy', factorToSI: 1, siUnit: 'J' },
  kj: { dimension: 'energy', factorToSI: 1000, siUnit: 'J' },
  mj: { dimension: 'energy', factorToSI: 1e6, siUnit: 'J' },
  'n*m': { dimension: 'energy', factorToSI: 1, siUnit: 'J' },
  'n·m': { dimension: 'energy', factorToSI: 1, siUnit: 'J' },
  wh: { dimension: 'energy', factorToSI: 3600, siUnit: 'J' },
  kwh: { dimension: 'energy', factorToSI: 3_600_000, siUnit: 'J' },
  cal: { dimension: 'energy', factorToSI: 4.184, siUnit: 'J' },
  kcal: { dimension: 'energy', factorToSI: 4184, siUnit: 'J' },

  // Power -> W
  w: { dimension: 'power', factorToSI: 1, siUnit: 'W' },
  watt: { dimension: 'power', factorToSI: 1, siUnit: 'W' },
  watts: { dimension: 'power', factorToSI: 1, siUnit: 'W' },
  kw: { dimension: 'power', factorToSI: 1000, siUnit: 'W' },
  hp: { dimension: 'power', factorToSI: 745.699872, siUnit: 'W' },

  // Momentum -> kg*m/s
  'kg*m/s': { dimension: 'momentum', factorToSI: 1, siUnit: 'kg·m/s' },
  'kg·m/s': { dimension: 'momentum', factorToSI: 1, siUnit: 'kg·m/s' },
  'n*s': { dimension: 'momentum', factorToSI: 1, siUnit: 'kg·m/s' },
  'n·s': { dimension: 'momentum', factorToSI: 1, siUnit: 'kg·m/s' },
  'kn*s': { dimension: 'momentum', factorToSI: 1000, siUnit: 'kg·m/s' },

  // Dimensionless
  '': { dimension: 'dimensionless', factorToSI: 1, siUnit: '' },
  none: { dimension: 'dimensionless', factorToSI: 1, siUnit: '' },
  dimensionless: { dimension: 'dimensionless', factorToSI: 1, siUnit: '' },
  unitless: { dimension: 'dimensionless', factorToSI: 1, siUnit: '' },
};

export const UNIT_CONVERTER_GROUPS: Array<{
  dimension: PhysicalDimension;
  label: string;
  units: Array<{ key: string; label: string }>;
}> = [
  {
    dimension: 'velocity',
    label: 'Speed / Velocity',
    units: [
      { key: 'm/s', label: 'm/s (SI)' },
      { key: 'km/h', label: 'km/h' },
      { key: 'mph', label: 'mph' },
      { key: 'ft/s', label: 'ft/s' },
      { key: 'cm/s', label: 'cm/s' },
    ],
  },
  {
    dimension: 'mass',
    label: 'Mass',
    units: [
      { key: 'kg', label: 'kg (SI)' },
      { key: 'g', label: 'g' },
      { key: 'mg', label: 'mg' },
      { key: 'lb', label: 'lb' },
      { key: 't', label: 'tonne' },
    ],
  },
  {
    dimension: 'length',
    label: 'Length / Distance',
    units: [
      { key: 'm', label: 'm (SI)' },
      { key: 'cm', label: 'cm' },
      { key: 'mm', label: 'mm' },
      { key: 'km', label: 'km' },
      { key: 'ft', label: 'ft' },
      { key: 'in', label: 'in' },
    ],
  },
  {
    dimension: 'force',
    label: 'Force',
    units: [
      { key: 'N', label: 'N (SI)' },
      { key: 'kN', label: 'kN' },
      { key: 'mN', label: 'mN' },
      { key: 'lbf', label: 'lbf' },
    ],
  },
  {
    dimension: 'energy',
    label: 'Energy / Work',
    units: [
      { key: 'J', label: 'J (SI)' },
      { key: 'kJ', label: 'kJ' },
      { key: 'Wh', label: 'Wh' },
      { key: 'kWh', label: 'kWh' },
      { key: 'kcal', label: 'kcal' },
    ],
  },
  {
    dimension: 'angle',
    label: 'Angle',
    units: [
      { key: 'deg', label: 'deg (°)' },
      { key: 'rad', label: 'rad' },
    ],
  },
];

export interface UnitConversionResult {
  ok: boolean;
  value: number;
  unit: string;
  error?: string;
}

export function normalizeUnitKey(unit: string): string {
  return unit.trim().toLowerCase().replace(/\s+/g, '');
}

function resolveUnitRule(rawUnit: string): UnitRule | undefined {
  const trimmed = rawUnit.trim();
  if (trimmed === 'MN') {
    return { dimension: 'force', factorToSI: 1e6, siUnit: 'N' };
  }
  if (trimmed === 'MJ') {
    return { dimension: 'energy', factorToSI: 1e6, siUnit: 'J' };
  }
  if (trimmed === 'MW') {
    return { dimension: 'power', factorToSI: 1e6, siUnit: 'W' };
  }
  return UNIT_TABLE[normalizeUnitKey(rawUnit)];
}

export function convertToCanonicalSI(
  value: number,
  rawUnit: string,
  expectedDimension: PhysicalDimension
): UnitConversionResult {
  if (!Number.isFinite(value)) {
    return { ok: false, value: 0, unit: '', error: 'Value must be a finite number.' };
  }

  const rule = resolveUnitRule(rawUnit);

  if (!rule) {
    return {
      ok: false,
      value,
      unit: rawUnit,
      error: `Unrecognized unit "${rawUnit}" for ${expectedDimension}.`,
    };
  }

  if (rule.dimension !== expectedDimension) {
    return {
      ok: false,
      value,
      unit: rawUnit,
      error: `Incompatible unit "${rawUnit}" (${rule.dimension}) for expected ${expectedDimension}.`,
    };
  }

  return {
    ok: true,
    value: value * rule.factorToSI,
    unit: rule.siUnit,
  };
}

export function convertBetweenUnits(
  value: number,
  fromUnit: string,
  toUnit: string
): UnitConversionResult {
  if (!Number.isFinite(value)) {
    return { ok: false, value: 0, unit: toUnit, error: 'Value must be a finite number.' };
  }
  const fromRule = resolveUnitRule(fromUnit);
  const toRule = resolveUnitRule(toUnit);
  if (!fromRule || !toRule) {
    return { ok: false, value, unit: toUnit, error: 'Unsupported unit in conversion.' };
  }
  if (fromRule.dimension !== toRule.dimension) {
    return {
      ok: false,
      value,
      unit: toUnit,
      error: `Cannot convert ${fromRule.dimension} to ${toRule.dimension}.`,
    };
  }
  const siValue = value * fromRule.factorToSI;
  return {
    ok: true,
    value: siValue / toRule.factorToSI,
    unit: toUnit,
  };
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function formatNumber(value: number, sigFigs = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 1e-9) return '0';
  // Use fixed decimals for readable engineering display while respecting significant figures
  const abs = Math.abs(value);
  if (abs >= 10000 || abs < 0.001) {
    return value.toExponential(Math.max(1, sigFigs - 1));
  }
  const decimals = Math.max(0, Math.min(4, sigFigs - Math.floor(Math.log10(abs)) - 1));
  const rounded = Number(value.toFixed(decimals));
  return String(rounded);
}

export function formatQuantity(value: number, unit: string, sigFigs = 4): string {
  const num = formatNumber(value, sigFigs);
  return unit ? `${num} ${unit}` : num;
}
