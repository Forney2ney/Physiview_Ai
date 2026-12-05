import { getVariableControls } from './engine';
import type {
  ExperimentTrial,
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsParameters,
} from './types';
import { formatNumber } from './units';

export function buildStudySummaryMarkdown(
  prompt: string,
  interpretation: PhysicsInterpretation,
  parameters: PhysicsParameters,
  calculation: PhysicsCalculationResult,
  trials: ExperimentTrial[] = []
): string {
  const controls = getVariableControls(parameters.modelType);
  const lines: string[] = [];

  lines.push(`# ${interpretation.title}`);
  lines.push(`**Topic:** ${interpretation.topic} | **Model:** \`${parameters.modelType}\``);
  lines.push('');
  lines.push('## Problem Statement');
  lines.push(prompt.trim());
  lines.push('');
  lines.push('## Active Model Parameters (SI)');
  controls.forEach((ctrl) => {
    const val = parameters[ctrl.key] as number;
    lines.push(`- **${ctrl.label} (${ctrl.symbol}):** ${formatNumber(val, 4)}${ctrl.unit ? ` ${ctrl.unit}` : ''}`);
  });
  lines.push('');
  lines.push('## Calculated Results');
  calculation.metrics.forEach((m) => {
    lines.push(`- **${m.label} (${m.symbol}):** ${m.formatted}${m.note ? ` — _${m.note}_` : ''}`);
  });
  lines.push('');
  lines.push('## Equations & Substitutions');
  calculation.equations.forEach((eq) => {
    lines.push(`### ${eq.title}`);
    lines.push(`- Symbolic: \`${eq.symbolicLatex}\``);
    lines.push(`- Substitution: \`${eq.substitutionLatex}\``);
    lines.push(`- Result: **${eq.resultText}**`);
  });

  if (calculation.steps.length > 0) {
    lines.push('');
    lines.push('## Step-by-Step Solution');
    calculation.steps.forEach((s) => {
      lines.push(`${s.stepNumber}. **${s.title}:** ${s.summary} — ${s.detail}`);
    });
  }

  if (trials.length > 0) {
    lines.push('');
    lines.push('## Recorded Experiment Trials');
    lines.push('| Run | Parameters | Primary Output | Secondary Metrics |');
    lines.push('| --- | --- | --- | --- |');
    [...trials]
      .sort((a, b) => a.runNumber - b.runNumber)
      .forEach((t) => {
        lines.push(
          `| #${t.runNumber} | ${t.parameterSummary} | ${t.primaryMetricLabel}: ${t.primaryMetricValue} | ${t.secondaryMetricSummary || '—'} |`
        );
      });
  }

  return lines.join('\n');
}

export function buildCsvExport(calculation: PhysicsCalculationResult): {
  filename: string;
  csvContent: string;
} {
  if (calculation.trajectory.length > 0) {
    const header = 't (s),x (m),y (m),vx (m/s),vy (m/s),speed (m/s)';
    const rows = calculation.trajectory.map((pt) =>
      [pt.t, pt.x, pt.y, pt.vx, pt.vy, pt.speed].join(',')
    );
    return {
      filename: `physiview-${calculation.modelType}-trajectory.csv`,
      csvContent: [header, ...rows].join('\n'),
    };
  }

  const header =
    't (s),position (m),velocity (m/s),acceleration (m/s^2),kinetic_energy (J),potential_energy (J),total_energy (J)';
  const rows = calculation.timeSeries.map((pt) =>
    [
      pt.t,
      pt.position,
      pt.velocity,
      pt.acceleration,
      pt.kineticEnergy,
      pt.potentialEnergy,
      pt.totalEnergy,
    ].join(',')
  );

  return {
    filename: `physiview-${calculation.modelType}-timeseries.csv`,
    csvContent: [header, ...rows].join('\n'),
  };
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\n]/.test(safe) ? `"${safe}"` : safe;
}

export function buildTrialsCsvExport(
  trials: Array<{
    runNumber: number;
    modelType: string;
    parameterSummary: string;
    primaryMetricLabel: string;
    primaryMetricValue: string;
    secondaryMetricSummary: string;
  }>
): { filename: string; csvContent: string } {
  const model = trials[0]?.modelType ?? 'experiment';
  const header = 'Run,Model,Parameters,Primary Metric,Primary Result,Secondary Metrics';
  const rows = trials.map((t) =>
    [
      String(t.runNumber),
      escapeCsvCell(t.modelType),
      escapeCsvCell(t.parameterSummary),
      escapeCsvCell(t.primaryMetricLabel),
      escapeCsvCell(t.primaryMetricValue),
      escapeCsvCell(t.secondaryMetricSummary),
    ].join(',')
  );
  return {
    filename: `physiview-${model}-trials.csv`,
    csvContent: [header, ...rows].join('\n'),
  };
}
