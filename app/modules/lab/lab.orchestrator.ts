import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import * as crypto from 'crypto';
import type {
  AgentStepEvent,
  DecomposeResult,
  ExperimentSpec,
  SubjectType,
  TemplateType,
} from '../../contracts/lab.types';
import { FORMULA_FALLBACKS, SEED_EXPERIMENTS } from './lab.seeds';
import { FLIGHT_SPEC, looksGenericPlaceholder, matchConcept } from './lab.concepts';
import { ensureFormulaLabVisual, normalizeLabVisual } from './lab.visual';
import { ensureFormulaLabScene } from './lab.scene';
import { LabEvalService } from './lab.eval';
import { LabRepository } from './lab.repository';
import { isValidFormula } from './lab.formula';
import { LabGenerativeService } from './lab.generative';

export type SseEmitter = (event: string, data: unknown) => void;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function uid(): string {
  return `exp-${crypto.randomBytes(4).toString('hex')}`;
}

const SUBJECT_ACCENT: Record<SubjectType, string> = {
  math: '#d97706',
  physics: '#0284c7',
  traffic: '#e11d48',
  finance: '#059669',
  history: '#dc2626',
  science: '#4f46e5',
};

const TEMPLATE_LABELS: Record<TemplateType, string> = {
  chicken_rabbit: '2.5D 栅栏计数农场',
  buoyancy: '2.5D 玻璃水槽 + 弹簧秤',
  circuit: '2.5D 物理电路面包板',
  traffic: '2.5D 环形高架 IDM 跟驰',
  compound: '2.5D 立体复利柱阵',
  chibi: '2.5D 长江古战盘',
  flight: '2.5D 飞机升力跑道',
  poker_gto: '2.5D 德州牌桌 GTO 沙盘',
  formula_lab: '2.5D 概念公式曲线台',
  generated: '模型现写的原理画面',
};

@Injectable()
export class LabOrchestratorService {
  constructor(
    private readonly repo: LabRepository,
    private readonly evalService: LabEvalService,
    private readonly configService: ConfigService,
    private readonly generative?: LabGenerativeService,
  ) {}

  hasLlmConfigured(): boolean {
    const cfg = this.getLlmConfig();
    return Boolean(cfg?.apiKey && cfg?.baseURL && cfg?.model);
  }

  private getLlmConfig(): { baseURL?: string; model?: string; apiKey?: string } | undefined {
    const defaultKey = (this.configService?.get('ai.llm.default') as string) || 'qwen';
    return this.configService?.get(`ai.llm.models.${defaultKey}`) as
      | { baseURL?: string; model?: string; apiKey?: string }
      | undefined;
  }

  async generateStream(
    prompt: string,
    emit: SseEmitter,
    options?: { instant?: boolean; mode?: 'auto' | 'offline' },
  ): Promise<ExperimentSpec> {
    const fast = Boolean(options?.instant);
    const tick = (ms: number) => (fast ? Promise.resolve() : sleep(ms));
    const emitStep = (step: AgentStepEvent) => emit('agent_step', step);

    const text = (prompt || '').trim() || '鸡兔同笼，35个头，94只脚';

    // 配置了大模型时：由模型分析原理并现写画面（真实运行校验 + 自动修复），失败直接报错，不再静默降级。
    // 下面的关键词预设链路只在离线模式 / 未配置模型时使用。
    if (options?.mode !== 'offline' && this.generative?.isConfigured()) {
      return this.generative.generate(text, emit);
    }

    // 1. DECOMPOSER
    const t0 = Date.now();
    emitStep({
      role: 'decomposer',
      state: 'thinking',
      title: '拆解 Agent',
      message: '识别学科、核心变量与题目数值…',
    });
    await tick(260);

    const offlineDec = this.decomposeOffline(text);
    let llmPayload: Record<string, unknown> | null = null;
    if (options?.mode !== 'offline' && this.hasLlmConfigured()) {
      llmPayload = await this.callLlmPlanner(text, offlineDec);
    }

    const decomposed = this.mergeDecompose(offlineDec, llmPayload);
    emitStep({
      role: 'decomposer',
      state: 'done',
      title: '拆解 Agent',
      message: `命中「${decomposed.title}」· ${decomposed.grade}`,
      durationMs: Date.now() - t0,
    });

    // 2. DESIGNER
    const t1 = Date.now();
    emitStep({
      role: 'designer',
      state: 'thinking',
      title: '交互设计 Agent',
      message: `规划 ${TEMPLATE_LABELS[decomposed.template]} 与滑块联动…`,
    });
    await tick(320);

    const draft = this.buildDraftSpec(text, decomposed, llmPayload);
    emitStep({
      role: 'designer',
      state: 'done',
      title: '交互设计 Agent',
      message: `设计 ${draft.controls.length} 个控件、${draft.readouts.length} 项实时读数`,
      durationMs: Date.now() - t1,
    });

    // 3. BUILDER
    const t2 = Date.now();
    emitStep({
      role: 'builder',
      state: 'thinking',
      title: '沙盘生成 Agent',
      message: '编译 2.5D 实验台 Spec 与物理边界…',
    });
    await tick(280);
    emitStep({
      role: 'builder',
      state: 'done',
      title: '沙盘生成 Agent',
      message: `已生成 ${draft.template} 沙盘包`,
      durationMs: Date.now() - t2,
    });

    // 4. VERIFIER (elpis-eval style)
    const t3 = Date.now();
    emitStep({
      role: 'verifier',
      state: 'thinking',
      title: '自动校验 Agent',
      message: '执行 4 维 Rubric 评测与三态边界扫参…',
    });
    await tick(280);

    const { spec: verifiedSpec, report } = this.evalService.verifyAndRepair(draft);
    const spec = ensureFormulaLabScene(ensureFormulaLabVisual(verifiedSpec), llmPayload?.scene);
    if (spec !== verifiedSpec) this.repo.save(spec);
    emitStep({
      role: 'verifier',
      state: report.passed ? 'done' : 'warn',
      title: '自动校验 Agent',
      message: report.repaired
        ? `自愈修复 ${report.repairs.length} 项，评分 ${report.score}/100`
        : `4 维校验全部通过 · ${report.score}/100`,
      durationMs: Date.now() - t3,
    });

    const saved = this.repo.save(spec);
    emit('experiment_ready', { experiment: saved, report });
    return saved;
  }

  private decomposeOffline(text: string): DecomposeResult {
    const low = text.toLowerCase();

    if (/鸡兔|同笼|雉兔|脚.*头|头.*脚/.test(text)) {
      const nums = this.extractChickenRabbitNumbers(text);
      return {
        title: `鸡兔同笼（${nums.totalHeads}头 ${nums.targetFeet}脚）`,
        subtitle: '每把 1 只鸡换成兔，笼子里立刻多出 2 只脚',
        subject: 'math',
        grade: '小学四年级',
        template: 'chicken_rabbit',
        extractedNumbers: nums,
        challenge: `拖动「兔子数量」，让总脚数刚好等于 ${nums.targetFeet} 只！`,
        ahaLine: '总头数不变，鸡变兔 +1，总脚数恒定 +2',
      };
    }
    if (/浮力|阿基米德|排水|弹簧秤|盐水|浮沉|小船|为什么会浮|铁块.*沉/.test(text)) {
      return {
        title: '阿基米德浮力台',
        subtitle: '拖动物块浸入水面，看排水量、浮力与弹簧秤联动',
        subject: 'physics',
        grade: '初中八年级',
        template: 'buoyancy',
        extractedNumbers: {},
        challenge: '切换液体为「浓盐水」，观察物体浮力与弹簧秤示数变化！',
        ahaLine: '浮力 = 排开液体的重力，浸入越深、液体越浓，浮力越大',
      };
    }
    if (/串联|并联|电路|灯泡|开关|小灯泡/.test(text)) {
      return {
        title: '串联与并联电路台',
        subtitle: '切换连接方式或拧下 L2 灯泡，秒懂串并联区别',
        subject: 'physics',
        grade: '初中九年级',
        template: 'circuit',
        extractedNumbers: {},
        challenge: '在串联和并联下分别关闭「L2 完好」，看 L1 亮不亮！',
        ahaLine: '串联一条路一断全灭；并联各走各路互不干扰',
      };
    }
    if (/堵车|拥堵|幽灵堵车|高速|跟车|刹车波|红绿灯/.test(text)) {
      const carMatch = text.match(/(\d+)\s*辆/);
      return {
        title: '幽灵堵车环形公路',
        subtitle: '没有红绿灯也没有车祸，为什么车会突然全堵死？',
        subject: 'traffic',
        grade: '全龄通识',
        template: 'traffic',
        extractedNumbers: carMatch ? { carCount: Math.min(30, Math.max(8, Number(carMatch[1]))) } : {},
        challenge: '多放几辆车并点「前车轻点刹车」，看红灯波浪往后传！',
        ahaLine: '车距越近、反应越慢，一次轻刹就会放大成长龙拥堵',
      };
    }
    if (/复利|利滚利|定投|理财|年化|雪球|利息|存钱/.test(text)) {
      const rateMatch = text.match(/(\d+(?:\.\d+)?)\s*%/);
      const yearMatch = text.match(/(\d+)\s*年/);
      const extracted: Record<string, number> = {};
      if (rateMatch) extracted.rate = Math.min(20, Math.max(1, Number(rateMatch[1])));
      if (yearMatch) extracted.years = Math.min(40, Math.max(5, Number(yearMatch[1])));
      return {
        title: '复利雪球实验台',
        subtitle: '对比单利与复利，拉长年限看最后几年的指数冲天',
        subject: 'finance',
        grade: '初中/高中/财商',
        template: 'compound',
        extractedNumbers: extracted,
        challenge: '把投资年限拉到 30 年以上，看复利如何甩开单利！',
        ahaLine: '前期几乎看不出差别，真正拉开差距的是最后 10 年',
      };
    }
    if (/赤壁|东风|火烧连营|诸葛亮|周瑜|曹操|铁索连环/.test(text)) {
      return {
        title: '赤壁之战 · 借东风',
        subtitle: '切换西北风与东南风，点火推演火烧连营',
        subject: 'history',
        grade: '小学/初中历史',
        template: 'chibi',
        extractedNumbers: {},
        challenge: '把风向调到东南风 (-45°)，点「点火出击」看战局逆转！',
        ahaLine: '曹军在北、孙刘在南；唯独东南风能顺风火烧连营',
      };
    }

    const recipe = matchConcept(text);
    if (recipe) {
      return {
        title: recipe.spec.title,
        subtitle: recipe.spec.subtitle,
        subject: recipe.spec.subject,
        grade: recipe.spec.grade,
        template: recipe.spec.template,
        extractedNumbers: { recipe: 1 },
        challenge: recipe.spec.challenge,
        ahaLine: recipe.spec.ahaLine,
      };
    }

    // Formula lab fallback matching
    if (/欧姆|电阻|电压|电流|ohm/.test(low)) {
      const f = FORMULA_FALLBACKS.ohm;
      return {
        title: f.title,
        subtitle: f.subtitle,
        subject: f.subject,
        grade: f.grade,
        template: 'formula_lab',
        extractedNumbers: { preset: 1 }, // ohm
        challenge: f.challenge,
        ahaLine: f.ahaLine,
      };
    }
    if (/自由落体|重力加速度|下落|引力|月球/.test(text)) {
      const f = FORMULA_FALLBACKS.freefall;
      return {
        title: f.title,
        subtitle: f.subtitle,
        subject: f.subject,
        grade: f.grade,
        template: 'formula_lab',
        extractedNumbers: { preset: 2 }, // freefall
        challenge: f.challenge,
        ahaLine: f.ahaLine,
      };
    }
    if (/杠杆|支点|撬起|力矩|跷跷板|滑轮/.test(text)) {
      const f = FORMULA_FALLBACKS.lever;
      return {
        title: f.title,
        subtitle: f.subtitle,
        subject: f.subject,
        grade: f.grade,
        template: 'formula_lab',
        extractedNumbers: { preset: 3 }, // lever
        challenge: f.challenge,
        ahaLine: f.ahaLine,
      };
    }

    const shortTitle = text.replace(/[？?！!。，,]/g, '').slice(0, 12) || '概念探索';
    return {
      title: `${shortTitle}实验台`,
      subtitle: '调节输入条件、作用时间和环境阻力，观察输出如何跟着变',
      subject: 'science',
      grade: '概念探索',
      template: 'formula_lab',
      extractedNumbers: { unmatched: 1 },
      challenge: '把输入条件拉高、把环境阻力降低，看输出效果如何上升！',
      ahaLine: '先抓住最关键的输入和阻力，因果关系会立刻显现',
    };
  }

  private extractChickenRabbitNumbers(text: string): { totalHeads: number; targetFeet: number } {
    const headMatch = text.match(/(\d+)\s*(?:个|只)?\s*头/);
    const feetMatch = text.match(/(\d+)\s*(?:只|条)?\s*(?:脚|足)/);
    let totalHeads = headMatch ? Number(headMatch[1]) : 35;
    let targetFeet = feetMatch ? Number(feetMatch[1]) : 94;
    if (!Number.isFinite(totalHeads) || totalHeads < 6) totalHeads = 12;
    if (totalHeads > 40) totalHeads = 40;
    const minFeet = totalHeads * 2;
    const maxFeet = totalHeads * 4;
    if (!Number.isFinite(targetFeet) || targetFeet < minFeet || targetFeet > maxFeet) {
      targetFeet = minFeet + Math.round((totalHeads * 0.4)) * 2;
    }
    if (targetFeet % 2 !== 0) targetFeet += 1;
    return { totalHeads, targetFeet };
  }

  private mergeDecompose(offline: DecomposeResult, llm: Record<string, unknown> | null): DecomposeResult {
    if (!llm) return offline;
    const allowed: TemplateType[] = [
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
    const locked = offline.template !== 'formula_lab' || Boolean(offline.extractedNumbers.recipe);
    const tpl = locked
      ? offline.template
      : allowed.includes(llm.template as TemplateType)
        ? (llm.template as TemplateType)
        : offline.template;
    const subjects: SubjectType[] = ['math', 'physics', 'traffic', 'finance', 'history', 'science'];
    const subj = locked
      ? offline.subject
      : subjects.includes(llm.subject as SubjectType)
        ? (llm.subject as SubjectType)
        : offline.subject;
    return {
      ...offline,
      template: tpl,
      subject: subj,
      title: locked
        ? offline.title
        : typeof llm.title === 'string' && llm.title.trim()
          ? llm.title.trim().slice(0, 22)
          : offline.title,
      subtitle: locked
        ? offline.subtitle
        : typeof llm.subtitle === 'string' && llm.subtitle.trim()
          ? llm.subtitle.trim().slice(0, 46)
          : offline.subtitle,
      grade: locked
        ? offline.grade
        : typeof llm.grade === 'string' && llm.grade.trim()
          ? llm.grade.trim().slice(0, 14)
          : offline.grade,
      challenge: locked
        ? offline.challenge
        : typeof llm.challenge === 'string' && llm.challenge.trim()
          ? llm.challenge.trim().slice(0, 44)
          : offline.challenge,
      ahaLine: locked
        ? offline.ahaLine
        : typeof llm.ahaLine === 'string' && llm.ahaLine.trim()
          ? llm.ahaLine.trim().slice(0, 44)
          : offline.ahaLine,
    };
  }

  private buildDraftSpec(
    prompt: string,
    dec: DecomposeResult,
    llm: Record<string, unknown> | null,
  ): ExperimentSpec {
    const now = new Date().toISOString();
    const modelCfg = this.getLlmConfig();
    const isAi = Boolean(llm);

    if (dec.template === 'flight') {
      const cloned: ExperimentSpec = {
        ...JSON.parse(JSON.stringify(FLIGHT_SPEC)),
        id: uid(),
        prompt,
        meta: {
          author: '我创建的实验',
          source: isAi ? 'ai' : 'offline',
          model: isAi ? modelCfg?.model : undefined,
          featured: false,
          likes: 1,
          plays: 1,
          createdAt: now,
        },
      };
      cloned.title = dec.title;
      cloned.subtitle = dec.subtitle;
      cloned.challenge = dec.challenge;
      cloned.ahaLine = dec.ahaLine;
      cloned.grade = dec.grade;
      return cloned;
    }

    const recipe = matchConcept(prompt);
    if (recipe && recipe.template !== 'formula_lab') {
      const cloned: ExperimentSpec = {
        ...JSON.parse(JSON.stringify(recipe.spec)),
        id: uid(),
        prompt,
        title: dec.title || recipe.spec.title,
        subtitle: dec.subtitle || recipe.spec.subtitle,
        challenge: dec.challenge || recipe.spec.challenge,
        ahaLine: dec.ahaLine || recipe.spec.ahaLine,
        grade: dec.grade || recipe.spec.grade,
        meta: {
          author: '我创建的实验',
          source: isAi ? 'ai' : 'offline',
          model: isAi ? modelCfg?.model : undefined,
          featured: false,
          likes: 1,
          plays: 1,
          createdAt: now,
        },
      };
      return cloned;
    }
    if (recipe && recipe.template === 'formula_lab') {
      return ensureFormulaLabVisual({
        ...JSON.parse(JSON.stringify(recipe.spec)),
        id: uid(),
        prompt,
        title: dec.title || recipe.spec.title,
        subtitle: dec.subtitle || recipe.spec.subtitle,
        challenge: dec.challenge || recipe.spec.challenge,
        ahaLine: dec.ahaLine || recipe.spec.ahaLine,
        meta: {
          author: '我创建的实验',
          source: isAi ? 'ai' : 'offline',
          model: isAi ? modelCfg?.model : undefined,
          featured: false,
          likes: 1,
          plays: 1,
          createdAt: now,
        },
      });
    }

    // Clone matching flagship seed if one of the 6 templates
    const seed = SEED_EXPERIMENTS.find((s) => s.template === dec.template);
    if (seed) {
      const cloned: ExperimentSpec = JSON.parse(JSON.stringify(seed));
      cloned.id = uid();
      cloned.prompt = prompt;
      cloned.title = dec.title;
      cloned.subtitle = dec.subtitle;
      cloned.grade = dec.grade;
      cloned.challenge = dec.challenge;
      cloned.ahaLine = dec.ahaLine;

      // Apply extracted numbers
      for (const c of cloned.controls) {
        if (c.type === 'slider' && dec.extractedNumbers[c.key] !== undefined) {
          c.defaultValue = dec.extractedNumbers[c.key];
        }
      }
      if (dec.template === 'chicken_rabbit' && dec.extractedNumbers.totalHeads) {
        const heads = dec.extractedNumbers.totalHeads;
        const feet = dec.extractedNumbers.targetFeet;
        const rabbitCtrl = cloned.controls.find((c) => c.key === 'rabbits');
        if (rabbitCtrl) {
          rabbitCtrl.max = heads;
          rabbitCtrl.defaultValue = Math.max(0, Math.min(heads, Math.floor(heads * 0.15)));
        }
        const feetCtrl = cloned.controls.find((c) => c.key === 'targetFeet');
        if (feetCtrl) {
          feetCtrl.max = Math.max(140, heads * 4);
          feetCtrl.defaultValue = feet;
        }
        cloned.presets.unshift({
          label: `本题 (${heads}头/${feet}脚)`,
          values: { totalHeads: heads, rabbits: Math.floor(heads * 0.15), targetFeet: feet },
        });
        cloned.presets = cloned.presets.slice(0, 4);
      }

      cloned.meta = {
        author: '我创建的实验',
        source: isAi ? 'ai' : 'offline',
        model: isAi ? modelCfg?.model : undefined,
        featured: false,
        likes: 1,
        plays: 1,
        createdAt: now,
      };
      return cloned;
    }

    // Custom formula_lab from LLM if valid
    if (llm && Array.isArray(llm.controls) && Array.isArray(llm.readouts)) {
      const safeSpec = this.tryBuildFormulaFromLlm(prompt, dec, llm, now, modelCfg?.model);
      if (safeSpec) return safeSpec;
    }

    // Offline formula_lab fallback — never emit generic X/k/b placeholders
    const presetIdx = dec.extractedNumbers.preset || 0;
    const base =
      presetIdx === 1
        ? FORMULA_FALLBACKS.ohm
        : presetIdx === 2
          ? FORMULA_FALLBACKS.freefall
          : presetIdx === 3
            ? FORMULA_FALLBACKS.lever
            : this.buildConceptBoundFallback(prompt, dec);

    return ensureFormulaLabVisual({
      ...JSON.parse(JSON.stringify(base)),
      id: uid(),
      prompt,
      title: presetIdx ? base.title : dec.title,
      subtitle: presetIdx ? base.subtitle : dec.subtitle,
      subject: dec.subject,
      grade: dec.grade,
      accentColor: SUBJECT_ACCENT[dec.subject] || '#4f46e5',
      challenge: presetIdx ? base.challenge : dec.challenge,
      ahaLine: presetIdx ? base.ahaLine : dec.ahaLine,
      meta: {
        author: '我创建的实验',
        source: 'offline',
        featured: false,
        likes: 1,
        plays: 1,
        createdAt: now,
      },
    });
  }

  private buildConceptBoundFallback(
    prompt: string,
    dec: DecomposeResult,
  ): Omit<ExperimentSpec, 'id' | 'prompt' | 'meta'> {
    return {
      title: dec.title,
      subtitle: dec.subtitle,
      subject: dec.subject,
      grade: dec.grade,
      template: 'formula_lab',
      accentColor: SUBJECT_ACCENT[dec.subject] || '#4f46e5',
      challenge: dec.challenge,
      ahaLine: dec.ahaLine,
      controls: [
        { key: 'level', label: '输入条件', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
        { key: 'time', label: '作用时间', type: 'slider', min: 1, max: 20, step: 0.5, defaultValue: 6, unit: 's' },
        { key: 'resist', label: '环境阻力', type: 'slider', min: 0, max: 80, step: 1, defaultValue: 20, unit: '%' },
      ],
      readouts: [
        {
          key: 'effect',
          label: '输出效果',
          unit: '',
          precision: 1,
          accent: 'primary',
          formula: '(100 * level / (level + 25)) * (time / (time + 2)) * (1 - resist / 120)',
        },
        {
          key: 'rate',
          label: '变化速率',
          unit: '',
          precision: 1,
          accent: 'warning',
          formula: '(100 * level / (level + 25)) * (1 - resist / 120) / (time + 2)',
        },
        {
          key: 'remain',
          label: '剩余损耗',
          unit: '%',
          precision: 0,
          accent: 'danger',
          formula: 'resist',
        },
      ],
      presets: [
        { label: '弱条件', values: { level: 20, time: 3, resist: 40 } },
        { label: '标准条件', values: { level: 40, time: 6, resist: 20 } },
        { label: '强条件低损耗', values: { level: 85, time: 12, resist: 8 } },
      ],
      formulaCurve: {
        xKey: 'level',
        yKey: 'effect',
        xLabel: '输入条件 (%)',
        yLabel: '输出效果',
        yFormula: '(100 * level / (level + 25)) * (time / (time + 2)) * (1 - resist / 120)',
        samples: 40,
      },
    };
  }

  private tryBuildFormulaFromLlm(
    prompt: string,
    dec: DecomposeResult,
    llm: Record<string, unknown>,
    now: string,
    model?: string,
  ): ExperimentSpec | null {
    try {
      const rawControls = (llm.controls as Array<Record<string, unknown>>).slice(0, 4);
      const controls = rawControls
        .map((c, idx) => {
          const key = String(c.key || `v${idx + 1}`).replace(/[^a-zA-Z0-9_]/g, '') || `v${idx + 1}`;
          const min = Number(c.min ?? 1);
          const max = Number(c.max ?? 20);
          const step = Number(c.step ?? 1);
          const defaultValue = Number(c.defaultValue ?? (min + max) / 2);
          return {
            key,
            label: String(c.label || key).slice(0, 12),
            type: 'slider' as const,
            min: Number.isFinite(min) ? min : 1,
            max: Number.isFinite(max) && max > min ? max : min + 10,
            step: Number.isFinite(step) && step > 0 ? step : 1,
            defaultValue: Number.isFinite(defaultValue) ? defaultValue : (min + max) / 2,
            unit: String(c.unit || '').slice(0, 6),
          };
        });

      if (controls.length < 1) return null;
      if (looksGenericPlaceholder({ controls, readouts: llm.readouts as Array<{ key?: string; label?: string }> })) {
        return null;
      }
      const sampleVars: Record<string, number> = {};
      for (const c of controls) sampleVars[c.key] = Number(c.defaultValue);

      const rawReadouts = (llm.readouts as Array<Record<string, unknown>>).slice(0, 4);
      const readouts = rawReadouts
        .filter((r) => typeof r.formula === 'string' && isValidFormula(r.formula, sampleVars))
        .map((r, idx) => ({
          key: String(r.key || `r${idx + 1}`).replace(/[^a-zA-Z0-9_]/g, '') || `r${idx + 1}`,
          label: String(r.label || `指标 ${idx + 1}`).slice(0, 10),
          unit: String(r.unit || '').slice(0, 6),
          precision: Number.isFinite(Number(r.precision)) ? Number(r.precision) : 1,
          accent: (['primary', 'warning', 'success', 'danger', 'neutral'][idx % 5]) as
            | 'primary'
            | 'warning'
            | 'success'
            | 'danger'
            | 'neutral',
          formula: String(r.formula),
        }));

      if (readouts.length < 2) return null;
      const firstY = readouts[0];
      const firstX =
        controls.find((c) => new RegExp(`(^|[^A-Za-z0-9_])${c.key}([^A-Za-z0-9_]|$)`).test(firstY.formula)) ||
        controls[0];
      const visual = normalizeLabVisual(llm.labVisual ?? llm.visual, prompt, dec.subject);
      return ensureFormulaLabVisual({
        id: uid(),
        prompt,
        title: dec.title,
        subtitle: dec.subtitle,
        subject: dec.subject,
        grade: dec.grade,
        template: 'formula_lab',
        accentColor: SUBJECT_ACCENT[dec.subject] || '#4f46e5',
        challenge: dec.challenge,
        ahaLine: dec.ahaLine,
        controls,
        readouts,
        visual,
        presets: [
          {
            label: '默认态',
            values: Object.fromEntries(controls.map((c) => [c.key, c.defaultValue])),
          },
          {
            label: '高值对比',
            values: Object.fromEntries(controls.map((c) => [c.key, c.min + (c.max - c.min) * 0.85])),
          },
        ],
        formulaCurve: {
          xKey: firstX.key,
          yKey: firstY.key,
          xLabel: `${firstX.label}${firstX.unit ? ` (${firstX.unit})` : ''}`,
          yLabel: `${firstY.label}${firstY.unit ? ` (${firstY.unit})` : ''}`,
          yFormula: firstY.formula,
          samples: 40,
        },
        meta: {
          author: '我创建的实验',
          source: 'ai',
          model,
          featured: false,
          likes: 1,
          plays: 1,
          createdAt: now,
        },
      });
    } catch {
      return null;
    }
  }

  private async callLlmPlanner(
    prompt: string,
    fallback: DecomposeResult,
  ): Promise<Record<string, unknown> | null> {
    const cfg = this.getLlmConfig();
    if (!cfg?.apiKey || !cfg?.baseURL || !cfg?.model) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const endpoint = `${cfg.baseURL.replace(/\/+$/, '')}/chat/completions`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                '你是万物互动实验室的拆解与设计 Agent。严格返回 JSON，不要输出多余文字。' +
                '字段：template(chicken_rabbit|buoyancy|circuit|traffic|compound|chibi|flight|poker_gto|formula_lab)、' +
                'subject(math|physics|traffic|finance|history|science)、' +
                'title(<=16字)、subtitle(<=30字)、grade(<=10字)、challenge(<=34字)、ahaLine(<=34字)。' +
                '必须使用与用户概念直接对应的真实物理量/数学量，禁止主变量X、增益k、基线b、核心结果Y这类空壳标签。' +
                '飞机/飞行/升力必须选 template=flight。' +
                '仅当 template=="formula_lab" 时，额外返回 controls(2~3个滑块:{key,label,min,max,step,defaultValue,unit}) ' +
                '和 readouts(2~3个读数:{key,label,unit,precision,formula})，formula 仅使用 +-*/^() 和 controls 中的英文变量名及 abs/sqrt/sin/cos/log/exp/min/max；' +
                '同时返回 scene:{caption, core:{form,label,scaleBind,lossBind,lossLabel}}。' +
                'form 只能是 flame|wave|beam|vessel|orbit|stack|plant|balance|process，按概念选择可动画的形态；' +
                'scaleBind/lossBind 必须是 controls 里的 key。播放器只解释这份 scene，不要依赖事后手写专用画面。' +
                '若无专用模板，仍选 formula_lab，但不要用空壳变量名。',
            },
            {
              role: 'user',
              content: `用户输入：${prompt}\n参考候选模板：${fallback.template}`,
            },
          ],
        }),
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = data?.choices?.[0]?.message?.content;
      if (!raw) return null;
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
