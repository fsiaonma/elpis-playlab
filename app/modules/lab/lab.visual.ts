import type { ExperimentSpec, LabVisualConfig, LabVisualMode, SubjectType } from '../../contracts/lab.types';

export function inferLabVisual(prompt: string, subject: SubjectType): LabVisualConfig {
  const text = String(prompt || '');
  if (/热|炉|燃烧|煤气|燃气|灶|火焰/.test(text)) {
    return { mode: 'causal', motif: 'heat' };
  }
  if (/平衡|博弈|GTO|赔率|纳什|零和|供求|定价|扑克/.test(text) || subject === 'finance') {
    return { mode: 'balance', motif: 'equilibrium' };
  }
  if (/电磁场|波场|扩散场|热力场|流体场|干涉|梯度场/.test(text)) {
    return { mode: 'field', motif: 'wave' };
  }
  return { mode: 'causal', motif: 'process' };
}

const VALID_MODES: LabVisualMode[] = ['causal', 'field', 'balance', 'curve'];

export function normalizeLabVisual(
  raw: unknown,
  prompt: string,
  subject: SubjectType,
): LabVisualConfig {
  const base = inferLabVisual(prompt, subject);
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const mode = VALID_MODES.includes(o.mode as LabVisualMode) ? (o.mode as LabVisualMode) : base.mode;
  const motif =
    typeof o.motif === 'string' && o.motif.trim() ? o.motif.trim().slice(0, 16) : base.motif;
  return { mode, motif };
}

export function ensureFormulaLabVisual(spec: ExperimentSpec): ExperimentSpec {
  if (spec.template !== 'formula_lab') return spec;
  if (spec.visual?.mode) return spec;
  return {
    ...spec,
    visual: inferLabVisual(spec.prompt, spec.subject),
  };
}