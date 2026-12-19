import { Injectable } from '@nestjs/common';
import type {
  EvalDimensionResult,
  EvalReport,
  ExperimentControl,
  ExperimentSpec,
  TemplateType,
} from '../../contracts/lab.types';
import { evaluateFormula, isValidFormula } from './lab.formula';

const VALID_TEMPLATES: TemplateType[] = [
  'chicken_rabbit',
  'buoyancy',
  'circuit',
  'traffic',
  'compound',
  'chibi',
  'flight',
  'poker_gto',
  'formula_lab',
];

function computeReadouts(spec: ExperimentSpec, raw: Record<string, number | boolean | string>): Record<string, number> {
  const num = (k: string, fallback = 0) => {
    const v = Number(raw[k]);
    return Number.isFinite(v) ? v : fallback;
  };
  const bool = (k: string, fallback = false) => Boolean(raw[k] ?? fallback);

  switch (spec.template) {
    case 'chicken_rabbit': {
      const totalHeads = Math.max(1, Math.round(num('totalHeads', 35)));
      const rabbits = Math.min(totalHeads, Math.max(0, Math.round(num('rabbits', 0))));
      const chickens = totalHeads - rabbits;
      const currentFeet = chickens * 2 + rabbits * 4;
      const targetFeet = Math.round(num('targetFeet', 94));
      return { chickens, rabbits, currentFeet, feetDiff: currentFeet - targetFeet };
    }
    case 'buoyancy': {
      const vol = 200; // cm^3
      const g = 10;
      const waterLevel = num('waterLevel', 68) / 100;
      const rhoObj = num('objectDensity', 0.75);
      const rhoLiq = num('liquidDensity', 1.0);
      const hooked = bool('hooked', true);
      const gravity = (rhoObj * vol * g) / 1000;
      let submergedRatio = 0;
      if (hooked) {
        submergedRatio = Math.max(0, Math.min(1, (waterLevel - 0.32) / 0.36));
      } else {
        submergedRatio = rhoObj < rhoLiq ? rhoObj / rhoLiq : 1;
        if (waterLevel < 0.25) submergedRatio *= waterLevel / 0.25;
      }
      const displaced = vol * submergedRatio;
      const buoyancy = (rhoLiq * displaced * g) / 1000;
      const springReading = hooked ? Math.max(0, gravity - buoyancy) : 0;
      return { gravity, buoyancy, springReading, displaced };
    }
    case 'circuit': {
      const mode = String(raw.mode || 'parallel');
      const V = num('voltage', 6);
      const r1 = Math.max(0.5, num('r1', 6));
      const r2 = Math.max(0.5, num('r2', 6));
      const switchOn = bool('switchOn', true);
      const bulb2Ok = bool('bulb2Ok', true);
      if (!switchOn) return { totalCurrent: 0, p1: 0, p2: 0, totalR: 0 };
      if (mode === 'series') {
        if (!bulb2Ok) return { totalCurrent: 0, p1: 0, p2: 0, totalR: 999 };
        const totalR = r1 + r2;
        const I = V / totalR;
        return { totalCurrent: I, p1: I * I * r1, p2: I * I * r2, totalR };
      }
      const i1 = V / r1;
      const i2 = bulb2Ok ? V / r2 : 0;
      const totalCurrent = i1 + i2;
      const totalR = totalCurrent > 0 ? V / totalCurrent : 999;
      return { totalCurrent, p1: i1 * V, p2: i2 * V, totalR };
    }
    case 'traffic': {
      const cars = num('carCount', 20);
      const reaction = num('reaction', 1.0);
      const limit = num('speedLimit', 80);
      const densityFactor = Math.max(0, (cars - 11) / 19);
      const jamRatio = Math.min(0.85, densityFactor * (0.45 + reaction * 0.45));
      const avgSpeed = Math.max(8, limit * (1 - jamRatio * 0.78));
      const jammedCars = Math.round(cars * jamRatio);
      const throughput = Math.max(12, Math.round((avgSpeed / Math.max(1, limit)) * 100));
      return { avgSpeed, jammedCars, throughput };
    }
    case 'compound': {
      const P = num('principal', 10);
      const r = num('rate', 10) / 100;
      const y = Math.max(1, Math.round(num('years', 25)));
      const monthlyWan = num('monthly', 1000) / 10000;
      let total = P;
      const mr = r / 12;
      for (let m = 0; m < y * 12; m++) {
        total = total * (1 + mr) + monthlyWan;
      }
      const totalInvested = P + monthlyWan * y * 12;
      const simpleTotal = P * (1 + r * y) + monthlyWan * y * 12 * (1 + r * y * 0.5);
      const doubleYears = r > 0.001 ? 72 / (r * 100) : 99;
      return { compoundTotal: total, simpleTotal, totalInvested, doubleYears };
    }
    case 'chibi': {
      const angle = num('windAngle', -45); // -45 is ideal SE wind
      const speed = num('windSpeed', 6);
      const chained = bool('chained', true);
      const diff = Math.abs(angle - -45);
      const favor = Math.max(0, Math.round((1 - diff / 135) * 100));
      const caoBurned = favor > 50 ? Math.min(100, Math.round((favor / 100) * speed * (chained ? 16 : 7))) : 0;
      const wuBurned = favor < 30 ? Math.min(85, Math.round(((30 - favor) / 30) * speed * 9)) : 0;
      return { caoBurned, wuBurned, windFavor: favor };
    }
    case 'flight': {
      const speed = num('speed', 420) / 3.6;
      const aoa = num('aoa', 6);
      const wing = num('wing', 36);
      const mass = num('mass', 28);
      const cl = aoa <= 15 ? 0.18 + aoa * 0.085 : Math.max(0.42, 1.46 - (aoa - 15) * 0.22);
      const lift = (0.5 * 1.225 * speed * speed * wing * cl) / 1000;
      const weight = mass * 9.81;
      return { lift, weight, margin: lift - weight, cl };
    }
    case 'poker_gto': {
      const potBb = num('potBb', 12);
      const betPct = num('betSize', 66) / 100;
      const bluffPct = num('bluffFrequency', 33) / 100;
      const betBb = potBb * betPct;
      const potOdds = betBb > 0.01 ? potBb / betBb : 8;
      const valuePct = 1 - bluffPct;
      const foldEquity = Math.min(0.75, Math.max(0.15, 0.35 + betPct * 0.4));
      const expectedValue =
        valuePct * (potBb + betBb * foldEquity) +
        bluffPct * (potBb * foldEquity - betBb * (1 - foldEquity));
      const exploit = Math.abs(0.33 - bluffPct) * 120 + Math.abs(0.66 - betPct) * 45;
      return { potOdds, expectedValue, exploit };
    }
    case 'formula_lab': {
      const vars: Record<string, number> = {};
      for (const c of spec.controls) {
        if (c.type === 'slider') vars[c.key] = num(c.key, Number(c.defaultValue) || 1);
      }
      const out: Record<string, number> = {};
      for (const rd of spec.readouts) {
        out[rd.key] = rd.formula ? evaluateFormula(rd.formula, vars) : 0;
      }
      return out;
    }
    default:
      return {};
  }
}

@Injectable()
export class LabEvalService {
  /**
   * Evaluate and auto-repair (up to 2 attempts), mirroring elpis-eval Rubric discipline.
   */
  verifyAndRepair(input: ExperimentSpec): { spec: ExperimentSpec; report: EvalReport } {
    // 生成式画面由 lab.generative 真实运行校验，这里不重复打分
    if (input.template === 'generated' && input.evalReport) {
      return { spec: input, report: input.evalReport };
    }
    const start = Date.now();
    const spec: ExperimentSpec = JSON.parse(JSON.stringify(input));
    const repairs: string[] = [];
    let attempts = 0;
    let lastDims: EvalDimensionResult[] = [];
    let score = 0;

    while (attempts < 2) {
      attempts++;
      lastDims = this.runRubric(spec);
      score = lastDims.reduce((acc, d) => acc + d.score, 0);
      const passed = score >= 85 && lastDims.every((d) => d.score >= 15);
      if (passed || attempts >= 2) break;
      const fixed = this.repair(spec);
      repairs.push(...fixed);
      if (fixed.length === 0) break;
    }

    const report: EvalReport = {
      score,
      passed: score >= 80 && lastDims.every((d) => d.score >= 15),
      attempts,
      repaired: repairs.length > 0,
      repairs,
      durationMs: Math.max(1, Date.now() - start),
      dimensions: lastDims,
      checkedAt: new Date().toISOString(),
    };
    spec.evalReport = report;
    return { spec, report };
  }

  evaluateOnly(spec: ExperimentSpec): EvalReport {
    const start = Date.now();
    const dimensions = this.runRubric(spec);
    const score = dimensions.reduce((acc, d) => acc + d.score, 0);
    return {
      score,
      passed: score >= 80 && dimensions.every((d) => d.score >= 15),
      attempts: 1,
      repaired: false,
      repairs: [],
      durationMs: Math.max(1, Date.now() - start),
      dimensions,
      checkedAt: new Date().toISOString(),
    };
  }

  private runRubric(spec: ExperimentSpec): EvalDimensionResult[] {
    return [
      this.checkSchemaIntegrity(spec),
      this.checkParamBounds(spec),
      this.checkEngineInvariants(spec),
      this.checkPlayabilityBudget(spec),
    ];
  }

  private checkSchemaIntegrity(spec: ExperimentSpec): EvalDimensionResult {
    const details: string[] = [];
    let score = 25;
    if (!spec.id || !spec.title) {
      score -= 10;
      details.push('缺少实验 id 或标题');
    }
    if (!VALID_TEMPLATES.includes(spec.template)) {
      score -= 15;
      details.push(`未知模板类型: ${String(spec.template)}`);
    }
    if (!Array.isArray(spec.controls) || spec.controls.length === 0) {
      score -= 10;
      details.push('缺少交互控件');
    }
    if (!Array.isArray(spec.readouts) || spec.readouts.length === 0) {
      score -= 10;
      details.push('缺少实时读数');
    }
    if (details.length === 0) details.push('核心字段、模板枚举、控件与读数均完整');
    return {
      id: 'schema_integrity',
      label: 'Schema 完整性',
      score: Math.max(0, score),
      maxScore: 25,
      passed: score >= 20,
      details,
    };
  }

  private checkParamBounds(spec: ExperimentSpec): EvalDimensionResult {
    const details: string[] = [];
    let score = 25;
    for (const c of spec.controls || []) {
      if (c.type === 'slider') {
        const min = Number(c.min);
        const max = Number(c.max);
        const step = Number(c.step);
        const def = Number(c.defaultValue);
        if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
          score -= 8;
          details.push(`滑块 ${c.key} 区间非法 (${min}~${max})`);
        }
        if (!Number.isFinite(step) || step <= 0) {
          score -= 6;
          details.push(`滑块 ${c.key} 步长非法 (${step})`);
        }
        if (!Number.isFinite(def) || def < min || def > max) {
          score -= 6;
          details.push(`滑块 ${c.key} 默认值 ${def} 超出区间`);
        }
      }
      if (c.type === 'segment' && (!Array.isArray(c.options) || c.options.length < 2)) {
        score -= 8;
        details.push(`分段控件 ${c.key} 选项不足`);
      }
    }
    if (details.length === 0) details.push('所有滑块区间、步长与默认值安全有效');
    return {
      id: 'param_bounds',
      label: '参数边界与安全',
      score: Math.max(0, score),
      maxScore: 25,
      passed: score >= 20,
      details,
    };
  }

  private checkEngineInvariants(spec: ExperimentSpec): EvalDimensionResult {
    const details: string[] = [];
    let score = 25;
    if (!VALID_TEMPLATES.includes(spec.template)) {
      return {
        id: 'engine_invariants',
        label: '引擎不变量试跑',
        score: 0,
        maxScore: 25,
        passed: false,
        details: ['模板非法，跳过试跑'],
      };
    }

    const base: Record<string, number | boolean | string> = {};
    const low: Record<string, number | boolean | string> = {};
    const high: Record<string, number | boolean | string> = {};
    for (const c of spec.controls || []) {
      base[c.key] = c.defaultValue;
      low[c.key] = c.type === 'slider' ? (c.min ?? 0) : c.defaultValue;
      high[c.key] = c.type === 'slider' ? (c.max ?? 10) : c.defaultValue;
    }

    if (spec.template === 'formula_lab') {
      const sampleVars: Record<string, number> = {};
      for (const c of spec.controls || []) {
        if (c.type === 'slider') sampleVars[c.key] = Number(c.defaultValue) || 1;
      }
      for (const rd of spec.readouts || []) {
        if (!rd.formula || !isValidFormula(rd.formula, sampleVars)) {
          score -= 10;
          details.push(`公式 ${rd.key} 校验失败: ${rd.formula || '空'}`);
        }
      }
      if (spec.formulaCurve && !isValidFormula(spec.formulaCurve.yFormula, sampleVars)) {
        score -= 8;
        details.push(`曲线公式校验失败`);
      }
    }

    try {
      const rBase = computeReadouts(spec, base);
      const rLow = computeReadouts(spec, low);
      const rHigh = computeReadouts(spec, high);
      const allValues = [...Object.values(rBase), ...Object.values(rLow), ...Object.values(rHigh)];
      if (allValues.some((v) => !Number.isFinite(v))) {
        score -= 12;
        details.push('边界扫参出现 NaN 或 Infinity');
      }
      const changed = Object.keys(rBase).some(
        (k) => Math.abs((rHigh[k] ?? 0) - (rLow[k] ?? 0)) > 1e-6,
      );
      if (!changed && spec.controls.some((c) => c.type === 'slider')) {
        score -= 8;
        details.push('滑块从最小到最大未引起读数变化');
      }
    } catch (err) {
      score -= 15;
      details.push(`引擎试跑异常: ${err instanceof Error ? err.message : 'unknown'}`);
    }

    if (details.length === 0) details.push('min / default / max 三态试跑无溢出，核心读数联动正常');
    return {
      id: 'engine_invariants',
      label: '引擎不变量试跑',
      score: Math.max(0, score),
      maxScore: 25,
      passed: score >= 20,
      details,
    };
  }

  private checkPlayabilityBudget(spec: ExperimentSpec): EvalDimensionResult {
    const details: string[] = [];
    let score = 25;
    const ctrlCount = (spec.controls || []).length;
    const rdCount = (spec.readouts || []).length;
    if (ctrlCount < 1 || ctrlCount > 6) {
      score -= 8;
      details.push(`控件数量 ${ctrlCount} 超出推荐预算 (1~6)`);
    }
    if (rdCount < 2 || rdCount > 5) {
      score -= 6;
      details.push(`读数数量 ${rdCount} 超出推荐预算 (2~5)`);
    }
    if (!spec.challenge || spec.challenge.length > 48) {
      score -= 6;
      details.push('探索挑战缺失或过长（应 ≤ 48 字）');
    }
    if (spec.subtitle && spec.subtitle.length > 52) {
      score -= 5;
      details.push('副标题过长（避免答案段落）');
    }
    if (details.length === 0) details.push('控件与读数节奏克制，无长段落讲解，符合 3 秒上手标准');
    return {
      id: 'playability_budget',
      label: '交互预算与可玩性',
      score: Math.max(0, score),
      maxScore: 25,
      passed: score >= 20,
      details,
    };
  }

  private repair(spec: ExperimentSpec): string[] {
    const fixed: string[] = [];
    if (!VALID_TEMPLATES.includes(spec.template)) {
      spec.template = 'formula_lab';
      fixed.push('非法模板已回退至 formula_lab');
    }
    spec.controls = (spec.controls || []).slice(0, 6).map((c: ExperimentControl) => {
      if (c.type === 'slider') {
        let min = Number.isFinite(Number(c.min)) ? Number(c.min) : 0;
        let max = Number.isFinite(Number(c.max)) ? Number(c.max) : 10;
        if (min >= max) {
          max = min + 10;
          fixed.push(`修正 ${c.key} 区间为 ${min}~${max}`);
        }
        let step = Number(c.step);
        if (!Number.isFinite(step) || step <= 0) {
          step = Number(((max - min) / 20).toFixed(2)) || 1;
          fixed.push(`修正 ${c.key} 步长为 ${step}`);
        }
        let def = Number(c.defaultValue);
        if (!Number.isFinite(def) || def < min || def > max) {
          def = Math.min(max, Math.max(min, (min + max) / 2));
          fixed.push(`钳位 ${c.key} 默认值为 ${def}`);
        }
        return { ...c, min, max, step, defaultValue: def };
      }
      return c;
    });
    if (spec.readouts.length > 5) {
      spec.readouts = spec.readouts.slice(0, 5);
      fixed.push('裁剪多余读数至 5 个');
    }
    if (!spec.challenge) {
      spec.challenge = '拖动下方参数滑块，观察右侧实时读数变化！';
      fixed.push('补齐探索挑战提示');
    } else if (spec.challenge.length > 48) {
      spec.challenge = `${spec.challenge.slice(0, 44)}…`;
      fixed.push('压缩过长的挑战文案');
    }
    if (spec.subtitle && spec.subtitle.length > 52) {
      spec.subtitle = `${spec.subtitle.slice(0, 48)}…`;
      fixed.push('压缩过长的副标题');
    }
    return fixed;
  }
}
