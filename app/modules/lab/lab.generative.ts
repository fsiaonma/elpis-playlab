import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import * as crypto from 'crypto';
import type {
  AgentStepEvent,
  EvalDimensionResult,
  EvalReport,
  ExperimentControl,
  ExperimentExplain,
  ExperimentPreset,
  ExperimentReadout,
  ExperimentSpec,
  SubjectType,
} from '../../contracts/lab.types';
import { LabRepository } from './lab.repository';
import { chat, extractCode, extractJson, LlmError, type ChatMessage, type LlmConfig } from './lab.llm';
import { checkScene, type SceneCheckResult } from './lab.sandbox';
import { EXEMPLAR_CODE, EXEMPLAR_CONTROLS, EXEMPLAR_READOUTS } from './lab.exemplar';

type Emit = (event: string, data: unknown) => void;

const SUBJECTS: SubjectType[] = ['math', 'physics', 'traffic', 'finance', 'history', 'science'];
const SUBJECT_ACCENT: Record<SubjectType, string> = {
  math: '#f59e0b',
  physics: '#38bdf8',
  traffic: '#fb7185',
  finance: '#34d399',
  history: '#f87171',
  science: '#a78bfa',
};
const MAX_REPAIRS = 2;

const PLAN_SYSTEM = `你是「万物互联实验室」的原理分析师。用户会输入任意一个原理、道理、现象或问题（物理、化学、生物、数学、经济、心理、生活常识、工程设备都有可能）。
你的任务：真正弄懂它的因果机制，然后设计一个"可以动手玩"的互动画面，让人通过拖动控件亲眼看见这个道理为什么成立。

只输出一个 JSON 对象，字段如下：
{
  "title": "实验标题，≤14字",
  "subtitle": "一句话说明玩法或看点，≤30字",
  "subject": "math|physics|traffic|finance|history|science 之一（化学/生物/心理/生活常识等归 science）",
  "grade": "适合人群，≤10字，如 初中物理 / 全龄通识",
  "principle": "用2~3句大白话讲清核心机制：因为什么，所以什么",
  "steps": ["按因果顺序的3~4个关键步骤，每条≤30字"],
  "visualConcept": "画面方案，100~220字：画哪些具体的物体/角色/场景，各自在画面的什么位置，哪些部分会持续运动，每个控件改变后画面哪里会跟着变，观众从哪里'看见'因果",
  "controls": [2~4个控件],
  "readouts": [2~4个读数],
  "model": "定量或半定量模型：写出每个读数如何由控件值计算（公式或规则），数值要符合真实量级",
  "presets": [2~3个典型情景 {"label":"≤6字","values":{控件key:值}}],
  "challenge": "给用户的一个小挑战，≤34字，要能通过调控件完成",
  "ahaLine": "玩完应该恍然大悟的那句话，≤34字"
}

控件格式（key 用英文小驼峰）：
- 滑块 {"key","label"(≤8字),"type":"slider","min","max","step","defaultValue","unit"}
- 开关 {"key","label","type":"toggle","defaultValue":true|false}
- 选项 {"key","label","type":"segment","defaultValue","options":[{"label","value"}]}（2~4个选项）
- 动作按钮 {"key","label","type":"action","defaultValue":0}（点一下触发一次事件，如"点火""松手"，最多1个）
读数格式：{"key","label"(≤8字),"unit","precision"(小数位数0~3)}

硬性要求：
1. 控件和读数必须是这个原理里真实存在的量（如电压、入射角、利率、人数），禁止"输入条件/作用强度/输出效果/变量X"这类空壳。
2. 画面必须直接描绘机制本身——具体的物体、粒子、力、流动、角色——而不是一条函数曲线或柱状图。曲线最多作为画面角落的辅助。
3. 抽象的道理（经济、心理、博弈、哲理）要落到一个具体的可模拟情景上，例如用一群小人、货架、天平、水池来演。
4. 每个控件都必须能让画面发生肉眼可见的变化；不要设计改了也看不出区别的控件。
5. 至少一个滑块、至少 2 个可调控件。数值范围和读数量级必须符合真实世界（例如海洋潮差是 0.5~3 米而不是几十米，家用电压 220V），默认值要处在"有戏看"的位置。
6. 画面要能用 Canvas 2D 在 250 行代码内画出来，不要设计过于复杂的场景。`;

const CODE_SYSTEM = `你是「万物互联实验室」的画面工程师。根据给定的实验方案，用原生 JavaScript + Canvas 2D 写出这个原理的互动动画。你的代码会被宿主每帧调用。

## 代码契约
顶层可以定义常量、状态变量和辅助函数，并且必须定义：

function update(dt, t, p) { ... return { 读数key: 数字, ... }; }
  - dt：距上一帧的秒数（约 0.016）；t：累计秒数；p：当前控件值对象
  - p 中：滑块是 number，开关是 boolean，选项是该 option 的 value
  - 在这里推进模拟状态（粒子、位置等），并返回方案里**全部**读数 key，值必须是有限数字

function render(ctx, w, h, t, p, r) { ... }
  - ctx：CanvasRenderingContext2D；w、h：可用画布的 CSS 像素宽高；r：update 刚返回的读数
  - 每帧调用前画布已被清空，背景是宿主画好的深色，**不要填充整屏背景**

可选：function onAction(key, p) { ... }  当用户点击 type=action 的按钮时调用一次。

## 可用辅助 H（已注入，直接用）
H.clamp(v,a,b)  H.lerp(a,b,k)  H.map(v,inMin,inMax,outMin,outMax)（带钳制）  H.rand(a,b)  H.fmt(v,小数位)
H.rrect(ctx,x,y,w,h,r)  只建立圆角矩形路径，之后自己 ctx.fill()/ctx.stroke()
H.arrow(ctx,x1,y1,x2,y2,color,lineWidth)  画带箭头的线
H.text(ctx,str,x,y,{color,size,align,baseline,bold})  画文字，默认居中、13px、浅色
H.glow(ctx,x,y,r,color,alpha)  画一团柔光

## 布局
- w 大约 600~1200，h 大约 320~600，随屏幕变化。**所有坐标和尺寸都必须由 w、h 推出**（如 const cx = w/2; const s = Math.min(w, h)/480;），不能写死像素位置。
- 所有内容都画在 0~w、0~h 之内，四周留 12px 以上边距。文字不要互相重叠，也不要压在主体上。
- 不要画滑块、按钮，也不要画汇总读数的表格/面板（宿主界面在画面上方已经显示全部读数）。数值只标在对应物体旁边。
- 主体物体要画得足够大：核心场景应占画布面积的一半以上，不要缩在中间一小块。

## 画面质量
- 深色主题：主文字 #e2e8f0，次要文字 #94a3b8，线框 rgba(148,163,184,0.35)，强调色用方案里的 accentColor，配 2~3 个辅助色（暖色 #fbbf24 / #fb7185，冷色 #38bdf8 / #34d399）。
- 把物体画具体：用渐变、圆角、高光、半透明叠加画出质感，而不是几个纯色方块。
- 关键物体、箭头、区域必须有中文标注。
- 用箭头表示力、流向、因果，粗细或长度随数值变化。
- 必须有持续的动画来表现"过程"（粒子流动、波动、运动、闪烁），而不是静态示意图。
- 每个控件改变后，画面都必须有明显变化（大小、数量、速度、颜色、位置）。

## 健壮性（会被自动化测试逐项检查）
- 会用每个滑块的最小值、最大值、每个开关和选项分别运行，并在 620x340 与 1180x600 画布下运行，任何报错都算失败。
- 除法要防 0；Math.sqrt / Math.log 的参数要防负；半径不能为负（用 Math.max(0, r)）。
- addColorStop 的 offset 必须在 0~1。
- 粒子等数组必须有上限（≤300），不能无限增长。
- 用 dt 推进动画，不要假设固定帧率。
- 只能用 Canvas 2D 标准 API、Math 和 H。禁止：document、window、setTimeout、setInterval、requestAnimationFrame、fetch、Image、eval、Function、import、require、constructor。

## 质量范例
下面是一份达标的示例（原理：热气球为什么能升空；控件 ${EXEMPLAR_CONTROLS.map((c) => `${c.key}:${c.type}`).join('、')}；读数 ${EXEMPLAR_READOUTS.map((r) => r.key).join('、')}）。
请学习它的做法：统一缩放系数 s、拆成多个 draw 函数、物体有结构细节和渐变、粒子体现微观机制、箭头长度随数值变化、每个标注都有独立位置、所有数学都做了保护。
**只学习写法和精细程度，不要照搬它的内容、物体和布局**——你要画的是用户的原理。

\`\`\`js
${EXEMPLAR_CODE}
\`\`\`

## 输出
只输出一个 \`\`\`js 代码块，不要任何解释文字。代码量应与示例相当（120~240 行），写完整，不要省略，不要留 TODO。`;

function uid(): string {
  return `exp-${crypto.randomBytes(4).toString('hex')}`;
}

function str(v: unknown, max: number, fallback = ''): string {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback;
}

function safeKey(v: unknown, fallback: string, used: Set<string>): string {
  let key = String(v ?? '').replace(/[^a-zA-Z0-9_]/g, '');
  if (!key || /^[0-9]/.test(key)) key = fallback;
  while (used.has(key)) key = `${key}_`;
  used.add(key);
  return key;
}

function decimalsOf(step: number): number {
  const s = String(step);
  return s.includes('.') ? Math.min(4, s.split('.')[1].length) : 0;
}

function normalizeControls(raw: unknown): ExperimentControl[] {
  const used = new Set<string>();
  const out: ExperimentControl[] = [];
  let actions = 0;
  for (const item of Array.isArray(raw) ? raw.slice(0, 5) : []) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const type = c.type === 'toggle' || c.type === 'segment' || c.type === 'action' ? c.type : 'slider';
    const key = safeKey(c.key, `c${out.length + 1}`, used);
    const label = str(c.label, 10, key);
    if (type === 'toggle') {
      out.push({ key, label, type, defaultValue: Boolean(c.defaultValue) });
    } else if (type === 'action') {
      if (actions++ >= 1) continue;
      out.push({ key, label, type, defaultValue: 0 });
    } else if (type === 'segment') {
      const options = (Array.isArray(c.options) ? c.options : [])
        .filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === 'object')
        .slice(0, 4)
        .map((o) => ({
          label: str(o.label, 8, String(o.value ?? '')),
          value: typeof o.value === 'number' ? o.value : String(o.value ?? o.label ?? ''),
        }));
      if (options.length < 2) continue;
      const def = options.find((o) => String(o.value) === String(c.defaultValue)) || options[0];
      out.push({ key, label, type, options, defaultValue: def.value });
    } else {
      let min = Number(c.min);
      let max = Number(c.max);
      if (!Number.isFinite(min)) min = 0;
      if (!Number.isFinite(max) || max <= min) max = min + 100;
      let step = Number(c.step);
      if (!Number.isFinite(step) || step <= 0 || step > max - min) step = (max - min) / 100;
      const d = Math.max(decimalsOf(step), 0);
      let def = Number(c.defaultValue);
      if (!Number.isFinite(def)) def = (min + max) / 2;
      def = Number(Math.min(max, Math.max(min, def)).toFixed(Math.max(d, 2)));
      out.push({ key, label, type, min, max, step, defaultValue: def, unit: str(c.unit, 6) });
    }
  }
  return out;
}

function normalizeReadouts(raw: unknown, controlKeys: Set<string>): ExperimentReadout[] {
  const used = new Set<string>(controlKeys);
  const accents: Array<ExperimentReadout['accent']> = ['primary', 'warning', 'success', 'danger'];
  const out: ExperimentReadout[] = [];
  for (const item of Array.isArray(raw) ? raw.slice(0, 4) : []) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const precision = Number(r.precision);
    out.push({
      key: safeKey(r.key, `r${out.length + 1}`, used),
      label: str(r.label, 10, `读数${out.length + 1}`),
      unit: str(r.unit, 6),
      precision: Number.isFinite(precision) ? Math.min(3, Math.max(0, Math.round(precision))) : 1,
      accent: accents[out.length % accents.length],
    });
  }
  return out;
}

function normalizePresets(raw: unknown, controls: ExperimentControl[]): ExperimentPreset[] {
  const out: ExperimentPreset[] = [];
  for (const item of Array.isArray(raw) ? raw.slice(0, 3) : []) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    const src = (p.values && typeof p.values === 'object' ? p.values : {}) as Record<string, unknown>;
    const values: Record<string, number | boolean | string> = {};
    for (const c of controls) {
      const v = src[c.key];
      if (v === undefined || c.type === 'action') continue;
      if (c.type === 'slider') {
        const n = Number(v);
        if (Number.isFinite(n)) values[c.key] = Math.min(Number(c.max), Math.max(Number(c.min), n));
      } else if (c.type === 'toggle') {
        values[c.key] = Boolean(v);
      } else {
        const opt = (c.options || []).find((o) => String(o.value) === String(v));
        if (opt) values[c.key] = opt.value;
      }
    }
    if (Object.keys(values).length) out.push({ label: str(p.label, 8, `情景${out.length + 1}`), values });
  }
  return out;
}

interface Plan {
  title: string;
  subtitle: string;
  subject: SubjectType;
  grade: string;
  challenge: string;
  ahaLine: string;
  accentColor: string;
  controls: ExperimentControl[];
  readouts: ExperimentReadout[];
  presets: ExperimentPreset[];
  explain: ExperimentExplain;
}

function buildPlan(raw: Record<string, unknown>, prompt: string): Plan {
  const subject = SUBJECTS.includes(raw.subject as SubjectType) ? (raw.subject as SubjectType) : 'science';
  const controls = normalizeControls(raw.controls);
  const readouts = normalizeReadouts(raw.readouts, new Set(controls.map((c) => c.key)));
  if (!controls.some((c) => c.type === 'slider')) throw new LlmError('模型给出的方案里没有可用的滑块控件');
  if (readouts.length < 1) throw new LlmError('模型给出的方案里没有读数');
  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
    .slice(0, 5)
    .map((s) => s.trim().slice(0, 48));
  return {
    title: str(raw.title, 18, prompt.slice(0, 14)),
    subtitle: str(raw.subtitle, 40),
    subject,
    grade: str(raw.grade, 12, '全龄通识'),
    challenge: str(raw.challenge, 44, '拖动滑块，观察画面如何变化'),
    ahaLine: str(raw.ahaLine, 44),
    accentColor: SUBJECT_ACCENT[subject],
    controls,
    readouts,
    presets: normalizePresets(raw.presets, controls),
    explain: {
      principle: str(raw.principle, 260),
      steps,
      model: str(raw.model, 500),
      visualConcept: str(raw.visualConcept, 500),
    },
  };
}

/** 方案的硬性门槛；返回空串表示合格 */
function planIssues(raw: Record<string, unknown>): string {
  const problems: string[] = [];
  const controls = normalizeControls(raw.controls);
  const adjustable = controls.filter((c) => c.type !== 'action');
  const readouts = normalizeReadouts(raw.readouts, new Set(controls.map((c) => c.key)));
  if (!controls.some((c) => c.type === 'slider')) problems.push('至少需要 1 个 slider 控件');
  if (adjustable.length < 2) problems.push(`可调控件只有 ${adjustable.length} 个，至少要 2 个（滑块/开关/选项），让用户能对比不同因素的影响`);
  if (readouts.length < 2) problems.push(`读数只有 ${readouts.length} 个，至少要 2 个`);
  if (str(raw.visualConcept, 600).length < 60) problems.push('visualConcept 太短，要具体写出画哪些物体、在哪、怎么动');
  if (str(raw.principle, 600).length < 20) problems.push('principle 太短，没有讲清因果机制');
  if (!Array.isArray(raw.steps) || raw.steps.length < 2) problems.push('steps 至少 3 条');
  const labels = [...controls, ...readouts].map((c) => c.label).join(' ');
  if (/输入条件|作用强度|输出效果|环境阻力|变量\s*[XY]|主变量/.test(labels)) problems.push('控件/读数名称是空壳，必须用该原理里真实的量');
  return problems.join('；');
}

function planForCoder(prompt: string, plan: Plan): string {
  return [
    `用户想弄懂的原理：${prompt}`,
    '',
    '实验方案（JSON）：',
    JSON.stringify(
      {
        title: plan.title,
        accentColor: plan.accentColor,
        principle: plan.explain.principle,
        steps: plan.explain.steps,
        visualConcept: plan.explain.visualConcept,
        model: plan.explain.model,
        controls: plan.controls,
        readouts: plan.readouts.map((r) => ({ key: r.key, label: r.label, unit: r.unit })),
      },
      null,
      1,
    ),
    '',
    `update 必须返回这些读数 key：${plan.readouts.map((r) => r.key).join(', ')}`,
    `p 里可用的控件 key：${plan.controls
      .filter((c) => c.type !== 'action')
      .map((c) => `${c.key}(${c.type})`)
      .join(', ')}`,
  ].join('\n');
}

function buildReport(check: SceneCheckResult, repairs: string[], attempts: number, durationMs: number): EvalReport {
  const w = check.warnings;
  const of = (re: RegExp) => w.filter((m) => re.test(m));
  const readoutW = of(/读数/);
  const controlW = of(/^控件/);
  const layoutW = w.filter((m) => !readoutW.includes(m) && !controlW.includes(m));
  const sets = check.stats?.paramSets ?? 0;
  const dims: EvalDimensionResult[] = [
    {
      id: 'code_runs',
      label: '代码真实运行',
      maxScore: 40,
      score: 40,
      passed: true,
      details: [`在 ${sets} 组控件取值、3 种画布尺寸下逐帧执行，无报错`, `单帧绘制调用 ${check.stats?.draws ?? 0} 次`],
    },
    {
      id: 'readouts_valid',
      label: '读数有效',
      maxScore: 20,
      score: Math.max(0, 20 - readoutW.length * 7),
      passed: readoutW.length === 0,
      details: readoutW.length ? readoutW : ['全部读数在各组参数下都是有限数字，且随控件变化'],
    },
    {
      id: 'controls_linked',
      label: '控件联动画面',
      maxScore: 25,
      score: Math.max(0, 25 - controlW.length * 9),
      passed: controlW.length === 0,
      details: controlW.length ? controlW : ['每个控件改变后画面都发生了变化'],
    },
    {
      id: 'layout',
      label: '画面质量与布局',
      maxScore: 15,
      score: Math.max(0, 15 - layoutW.length * 6),
      passed: layoutW.length === 0,
      details: layoutW.length
        ? layoutW
        : [`绘制坐标 ${Math.round((1 - (check.stats?.outRatio ?? 0)) * 100)}% 在画布内，含 ${check.stats?.texts ?? 0} 处文字标注`],
    },
  ];
  dims[0].details.push('注意：自动校验只保证能运行、能联动，不验证科学内容是否准确');
  const score = dims.reduce((acc, d) => acc + d.score, 0);
  return {
    score,
    passed: score >= 80,
    attempts,
    repaired: repairs.length > 0,
    repairs,
    durationMs: Math.max(1, durationMs),
    dimensions: dims,
    checkedAt: new Date().toISOString(),
  };
}

function problemList(check: SceneCheckResult): string {
  const lines = [
    ...check.errors.map((e) => `【必须修复】${e}`),
    ...check.warnings.map((e) => `【需要改进】${e}`),
  ];
  return lines.map((l, i) => `${i + 1}. ${l}`).join('\n');
}

@Injectable()
export class LabGenerativeService {
  constructor(
    private readonly repo: LabRepository,
    private readonly configService: ConfigService,
  ) {}

  private llm(): LlmConfig {
    const key = (this.configService?.get('ai.llm.default') as string) || 'qwen';
    return (this.configService?.get(`ai.llm.models.${key}`) as LlmConfig) || {};
  }

  isConfigured(): boolean {
    const cfg = this.llm();
    return Boolean(cfg.apiKey && cfg.baseURL && cfg.model);
  }

  modelName(): string {
    return this.llm().model || '';
  }

  /** 写画面代码用的模型：可在配置里用 codeModel 单独指定更擅长写代码的模型 */
  private coder(): LlmConfig {
    const cfg = this.llm() as LlmConfig & { codeModel?: string };
    return cfg.codeModel ? { ...cfg, model: cfg.codeModel } : cfg;
  }

  coderName(): string {
    return this.coder().model || '';
  }

  private async writeCode(
    messages: ChatMessage[],
    onProgress: (status: string) => void,
  ): Promise<{ code: string; truncated: boolean }> {
    let lastTick = 0;
    const res = await chat(this.coder(), messages, {
      temperature: 0.4,
      timeoutMs: 360000,
      onProgress: (text, reasoning) => {
        const now = Date.now();
        if (now - lastTick < 700) return;
        lastTick = now;
        onProgress(text ? `已写 ${text.split('\n').length} 行代码…` : `模型思考中（${reasoning} 字）…`);
      },
    });
    return { code: extractCode(res.text), truncated: res.truncated };
  }

  private async checkCode(code: string, truncated: boolean, plan: Plan): Promise<SceneCheckResult> {
    const check = await checkScene(code, plan.controls, plan.readouts);
    const lines = code.split('\n').filter((l) => l.trim()).length;
    if (!check.errors.length && lines < 90) {
      check.warnings.push(`代码只有 ${lines} 行，画面必然简陋。请参照示例的精细程度，把场景画完整（120 行以上）`);
    }
    if (truncated) {
      check.errors.unshift('上一次输出被长度上限截断，代码不完整。请把代码精简到 200 行以内再完整输出');
    }
    return check;
  }

  /** 写代码 → 真实运行 → 把问题回传给模型修，最多 MAX_REPAIRS 轮；返回问题最少的可运行版本 */
  private async codeLoop(
    prompt: string,
    plan: Plan,
    emitStep: (s: AgentStepEvent) => void,
    seed?: { code: string; check: SceneCheckResult },
  ): Promise<{ code: string; check: SceneCheckResult; repairs: string[]; attempts: number }> {
    const base: ChatMessage[] = [
      { role: 'system', content: CODE_SYSTEM },
      { role: 'user', content: planForCoder(prompt, plan) },
    ];
    const repairs: string[] = [];
    let code = seed?.code || '';
    let check = seed?.check;
    let attempts = 0;

    if (!seed) {
      const t0 = Date.now();
      emitStep({ role: 'designer', state: 'thinking', title: '画面编写', message: `${this.coderName()} 正在写画面代码…` });
      const first = await this.writeCode(base, (status) =>
        emitStep({ role: 'designer', state: 'thinking', title: '画面编写', message: status }),
      );
      code = first.code;
      emitStep({
        role: 'designer',
        state: 'done',
        title: '画面编写',
        message: `写出 ${code.split('\n').length} 行画面代码`,
        durationMs: Date.now() - t0,
      });

      const t1 = Date.now();
      emitStep({ role: 'builder', state: 'thinking', title: '运行校验', message: '在隔离沙箱里逐帧运行，扫描每个控件的极值…' });
      check = await this.checkCode(code, first.truncated, plan);
      attempts = 1;
      const issues = check.errors.length + check.warnings.length;
      emitStep({
        role: 'builder',
        state: check.errors.length ? 'warn' : 'done',
        title: '运行校验',
        message: check.errors.length
          ? `发现 ${check.errors.length} 个运行错误：${check.errors[0].slice(0, 46)}`
          : issues
            ? `能运行，但有 ${check.warnings.length} 处需要改进`
            : `${check.stats?.paramSets ?? 0} 组参数全部通过`,
        durationMs: Date.now() - t1,
      });
    }

    let best = check && !check.errors.length ? { code, check } : null;
    let round = 0;
    while (check && round < MAX_REPAIRS) {
      const needFix = check.errors.length > 0 || check.warnings.length > 0;
      if (!needFix) break;
      round++;
      const summary = (check.errors[0] || check.warnings[0] || '').slice(0, 60);
      emitStep({
        role: 'verifier',
        state: 'retrying',
        title: '修复定稿',
        message: `第 ${round} 轮修复：${summary}`,
      });
      const fixed = await this.writeCode(
        [
          ...base,
          { role: 'assistant', content: '```js\n' + code + '\n```' },
          {
            role: 'user',
            content:
              `这份代码在自动化运行测试中发现以下问题：\n${problemList(check)}\n\n` +
              '请修复全部问题，保持原有画面设计和已经正常的部分不变。只输出修复后的完整代码（一个 ```js 代码块）。',
          },
        ],
        (status) => emitStep({ role: 'verifier', state: 'retrying', title: '修复定稿', message: `第 ${round} 轮修复：${status}` }),
      );
      repairs.push(`第 ${round} 轮：${summary}`);
      code = fixed.code;
      check = await this.checkCode(code, fixed.truncated, plan);
      attempts++;
      if (!check.errors.length && (!best || check.warnings.length <= best.check.warnings.length)) {
        best = { code, check };
      }
    }

    if (!best) {
      throw new LlmError(
        `模型写的画面经过 ${round} 轮修复仍无法运行：${(check?.errors[0] || '未知错误').slice(0, 120)}。可以换个说法再试，或换用更强的模型。`,
      );
    }
    return { code: best.code, check: best.check, repairs, attempts };
  }

  async generate(prompt: string, emit: Emit): Promise<ExperimentSpec> {
    const started = Date.now();
    const emitStep = (s: AgentStepEvent) => emit('agent_step', s);
    const text = prompt.trim();

    // 1. 原理分析 + 实验设计（一次模型调用）
    const t0 = Date.now();
    emitStep({ role: 'decomposer', state: 'thinking', title: '原理分析', message: `${this.modelName()} 正在分析「${text.slice(0, 16)}」的因果机制…` });
    const planMessages: ChatMessage[] = [
      { role: 'system', content: PLAN_SYSTEM },
      { role: 'user', content: text },
    ];
    let plan: Plan | null = null;
    let planProblem = '';
    for (let i = 0; i < 3 && !plan; i++) {
      let lastTick = 0;
      const res = await chat(this.llm(), planMessages, {
        json: true,
        temperature: 0.5,
        timeoutMs: 240000,
        onProgress: (out, reasoning) => {
          const now = Date.now();
          if (now - lastTick < 900) return;
          lastTick = now;
          emitStep({
            role: 'decomposer',
            state: 'thinking',
            title: '原理分析',
            message: out ? `正在写实验方案（${out.length} 字）…` : `模型思考中（${reasoning} 字）…`,
          });
        },
      });
      const raw = extractJson(res.text);
      planProblem = raw ? planIssues(raw) : '输出不是合法 JSON';
      if (raw && !planProblem) {
        plan = buildPlan(raw, text);
      } else {
        emitStep({ role: 'decomposer', state: 'thinking', title: '原理分析', message: `方案不合格，重做：${planProblem.slice(0, 40)}` });
        planMessages.push(
          { role: 'assistant', content: res.text.slice(0, 4000) },
          { role: 'user', content: `这份方案不合格：${planProblem}。请重新输出完整的 JSON。` },
        );
      }
    }
    if (!plan) throw new LlmError(`模型连续 3 次没有给出合格的实验方案（${planProblem}）`);
    emitStep({
      role: 'decomposer',
      state: 'done',
      title: '原理分析',
      message: `${plan.title} · ${plan.controls.length} 个控件、${plan.readouts.length} 项读数`,
      durationMs: Date.now() - t0,
    });

    // 2~4. 写画面 → 运行校验 → 修复
    const { code, check, repairs, attempts } = await this.codeLoop(text, plan, emitStep);
    const report = buildReport(check, repairs, attempts, Date.now() - started);
    emitStep({
      role: 'verifier',
      state: report.passed ? 'done' : 'warn',
      title: '修复定稿',
      message: repairs.length
        ? `修复 ${repairs.length} 轮后定稿 · ${report.score}/100`
        : `一次通过，无需修复 · ${report.score}/100`,
    });

    const spec: ExperimentSpec = {
      id: uid(),
      title: plan.title,
      subtitle: plan.subtitle,
      prompt: text,
      subject: plan.subject,
      grade: plan.grade,
      template: 'generated',
      accentColor: plan.accentColor,
      challenge: plan.challenge,
      ahaLine: plan.ahaLine,
      controls: plan.controls,
      readouts: plan.readouts,
      presets: plan.presets,
      sceneCode: code,
      explain: plan.explain,
      meta: {
        author: '我创建的实验',
        source: 'ai',
        model: this.coderName(),
        featured: false,
        likes: 0,
        plays: 1,
        createdAt: new Date().toISOString(),
      },
      evalReport: report,
    };
    const saved = this.repo.save(spec);
    emit('experiment_ready', { experiment: saved, report });
    return saved;
  }

  /** 浏览器里真实运行时报错后，带着错误信息让模型再修一次 */
  async repairRuntimeError(spec: ExperimentSpec, runtimeError: string): Promise<ExperimentSpec> {
    if (spec.template !== 'generated' || !spec.sceneCode || !spec.explain) {
      throw new LlmError('该实验不是生成式画面，无法自动修复');
    }
    const started = Date.now();
    const plan: Plan = {
      title: spec.title,
      subtitle: spec.subtitle,
      subject: spec.subject,
      grade: spec.grade,
      challenge: spec.challenge,
      ahaLine: spec.ahaLine,
      accentColor: spec.accentColor,
      controls: spec.controls,
      readouts: spec.readouts,
      presets: spec.presets,
      explain: spec.explain,
    };
    const seedCheck: SceneCheckResult = {
      errors: [`在真实浏览器中运行时报错：${String(runtimeError).slice(0, 300)}`],
      warnings: [],
      stats: null,
      durationMs: 0,
    };
    const { code, check, repairs, attempts } = await this.codeLoop(spec.prompt, plan, () => undefined, {
      code: spec.sceneCode,
      check: seedCheck,
    });
    const next: ExperimentSpec = {
      ...spec,
      sceneCode: code,
      evalReport: buildReport(check, [...(spec.evalReport?.repairs || []), ...repairs], attempts, Date.now() - started),
    };
    return this.repo.save(next);
  }
}
