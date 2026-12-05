import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeftRight, Check, ChevronRight, Copy } from 'lucide-react';
import type {
  PhysicsCalculationResult,
  PhysicsInterpretation,
  PhysicsParameters,
} from '../../physics/types';
import { formatNumber, convertBetweenUnits, UNIT_CONVERTER_GROUPS } from '../../physics/units';
import { playSound } from '../../services/sound';
import { MathTex } from '../MathTex';
import { InteractiveCard } from '../ui/DesignPrimitives';
import { useToast } from '../ui/ToastContext';

interface EquationsTabProps {
  interpretation: PhysicsInterpretation;
  parameters: PhysicsParameters;
  calculation: PhysicsCalculationResult;
}

export function EquationsTab({ interpretation, calculation }: EquationsTabProps) {
  const { showToast } = useToast();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    calculation.equations.forEach((eq, idx) => {
      initial[eq.id] = idx < 3;
    });
    return initial;
  });
  const [showSubstitutionIds, setShowSubstitutionIds] = useState<Record<string, boolean>>({});
  const [showAllEquations, setShowAllEquations] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showConverter, setShowConverter] = useState(false);
  const [convGroupIdx, setConvGroupIdx] = useState(0);
  const [convVal, setConvVal] = useState('36');
  const [fromUnit, setFromUnit] = useState('km/h');
  const [toUnit, setToUnit] = useState('m/s');

  const toggleBlock = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !(prev[id] ?? false) }));
  };

  const handleGroupChange = (idx: number) => {
    setConvGroupIdx(idx);
    const group = UNIT_CONVERTER_GROUPS[idx];
    if (group && group.units.length >= 2) {
      setFromUnit(group.units[1].key);
      setToUnit(group.units[0].key);
    }
  };

  const handleCopyEquation = async (
    e: React.MouseEvent,
    id: string,
    title: string,
    latex: string,
    resultText: string
  ) => {
    e.stopPropagation();
    const payload = `${title}: ${latex} -> ${resultText}`;
    try {
      await navigator.clipboard.writeText(payload);
    } catch {
      // Clipboard blocked in restricted context; visual confirmation still provides feedback
    }
    playSound('notify');
    setCopiedId(id);
    showToast(`Copied equation "${title}"`, 'success');
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
  };

  const activeGroup = UNIT_CONVERTER_GROUPS[convGroupIdx] ?? UNIT_CONVERTER_GROUPS[0];
  const parsedConvNum = Number(convVal);
  const convResult = Number.isFinite(parsedConvNum)
    ? convertBetweenUnits(parsedConvNum, fromUnit, toUnit)
    : null;

  const visibleEquations = showAllEquations
    ? calculation.equations
    : calculation.equations.slice(0, 3);
  const hasMoreEquations = calculation.equations.length > 3;

  return (
    <div className="space-y-4">
      {/* Header + Optional Unit Converter */}
      <section className="sci-panel rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Core Governing Equations
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {interpretation.topic} · Essential physical laws
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowConverter((v) => !v)}
              aria-expanded={showConverter}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-blue-500/50 hover:text-blue-700 dark:hover:text-sky-300 transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{showConverter ? 'Hide Converter' : 'Unit Converter'}</span>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {showConverter && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-end gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Dimension
                  </span>
                  <select
                    aria-label="Unit converter dimension"
                    value={convGroupIdx}
                    onChange={(e) => handleGroupChange(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111C] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  >
                    {UNIT_CONVERTER_GROUPS.map((g, idx) => (
                      <option key={g.dimension} value={idx}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Value
                  </span>
                  <input
                    type="number"
                    step="any"
                    aria-label="Unit converter value"
                    value={convVal}
                    onChange={(e) => setConvVal(e.target.value)}
                    className="w-24 px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111C] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    From
                  </span>
                  <select
                    aria-label="Unit converter source unit"
                    value={fromUnit}
                    onChange={(e) => setFromUnit(e.target.value)}
                    className="px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111C] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  >
                    {activeGroup.units.map((u) => (
                      <option key={u.key} value={u.key}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    To
                  </span>
                  <select
                    aria-label="Unit converter target unit"
                    value={toUnit}
                    onChange={(e) => setToUnit(e.target.value)}
                    className="px-2.5 py-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B111C] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  >
                    {activeGroup.units.map((u) => (
                      <option key={u.key} value={u.key}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="px-3 py-1.5 rounded border border-blue-500/35 bg-blue-500/8 font-mono text-xs font-semibold text-blue-700 dark:text-sky-300">
                  {convResult?.ok
                    ? `= ${formatNumber(convResult.value, 5)} ${convResult.unit}`
                    : 'Enter a number'}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Streamlined Core Governing Equations */}
      <section className="space-y-3">
        {visibleEquations.map((eq) => {
          const isOpen = expandedIds[eq.id] ?? false;
          const showSub = showSubstitutionIds[eq.id] ?? false;
          const isCopied = copiedId === eq.id;
          return (
            <InteractiveCard
              key={eq.id}
              className="sci-panel rounded-xl overflow-hidden"
            >
              <div className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors">
                <button
                  type="button"
                  onClick={() => toggleBlock(eq.id)}
                  aria-expanded={isOpen}
                  className="flex-1 flex items-center justify-between text-left min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <motion.span
                      animate={{ rotate: isOpen ? 90 : 0 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex text-slate-400 shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </motion.span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {eq.title}
                    </span>
                  </div>
                  <span className="font-mono text-xs sm:text-sm font-semibold text-blue-700 dark:text-sky-400 shrink-0 ml-3 tabular-nums">
                    {eq.resultText}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) =>
                    handleCopyEquation(e, eq.id, eq.title, eq.symbolicLatex, eq.resultText)
                  }
                  aria-label={`Copy ${eq.title} equation`}
                  title="Copy equation LaTeX"
                  className="ml-2 p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-sky-300 hover:border-blue-500/40 shrink-0 transition-colors"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden border-t border-slate-100 dark:border-slate-800/70"
                  >
                    <div className="px-4 pb-4 pt-3 space-y-3 text-sm">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-lg bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800/80 px-3.5 py-2.5">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            Governing Law
                          </div>
                          <div className="text-slate-900 dark:text-slate-100 overflow-x-auto">
                            <MathTex latex={eq.symbolicLatex} />
                          </div>
                        </div>
                        <div className="rounded-lg bg-blue-50/60 dark:bg-sky-500/10 border border-blue-500/30 dark:border-sky-500/30 px-3.5 py-2.5">
                          <div className="text-[11px] font-medium text-blue-700 dark:text-sky-300 mb-1">
                            Evaluated Result
                          </div>
                          <div className="text-slate-900 dark:text-white overflow-x-auto">
                            <MathTex latex={eq.resultLatex} />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {eq.explanation}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setShowSubstitutionIds((prev) => ({ ...prev, [eq.id]: !showSub }))
                          }
                          className="text-xs font-medium text-blue-700 dark:text-sky-400 hover:underline shrink-0"
                        >
                          {showSub ? 'Hide substitution' : 'Show substitution'}
                        </button>
                      </div>

                      <AnimatePresence initial={false}>
                        {showSub && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.16 }}
                            className="overflow-hidden"
                          >
                            <div className="rounded-lg bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-slate-900 dark:text-slate-100 overflow-x-auto">
                              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                Numeric Substitution
                              </div>
                              <MathTex latex={eq.substitutionLatex} />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </InteractiveCard>
          );
        })}

        {hasMoreEquations && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setShowAllEquations((v) => !v)}
              className="text-xs font-medium text-blue-700 dark:text-sky-400 hover:underline"
            >
              {showAllEquations
                ? 'Show core equations only'
                : `Show all ${calculation.equations.length} derivation equations`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
