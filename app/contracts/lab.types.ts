export type TemplateType =
  | 'chicken_rabbit'
  | 'buoyancy'
  | 'circuit'
  | 'traffic'
  | 'compound'
  | 'chibi'
  | 'flight'
  | 'poker_gto'
  | 'formula_lab'
  /** 画面由模型针对该原理现写的代码绘制（见 sceneCode） */
  | 'generated';

export type SubjectType = 'math' | 'physics' | 'traffic' | 'finance' | 'history' | 'science';

export type ControlType = 'slider' | 'toggle' | 'segment' | 'action';

export interface ControlOption {
  label: string;
  value: string | number;
}

export interface ExperimentControl {
  key: string;
  label: string;
  type: ControlType;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  defaultValue: number | boolean | string;
  options?: ControlOption[];
  hint?: string;
}

export interface ExperimentReadout {
  key: string;
  label: string;
  unit?: string;
  precision?: number;
  accent?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral';
  /** Only used by formula_lab */
  formula?: string;
}

export interface ExperimentPreset {
  label: string;
  values: Record<string, number | boolean | string>;
}

/** formula_lab 通用沙盘的可视化模式（非手写专用模板时的默认呈现） */
export type LabVisualMode = 'causal' | 'field' | 'balance' | 'curve';

export interface LabVisualConfig {
  mode?: LabVisualMode;
  /** 装饰隐喻关键词，供 Canvas 选纹理 */
  motif?: string;
}

/** 运行时沙盘可绘制的核心形态；由生成阶段写入，播放器只负责解释 */
export type LabSceneForm =
  | 'flame'
  | 'wave'
  | 'beam'
  | 'vessel'
  | 'orbit'
  | 'stack'
  | 'plant'
  | 'balance'
  | 'process';

export interface LabSceneMeter {
  bind: string;
  label: string;
  unit?: string;
}

export interface LabSceneGraph {
  rev?: number;
  caption: string;
  core: {
    form: LabSceneForm;
    label: string;
    scaleBind?: string;
    lossBind?: string;
    lossLabel?: string;
  };
  meters: LabSceneMeter[];
}

export interface FormulaCurveConfig {
  xKey: string;
  yKey: string;
  xLabel: string;
  yLabel: string;
  yFormula: string;
  secondaryFormula?: string;
  secondaryLabel?: string;
  samples?: number;
}

export interface EvalDimensionResult {
  id:
    | 'schema_integrity'
    | 'param_bounds'
    | 'engine_invariants'
    | 'playability_budget'
    | 'code_runs'
    | 'readouts_valid'
    | 'controls_linked'
    | 'layout';
  label: string;
  score: number;
  maxScore: number;
  passed: boolean;
  details: string[];
}

export interface EvalReport {
  score: number;
  passed: boolean;
  attempts: number;
  repaired: boolean;
  repairs: string[];
  durationMs: number;
  dimensions: EvalDimensionResult[];
  checkedAt: string;
}

export interface ExperimentExplain {
  /** 2~3 句话讲清核心机制 */
  principle: string;
  /** 按因果顺序的关键步骤 */
  steps: string[];
  /** 读数由控件计算的定量/半定量模型 */
  model: string;
  /** 画面方案 */
  visualConcept: string;
}

export interface ExperimentSpec {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
  subject: SubjectType;
  grade: string;
  template: TemplateType;
  accentColor: string;
  challenge: string;
  ahaLine: string;
  controls: ExperimentControl[];
  readouts: ExperimentReadout[];
  presets: ExperimentPreset[];
  formulaCurve?: FormulaCurveConfig;
  /** 仅 formula_lab：通用因果/场/平衡沙盘，避免千篇一律柱状图 */
  visual?: LabVisualConfig;
  /** 仅 formula_lab：生成阶段产出的运行时场景图 */
  scene?: LabSceneGraph;
  /** 仅 generated：模型写的画面代码，定义 update/render，在沙箱 iframe 中运行 */
  sceneCode?: string;
  /** 仅 generated：模型对原理的分析，供界面展示 */
  explain?: ExperimentExplain;
  meta: {
    author: string;
    source: 'seed' | 'ai' | 'offline' | 'manual';
    model?: string;
    featured: boolean;
    likes: number;
    plays: number;
    createdAt: string;
  };
  evalReport?: EvalReport;
}

export type AgentRole = 'decomposer' | 'designer' | 'builder' | 'verifier';

export interface AgentStepEvent {
  role: AgentRole;
  state: 'thinking' | 'done' | 'retrying' | 'warn';
  title: string;
  message: string;
  durationMs?: number;
}

export interface DecomposeResult {
  title: string;
  subtitle: string;
  subject: SubjectType;
  grade: string;
  template: TemplateType;
  extractedNumbers: Record<string, number>;
  challenge: string;
  ahaLine: string;
}
